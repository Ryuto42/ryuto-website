import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { BEZEL_MAX, SPECTRUM, depthOf, LENS } from '../lib/liquidGlass'
import { present, presentArea } from './present'
import { focus, view } from './shared'

const MAX = 8

const vert = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const frag = `
uniform sampler2D uTex;
uniform vec2 uSize;
uniform float uRadius;
uniform float uDepth;
uniform float uReach;
uniform float uBezelMax;
uniform vec3 uSpectrum;
uniform float uAlpha;
varying vec2 vUv;

float sdRR(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float bezel(float t) {
  float s = max(0.004, clamp(t, 0.0, 1.0));
  float surface = pow(1.0 - pow(1.0 - s, 4.0), 0.25);
  float incident = atan(pow(1.0 - s, 3.0) / pow(surface, 3.0));
  float refracted = asin(sin(incident) / 1.5);
  return tan(incident - refracted) * (0.6 + surface) / uBezelMax;
}

vec3 tex(vec2 coord) {
  vec2 uv = clamp(coord / uSize, vec2(0.0), vec2(1.0));
  return texture2D(uTex, vec2(uv.x, 1.0 - uv.y)).rgb;
}

void main() {
  vec2 coord = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  vec2 h = uSize * 0.5;
  vec2 c = coord - h;
  float r = min(uRadius, min(h.x, h.y));
  float edge = sdRR(c, h, r);
  if (edge > 0.5) discard;
  float aa = 1.0 - smoothstep(-0.5, 0.5, edge);
  vec2 pull = vec2(0.0);
  if (edge < 0.0 && -edge < uDepth) {
    float round_ = clamp(max(r, uDepth), 0.0, min(h.x, h.y));
    vec2 q = abs(c) - h + round_;
    vec2 n = q.x > 0.0 && q.y > 0.0 ? sign(c) * normalize(q) : q.x > q.y ? vec2(sign(c.x), 0.0) : vec2(0.0, sign(c.y));
    pull = n * bezel(-edge / uDepth) * 0.5 * uReach;
  }
  vec3 col = vec3(tex(coord - pull * uSpectrum.x).r, tex(coord - pull * uSpectrum.y).g, tex(coord - pull * uSpectrum.z).b);
  gl_FragColor = vec4(col, aa * uAlpha);
}`

type Slot = { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; tex: THREE.FramebufferTexture | null }

const radiusOf = new WeakMap<Element, number>()

function alphaOf(el: HTMLElement) {
  let a = 1
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n)
    if (cs.visibility === 'hidden' || cs.display === 'none') return 0
    a *= Number(cs.opacity)
    if (a < 0.01) return 0
  }
  return a
}

export function GlassLayer() {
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
        toneMapped: false,
        uniforms: {
          uTex: { value: null },
          uSize: { value: new THREE.Vector2(1, 1) },
          uRadius: { value: 0 },
          uDepth: { value: 1 },
          uReach: { value: 0 },
          uBezelMax: { value: BEZEL_MAX },
          uSpectrum: { value: new THREE.Vector3(...SPECTRUM) },
          uAlpha: { value: 0 },
        },
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.frustumCulled = false
      mesh.visible = false
      s.add(mesh)
      return { mesh, mat, tex: null }
    })
    return { s, cam, slots, geo, at: new THREE.Vector2() }
  }, [])

  useEffect(
    () => () => {
      post.geo.dispose()
      post.slots.forEach((sl) => {
        sl.mat.dispose()
        sl.tex?.dispose()
      })
    },
    [post],
  )

  useFrame(({ gl, scene, camera, size }, dt) => {
    const canvasBehind = !(view.at === 'about' && view.cam > 0.02) && focus.iris < 0.02 && focus.page < 0.02

    const area = presentArea(dt)
    if (!area) return
    present(gl, scene, camera, size, area)
    if (!canvasBehind) return

    const W = size.width
    const H = size.height
    const pr = gl.getPixelRatio()
    const bw = gl.domElement.width
    const bh = gl.domElement.height
    post.cam.right = W
    post.cam.bottom = -H
    post.cam.updateProjectionMatrix()

    const cr = gl.domElement.getBoundingClientRect()
    let used = 0
    for (const el of document.querySelectorAll<HTMLElement>('.glass')) {
      if (used >= MAX) break
      const b = el.getBoundingClientRect()
      const r = { left: b.left - cr.left, right: b.right - cr.left, top: b.top - cr.top, bottom: b.bottom - cr.top, width: b.width, height: b.height }
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue
      const a = alphaOf(el)
      if (a < 0.01) continue
      let rad = radiusOf.get(el)
      if (rad === undefined) {
        rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
        radiusOf.set(el, rad)
      }
      const x0 = Math.max(0, Math.floor(r.left * pr))
      const y0 = Math.max(0, Math.floor((H - r.bottom) * pr))
      const x1 = Math.min(bw, Math.ceil(r.right * pr))
      const y1 = Math.min(bh, Math.ceil((H - r.top) * pr))
      const tw = x1 - x0
      const th = y1 - y0
      if (tw < 2 || th < 2) continue
      const slot = post.slots[used++]
      if (!slot.tex || slot.tex.image.width !== tw || slot.tex.image.height !== th) {
        slot.tex?.dispose()
        slot.tex = new THREE.FramebufferTexture(tw, th)
        slot.tex.minFilter = slot.tex.magFilter = THREE.LinearFilter
      }
      gl.copyFramebufferToTexture(slot.tex, post.at.set(x0, y0))
      const left = x0 / pr
      const top = H - y1 / pr
      const w = tw / pr
      const h = th / pr
      const u = slot.mat.uniforms
      const depth = depthOf(r.width, r.height)
      u.uTex.value = slot.tex
      u.uSize.value.set(w, h)
      u.uRadius.value = Math.min(rad, w / 2, h / 2)
      u.uDepth.value = Math.max(0.001, depth)
      u.uReach.value = LENS.strength * depth
      u.uAlpha.value = a
      slot.mesh.visible = true
      slot.mesh.renderOrder = used
      slot.mesh.position.set(left + w / 2, -(top + h / 2), 0)
      slot.mesh.scale.set(w, h, 1)
    }
    for (let i = used; i < MAX; i++) post.slots[i].mesh.visible = false
    if (used === 0) return
    const ac = gl.autoClear
    gl.autoClear = false
    gl.render(post.s, post.cam)
    gl.autoClear = ac
  }, 1)

  return null
}
