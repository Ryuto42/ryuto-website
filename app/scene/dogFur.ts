import * as THREE from 'three'

const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
const LAYERS = coarse ? 10 : 20
const LENGTH = 0.05
const CLUMP = 125
const STRAND = 800
const EYE_GROW = 1.25
const EYE_HOLE = 0.0074
const EYE_CLEAR = 0.0125
const NOSE_CENTER = new THREE.Vector3(0, 0.28, 0.1935)
const NOSE_SIZE = new THREE.Vector3(0.0098, 0.0072, 0.0062)
const NOSE_R = 0.0095
const NOSE_BLOB = 0.024
const APRICOT = new THREE.Color().setRGB(0.72, 0.19, 0.03)
const NOSE_COLOR = new THREE.Color().setRGB(0.05, 0.026, 0.022)

const FACE_HEAD = `
uniform vec3 uEyeL;
uniform vec3 uEyeR;
uniform vec3 uNose;
uniform float uNoseR;
uniform vec3 uNoseSize;
uniform float uNoseBlob;
uniform float uEyeHole;
uniform float uEyeClear;
uniform vec3 uApricot;
uniform float uLumMean;
varying vec3 vRest;
float noseIn(vec3 p) { return length((p - uNose) / uNoseSize); }
bool eyeBlock(vec3 p) {
  vec3 a = p - uEyeL;
  vec3 b = p - uEyeR;
  float r = uEyeHole * 0.95;
  return (length(a.xy) < r && a.z > -r) || (length(b.xy) < r && b.z > -r);
}
float eyeDist(vec3 p) { return min(distance(p, uEyeL), distance(p, uEyeR)); }
vec3 gradeFur(vec3 c) {
  float l = dot(c, vec3(0.299, 0.587, 0.114)) / uLumMean;
  vec3 col = uApricot * clamp(pow(l, 0.85), 0.25, 2.2);
  return mix(col, col * vec3(1.0, 1.2, 1.4), clamp((l - 1.0) * 0.5, 0.0, 0.3));
}
vec3 faceColor(vec3 c, vec3 p) {
  float nd = distance(p, uNose);
  float blob = smoothstep(uNoseBlob, uNoseBlob * 0.6, nd);
  return mix(gradeFur(c), uApricot * mix(0.7, 1.0, smoothstep(uNoseR, uNoseR * 1.8, nd)), blob);
}
`
const FACE_BODY = `
#include <map_fragment>
{
  vec3 c = faceColor(diffuseColor.rgb, vRest);
  
  diffuseColor.rgb = c;
}
`

const VERT_HEAD = `
uniform float uLayer;
uniform float uLen;
uniform float uClump;
attribute vec3 furNormal;
varying vec3 vRest;
varying vec3 vTip;
`
const VERT_BODY = `
#include <begin_vertex>
vRest = position;
vec3 fn = dot(furNormal, furNormal) > 0.25 ? normalize(furNormal) : vec3(0.0, 1.0, 0.0);
vec3 g = vec3(0.0, -0.75, -0.65);
vec3 flow = g - fn * dot(g, fn);
float fl = length(flow);
flow = fl > 1e-3 ? flow / fl : normalize(cross(fn, vec3(1.0, 0.0, 0.0)));
vec3 side = normalize(cross(fn, flow));
vec3 q = position * uClump;
float phase = 6.2832 * fract(sin(dot(floor(q), vec3(12.9898, 78.233, 37.719))) * 43758.5453) + dot(fract(q), vec3(2.0));
float a = phase + uLayer * 7.5;
float r = uLen * 0.32 * smoothstep(0.0, 0.35, uLayer);
transformed += fn * (uLen * 0.75 * uLayer) + (side * cos(a) + flow * sin(a)) * r + flow * (uLen * 0.25 * uLayer * uLayer);
vTip = transformed;
`
const CELL_PERIOD = 24
const CELL_RES = 3
const CELL_RANGE = 1.5

