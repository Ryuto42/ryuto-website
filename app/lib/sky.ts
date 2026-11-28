type Stop = { h: number; top: string; bottom: string; ground: string }

const NIGHT = { top: '#0b1630', bottom: '#24385f', ground: '#15223b' }
const stops: Stop[] = [
  { h: 0, ...NIGHT },
  { h: 4.5, ...NIGHT },
  { h: 6, top: '#40548c', bottom: '#f6b9a3', ground: '#3e4c6c' },
  { h: 8, top: '#86cff2', bottom: '#fde9d6', ground: '#a9dcc6' },
  { h: 12, top: '#56b8ec', bottom: '#e2f5fd', ground: '#b3e3cf' },
  { h: 16, top: '#6cc0ea', bottom: '#fdf0dc', ground: '#b5dcc6' },
  { h: 18, top: '#5b6db0', bottom: '#ffb489', ground: '#6c6f8e' },
  { h: 19.5, top: '#26335f', bottom: '#86689e', ground: '#2a3150' },
  { h: 21, ...NIGHT },
  { h: 24, ...NIGHT },
]

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
const toHex = (v: number[]) => '#' + v.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')

export function mix(a: string, b: string, t: number) {
  const x = hex(a)
  const y = hex(b)
  return toHex(x.map((n, i) => n + (y[i] - n) * t))
}

export function lum(c: string) {
  const [r, g, b] = hex(c).map((n) => n / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export type Sky = {
  top: string
  bottom: string
  ground: string
  text: string
  night: number
  sun: { x: number; y: number; isMoon: boolean }
}

export function skyAt(hour: number, dark = false): Sky {
  const h = ((hour % 24) + 24) % 24
  const i = stops.findIndex((s) => s.h > h)
  const a = stops[i - 1]
  const b = stops[i]
  const t = (h - a.h) / (b.h - a.h)
  let top = mix(a.top, b.top, t)
  let bottom = mix(a.bottom, b.bottom, t)
  let ground = mix(a.ground, b.ground, t)
  const night = Math.min(1, Math.max(0, (0.5 - lum(top)) / 0.38))
  if (dark) {
    const k = 0.55 * (1 - night * 0.6)
    top = mix(top, '#0a1424', k)
    bottom = mix(bottom, '#13223a', k)
    ground = mix(ground, '#0e1a2c', k)
  }
  const mid = mix(top, bottom, 0.55)
  const text = lum(mid) > 0.42 ? '#15314b' : '#eef6ff'

  const isMoon = h < 6 || h >= 18
  const p = isMoon ? (((h - 18 + 24) % 24) / 12) : (h - 6) / 12
  const sun = { x: 8 + 84 * p, y: 72 - Math.sin(Math.PI * p) * 58, isMoon }

  return { top, bottom, ground, text, night: dark ? Math.max(night, 0.6) : night, sun }
}

export function greeting(hour: number) {
  const h = ((hour % 24) + 24) % 24
  if (h >= 5 && h < 10) return 'おはよう'
  if (h >= 10 && h < 17) return 'こんにちは'
  return 'こんばんは'
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
