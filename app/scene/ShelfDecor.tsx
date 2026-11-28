import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Span = { level: number; y: number; z0: number; z1: number; room: number }

type Tone = 'gold' | 'silver' | 'bronze'
type Opt = { metal?: boolean; flat?: boolean; sway?: number }
type Add = (geo: THREE.BufferGeometry, hex: string, m: THREE.Matrix4, o?: Opt) => void
type Geos = ReturnType<typeof makeGeos>
type Variant = { w: number; h: number; build: (add: Add, g: Geos, tone: Tone) => void }

const METAL: Record<Tone, string> = { gold: '#e8b54a', silver: '#dfe3e8', bronze: '#c98450' }
const C = {
  wood: '#c99b70',
  woodD: '#7a5640',
  white: '#fbf8f3',
  cream: '#f6ecd9',
  soil: '#6e5243',
  green: '#8cbf9a',
  greenD: '#5f9f78',
  greenL: '#b3d6b8',
  sky: '#bfe6f7',
  sun: '#e9b84f',
  navy: '#34507a',
  mizu: '#2585bd',
  red: '#d4625c',
  terra: '#d99a78',
  lavender: '#b9b3e3',
  mustard: '#e3b85a',
}

const PAD = 0.014
const GAP = 0.026

const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))
}
const mul = (...ms: THREE.Matrix4[]) => ms.reduce((a, b) => a.multiply(b), new THREE.Matrix4())

function makeGeos() {
  const shieldShape = new THREE.Shape()
  shieldShape.moveTo(-0.05, 0.13)
  shieldShape.lineTo(0.05, 0.13)
  shieldShape.lineTo(0.05, 0.055)
  shieldShape.quadraticCurveTo(0.05, 0.012, 0, 0)
  shieldShape.quadraticCurveTo(-0.05, 0.012, -0.05, 0.055)
  shieldShape.closePath()
  const shield = new THREE.ExtrudeGeometry(shieldShape, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 8 }).rotateY(Math.PI / 2)
  const shieldFace = new THREE.ExtrudeGeometry(shieldShape, { depth: 0.002, bevelEnabled: false, curveSegments: 8 }).rotateY(Math.PI / 2)
  const v = (pts: number[][]) => pts.map(([x, y]) => new THREE.Vector2(x, y))
  return {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
    disc: new THREE.CylinderGeometry(1, 1, 1, 24).rotateZ(Math.PI / 2),
    halfDisc: new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, Math.PI, Math.PI).rotateZ(-Math.PI / 2),
    ring: new THREE.TorusGeometry(1, 0.09, 6, 28).rotateY(Math.PI / 2),
    handle: new THREE.TorusGeometry(0.016, 0.0035, 8, 14, Math.PI).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2),
    loop: new THREE.TorusGeometry(0.005, 0.0015, 6, 12).rotateY(Math.PI / 2),
    cup: new THREE.LatheGeometry(
      v([[0.022, 0], [0.022, 0.004], [0.01, 0.01], [0.006, 0.022], [0.011, 0.03], [0.006, 0.038], [0.007, 0.05], [0.02, 0.058], [0.036, 0.075], [0.041, 0.1], [0.043, 0.122], [0.039, 0.122], [0.035, 0.1], [0, 0.072]]),
      28,
    ),
    pot: new THREE.LatheGeometry(v([[0, 0], [0.76, 0], [0.8, 0.05], [0.96, 0.84], [1.06, 0.86], [1.06, 1], [0.92, 1], [0.9, 0.9], [0, 0.9]]), 20),
    bush: new THREE.IcosahedronGeometry(1, 1),
    leaf: new THREE.SphereGeometry(1, 8, 5),
    blade: new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0),
    cactus: new THREE.CapsuleGeometry(1, 1.6, 4, 10),
    shield,
    shieldFace,
  }
}

function pot(add: Add, g: Geos, r: number, h: number, color: string) {
  add(g.pot, color, M(0, 0, 0, 0, 0, 0, r, h, r))
  add(g.cyl, C.soil, M(0, h * 0.9 + 0.002, 0, 0, 0, 0, r * 0.9, 0.004, r * 0.9))
}