const FRAG_HEAD = `
#define CELL_SCALE ${(1 / CELL_PERIOD).toFixed(8)}
#define CELL_RANGE ${CELL_RANGE.toFixed(2)}
#define CELL_SIZE ${(CELL_PERIOD * CELL_RES).toFixed(1)}
uniform float uLayer;
uniform float uClump;
uniform float uStrand;
varying vec3 vTip;
uniform highp sampler3D uCells;
vec2 furCell(vec3 p) {
  vec3 q = p * CELL_SCALE;
  float d = texture(uCells, q).r;
  ivec3 t = ivec3(fract(q) * CELL_SIZE);
  return vec2(d * CELL_RANGE, texelFetch(uCells, t, 0).g);
}
`
const FRAG_BODY = `
#include <map_fragment>
float lod = smoothstep(0.5, 1.6, length(fwidth(vRest)) * uClump);
float ed = min(eyeDist(vRest), eyeDist(vTip));
if (ed < uEyeHole * 1.05 || (uLayer > 0.15 && eyeBlock(vTip))) discard;
float ni = min(noseIn(vRest), noseIn(vTip));
if (ni < 1.15 || uLayer > 0.25 + 0.75 * smoothstep(1.05, 1.7, ni)) discard;
diffuseColor.rgb = faceColor(diffuseColor.rgb, vRest);
float curl = lod < 1.0 ? mix(1.0 - furCell(vRest * uClump).x / 0.95, 0.45, lod) : 0.45;
vec2 hair = lod < 1.0 ? mix(furCell(vRest * uStrand), vec2(0.2, 0.5), lod) : vec2(0.2, 0.5);
float tip = (0.55 + 0.45 * hair.y) * (0.85 + 0.15 * clamp(curl, 0.0, 1.0));
float eyeFade = smoothstep(uEyeHole * 1.05, uEyeHole * 2.8, ed);
if (hair.y > 0.15 + 0.85 * eyeFade) discard;
tip *= mix(0.35, 1.0, eyeFade);
float edgeA = 1.0;
if (uLayer > 0.1) {
  if (uLayer > tip) discard;
  float d = 0.62 * (1.0 - 0.75 * uLayer / tip) - hair.x;
  edgeA = clamp(d / max(fwidth(hair.x), 1e-4) + 0.5, 0.0, 1.0);
  if (edgeA <= 0.0) discard;
}
diffuseColor.rgb *= mix(0.28, 1.4, pow(uLayer, 0.8)) * mix(0.85, 1.12, hair.y) * mix(0.75, 1.08, clamp(curl, 0.0, 1.0));
diffuseColor.a = edgeA;
`
const FRAG_RIM = `
#include <emissivemap_fragment>
float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
totalEmissiveRadiance += diffuseColor.rgb * (0.06 + 0.6 * fres) * uLayer * uLayer;
`

type Face = { eyes: [THREE.Vector3, THREE.Vector3]; nose: THREE.Vector3; k: number; lum: number }

function faceUniforms(shader: THREE.WebGLProgramParametersWithUniforms, f: Face) {
  shader.uniforms.uEyeL = { value: f.eyes[0] }
  shader.uniforms.uEyeR = { value: f.eyes[1] }
  shader.uniforms.uNose = { value: f.nose }
  shader.uniforms.uNoseR = { value: NOSE_R * f.k }
  shader.uniforms.uNoseSize = { value: NOSE_SIZE.clone().multiplyScalar(f.k) }
  shader.uniforms.uNoseBlob = { value: NOSE_BLOB * f.k }
  shader.uniforms.uEyeHole = { value: EYE_HOLE * f.k }
  shader.uniforms.uEyeClear = { value: EYE_CLEAR * f.k }
  shader.uniforms.uApricot = { value: APRICOT }
  shader.uniforms.uLumMean = { value: f.lum }
}

