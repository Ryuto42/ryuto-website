export type GlassKind = 'bar' | 'control'

export const LENS = { strength: 2, depth: 0.3, maxDepth: 36, dispersion: 0.6 }
export const SPECTRUM = [1 + 0.2 * LENS.dispersion, 1 + 0.1 * LENS.dispersion, 1]

const RIM = {
  control: { light: { shine: 0.13, edge: [0, 0, 0, 0.08] }, dark: { shine: 0.13, edge: [255, 255, 255, 0.08] } },
  bar: { light: { shine: 0.5, edge: null }, dark: { shine: 0.27, edge: null } },
} as const

const RIM_WIDTH = 1.22
const EDGE_WIDTH = 0.5
const GLOW = 0.31
const GLOW_FALL = 2.1
const GLOW_REACH = 7

export const kindOf = (el: Element): GlassKind => (el.getAttribute('data-glass') === 'bar' ? 'bar' : 'control')

export const isChromium = () => typeof navigator !== 'undefined' && /Chrom(?:e|ium)\//.test(navigator.userAgent)

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function bezelRaw(t: number) {
  const s = Math.max(0.004, t)
  const surface = (1 - (1 - s) ** 4) ** 0.25
  const incident = Math.atan((1 - s) ** 3 / surface ** 3)
  const refracted = Math.asin(Math.sin(incident) / 1.5)
  return Math.tan(incident - refracted) * (0.6 + surface)
}

export const BEZEL_MAX = (() => {
  let most = 0
  for (let i = 0; i < 256; i++) most = Math.max(most, bezelRaw(i / 255))
  return most
})()

const bezel = (t: number) => bezelRaw(clamp(t, 0, 1)) / BEZEL_MAX

export const depthOf = (w: number, h: number) => Math.min(LENS.depth * Math.min(w, h), LENS.maxDepth)

function distance(x: number, y: number, hw: number, hh: number, r: number) {
  const qx = Math.abs(x) - hw + r
  const qy = Math.abs(y) - hh + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

function toUrl(columns: number, rows: number, data: Uint8ClampedArray) {
  const cv = document.createElement('canvas')
  cv.width = columns
  cv.height = rows
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(columns, rows)
  img.data.set(data)
  ctx.putImageData(img, 0, 0)
  return cv.toDataURL()
}

export function lensMap(w: number, h: number, radius: number, density: number) {
  const columns = Math.max(1, Math.round(w * density))
  const rows = Math.max(1, Math.round(h * density))
  const data = new Uint8ClampedArray(columns * rows * 4)
  const hw = w / 2
  const hh = h / 2
  const r = clamp(radius, 0, Math.min(hw, hh))
  const depth = depthOf(w, h)
  const round = clamp(Math.max(r, depth), 0, Math.min(hw, hh))
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const i = (row * columns + col) * 4
      const x = ((col + 0.5) / columns) * w - hw
      const y = ((row + 0.5) / rows) * h - hh
      const edge = distance(x, y, hw, hh, r)
      let px = 0
      let py = 0
      if (edge < 0 && depth > 0 && -edge < depth) {
        const qx = Math.abs(x) - hw + round
        const qy = Math.abs(y) - hh + round
        let nx = 0
        let ny = 0
        if (qx > 0 && qy > 0) {
          const l = Math.hypot(qx, qy)
          nx = (Math.sign(x) * qx) / l
          ny = (Math.sign(y) * qy) / l
        } else if (qx > qy) nx = Math.sign(x)
        else ny = Math.sign(y)
        const a = bezel(-edge / depth)
        px = nx * a
        py = ny * a
      }
      data[i] = Math.round((0.5 - 0.5 * px) * 255)
      data[i + 1] = Math.round((0.5 - 0.5 * py) * 255)
      data[i + 2] = 128
      data[i + 3] = 255
    }
  }
  return { url: toUrl(columns, rows, data), reach: LENS.strength * depth }
}

