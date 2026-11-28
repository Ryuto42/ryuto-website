import archivoUrl from '@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2?url'
import bebasUrl from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url'
import dmSerifUrl from '@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2?url'
import oswaldUrl from '@fontsource/oswald/files/oswald-latin-500-normal.woff2?url'
import playfairUrl from '@fontsource/playfair-display/files/playfair-display-latin-400-italic.woff2?url'
import spaceMonoUrl from '@fontsource/space-mono/files/space-mono-latin-700-normal.woff2?url'
import { inkOn, type Work } from '../data/works'

export const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

function rand(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SERIF_JP = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'
const SANS_JP = '"LINE Seed JP", "Hiragino Sans", system-ui, sans-serif'

export type BookFont = {
  id: string
  family: string
  weight: number
  style: 'normal' | 'italic'
  upper: boolean
  scale: number
  serif: boolean
}

const FONTS: BookFont[] = [
  { id: 'didone', family: `"DM Serif Display", ${SERIF_JP}`, weight: 400, style: 'normal', upper: false, scale: 1, serif: true },
  { id: 'italic', family: `"Playfair Display", ${SERIF_JP}`, weight: 400, style: 'italic', upper: false, scale: 1.02, serif: true },
  { id: 'poster', family: `"Bebas Neue", "Arial Narrow", ${SANS_JP}`, weight: 400, style: 'normal', upper: true, scale: 1.22, serif: false },
  { id: 'narrow', family: `"Oswald", "Arial Narrow", ${SANS_JP}`, weight: 500, style: 'normal', upper: true, scale: 1, serif: false },
  { id: 'mono', family: `"Space Mono", ui-monospace, Menlo, ${SANS_JP}`, weight: 700, style: 'normal', upper: false, scale: 0.92, serif: false },
  { id: 'heavy', family: `"Archivo Black", ${SANS_JP}`, weight: 400, style: 'normal', upper: false, scale: 0.92, serif: false },
]

const FACES = [
  { family: 'DM Serif Display', url: dmSerifUrl, weight: '400', style: 'normal' },
  { family: 'Playfair Display', url: playfairUrl, weight: '400', style: 'italic' },
  { family: 'Bebas Neue', url: bebasUrl, weight: '400', style: 'normal' },
  { family: 'Oswald', url: oswaldUrl, weight: '500', style: 'normal' },
  { family: 'Space Mono', url: spaceMonoUrl, weight: '700', style: 'normal' },
  { family: 'Archivo Black', url: archivoUrl, weight: '400', style: 'normal' },
]

let fontsPromise: Promise<void> | null = null
export let bookFontsReady = false

export function loadBookFonts() {
  if (fontsPromise) return fontsPromise
  const faces =
    typeof FontFace === 'undefined'
      ? []
      : FACES.map((f) =>
          new FontFace(f.family, `url(${f.url}) format("woff2")`, { weight: f.weight, style: f.style, display: 'swap' }).load().then((face) => {
            document.fonts.add(face)
          }),
        )
  const jp = document.fonts?.load('700 32px "LINE Seed JP"') ?? Promise.resolve()
  fontsPromise = Promise.allSettled([...faces, jp]).then(() => {
    bookFontsReady = true
  })
  return fontsPromise
}

export const fontOf = (f: BookFont, px: number) => `${f.style} ${f.weight} ${Math.round(px * f.scale)}px ${f.family}`

const rgb = (hex: string) => {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
export const mix = (a: string, b: string, t: number) => {
  const x = rgb(a)
  const y = rgb(b)
  return toHex(x.map((v, i) => v + (y[i] - v) * t))
}
function lum(hex: string) {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = rgb(hex)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

export const GOLD = '#d6b25e'
const PAPER = '#eee4cf'
const WHITE = '#f5f3ee'
const BLACKS = ['#19181c', '#1d2230', '#2a1d1b', '#17241f']
const DARK_INK = '#1f1d1a'

export type Scheme = 'color' | 'paper' | 'white' | 'black' | 'deep'
export type Layout = 'line' | 'top' | 'split' | 'tracked'
export type Deco = 'bands' | 'double' | 'gold' | 'emblem' | 'block' | 'frame' | 'hubs'
export type Mark = 'none' | 'circle' | 'abbr' | 'year'

export type BookStyle = {
  font: BookFont
  scheme: Scheme
  layout: Layout
  deco: Deco
  mark: Mark
  color: string
  ground: string
  ink: string
  line: string
  accent: string
  onAccent: string
  w: number
  h: number
}

const pick = <T,>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length) % xs.length]
function weighted<T>(r: () => number, xs: readonly (readonly [T, number])[]) {
  let x = r() * xs.reduce((s, [, w]) => s + w, 0)
  for (const [v, w] of xs) if ((x -= w) < 0) return v
  return xs[xs.length - 1][0]
}

function makeStyle(work: Work, color: string, seed: number): BookStyle {
  const r = rand(seed)
  const scheme = weighted<Scheme>(r, [
    ['color', 3.4],
    ['paper', 2],
    ['white', 1.6],
    ['black', 1.2],
    ['deep', 1.2],
  ])
  const font = pick(r, FONTS)
  let layout = weighted<Layout>(r, [
    ['line', 3],
    ['top', 2],
    ['split', 1.5],
    ['tracked', 1.5],
  ])
  let deco = pick<Deco>(r, ['bands', 'double', 'gold', 'emblem', 'block', 'frame', 'hubs'])
  let mark = weighted<Mark>(r, [
    ['none', 2],
    ['circle', 1.5],
    ['abbr', 1.5],
    ['year', 1],
  ])
  if (layout === 'tracked' && work.title.length > 12) layout = 'line'
  if (deco === 'emblem' && mark === 'circle') mark = 'abbr'

  let ground = color
  let ink = inkOn(color)
  let line = ink
  let accent = mix(color, '#000000', 0.32)
  let onAccent = inkOn(accent)
  const readable = (c: string, on: string, k = 3.2) => contrast(c, on) >= k
  if (scheme === 'color') {
    if (deco === 'gold' && contrast(GOLD, color) >= 1.9) line = GOLD
    if (r() < 0.5) accent = ink
    onAccent = inkOn(accent)
    if (accent === ink) onAccent = color
  } else if (scheme === 'paper' || scheme === 'white') {
    ground = scheme === 'paper' ? PAPER : WHITE
    ink = readable(color, ground) && r() < 0.7 ? color : DARK_INK
    line = deco === 'gold' ? '#b08a3c' : readable(color, ground, 2) ? color : DARK_INK
    accent = color
    onAccent = inkOn(color)
  } else if (scheme === 'black') {
    ground = pick(r, BLACKS)
    ink = readable(color, ground, 3.5) && r() < 0.45 ? color : GOLD
    line = deco !== 'gold' && readable(color, ground, 2.5) && r() < 0.6 ? color : GOLD
    accent = color
    onAccent = inkOn(color)
  } else {
    ground = mix(color, '#0c0c10', 0.62)
    const light = mix(color, '#ffffff', 0.72)
    ink = r() < 0.5 && readable(GOLD, ground, 4) ? GOLD : readable(light, ground, 4.5) ? light : '#ffffff'
    line = deco === 'gold' ? GOLD : readable(color, ground, 2.2) ? color : ink
    accent = color
    onAccent = inkOn(color)
  }
  const lined = deco === 'double' || deco === 'hubs' || deco === 'frame' || deco === 'emblem'
  const shows = ground === color || ink === color || (lined && line === color && readable(color, ground, 2)) || deco === 'bands' || deco === 'block'
  if (!shows) deco = r() < 0.5 ? 'bands' : 'block'

  const t = r()
  const w = t < 0.2 ? 0.027 + r() * 0.005 : t < 0.82 ? 0.034 + r() * 0.012 : 0.051 + r() * 0.011
  const h = Math.min(0.3, Math.max(0.16, work.height ?? 0.19 + r() * 0.094))
  return { font, scheme, layout, deco, mark, color, ground, ink, line, accent, onAccent, w, h }
}

export function bookStyles(works: Work[], colorOf: (w: Work) => string): BookStyle[] {
  const out: BookStyle[] = []
  for (const work of works) {
    const prev = out[out.length - 1]
    const alike = (s: BookStyle) =>
      prev ? (s.scheme === prev.scheme ? (s.ground === prev.ground ? 2 : 1) : 0) + Number(s.font.id === prev.font.id) + 1.5 * Number(s.deco === prev.deco) + 0.5 * Number(s.layout === prev.layout) : 0
    let best = makeStyle(work, colorOf(work), hash(work.slug))
    for (let k = 1; alike(best) > 1 && k < 12; k++) {
      const s = makeStyle(work, colorOf(work), hash(`${work.slug}#${k}`))
      if (alike(s) < alike(best)) best = s
    }
    out.push(best)
  }
  return out
}

const CJK = /[　-ヿ㐀-鿿豈-﫿＀-￯]/
export const isCJK = (s: string) => CJK.test(s)

export function splitTitle(title: string): [string, string] | null {
  const cuts: number[] = []
  for (let i = 1; i < title.length; i++) {
    const a = title[i - 1]
    const b = title[i]
    if (a === ' ' || a === '-' || a === '_' || (/[a-z0-9]/.test(a) && /[A-Z]/.test(b))) cuts.push(i)
  }
  if (!cuts.length) return null
  const mid = title.length / 2
  const at = cuts.reduce((p, c) => (Math.abs(c - mid) < Math.abs(p - mid) ? c : p))
  return [title.slice(0, at).replace(/[ _-]+$/, (m) => (m.includes('-') ? '-' : '')), title.slice(at).trim()]
}

export const caseOf = (s: string, f: BookFont, layout?: Layout) => (f.upper || layout === 'tracked' ? s.toUpperCase() : s)

export function trackedWidth(g: CanvasRenderingContext2D, text: string, px: number, tracking: number) {
  if (!tracking) return g.measureText(text).width
  return [...text].reduce((s, ch) => s + g.measureText(ch).width, 0) + px * tracking * Math.max(0, [...text].length - 1)
}

export function fillTracked(g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, tracking: number) {
  if (!tracking) return g.fillText(text, x, y)
  for (const ch of text) {
    g.fillText(ch, x, y)
    x += g.measureText(ch).width + px * tracking
  }
}

export function ellipsize(g: CanvasRenderingContext2D, text: string, max: number, px: number, tracking: number) {
  if (trackedWidth(g, text, px, tracking) <= max) return text
  let t = text
  while (t.length > 1 && trackedWidth(g, t + '…', px, tracking) > max) t = t.slice(0, -1)
  return t.trimEnd() + '…'
}

export const abbr = (work: Work) => {
  const lang = work.language ?? work.title
  const caps = lang.replace(/[^A-Z]/g, '')
  return (caps.length >= 2 ? caps.slice(0, 4) : lang.slice(0, 2)).toUpperCase()
}
export const yearOf = (work: Work) => {
  const at = work.createdAt ?? work.pushedAt
  return at ? String(new Date(at).getFullYear()) : ''
}
export const initialOf = (work: Work) => [...work.title.replace(/^[^\p{L}\p{N}]+/u, '')][0]?.toUpperCase() ?? '•'

export function foil(g: CanvasRenderingContext2D, color: string, x0: number, y0: number, x1: number, y1: number) {
  if (color !== GOLD && color !== '#b08a3c') return color
  const gr = g.createLinearGradient(x0, y0, x1, y1)
  gr.addColorStop(0, mix(color, '#7a5a1e', 0.35))
  gr.addColorStop(0.45, mix(color, '#fff3c4', 0.45))
  gr.addColorStop(0.55, color)
  gr.addColorStop(1, mix(color, '#7a5a1e', 0.3))
  return gr
}

export function emblem(g: CanvasRenderingContext2D, cx: number, cy: number, rad: number, color: string, letter: string, font: BookFont) {
  g.save()
  const fill = foil(g, color, cx - rad, cy - rad, cx + rad, cy + rad)
  g.strokeStyle = fill
  g.fillStyle = fill
  g.lineWidth = Math.max(1.5, rad * 0.09)
  g.beginPath()
  g.arc(cx, cy, rad, 0, Math.PI * 2)
  g.stroke()
  g.lineWidth = Math.max(1, rad * 0.04)
  g.setLineDash([rad * 0.08, rad * 0.1])
  g.beginPath()
  g.arc(cx, cy, rad * 0.8, 0, Math.PI * 2)
  g.stroke()
  g.setLineDash([])
  g.font = fontOf(font, rad * 0.95)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(letter, cx, cy + rad * 0.05)
  g.restore()
}

export function paintSpine(g: CanvasRenderingContext2D, W: number, H: number, work: Work, s: BookStyle, grain: CanvasPattern | null) {
  g.fillStyle = s.ground
  g.fillRect(0, 0, W, H)
  if (grain) {
    g.fillStyle = grain
    g.fillRect(0, 0, W, H)
  }
  const round = g.createLinearGradient(0, 0, W, 0)
  round.addColorStop(0, 'rgba(0,0,0,.16)')
  round.addColorStop(0.18, 'rgba(0,0,0,0)')
  round.addColorStop(0.5, 'rgba(255,255,255,.05)')
  round.addColorStop(0.82, 'rgba(0,0,0,0)')
  round.addColorStop(1, 'rgba(0,0,0,.18)')

  const u = W / 64
  let top = H * 0.06
  let bottom = H * 0.94
  let side = W * 0.12
  const markAt = s.mark !== 'none' || s.layout === 'top'
  const lineFill = (y0: number, y1: number) => foil(g, s.line, 0, y0, W, y1)

  switch (s.deco) {
    case 'bands': {
      const b = H * 0.055
      g.fillStyle = s.accent
      g.fillRect(0, H * 0.035, W, b)
      g.fillRect(0, H - H * 0.035 - b, W, b)
      g.fillStyle = s.ground === s.accent ? s.ink : s.accent
      g.fillRect(0, H * 0.035 + b + 4 * u, W, 1.5 * u)
      g.fillRect(0, H - H * 0.035 - b - 5.5 * u, W, 1.5 * u)
      top = H * 0.035 + b + 12 * u
      bottom = H - H * 0.035 - b - 12 * u
      break
    }
    case 'double':
    case 'gold': {
      const y = H * (s.deco === 'gold' ? 0.07 : 0.05)
      g.fillStyle = lineFill(0, y)
      for (const yy of [y, y + 5 * u, H - y - 1.5 * u, H - y - 6.5 * u]) g.fillRect(0, yy, W, (s.deco === 'gold' ? 2 : 1.5) * u)
      if (s.deco === 'gold') {
        for (const yy of [y - 9 * u, H - y + 9 * u]) {
          g.beginPath()
          g.moveTo(W / 2, yy - 4 * u)
          g.lineTo(W / 2 + 4 * u, yy)
          g.lineTo(W / 2, yy + 4 * u)
          g.lineTo(W / 2 - 4 * u, yy)
          g.fill()
        }
      }
      top = y + 14 * u
      bottom = H - y - 14 * u
      break
    }
    case 'hubs': {
      for (const yy of [H * 0.1, H * 0.17, H * 0.83, H * 0.9]) {
        g.fillStyle = 'rgba(0,0,0,.28)'
        g.fillRect(0, yy + 2.5 * u, W, 2 * u)
        g.fillStyle = 'rgba(255,255,255,.18)'
        g.fillRect(0, yy - 2.5 * u, W, 1.5 * u)
        g.fillStyle = lineFill(yy - 1 * u, yy + 2.5 * u)
        g.fillRect(0, yy, W, 1.2 * u)
      }
      top = H * 0.2
      bottom = H * 0.8
      break
    }
    case 'frame': {
      g.strokeStyle = lineFill(0, H)
      g.lineWidth = 2 * u
      g.strokeRect(6 * u, 6 * u, W - 12 * u, H - 12 * u)
      g.lineWidth = 1 * u
      g.strokeRect(10 * u, 10 * u, W - 20 * u, H - 20 * u)
      top = 18 * u
      bottom = H - 18 * u
      side = 14 * u
      break
    }
    case 'emblem': {
      const rad = W * 0.32
      emblem(g, W / 2, H * 0.05 + rad, rad, s.line, initialOf(work), s.font)
      top = H * 0.05 + rad * 2 + 10 * u
      bottom = H * 0.95
      break
    }
    case 'block': {
      const bh = H * 0.24
      g.fillStyle = s.accent
      g.fillRect(0, H - bh, W, bh)
      g.fillStyle = s.ground === s.accent ? s.ink : s.accent
      g.fillRect(0, H - bh - 6 * u, W, 1.5 * u)
      bottom = H - bh - 12 * u
      break
    }
  }

  const inBlock = s.deco === 'block'
  const markColor = inBlock ? s.onAccent : s.line
  const mk = markAt ? (s.mark === 'none' ? 'circle' : s.mark) : 'none'
  const markH = W * 0.62
  const markY = inBlock ? H - H * 0.12 : bottom - markH / 2
  if (mk !== 'none') {
    g.save()
    g.fillStyle = foil(g, markColor, 0, markY - markH / 2, W, markY + markH / 2)
    g.strokeStyle = g.fillStyle
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (mk === 'circle') {
      const rad = W * 0.2
      g.beginPath()
      g.arc(W / 2, markY, rad, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = inBlock ? s.accent : s.ground
      g.font = fontOf(s.font, rad * 1.2)
      g.fillText(initialOf(work), W / 2, markY + rad * 0.06)
    } else {
      const text = mk === 'abbr' ? abbr(work) : yearOf(work)
      g.font = `700 ${Math.round(W * (mk === 'abbr' ? 0.28 : 0.2))}px "Space Mono", ui-monospace, Menlo, monospace`
      g.fillText(text, W / 2, markY)
      g.fillRect(W * 0.3, markY - W * 0.24, W * 0.4, 1.2 * u)
    }
    g.restore()
    if (!inBlock) bottom -= markH + 6 * u
  }

  const across = W - side * 2
  g.fillStyle = s.ink
  if (isCJK(work.title)) {
    drawVertical(g, W, top, bottom, work.title, s)
  } else {
    let to = bottom
    let sub: string | null = null
    if (s.layout === 'split' && work.language) {
      sub = caseOf(work.language, s.font, s.layout)
      const subPx = Math.min(across * 0.34, 30 * u)
      g.font = fontOf(s.font, subPx)
      const len = Math.min(trackedWidth(g, sub, subPx, 0.12), (bottom - top) * 0.3)
      g.save()
      g.translate(W / 2, bottom - len)
      g.rotate(Math.PI / 2)
      g.textBaseline = 'middle'
      g.fillStyle = s.ink
      g.globalAlpha = 0.85
      fillTracked(g, ellipsize(g, sub, len, subPx, 0.12), 0, 0, subPx, 0.12)
      g.restore()
      g.fillStyle = lineFill(0, bottom)
      g.fillRect(W * 0.25, bottom - len - 10 * u, W * 0.5, 1.5 * u)
      to = bottom - len - 18 * u
    }
    const room = to - top
    const tracking = s.layout === 'tracked' ? 0.22 : 0
    const title = caseOf(work.title, s.font, s.layout)
    const maxPx = across * (s.layout === 'tracked' ? 0.5 : 0.66)
    const minPx = across * 0.36
    let px = maxPx
    g.font = fontOf(s.font, px)
    while (trackedWidth(g, title, px, tracking) * 1 > room && px > minPx) {
      px -= 1
      g.font = fontOf(s.font, px)
    }
    let lines = [title]
    if (trackedWidth(g, title, px, tracking) > room) {
      const two = splitTitle(work.title)
      if (two) {
        lines = two.map((l) => caseOf(l, s.font, s.layout))
        px = across * 0.4
        g.font = fontOf(s.font, px)
        while (Math.max(...lines.map((l) => trackedWidth(g, l, px, tracking))) > room && px > across * 0.27) {
          px -= 1
          g.font = fontOf(s.font, px)
        }
      }
      lines = lines.map((l) => ellipsize(g, l, room, px, tracking))
    }
    const gap = px * s.font.scale * 1.02
    g.save()
    g.translate(W / 2, 0)
    g.rotate(Math.PI / 2)
    g.textBaseline = 'middle'
    g.fillStyle = foil(g, s.ink, top, -W / 2, to, W / 2)
    lines.forEach((l, i) => {
      const y = (i - (lines.length - 1) / 2) * gap + px * 0.04
      const len = trackedWidth(g, l, px, tracking)
      const x = s.layout === 'top' ? top : top + (room - len) / 2
      fillTracked(g, l, x, y, px, tracking)
    })
    g.restore()
  }
  g.fillStyle = round
  g.fillRect(0, 0, W, H)
}

function drawVertical(g: CanvasRenderingContext2D, W: number, top: number, bottom: number, title: string, s: BookStyle) {
  const chars = [...title]
  const room = bottom - top
  const px = Math.max(W * 0.32, Math.min(W * 0.6, room / Math.max(1, chars.length) / 1.08))
  const n = Math.min(chars.length, Math.floor(room / (px * 1.08)))
  const shown = n < chars.length ? [...chars.slice(0, n - 1), '…'] : chars
  g.font = `${s.font.serif ? 600 : 700} ${Math.round(px)}px ${s.font.serif ? SERIF_JP : SANS_JP}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const y0 = s.layout === 'top' ? top + px / 2 : top + (room - shown.length * px * 1.08) / 2 + px / 2
  shown.forEach((ch, i) => {
    const y = y0 + i * px * 1.08
    if (/[ー\-〜~（）()「」『』…]/.test(ch)) {
      g.save()
      g.translate(W / 2, y)
      g.rotate(Math.PI / 2)
      g.fillText(ch, 0, 0)
      g.restore()
    } else g.fillText(ch, W / 2, y)
  })
  g.textAlign = 'left'
}