const fract = (v: number) => v - Math.floor(v)

function furHash(x: number, y: number, z: number) {
  const a = fract(x * 0.3183099 + 0.1) * 17
  const b = fract(y * 0.3183099 + 0.1) * 17
  const c = fract(z * 0.3183099 + 0.1) * 17
  return fract(a * b * c * (a + b + c))
}

let cells: THREE.Data3DTexture | null = null

function cellTexture() {
  if (cells) return cells
  const n = CELL_PERIOD
  const pts = new Float32Array(n * n * n * 4)
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = ((z * n + y) * n + x) * 4
        pts[i] = furHash(x, y, z)
        pts[i + 1] = furHash(x + 17.3, y + 17.3, z + 17.3)
        pts[i + 2] = furHash(x + 41.7, y + 41.7, z + 41.7)
        pts[i + 3] = furHash(x + 5.9, y + 5.9, z + 5.9)
      }
  const s = n * CELL_RES
  const data = new Uint8Array(s * s * s * 2)
  const wrap = (v: number) => (v + n) % n
  let o = 0
  for (let tz = 0; tz < s; tz++) {
    const pz = (tz + 0.5) / CELL_RES
    const iz = Math.floor(pz)
    const fz = pz - iz
    for (let ty = 0; ty < s; ty++) {
      const py = (ty + 0.5) / CELL_RES
      const iy = Math.floor(py)
      const fy = py - iy
      for (let tx = 0; tx < s; tx++) {
        const px = (tx + 0.5) / CELL_RES
        const ix = Math.floor(px)
        const fx = px - ix
        let d = 8
        let id = 0
        for (let dz = -1; dz <= 1; dz++) {
          const cz = wrap(iz + dz) * n
          for (let dy = -1; dy <= 1; dy++) {
            const cy = (cz + wrap(iy + dy)) * n
            for (let dx = -1; dx <= 1; dx++) {
              const i = (cy + wrap(ix + dx)) * 4
              const rx = dx + pts[i] - fx
              const ry = dy + pts[i + 1] - fy
              const rz = dz + pts[i + 2] - fz
              const dd = rx * rx + ry * ry + rz * rz
              if (dd < d) {
                d = dd
                id = pts[i + 3]
              }
            }
          }
        }
        data[o++] = Math.min(255, Math.round((Math.sqrt(d) / CELL_RANGE) * 255))
        data[o++] = Math.round(id * 255)
      }
    }
  }
  cells = new THREE.Data3DTexture(data, s, s, s)
  cells.format = THREE.RGFormat
  cells.type = THREE.UnsignedByteType
  cells.minFilter = THREE.LinearFilter
  cells.magFilter = THREE.LinearFilter
  cells.wrapS = cells.wrapT = cells.wrapR = THREE.RepeatWrapping
  cells.unpackAlignment = 1
  cells.needsUpdate = true
  return cells
}

function furMaterial(base: THREE.MeshStandardMaterial, layer: number, unit: number, f: Face, fluff = 1) {
  const m = base.clone()
  m.name = 'DogFurShell'
  m.normalMap = null
  m.roughness = 0.9
  m.alphaToCoverage = true
  m.blending = THREE.CustomBlending
  m.blendEquation = THREE.AddEquation
  m.blendSrc = THREE.OneFactor
  m.blendDst = THREE.ZeroFactor
  m.blendSrcAlpha = THREE.ZeroFactor
  m.blendDstAlpha = THREE.OneFactor
  m.onBeforeCompile = (shader) => {
    faceUniforms(shader, f)
    shader.uniforms.uLayer = { value: layer }
    shader.uniforms.uLen = { value: LENGTH * unit * fluff }
    shader.uniforms.uClump = { value: CLUMP / unit }
    shader.uniforms.uStrand = { value: STRAND / unit }
    shader.uniforms.uCells = { value: cellTexture() }
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace('#include <begin_vertex>', VERT_BODY)
    shader.fragmentShader =
      FACE_HEAD + FRAG_HEAD + shader.fragmentShader.replace('#include <map_fragment>', FRAG_BODY).replace('#include <emissivemap_fragment>', FRAG_RIM)
  }
  m.customProgramCacheKey = () => 'dog-fur-shell'
  return m
}