function rimMap(w: number, h: number, radius: number, shine: number, density: number, edge: readonly number[]) {
  const columns = Math.max(1, Math.round(w * density))
  const rows = Math.max(1, Math.round(h * density))
  const data = new Uint8ClampedArray(columns * rows * 4)
  const hw = w / 2
  const hh = h / 2
  const corner = clamp(radius, 0, Math.min(hw, hh))
  const half = 0.5 / density
  for (let row = 0; row < rows; row++) {
    const y = ((row + 0.5) / rows) * h - hh
    for (let col = 0; col < columns; col++) {
      const x = ((col + 0.5) / columns) * w - hw
      const depth = -distance(x, y, hw, hh, corner)
      if (depth < -half || depth > 2 * RIM_WIDTH) continue
      const qx = Math.abs(x) - hw + corner
      const qy = Math.abs(y) - hh + corner
      let nx = 0
      let ny = 0
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy)
        nx = (Math.sign(x) * qx) / l
        ny = (Math.sign(y) * qy) / l
      } else if (qx > qy) nx = Math.sign(x)
      else ny = Math.sign(y)
      const facing = Math.abs(nx + ny)
      const along = Math.max(0, depth) / (RIM_WIDTH * Math.sqrt(Math.max(1, facing)))
      const cover = clamp((depth + half) * density, 0, 1)
      const lined = clamp((Math.min(EDGE_WIDTH, depth + half) - Math.max(0, depth - half)) * density, 0, 1)
      const light = along < 1 ? shine * Math.min(1, facing) ** 1.5 * (1 - along ** 1.5) * cover : 0
      const line = edge[3] * lined * (1 - light)
      const alpha = light + line
      if (alpha <= 0) continue
      const i = (row * columns + col) * 4
      for (let c = 0; c < 3; c++) data[i + c] = Math.round((255 * light + edge[c] * line) / alpha)
      data[i + 3] = Math.round(255 * alpha)
    }
  }
  return toUrl(columns, rows, data)
}

function alongRimMap(w: number, h: number, radius: number, shine: number, density: number) {
  const columns = Math.max(1, Math.round(w * density))
  const rows = Math.max(1, Math.round(h * density))
  const data = new Uint8ClampedArray(columns * rows * 4)
  const hw = w / 2
  const hh = h / 2
  const corner = clamp(radius, 0, Math.min(hw, hh))
  const half = 0.5 / density
  for (let row = 0; row < rows; row++) {
    const y = ((row + 0.5) / rows) * h - hh
    for (let col = 0; col < columns; col++) {
      const x = ((col + 0.5) / columns) * w - hw
      const depth = -distance(x, y, hw, hh, corner)
      if (depth < -half || depth > GLOW_REACH) continue
      const qx = Math.abs(x) - hw + corner
      const qy = Math.abs(y) - hh + corner
      const facing = qx > 0 && qy > 0 ? qy / Math.hypot(qx, qy) : qx > qy ? 0 : 1
      if (facing <= 0) continue
      const inside = Math.max(0, depth)
      const along = inside / RIM_WIDTH
      const line = along < 1 ? 1 - along ** 1.5 : 0
      const glow = GLOW * Math.exp(-inside / GLOW_FALL) * (1 - inside / GLOW_REACH)
      const alpha = shine * facing ** 3 * Math.max(line, glow) * clamp((depth + half) * density, 0, 1)
      if (alpha <= 0) continue
      const i = (row * columns + col) * 4
      data[i] = data[i + 1] = data[i + 2] = 255
      data[i + 3] = Math.round(255 * alpha)
    }
  }
  return toUrl(columns, rows, data)
}

export function rimPictures(kind: GlassKind, w: number, h: number, radius: number, density: number) {
  const r = RIM[kind]
  const draw = (t: { shine: number; edge: readonly number[] | null }) =>
    t.edge ? rimMap(w, h, radius, t.shine, density, t.edge) : alongRimMap(w, h, radius, t.shine, density)
  return { light: draw(r.light), dark: draw(r.dark) }
}
