import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { present, presentArea, renderClipped } from './present'
import { focus, view, vtGlass } from './shared'

const MAX = 16
const FBO_SCALE = 0.5
const PICK_PAD = 8
const FREE_AFTER = 2
const DOG_PAD = 0.25

const vert = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const frag = `
uniform sampler2D uScene;
uniform vec2 uRes;
uniform vec4 uRect;
uniform float uRadius;
uniform float uAlpha;
uniform float uBlur;
uniform float uDepth;
uniform float uReach;
uniform float uSplit;
uniform float uSat;
uniform float uTint;
uniform vec3 uTintColor;
uniform float uShine;
uniform vec4 uEdge;
varying vec2 vUv;

float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec3 sampleScene(vec2 px) {
  vec2 uv = px / uRes;
  uv.y = 1.0 - uv.y;
  return texture2D(uScene, clamp(uv, 0.001, 0.999)).rgb;
}

float bezel(float t) {
  t = max(t, 0.004);
  float s = pow(1.0 - pow(1.0 - t, 4.0), 0.25);
  float inc = atan(pow(1.0 - t, 3.0) / pow(s, 3.0));
  float refr = asin(sin(inc) / 1.5);
  return tan(inc - refr) * (0.6 + s) / 0.98495;
}

void main() {
  vec2 size = uRect.zw;
  vec2 p = vec2((vUv.x - 0.5) * size.x, (0.5 - vUv.y) * size.y);
  vec2 half_ = size * 0.5;
  float r = min(uRadius, min(half_.x, half_.y));
  float d = sdRound(p, half_, r);
  if (d > 1.0) discard;
  float e = 0.75;
  vec2 g = vec2(sdRound(p + vec2(e, 0.0), half_, r) - sdRound(p - vec2(e, 0.0), half_, r),
                sdRound(p + vec2(0.0, e), half_, r) - sdRound(p - vec2(0.0, e), half_, r));
  vec2 n = normalize(g + 1e-5);
  float inside = -d;
  float amount = inside < uDepth ? bezel(inside / uDepth) : 0.0;

  vec2 px = uRect.xy + vec2(vUv.x * size.x, (1.0 - vUv.y) * size.y);
  vec2 pull = vec2(n.x, -n.y) * amount * uReach;
  vec3 col = vec3(sampleScene(px - pull * (1.0 + 0.2 * uSplit)).r, sampleScene(px - pull * (1.0 + 0.1 * uSplit)).g, sampleScene(px - pull).b);
  if (uBlur > 0.0) {
    vec3 acc = col;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785398 + 0.39;
      vec2 o = vec2(cos(a), sin(a)) * uBlur * (i < 4 ? 0.55 : 1.0);
      acc += sampleScene(px - pull + o);
    }
    col = acc / 9.0;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float grey = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor.rgb = clamp(mix(vec3(grey), gl_FragColor.rgb, uSat), 0.0, 1.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uTintColor, uTint);
  float facing = abs(n.x - n.y);
  float along = max(0.0, inside) / (1.22 * sqrt(max(1.0, facing)));
  float light = along < 1.0 ? uShine * pow(min(1.0, facing), 1.5) * (1.0 - pow(along, 1.5)) : 0.0;
  float lined = 1.0 - smoothstep(0.0, 0.6, inside);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), light);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uEdge.rgb, uEdge.a * lined * (1.0 - light));
  gl_FragColor.a = (1.0 - smoothstep(-1.0, 0.5, d)) * uAlpha;
}`

type Slot = { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }

const radiusOf = new WeakMap<Element, number>()

function alphaOf(el: HTMLElement) {
  let a = 1
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n)
    if (cs.visibility === 'hidden' || cs.display === 'none') return 0
    a *= Number(cs.opacity)
    if (a < 0.01) return 0
    const reveal = n.style.getPropertyValue('--reveal')
    if (reveal) a *= Number(reveal)
  }
  return a
}