function furNormals(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  const key = (i: number) => `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`
  const sum = new Map<string, THREE.Vector3>()
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    const k = key(i)
    const s = sum.get(k) ?? sum.set(k, new THREE.Vector3()).get(k)!
    s.add(v.fromBufferAttribute(nor, i))
  }
  const out = new Float32Array(pos.count * 3)
  const own = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    own.fromBufferAttribute(nor, i).normalize()
    v.copy(sum.get(key(i))!)
    if (v.length() < 0.5 || v.normalize().dot(own) < 0.3) v.copy(own)
    if (!(v.lengthSq() > 0.5)) v.set(0, 1, 0)
    v.toArray(out, i * 3)
  }
  geo.setAttribute('furNormal', new THREE.BufferAttribute(out, 3))
}

function faceBody(m: THREE.MeshStandardMaterial, f: Face) {
  m.onBeforeCompile = (shader) => {
    faceUniforms(shader, f)
    shader.vertexShader = 'varying vec3 vRest;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')
    shader.fragmentShader = (FACE_HEAD + shader.fragmentShader)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (eyeDist(vRest) < uEyeHole || noseIn(vRest) < 0.99) discard;')
      .replace('#include <map_fragment>', FACE_BODY)
  }
  m.customProgramCacheKey = () => 'dog-body-face'
  m.needsUpdate = true
}

