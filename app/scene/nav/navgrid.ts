import * as THREE from 'three'

const HALF = 1.8
const CELL = 0.1
const N = Math.round((HALF * 2) / CELL)
const DOG_R = 0.12
const LOW = 0.25
const WALKABLE = new Set(['Floor', 'Rug', 'DogBed', 'Ball', 'Bowl', 'Walls', 'Window', 'WindowSky'])

type Rect = { x0: number; z0: number; x1: number; z1: number }
type Circle = { x: number; z: number; r: number }

const fixed = new Uint8Array(N * N)
const blocked = new Uint8Array(N * N)
let ready = false
let dynamic: Circle[] = []
let version = 0

const toCell = (v: number) => Math.min(N - 1, Math.max(0, Math.floor((v + HALF) / CELL)))
const center = (i: number) => -HALF + (i + 0.5) * CELL
const idx = (cx: number, cz: number) => cz * N + cx

function rebuild() {
  blocked.set(fixed)
  for (const c of dynamic) {
    const r = c.r + DOG_R
    for (let cz = toCell(c.z - r); cz <= toCell(c.z + r); cz++)
      for (let cx = toCell(c.x - r); cx <= toCell(c.x + r); cx++)
        if (Math.hypot(center(cx) - c.x, center(cz) - c.z) < r) blocked[idx(cx, cz)] = 1
  }
  version++
}

export function buildGrid(room: THREE.Object3D) {
  room.updateMatrixWorld(true)
  fixed.fill(0)
  const box = new THREE.Box3()
  const rects: Rect[] = []
  let root = room
  while (root.children.length === 1) root = root.children[0]
  for (const child of root.children) {
    if (WALKABLE.has(child.name)) continue
    box.setFromObject(child)
    if (box.isEmpty() || box.min.y > LOW) continue
    rects.push({ x0: box.min.x - DOG_R, z0: box.min.z - DOG_R, x1: box.max.x + DOG_R, z1: box.max.z + DOG_R })
  }
  for (let cz = 0; cz < N; cz++)
    for (let cx = 0; cx < N; cx++) {
      const x = center(cx)
      const z = center(cz)
      const edge = Math.abs(x) > HALF - DOG_R || Math.abs(z) > HALF - DOG_R
      if (edge || rects.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) fixed[idx(cx, cz)] = 1
    }
  ready = true
  rebuild()
}

export function setDynamic(circles: Circle[]) {
  dynamic = circles
  if (ready) rebuild()
}

export function isFree(x: number, z: number) {
  if (Math.abs(x) > HALF || Math.abs(z) > HALF) return false
  return !ready || !blocked[idx(toCell(x), toCell(z))]
}

export function nearestFree(x: number, z: number): [number, number] {
  if (isFree(x, z)) return [x, z]
  const sx = toCell(x)
  const sz = toCell(z)
  let best: [number, number] | null = null
  let bestD = Infinity
  for (let r = 1; r < N && !best; r++)
    for (let cz = sz - r; cz <= sz + r; cz++)
      for (let cx = sx - r; cx <= sx + r; cx++) {
        if (cx < 0 || cz < 0 || cx >= N || cz >= N || blocked[idx(cx, cz)]) continue
        if (Math.max(Math.abs(cx - sx), Math.abs(cz - sz)) !== r) continue
        const d = Math.hypot(center(cx) - x, center(cz) - z)
        if (d < bestD) {
          bestD = d
          best = [center(cx), center(cz)]
        }
      }
  return best ?? [x, z]
}

function lineFree(ax: number, az: number, bx: number, bz: number) {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL * 0.4))
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (!isFree(ax + (bx - ax) * t, az + (bz - az) * t)) return false
  }
  return true
}

const SQ2 = Math.SQRT2
const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, SQ2], [1, -1, SQ2], [-1, 1, SQ2], [-1, -1, SQ2],
] as const

export function findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
  const [tx, tz] = nearestFree(to.x, to.z)
  const goal = new THREE.Vector3(tx, 0, tz)
  if (!ready || lineFree(from.x, from.z, tx, tz)) return [goal]

  const [fx, fz] = nearestFree(from.x, from.z)
  const start = idx(toCell(fx), toCell(fz))
  const end = idx(toCell(tx), toCell(tz))
  const g = new Float32Array(N * N).fill(Infinity)
  const prev = new Int32Array(N * N).fill(-1)
  const closed = new Uint8Array(N * N)
  const open: number[] = [start]
  const f = new Float32Array(N * N).fill(Infinity)
  const h = (i: number) => {
    const dx = Math.abs((i % N) - (end % N))
    const dz = Math.abs(Math.floor(i / N) - Math.floor(end / N))
    return Math.max(dx, dz) + (SQ2 - 1) * Math.min(dx, dz)
  }
  g[start] = 0
  f[start] = h(start)

  while (open.length) {
    let bi = 0
    for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k
    const cur = open[bi]
    open[bi] = open[open.length - 1]
    open.pop()
    if (cur === end) break
    if (closed[cur]) continue
    closed[cur] = 1
    const cx = cur % N
    const cz = Math.floor(cur / N)
    for (const [dx, dz, cost] of DIRS) {
      const nx = cx + dx
      const nz = cz + dz
      if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue
      const ni = idx(nx, nz)
      if (blocked[ni] || closed[ni]) continue
      if (dx && dz && (blocked[idx(cx + dx, cz)] || blocked[idx(cx, cz + dz)])) continue
      const ng = g[cur] + cost
      if (ng < g[ni]) {
        g[ni] = ng
        f[ni] = ng + h(ni)
        prev[ni] = cur
        open.push(ni)
      }
    }
  }
  if (prev[end] === -1 && end !== start) return [goal]

  const cells: THREE.Vector3[] = []
  for (let i = end; i !== -1 && i !== start; i = prev[i]) cells.push(new THREE.Vector3(center(i % N), 0, center(Math.floor(i / N))))
  cells.reverse()
  cells[cells.length - 1] = goal

  const out: THREE.Vector3[] = []
  let ax = from.x
  let az = from.z
  for (let i = 0; i < cells.length; i++) {
    const next = cells[i + 1]
    if (next && lineFree(ax, az, next.x, next.z)) continue
    out.push(cells[i])
    ax = cells[i].x
    az = cells[i].z
  }
  return out
}

export const navDebug = {
  N,
  CELL,
  HALF,
  blocked,
  get version() {
    return version
  },
}