export function GlassLayer() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)

  const fbo = useMemo(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true }), [])
  const fboSize = useMemo(() => [Math.max(1, Math.floor(size.width * dpr * FBO_SCALE)), Math.max(1, Math.floor(size.height * dpr * FBO_SCALE))] as const, [size, dpr])
  const unused = useRef(0)
  const dogRef = useRef<{ root: THREE.Object3D; bones: THREE.Bone[] } | null>(null)
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), box: new THREE.Box3(), rects: new Float32Array(MAX * 4) }), [])

  const post = useMemo(() => {
    const s = new THREE.Scene()
    const cam = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10)
    const geo = new THREE.PlaneGeometry(1, 1)
    const slots: Slot[] = Array.from({ length: MAX }, () => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uScene: { value: fbo.texture },
          uRes: { value: new THREE.Vector2(1, 1) },
          uRect: { value: new THREE.Vector4() },
          uRadius: { value: 0 },
          uAlpha: { value: 0 },
          uBlur: { value: 0 },
          uDepth: { value: 0 },
          uReach: { value: 0 },
          uSplit: { value: 0 },
          uSat: { value: 1.5 },
          uTint: { value: 0 },
          uTintColor: { value: new THREE.Color() },
          uShine: { value: 0 },
          uEdge: { value: new THREE.Vector4() },
        },
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.frustumCulled = false
      mesh.visible = false
      s.add(mesh)
      return { mesh, mat }
    })
    return { s, cam, slots, geo }
  }, [fbo])

  useEffect(
    () => () => {
      document.documentElement.classList.remove('lg-webgl')
      fbo.dispose()
      post.geo.dispose()
      post.slots.forEach((sl) => sl.mat.dispose())
    },
    [fbo, post],
  )

  const dogOverlaps = (dog: { root: THREE.Object3D; bones: THREE.Bone[] }, n: number) => {
    const { v, box, rects } = tmp
    dog.root.updateMatrixWorld(true)
    camera.updateMatrixWorld()
    box.makeEmpty()
    for (const b of dog.bones) box.expandByPoint(v.setFromMatrixPosition(b.matrixWorld))
    box.expandByScalar(DOG_PAD)
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse)
      if (v.z > -camera.near) return true
      v.applyMatrix4(camera.projectionMatrix)
      const sx = ((v.x + 1) / 2) * size.width
      const sy = ((1 - v.y) / 2) * size.height
      minX = Math.min(minX, sx)
      maxX = Math.max(maxX, sx)
      minY = Math.min(minY, sy)
      maxY = Math.max(maxY, sy)
    }
    for (let i = 0; i < n; i++) {
      const k = i * 4
      if (maxX >= rects[k] - PICK_PAD && minX <= rects[k + 2] + PICK_PAD && maxY >= rects[k + 1] - PICK_PAD && minY <= rects[k + 3] + PICK_PAD) return true
    }
    return false
  }

  useFrame((_, dt) => {
    const root = document.documentElement
    const canvasBehind = !(view.at === 'about' && view.cam > 0.02) && focus.iris < 0.02 && focus.page < 0.02
    const morphing = root.classList.contains('vt-morph')
    if (root.classList.contains('lg-webgl') !== canvasBehind) root.classList.toggle('lg-webgl', canvasBehind)
    const night = root.classList.contains('dark')

    const W = size.width
    const H = size.height
    post.cam.right = W
    post.cam.bottom = -H
    post.cam.updateProjectionMatrix()

    let used = 0
    let bx0 = Infinity
    let by0 = Infinity
    let bx1 = -Infinity
    let by1 = -Infinity
    const put = (left: number, top: number, w: number, h: number, rad: number, a: number, panel: boolean) => {
      bx0 = Math.min(bx0, left)
      by0 = Math.min(by0, top)
      bx1 = Math.max(bx1, left + w)
      by1 = Math.max(by1, top + h)
      const k = used * 4
      tmp.rects[k] = left
      tmp.rects[k + 1] = top
      tmp.rects[k + 2] = left + w
      tmp.rects[k + 3] = top + h
      const { mesh, mat } = post.slots[used++]
      mesh.visible = true
      mesh.renderOrder = used
      mesh.position.set(left + w / 2, -(top + h / 2), 0)
      mesh.scale.set(w, h, 1)
      const u = mat.uniforms
      u.uRes.value.set(W, H)
      u.uRect.value.set(left, top, w, h)
      u.uRadius.value = Math.min(rad, w / 2, h / 2)
      u.uAlpha.value = a
      const depth = Math.min(0.3 * Math.min(w, h), 36)
      u.uDepth.value = depth
      u.uReach.value = depth * 0.9
      u.uSplit.value = 0.5
      u.uBlur.value = panel ? 4 : 1
      u.uSat.value = 1.5
      u.uTint.value = panel ? (night ? 0.76 : 0.72) : night ? 0.68 : 0.64
      u.uTintColor.value.set(night ? '#18222c' : '#ffffff')
      u.uShine.value = night ? 0.13 : 0.3
      if (night) u.uEdge.value.set(1, 1, 1, 0.08)
      else u.uEdge.value.set(0, 0, 0, 0.08)
    }
    const drawnByVt = new Set<string>()
    if (canvasBehind && morphing) {
      for (const name of vtGlass.names) {
        if (used >= MAX) break
        const g = getComputedStyle(root, `::view-transition-group(${name})`)
        const w = parseFloat(g.width)
        const h = parseFloat(g.height)
        if (!(w > 2 && h > 2)) continue
        const m = new DOMMatrixReadOnly(g.transform && g.transform !== 'none' ? g.transform : undefined)
        const a = name === 'works-list' ? parseFloat(getComputedStyle(root, `::view-transition-${vtGlass.toDetail ? 'old' : 'new'}(${name})`).opacity) || 0 : parseFloat(g.getPropertyValue('--glass')) || 0
        if (a < 0.01) continue
        drawnByVt.add(name)
        put(m.e, m.f, w, h, w < 520 ? 16 : 28, a, true)
      }
    }
    if (canvasBehind) {
      for (const el of document.querySelectorAll<HTMLElement>('.glass, .glass-panel')) {
        if (used >= MAX) break
        if (morphing && drawnByVt.has(el.style.viewTransitionName)) continue
        const r = el.getBoundingClientRect()
        if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue
        const a = alphaOf(el)
        if (a < 0.01) continue
        let rad = radiusOf.get(el)
        if (rad === undefined) {
          rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
          radiusOf.set(el, rad)
        }
        put(r.left, r.top, r.width, r.height, rad, a, el.classList.contains('glass-panel'))
      }
    }
    for (let i = used; i < MAX; i++) post.slots[i].mesh.visible = false

    const area = presentArea(dt)
    if (!area) return

    if (used > 0) {
      unused.current = 0
      if (fbo.width !== fboSize[0] || fbo.height !== fboSize[1]) fbo.setSize(fboSize[0], fboSize[1])
      const kx = fbo.width / W
      const ky = fbo.height / H
      const x0 = Math.max(0, Math.floor((bx0 - PICK_PAD) * kx))
      const x1 = Math.min(fbo.width, Math.ceil((bx1 + PICK_PAD) * kx))
      const y0 = Math.max(0, Math.floor((H - by1 - PICK_PAD) * ky))
      const y1 = Math.min(fbo.height, Math.ceil((H - by0 + PICK_PAD) * ky))
      if (!dogRef.current?.root.parent) {
        const root = scene.getObjectByName('DogRoot')
        const body = root?.getObjectByName('DogWeb') as THREE.SkinnedMesh | undefined
        dogRef.current = root && body?.isSkinnedMesh ? { root, bones: body.skeleton.bones } : null
      }
      const dog = dogRef.current
      const hideDog = !!dog && dog.root.visible && !dogOverlaps(dog, used)
      if (hideDog) dog!.root.visible = false
      const auto = gl.shadowMap.autoUpdate
      const needs = gl.shadowMap.needsUpdate
      gl.shadowMap.autoUpdate = false
      gl.shadowMap.needsUpdate = false
      renderClipped(gl, scene, camera, fbo, { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) })
      gl.setRenderTarget(null)
      gl.shadowMap.autoUpdate = auto
      gl.shadowMap.needsUpdate = needs
      if (hideDog) dog!.root.visible = true
    } else if ((unused.current += dt) > FREE_AFTER && fbo.width > 1) fbo.setSize(1, 1)
    present(gl, scene, camera, size, area)
    if (used > 0) {
      const ac = gl.autoClear
      gl.autoClear = false
      gl.render(post.s, post.cam)
      gl.autoClear = ac
    }
  }, 1)

  return null
}