function addNose(scene: THREE.Object3D, body: THREE.SkinnedMesh) {
  const head = body.skeleton.bones.find((b) => b.name === 'head')
  if (!head) return
  scene.updateMatrixWorld(true)
  const geo = new THREE.SphereGeometry(1, 32, 20)
  const mat = new THREE.MeshPhysicalMaterial({ color: NOSE_COLOR, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.45, name: 'DogNoseWeb' })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vNoseP;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvNoseP = position;')
    shader.fragmentShader = ('varying vec3 vNoseP;\n' + shader.fragmentShader).replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 nl = vec2(abs(vNoseP.x) - 0.42, vNoseP.y + 0.22);
      float hole = smoothstep(0.2, 0.12, length(nl * vec2(1.0, 1.7))) * smoothstep(0.3, 0.7, vNoseP.z);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.05, 0.045), smoothstep(0.2, 0.95, vNoseP.y) * 0.4);
      float tipPink = smoothstep(0.45, 0.95, vNoseP.z) * (1.0 - smoothstep(0.0, 0.55, abs(vNoseP.y - 0.12)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.1, 0.11), tipPink * 0.55);
      diffuseColor.rgb *= 1.0 - 0.85 * hole;`,
    )
  }
  const nose = new THREE.Mesh(geo, mat)
  nose.name = 'DogNoseBall'
  const hs = head.getWorldScale(new THREE.Vector3())
  nose.position.copy(head.worldToLocal(NOSE_CENTER.clone()))
  const q = head.getWorldQuaternion(new THREE.Quaternion()).invert()
  nose.quaternion.copy(q)
  nose.scale.set(NOSE_SIZE.x / hs.x, NOSE_SIZE.y / hs.y, NOSE_SIZE.z / hs.z)
  nose.castShadow = true
  head.add(nose)
}

function meanLum(map: THREE.Texture | null) {
  const img = map?.image as CanvasImageSource | undefined
  if (!img || typeof document === 'undefined') return 0.12
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  if (!ctx) return 0.12
  ctx.drawImage(img, 0, 0, 64, 64)
  const d = ctx.getImageData(0, 0, 64, 64).data
  const lin = (v: number) => Math.pow(v / 255, 2.2)
  let sum = 0
  let n = 0
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.299 * lin(d[i]) + 0.587 * lin(d[i + 1]) + 0.114 * lin(d[i + 2])
    if (l > 0.01) {
      sum += l
      n++
    }
  }
  return n ? sum / n : 0.12
}

function growEyes(geo: THREE.BufferGeometry, k: number) {
  const pos = geo.attributes.position
  const c = [new THREE.Vector3(), new THREE.Vector3()]
  const n = [0, 0]
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const s = v.x > 0 ? 0 : 1
    c[s].add(v)
    n[s]++
  }
  c[0].divideScalar(Math.max(1, n[0]))
  c[1].divideScalar(Math.max(1, n[1]))
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const ce = c[v.x > 0 ? 0 : 1]
    v.sub(ce).multiplyScalar(k).add(ce)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  pos.needsUpdate = true
}

function faceAnchors(scene: THREE.Object3D, body: THREE.SkinnedMesh): Omit<Face, 'lum'> {
  scene.updateMatrixWorld(true)
  const eyes = scene.getObjectByName('DogWebEyes') as THREE.SkinnedMesh | undefined
  const v = new THREE.Vector3()
  const world = (m: THREE.SkinnedMesh, i: number) => m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)
  const bp = body.geometry.attributes.position
  const wMin = new THREE.Vector3(Infinity, Infinity, Infinity)
  const wMax = new THREE.Vector3(-Infinity, -Infinity, -Infinity)
  const gMin = wMin.clone()
  const gMax = wMax.clone()
  const g = new THREE.Vector3()
  for (let i = 0; i < bp.count; i++) {
    world(body, i)
    wMin.min(v)
    wMax.max(v)
    g.fromBufferAttribute(bp, i)
    gMin.min(g)
    gMax.max(g)
  }
  const toBody = (w: THREE.Vector3) =>
    new THREE.Vector3(
      gMin.x + ((w.x - wMin.x) / (wMax.x - wMin.x)) * (gMax.x - gMin.x),
      gMin.y + ((w.y - wMin.y) / (wMax.y - wMin.y)) * (gMax.y - gMin.y),
      gMin.z + ((w.z - wMin.z) / (wMax.z - wMin.z)) * (gMax.z - gMin.z),
    )
  const k = (gMax.y - gMin.y) / (wMax.y - wMin.y)
  const far = new THREE.Vector3(1e6, 1e6, 1e6)
  let pair: [THREE.Vector3, THREE.Vector3] = [far, far.clone()]
  if (eyes?.isSkinnedMesh) {
    const ep = eyes.geometry.attributes.position
    const sum = [new THREE.Vector3(), new THREE.Vector3()]
    const n = [0, 0]
    for (let i = 0; i < ep.count; i++) {
      world(eyes, i)
      const s = v.x > 0 ? 0 : 1
      sum[s].add(v)
      n[s]++
    }
    pair = [toBody(sum[0].divideScalar(Math.max(1, n[0]))), toBody(sum[1].divideScalar(Math.max(1, n[1])))]
  }
  return { eyes: pair, nose: toBody(NOSE_CENTER), k }
}

export type FurOptions = {
  round?: number
  fluff?: number
}

function roundBody(geo: THREE.BufferGeometry, amount: number, keep: THREE.Vector3[], keepR: number, inflate: number, radius: number) {
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  const n = pos.count
  const P = Array.from({ length: n }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i))
  const N = Array.from({ length: n }, (_, i) => new THREE.Vector3().fromBufferAttribute(nor, i).normalize())
  const w = P.map((p) => smoothstep(keepR, keepR * 1.8, Math.min(...keep.map((k) => p.distanceTo(k)))))
  const passes = Math.max(1, Math.round(amount))
  for (let pass = 0; pass < passes; pass++) {
    const cell = (v: number) => Math.floor(v / radius)
    const grid = new Map<string, number[]>()
    P.forEach((p, i) => {
      const k = `${cell(p.x)},${cell(p.y)},${cell(p.z)}`
      ;(grid.get(k) ?? grid.set(k, []).get(k)!).push(i)
    })
    const out = P.map((p, i) => {
      if (w[i] === 0) return p.clone()
      const cx = cell(p.x)
      const cy = cell(p.y)
      const cz = cell(p.z)
      const avg = new THREE.Vector3()
      let sum = 0
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (let z = -1; z <= 1; z++) {
            for (const j of grid.get(`${cx + x},${cy + y},${cz + z}`) ?? []) {
              if (N[j].dot(N[i]) < 0.2) continue
              const d = P[j].distanceTo(p)
              if (d > radius) continue
              const k = 1 - d / radius
              avg.addScaledVector(P[j], k)
              sum += k
            }
          }
      if (!sum) return p.clone()
      avg.divideScalar(sum)
      return p.clone().lerp(avg, 0.85 * w[i]).addScaledVector(N[i], inflate * w[i])
    })
    out.forEach((p, i) => P[i].copy(p))
  }
  P.forEach((p, i) => pos.setXYZ(i, p.x, p.y, p.z))
  pos.needsUpdate = true
  geo.deleteAttribute('normal')
  geo.computeVertexNormals()
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function addFurShells(scene: THREE.Object3D, opts: FurOptions = {}) {
  if (scene.userData.furShells) return
  scene.userData.furShells = true
  const body = scene.getObjectByName('DogWeb') as THREE.SkinnedMesh | undefined
  if (!body?.isSkinnedMesh || !body.parent) return
  const base = body.material as THREE.MeshStandardMaterial
  body.geometry.computeBoundingBox()
  const size = body.geometry.boundingBox!.getSize(new THREE.Vector3())
  const unit = Math.max(size.x, size.y, size.z)
  const face: Face = { ...faceAnchors(scene, body), lum: meanLum(base.map) }
  const eyeMesh = scene.getObjectByName('DogWebEyes') as THREE.Mesh | undefined
  if (eyeMesh) growEyes(eyeMesh.geometry, EYE_GROW)
  faceBody(base, face)
  addNose(scene, body)
  if (opts.round) roundBody(body.geometry, opts.round, [...face.eyes, face.nose], 0.03 * face.k, 0.004 * face.k, 0.03 * face.k)
  furNormals(body.geometry)
  for (let i = 1; i <= LAYERS; i++) {
    const shell = new THREE.SkinnedMesh(body.geometry, furMaterial(base, i / LAYERS, unit, face, opts.fluff ?? 1))
    shell.name = `DogFurShell${i}`
    shell.bind(body.skeleton, body.bindMatrix)
    shell.position.copy(body.position)
    shell.quaternion.copy(body.quaternion)
    shell.scale.copy(body.scale)
    shell.frustumCulled = false
    shell.castShadow = false
    shell.receiveShadow = true
    shell.renderOrder = i
    body.parent.add(shell)
  }
}

export function furAlphaForTransparent(root: THREE.Object3D) {
  const saved: [THREE.Material, THREE.BlendingEquation | null, THREE.BlendingSrcFactor | null, THREE.BlendingDstFactor | null][] = []
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || !o.name.startsWith('DogFurShell')) return
    const m = (o as THREE.Mesh).material as THREE.Material
    saved.push([m, m.blendEquationAlpha, m.blendSrcAlpha, m.blendDstAlpha])
    m.blendEquationAlpha = THREE.MaxEquation
    m.blendSrcAlpha = THREE.OneFactor
    m.blendDstAlpha = THREE.OneFactor
  })
  return () => {
    for (const [m, eq, src, dst] of saved) {
      m.blendEquationAlpha = eq
      m.blendSrcAlpha = src
      m.blendDstAlpha = dst
    }
  }
}