function trophy(s: number): Variant {
  return {
    w: 0.115 * s,
    h: 0.174 * s,
    build(add, g, tone) {
      const k = METAL[tone]
      add(g.box, C.woodD, M(0, 0.015 * s, 0, 0, 0, 0, 0.075 * s, 0.03 * s, 0.075 * s))
      add(g.box, C.white, M(0, 0.041 * s, 0, 0, 0, 0, 0.06 * s, 0.022 * s, 0.06 * s))
      add(g.box, k, M(0.0375 * s + 0.001, 0.015 * s, 0, 0, 0, 0, 0.002, 0.012 * s, 0.04 * s), { metal: true })
      add(g.cup, k, M(0, 0.052 * s, 0, 0, 0, 0, s), { metal: true })
      for (const side of [0, Math.PI]) add(g.handle, k, M(0, 0.147 * s, 0, 0, side, 0, s).multiply(M(0, 0, 0.038)), { metal: true })
    },
  }
}

function medals(n: 1 | 2): Variant {
  const W = n === 2 ? 0.14 : 0.08
  return {
    w: W,
    h: 0.212,
    build(add, g) {
      const post = W / 2 - 0.008
      add(g.box, C.wood, M(-0.006, 0.006, 0, 0, 0, 0, 0.045, 0.012, W))
      for (const z of [-post, post]) add(g.cyl, C.wood, M(-0.012, 0.11, z, 0, 0, 0, 0.004, 0.2, 0.004))
      add(g.cyl, C.wood, M(-0.012, 0.205, 0, Math.PI / 2, 0, 0, 0.0045, 2 * post + 0.008, 0.0045))
      const set = n === 2 ? ([[-0.029, 'gold', C.mizu], [0.029, 'silver', C.red]] as const) : ([[0, 'gold', C.mizu]] as const)
      for (const [zc, tone, ribbon] of set) {
        const k = METAL[tone]
        const y = 0.085
        add(g.disc, k, M(-0.002, y, zc, 0, 0, 0, 0.005, 0.024, 0.024), { metal: true })
        add(g.disc, k, M(-0.0015, y, zc, 0, 0, 0, 0.007, 0.014, 0.014), { metal: true })
        add(g.ring, k, M(0.0005, y, zc, 0, 0, 0, 0.022), { metal: true })
        add(g.loop, k, M(-0.002, y + 0.028, zc), { metal: true })
        for (const side of [-1, 1]) {
          const dz = 0.012 * side
          const dy = 0.088
          const len = Math.hypot(dz, dy)
          const rot = Math.atan2(dz, dy)
          const mid = M(-0.007, 0.114 + dy / 2, zc + side * 0.004 + dz / 2, rot)
          add(g.box, ribbon, mid.clone().multiply(M(0, 0, 0, 0, 0, 0, 0.0015, len, 0.011)))
          add(g.box, C.cream, mid.clone().multiply(M(0.0009, 0, 0, 0, 0, 0, 0.0008, len, 0.0035)))
        }
      }
    },
  }
}

function shield(s: number): Variant {
  return {
    w: 0.105 * s,
    h: 0.012 + 0.13 * s,
    build(add, g) {
      add(g.box, C.woodD, M(-0.004, 0.006, 0, 0, 0, 0, 0.045, 0.012, 0.07 * s))
      const base = mul(M(-0.012, 0.012, 0, 0, 0, 0.2), M(0, 0, 0, 0, 0, 0, s))
      const at = (m: THREE.Matrix4) => base.clone().multiply(m)
      add(g.shield, C.woodD, base)
      add(g.shieldFace, C.navy, at(M(0.012, 0.011, 0, 0, 0, 0, 1, 0.83, 0.83)))
      add(g.disc, METAL.gold, at(M(0.015, 0.088, 0, 0, 0, 0, 0.003, 0.019, 0.019)), { metal: true })
      add(g.ring, METAL.gold, at(M(0.0165, 0.088, 0, 0, 0, 0, 0.025)), { metal: true })
      add(g.box, METAL.gold, at(M(0.0145, 0.045, 0, 0, 0, 0, 0.002, 0.022, 0.052)), { metal: true })
    },
  }
}

function frame(s: number): Variant {
  const w = 0.09
  const h = 0.115
  const b = 0.009
  return {
    w: w * s,
    h: h * s,
    build(add, g) {
      const base = mul(M(0.008, 0, 0, 0, 0, 0.17), M(-0.005 * s, 0, 0, 0, 0, 0, s))
      const at = (m: THREE.Matrix4, hex: string) => add(g.box, hex, base.clone().multiply(m))
      at(M(0, h - b / 2, 0, 0, 0, 0, 0.01, b, w), C.white)
      at(M(0, b / 2, 0, 0, 0, 0, 0.01, b, w), C.white)
      for (const z of [-1, 1]) at(M(0, h / 2, z * (w / 2 - b / 2), 0, 0, 0, 0.01, h - 2 * b, b), C.white)
      at(M(-0.002, h / 2, 0, 0, 0, 0, 0.004, h - 2 * b + 0.002, w - 2 * b + 0.002), C.sky)
      add(g.halfDisc, C.green, base.clone().multiply(M(0.0006, b, -0.008, 0, 0, 0, 0.0012, 0.03, 0.03)))
      add(g.halfDisc, C.greenD, base.clone().multiply(M(0.0012, b, 0.014, 0, 0, 0, 0.0012, 0.024, 0.024)))
      add(g.disc, C.sun, base.clone().multiply(M(0.0008, h * 0.68, -0.016, 0, 0, 0, 0.0012, 0.008, 0.008)))
    },
  }
}

const tallPlant: Variant = {
  w: 0.13,
  h: 0.35,
  build(add, g) {
    pot(add, g, 0.052, 0.09, C.white)
    const n = 8
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 2) * 0.4
      const len = 0.17 + ((i * 37) % 9) * 0.011
      const tilt = 0.1 + ((i * 53) % 5) * 0.045
      const m = mul(M(0, 0.078, 0, 0, a, 0), M(0.012, 0, 0, 0, 0, -tilt), M(0, 0, 0, 0, 0, 0, 0.011, len, 0.005))
      add(g.blade, i % 3 === 0 ? C.green : C.greenD, m, { sway: 0.08 })
    }
  },
}

const shrub: Variant = {
  w: 0.115,
  h: 0.17,
  build(add, g) {
    pot(add, g, 0.04, 0.065, C.terra)
    add(g.bush, C.greenD, M(0, 0.105, 0, 0, 0, 0, 0.044), { flat: true, sway: 0.065 })
    add(g.bush, C.green, M(0.006, 0.132, -0.022, 0.4, 0.3, 0, 0.032), { flat: true, sway: 0.065 })
    add(g.bush, C.greenL, M(-0.004, 0.126, 0.026, 0.2, 1.1, 0, 0.03), { flat: true, sway: 0.065 })
  },
}

const succulent: Variant = {
  w: 0.07,
  h: 0.075,
  build(add, g) {
    pot(add, g, 0.029, 0.038, C.lavender)
    const ring = (n: number, r: number, tilt: number, size: number, hex: string, off: number) => {
      for (let i = 0; i < n; i++) {
        const m = mul(M(0, 0.036, 0, 0, (i / n) * Math.PI * 2 + off, 0), M(r, 0, 0, 0, 0, tilt), M(0, 0, 0, 0, 0, 0, size, size * 0.3, size * 0.55))
        add(g.leaf, hex, m, { sway: 0.03 })
      }
    }
    ring(8, 0.013, 0.45, 0.016, C.green, 0)
    ring(5, 0.007, 0.9, 0.012, C.greenL, 0.3)
    add(g.leaf, C.greenL, M(0, 0.046, 0, 0, 0, 0, 0.006, 0.008, 0.006), { sway: 0.03 })
  },
}

const cactus: Variant = {
  w: 0.055,
  h: 0.1,
  build(add, g) {
    pot(add, g, 0.024, 0.034, C.mustard)
    add(g.cactus, C.greenD, M(0, 0.058, 0, 0, 0, 0, 0.013), { sway: 0.035 })
    add(g.cactus, C.greenD, M(0, 0.064, 0.016, 0.7, 0, 0, 0.0065), { sway: 0.035 })
  },
}

const scaled = (v: Variant, k: number): Variant => ({
  w: v.w * k,
  h: v.h * k,
  build: (add, g, tone) => v.build((geo, hex, m, o = {}) => add(geo, hex, M(0, 0, 0, 0, 0, 0, k).multiply(m), o.sway === undefined ? o : { ...o, sway: o.sway * k }), g, tone),
})
const bigShrub = scaled(shrub, 1.3)

const WISHES: { level: number; t: number; pick: Variant[]; tone?: Tone; yaw?: number }[] = [
  { level: 5, t: 0.8, pick: [scaled(tallPlant, 1.1), bigShrub, succulent] },
  { level: 3, t: 0.2, pick: [trophy(1.4), trophy(0.95)], tone: 'gold' },
  { level: 3, t: 0.64, pick: [scaled(medals(2), 1.15), scaled(medals(1), 1.15)] },
  { level: 1, t: 0.72, pick: [shield(1.3), shield(0.9)], yaw: -0.1 },
  { level: 1, t: 0.24, pick: [trophy(0.95)], tone: 'bronze' },
  { level: 4, t: 0.3, pick: [frame(1.5), frame(1)], yaw: 0.14 },
  { level: 4, t: 0.76, pick: [bigShrub, succulent, cactus] },
  { level: 2, t: 1, pick: [succulent, cactus] },
]

type Placed = { v: Variant; y: number; z: number; tone: Tone; yaw: number; phase: number }

export function planDecor(spans: Span[]): Placed[] {
  const free = spans.map((s) => ({ ...s }))
  const out: Placed[] = []
  WISHES.forEach((wish, i) => {
    const here = free.filter((s) => s.level === wish.level)
    if (!here.length) return
    const lo = Math.min(...here.map((s) => s.z0))
    const hi = Math.max(...here.map((s) => s.z1))
    const want = lo + wish.t * (hi - lo)
    for (const v of wish.pick) {
      let best: { s: (typeof free)[number]; z: number } | null = null
      for (const s of here) {
        if (s.z1 - s.z0 < v.w + 2 * PAD || v.h > s.room - 0.02) continue
        const z = THREE.MathUtils.clamp(want, s.z0 + PAD + v.w / 2, s.z1 - PAD - v.w / 2)
        if (!best || Math.abs(z - want) < Math.abs(best.z - want)) best = { s, z }
      }
      if (!best) continue
      const { s, z } = best
      free.splice(free.indexOf(s), 1, { ...s, z1: z - v.w / 2 - (GAP - PAD) }, { ...s, z0: z + v.w / 2 + (GAP - PAD) })
      out.push({ v, y: s.y, z, tone: wish.tone ?? 'gold', yaw: wish.yaw ?? 0, phase: i * 1.7 })
      return
    }
  })
  return out
}

function build(placed: Placed[], x: number) {
  const geos = makeGeos()
  const metal: THREE.BufferGeometry[] = []
  const matte: THREE.BufferGeometry[] = []
  const color = new THREE.Color()
  for (const p of placed) {
    const item = M(x, p.y, p.z, 0, p.yaw)
    const add: Add = (geo, hex, m, o = {}) => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone()
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
      g.clearGroups()
      g.applyMatrix4(m)
      if (o.flat) g.computeVertexNormals()
      const pos = g.attributes.position
      const col = new Float32Array(pos.count * 3)
      const sway = new Float32Array(pos.count * 2)
      color.set(hex)
      for (let i = 0; i < pos.count; i++) {
        col.set([color.r, color.g, color.b], i * 3)
        if (o.sway !== undefined) {
          sway[i * 2] = Math.max(0, pos.getY(i) - o.sway) * 0.03
          sway[i * 2 + 1] = p.phase
        }
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      g.setAttribute('aSway', new THREE.BufferAttribute(sway, 2))
      g.applyMatrix4(item)
      ;(o.metal ? metal : matte).push(g)
    }
    p.v.build(add, geos, p.tone)
  }
  for (const g of Object.values(geos)) g.dispose()
  const merge = (list: THREE.BufferGeometry[]) => {
    if (!list.length) return null
    const g = mergeGeometries(list)
    list.forEach((l) => l.dispose())
    return g
  }
  return { metal: merge(metal), matte: merge(matte) }
}

const swayTime = { value: 0 }
let mats: { metal: THREE.MeshStandardMaterial; matte: THREE.MeshStandardMaterial } | null = null
function materials() {
  if (mats) return mats
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })
  matte.onBeforeCompile = (shader) => {
    shader.uniforms.uSwayTime = swayTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSway;\nuniform float uSwayTime;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.z += aSway.x * sin(uSwayTime * 1.3 + aSway.y);\ntransformed.x += aSway.x * 0.6 * sin(uSwayTime * 0.9 + aSway.y * 1.7);',
      )
  }
  matte.customProgramCacheKey = () => 'shelf-decor-sway'
  mats = { metal: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.3 }), matte }
  return mats
}

const noHit = () => null
const tick = () => {
  swayTime.value = (performance.now() / 1000) % 3600
}

export function ShelfDecor({ spans, x }: { spans: Span[]; x: number }) {
  const geo = useMemo(() => build(planDecor(spans), x), [spans, x])
  useEffect(
    () => () => {
      geo.metal?.dispose()
      geo.matte?.dispose()
    },
    [geo],
  )
  const m = materials()
  return (
    <group>
      {geo.metal && <mesh geometry={geo.metal} material={m.metal} castShadow receiveShadow raycast={noHit} />}
      {geo.matte && <mesh geometry={geo.matte} material={m.matte} castShadow receiveShadow raycast={noHit} onBeforeRender={tick} />}
    </group>
  )
}
