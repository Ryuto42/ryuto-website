import type { Work } from '../data/works'
import { hasAlpha } from '../lib/alpha'
import { abbr, caseOf, contrast, ellipsize, emblem, fillTracked, foil, fontOf, GOLD, initialOf, isCJK, mix, splitTitle, trackedWidth, yearOf, type BookStyle } from './bookStyle'

import '@fontsource/zen-old-mincho/400.css'
import '@fontsource/zen-old-mincho/700.css'
import '@fontsource/zen-kaku-gothic-new/400.css'
import '@fontsource/zen-kaku-gothic-new/700.css'

const MINCHO = '"Zen Old Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif'
const GOTHIC = '"Zen Kaku Gothic New", "LINE Seed JP", "Hiragino Sans", system-ui, sans-serif'
const MONO = '"Space Mono", ui-monospace, Menlo, monospace'
export const PAGE_W = 768
export const PAGE_RES = 2

export type Figure = { draw: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void; aspect: number; caption: string; video: HTMLVideoElement | null; transparent: boolean }

export type PageTheme = {
  s: BookStyle
  dark: boolean
  paper: string
  ink: string
  sub: string
  rule: string
  accent: string
  onAccent: string
  head: (text: string, px: number) => string
  body: (px: number, bold?: boolean) => string
  label: (px: number) => string
}

export function pageTheme(s: BookStyle): PageTheme {
  const dark = s.scheme === 'black' || s.scheme === 'deep'
  const paper = dark
    ? mix(s.ground, s.scheme === 'black' ? '#17161b' : '#0f1117', 0.55)
    : s.scheme === 'paper'
      ? '#f4ebd8'
      : s.scheme === 'white'
        ? '#f8f6f1'
        : mix(s.color, '#fbf7ef', 0.88)
  const ink = dark ? '#eee7d8' : mix('#262220', s.color, 0.1)
  let accent = dark ? s.line : s.color
  if (contrast(accent, paper) < 2.4) accent = dark ? mix(accent, '#ffffff', 0.45) : mix(accent, '#000000', 0.45)
  const serif = s.font.serif
  const jp = serif ? MINCHO : GOTHIC
  return {
    s,
    dark,
    paper,
    ink,
    sub: mix(ink, paper, 0.42),
    rule: mix(ink, paper, 0.72),
    accent,
    onAccent: contrast('#ffffff', accent) >= contrast('#1f1d1a', accent) ? '#ffffff' : '#1f1d1a',
    head: (text, px) => (isCJK(text) ? `700 ${Math.round(px * 0.92)}px ${jp}` : fontOf(s.font, px)),
    body: (px, bold) => `${bold ? 700 : 400} ${px}px ${jp}`,
    label: (px) => (s.font.id === 'mono' ? `700 ${px}px ${MONO}` : `700 ${px}px ${GOTHIC}`),
  }
}

export function loadPageFonts(work: Work) {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve()
  const text = [work.title, work.description ?? '', work.summary?.paragraph ?? '', ...(work.summary?.bullets ?? []), '使っている言語記録最近の更新作りはじめ最後のコミット制作回図非公開年月'].join('')
  const faces = ['400 28px "Zen Old Mincho"', '700 28px "Zen Old Mincho"', '400 28px "Zen Kaku Gothic New"', '700 28px "Zen Kaku Gothic New"']
  return Promise.all(faces.map((f) => document.fonts.load(f, text).catch(() => []))).then(() => undefined)
}

let grain: HTMLCanvasElement | null = null
function paperGrain() {
  if (grain) return grain
  grain = document.createElement('canvas')
  grain.width = grain.height = 256
  const g = grain.getContext('2d')!
  const img = g.createImageData(256, 256)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 26
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 18
  }
  g.putImageData(img, 0, 0)
  return grain
}

const margins = (W: number, gutter: 'left' | 'right') => (gutter === 'right' ? { L: 84, R: W - 104 } : { L: 104, R: W - 84 })

export function drawPaper(g: CanvasRenderingContext2D, W: number, H: number, gutter: 'left' | 'right', t: PageTheme) {
  g.fillStyle = t.paper
  g.fillRect(0, 0, W, H)
  g.fillStyle = g.createPattern(paperGrain(), 'repeat')!
  g.fillRect(0, 0, W, H)
  const gx = gutter === 'left' ? 0 : W
  const shade = g.createLinearGradient(gx, 0, gutter === 'left' ? W * 0.22 : W * 0.78, 0)
  const sc = t.dark ? '0,0,0' : '70,50,30'
  shade.addColorStop(0, `rgba(${sc},${t.dark ? 0.5 : 0.3})`)
  shade.addColorStop(0.25, `rgba(${sc},${t.dark ? 0.18 : 0.09})`)
  shade.addColorStop(1, `rgba(${sc},0)`)
  g.fillStyle = shade
  g.fillRect(0, 0, W, H)
  const ox = gutter === 'left' ? W : 0
  const edge = g.createLinearGradient(ox, 0, gutter === 'left' ? W * 0.93 : W * 0.07, 0)
  edge.addColorStop(0, t.dark ? 'rgba(255,255,255,.05)' : 'rgba(120,90,60,.12)')
  edge.addColorStop(1, 'rgba(120,90,60,0)')
  g.fillStyle = edge
  g.fillRect(0, 0, W, H)

  const { s } = t
  const inner = gutter === 'right' ? { x0: 40, x1: W - 58 } : { x0: 58, x1: W - 40 }
  g.save()
  if (s.deco === 'frame' || s.deco === 'double' || s.deco === 'gold') {
    g.strokeStyle = s.deco === 'gold' ? GOLD : t.accent
    g.globalAlpha = s.deco === 'gold' ? 0.9 : 0.7
    g.lineWidth = s.deco === 'double' ? 1.5 : 2
    g.strokeRect(inner.x0, 34, inner.x1 - inner.x0, H - 68)
    if (s.deco !== 'frame') g.strokeRect(inner.x0 + 8, 42, inner.x1 - inner.x0 - 16, H - 84)
    if (s.deco === 'gold') {
      g.fillStyle = GOLD
      for (const [x, y] of [[inner.x0, 34], [inner.x1, 34], [inner.x0, H - 34], [inner.x1, H - 34]])
        g.fillRect(x - 5, y - 5, 10, 10)
    }
  } else if (s.deco === 'bands') {
    g.fillStyle = t.accent
    g.fillRect(0, 0, W, 14)
    g.fillRect(0, H - 14, W, 14)
    g.globalAlpha = 0.5
    g.fillRect(0, 22, W, 4)
    g.fillRect(0, H - 26, W, 4)
  } else if (s.deco === 'hubs') {
    g.strokeStyle = t.accent
    g.globalAlpha = 0.45
    g.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      g.beginPath()
      g.arc(gutter === 'right' ? 54 : W - 54, H - 64 - i * 26, 8, 0, Math.PI * 2)
      g.stroke()
    }
  }
  g.restore()
}

function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const ch of para) {
      if (g.measureText(line + ch).width > width && line) {
        if ('、。，．）」』！？'.includes(ch)) {
          line += ch
          continue
        }
        lines.push(line)
        line = ch.trimStart()
      } else line += ch
    }
    if (line) lines.push(line)
  }
  return lines
}

function runningHead(g: CanvasRenderingContext2D, W: number, text: string, t: PageTheme, gutter: 'left' | 'right') {
  const { L, R } = margins(W, gutter)
  g.fillStyle = t.sub
  g.font = t.label(15)
  const s = text.toUpperCase()
  if (t.s.layout === 'line') {
    const w = trackedWidth(g, s, 15, 0.28)
    const cx = (L + R) / 2
    fillTracked(g, s, cx - w / 2, 70, 15, 0.28)
    g.fillStyle = t.rule
    g.fillRect(L, 64, cx - w / 2 - 18 - L, 1.5)
    g.fillRect(cx + w / 2 + 18, 64, R - (cx + w / 2 + 18), 1.5)
  } else if (t.s.layout === 'tracked') {
    fillTracked(g, ellipsize(g, s, R - L, 15, 0.28), L, 70, 15, 0.28)
    g.fillStyle = t.ink
    g.fillRect(L, 86, R - L, 3)
  } else fillTracked(g, ellipsize(g, s, R - L, 15, 0.2), L, 70, 15, 0.2)
}

function folio(g: CanvasRenderingContext2D, W: number, H: number, n: number, t: PageTheme, gutter: 'left' | 'right') {
  const { L, R } = margins(W, gutter)
  const outer = gutter === 'right' ? L : R
  g.save()
  switch (t.s.layout) {
    case 'line':
      g.fillStyle = t.sub
      g.font = t.body(21)
      g.textAlign = 'center'
      g.fillText(`— ${n} —`, W / 2, H - 50)
      break
    case 'top':
      g.fillStyle = t.accent
      g.fillRect(gutter === 'right' ? outer : outer - 52, H - 92, 52, 40)
      g.fillStyle = t.onAccent
      g.font = t.label(20)
      g.textAlign = 'center'
      g.fillText(String(n), gutter === 'right' ? outer + 26 : outer - 26, H - 65)
      break
    case 'split':
      g.fillStyle = t.accent
      g.fillRect(gutter === 'right' ? outer : outer - 60, H - 78, 60, 3)
      g.fillStyle = t.ink
      g.font = t.label(20)
      g.textAlign = gutter === 'right' ? 'left' : 'right'
      g.fillText(String(n).padStart(2, '0'), outer, H - 50)
      break
    default:
      g.fillStyle = t.sub
      g.font = `700 18px ${MONO}`
      g.textAlign = gutter === 'right' ? 'left' : 'right'
      g.fillText(`P.${String(n).padStart(3, '0')}`, outer, H - 50)
  }
  g.restore()
}

function heading(g: CanvasRenderingContext2D, text: string, no: number, x: number, right: number, y: number, t: PageTheme) {
  g.save()
  switch (t.s.layout) {
    case 'line': {
      g.fillStyle = t.ink
      g.font = t.body(25, true)
      g.textAlign = 'center'
      const cx = (x + right) / 2
      g.fillText(text, cx, y)
      const w = g.measureText(text).width
      g.fillStyle = t.accent
      g.fillRect(cx - w / 2 - 46, y - 9, 30, 1.5)
      g.fillRect(cx + w / 2 + 16, y - 9, 30, 1.5)
      break
    }
    case 'top':
      g.font = t.body(22, true)
      g.fillStyle = t.accent
      g.fillRect(x, y - 26, g.measureText(text).width + 28, 36)
      g.fillStyle = t.onAccent
      g.fillText(text, x + 14, y)
      break
    case 'split':
      g.fillStyle = t.accent
      g.font = t.head(String(no), 30)
      g.fillText(String(no).padStart(2, '0'), x, y)
      g.fillStyle = t.ink
      g.font = t.body(25, true)
      g.fillText(text, x + 52, y)
      break
    default:
      g.fillStyle = t.ink
      g.font = t.body(23, true)
      g.fillText(text, x, y)
      g.fillRect(x, y + 12, right - x, 2)
  }
  g.restore()
}

function bullet(g: CanvasRenderingContext2D, i: number, x: number, y: number, t: PageTheme) {
  g.save()
  g.fillStyle = t.accent
  switch (t.s.layout) {
    case 'line':
      g.font = t.body(22)
      g.fillText('—', x, y)
      break
    case 'top':
      g.fillRect(x + 2, y - 15, 11, 11)
      break
    case 'split':
      g.font = `700 18px ${MONO}`
      g.fillText(String(i + 1).padStart(2, '0'), x - 4, y - 1)
      break
    default:
      g.beginPath()
      g.arc(x + 7, y - 9, 5, 0, Math.PI * 2)
      g.fill()
  }
  g.restore()
}

const jaYm = (iso: string | null | undefined) => (iso ? `${new Date(iso).getFullYear()}年${new Date(iso).getMonth() + 1}月` : null)

const metaOf = (work: Work) =>
  [work.language, work.private ? '非公開' : '公開', work.createdAt ? `作成 ${jaYm(work.createdAt)}` : null, work.pushedAt ? `更新 ${jaYm(work.pushedAt)}` : null].filter(Boolean) as string[]

function title(g: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, px: number, t: PageTheme, align: CanvasTextAlign = 'left', color = t.ink) {
  const s = caseOf(text, t.s.font, t.s.layout)
  let size = px
  g.font = t.head(s, size)
  while (size > 30 && wrap(g, s, width).length > 2) g.font = t.head(s, (size -= 4))
  const lines = wrap(g, s, width).slice(0, 2)
  g.fillStyle = color
  g.textAlign = align
  const ax = align === 'center' ? x + width / 2 : x
  for (const l of lines) {
    g.fillText(l, ax, y)
    y += size * 1.16
  }
  g.textAlign = 'left'
  return y
}

export function drawInfoPage(g: CanvasRenderingContext2D, W: number, H: number, work: Work, t: PageTheme, page: number) {
  drawPaper(g, W, H, 'right', t)
  const { L, R } = margins(W, 'right')
  const { s } = t
  let y = 0
  const meta = metaOf(work)

  if (s.layout === 'top') {
    const bandH = Math.round(H * 0.3)
    g.fillStyle = t.accent
    g.fillRect(0, 0, W, bandH)
    g.fillStyle = t.onAccent
    g.globalAlpha = 0.75
    g.font = t.label(15)
    fillTracked(g, ellipsize(g, work.repo.toUpperCase(), R - L, 15, 0.2), L, 72, 15, 0.2)
    g.globalAlpha = 1
    title(g, work.title, L, bandH - 92, R - L, 62, t, 'left', t.onAccent)
    y = bandH + 56
    g.fillStyle = t.sub
    g.font = t.label(18)
    g.fillText(meta.join('　/　'), L, y)
    y += 58
  } else if (s.layout === 'line') {
    runningHead(g, W, work.repo, t, 'right')
    y = 190
    if (s.deco === 'emblem') {
      emblem(g, (L + R) / 2, 150, 34, t.accent, initialOf(work), s.font)
      y = 250
    }
    y = title(g, work.title, L, y, R - L, 58, t, 'center')
    g.fillStyle = t.accent
    const cx = (L + R) / 2
    g.save()
    g.translate(cx, y + 6)
    g.rotate(Math.PI / 4)
    g.fillRect(-6, -6, 12, 12)
    g.restore()
    g.fillRect(cx - 120, y + 5, 96, 1.5)
    g.fillRect(cx + 24, y + 5, 96, 1.5)
    y += 50
    g.fillStyle = t.sub
    g.font = t.body(20)
    g.textAlign = 'center'
    g.fillText(meta.join('　·　'), cx, y)
    g.textAlign = 'left'
    y += 62
  } else if (s.layout === 'split') {
    g.fillStyle = t.accent
    g.fillRect(0, 0, 22, H)
    runningHead(g, W, work.repo, t, 'right')
    g.font = t.head('No.', 96)
    g.fillStyle = mix(t.accent, t.paper, 0.15)
    g.fillText(abbr(work), L, 214)
    y = title(g, work.title, L, 290, R - L, 54, t)
    g.fillStyle = t.sub
    g.font = t.label(18)
    g.fillText(meta.join('　/　'), L, y + 4)
    y += 70
  } else {
    runningHead(g, W, work.repo, t, 'right')
    const cols = [
      ['LANGUAGE', work.language ?? '—'],
      ['STATUS', work.private ? 'PRIVATE' : 'PUBLIC'],
      ['YEAR', yearOf(work) || '—'],
    ]
    const cw = (R - L) / 3
    cols.forEach(([k, v], i) => {
      g.fillStyle = t.sub
      g.font = t.label(13)
      fillTracked(g, k, L + i * cw, 124, 13, 0.24)
      g.fillStyle = t.ink
      g.font = t.label(19)
      g.fillText(ellipsize(g, v, cw - 16, 19, 0), L + i * cw, 152)
      if (i) {
        g.fillStyle = t.rule
        g.fillRect(L + i * cw - 12, 108, 1.5, 54)
      }
    })
    g.fillStyle = t.rule
    g.fillRect(L, 176, R - L, 1.5)
    y = title(g, work.title, L, 262, R - L, 60, t)
    if (s.deco === 'block') {
      g.fillStyle = t.accent
      g.fillRect(L, y - 18, 120, 10)
    }
    y += 44
  }

  g.fillStyle = t.ink
  g.font = t.body(27)
  const body = work.description ?? work.summary?.paragraph ?? ''
  const room = H - 160
  const lh = 46
  for (const l of wrap(g, body, R - L)) {
    if (y > room - 140) break
    g.fillText(l, L, y)
    y += lh
  }
  const bullets = work.summary?.bullets ?? []
  if (bullets.length && y < room - 120) {
    y += 18
    g.font = t.body(24)
    bullets.forEach((b, i) => {
      const lines = wrap(g, b, R - L - 40)
      if (y + lines.length * 38 > room) return
      bullet(g, i, L, y, t)
      g.fillStyle = t.ink
      g.font = t.body(24)
      lines.forEach((l, j) => g.fillText(l, L + 40, y + j * 38))
      y += lines.length * 38 + 10
    })
  }
  const tags = [...work.tags, ...work.topics].slice(0, 5)
  if (tags.length) {
    g.font = t.label(17)
    let x = L
    for (const tag of tags) {
      const label = s.layout === 'tracked' || s.layout === 'split' ? tag.toUpperCase() : `#${tag}`
      const w = g.measureText(label).width + 26
      if (x + w > R) break
      g.strokeStyle = t.rule
      g.lineWidth = 1.5
      g.beginPath()
      g.roundRect(x, H - 140, w, 34, s.layout === 'tracked' ? 0 : 17)
      g.stroke()
      g.fillStyle = t.sub
      g.fillText(label, x + 13, H - 117)
      x += w + 10
    }
  }
  folio(g, W, H, page, t, 'right')
}

const FIG_R = 14

function figRect(W: number, H: number, fig: Figure, t: PageTheme) {
  const { L, R } = margins(W, 'left')
  const maxW = R - L
  const maxH = H * 0.5
  let fw = maxW
  let fh = fw / fig.aspect
  if (fh > maxH) {
    fh = maxH
    fw = fh * fig.aspect
  }
  const top = t.s.layout === 'tracked' ? 130 : t.s.layout === 'top' ? 100 : 120
  return { x: L + (maxW - fw) / 2, y: top, w: fw, h: fh }
}

function drawFigure(g: CanvasRenderingContext2D, W: number, H: number, fig: Figure, alpha: number, index: number, count: number, t: PageTheme) {
  if (alpha <= 0.001) return
  const { x, y, w, h } = figRect(W, H, fig, t)
  const r = t.s.layout === 'tracked' ? 0 : t.s.layout === 'line' ? 4 : FIG_R
  g.save()
  g.globalAlpha = alpha
  if (fig.transparent) {
    fig.draw(g, x, y, w, h)
  } else {
    if (t.s.layout === 'top') {
      g.fillStyle = t.accent
      g.fillRect(x - 10, y - 10, w + 20, h + 20)
    } else {
      g.fillStyle = t.dark ? 'rgba(0,0,0,.45)' : 'rgba(60,40,20,.18)'
      g.beginPath()
      g.roundRect(x + 5, y + 7, w, h, r)
      g.fill()
    }
    g.save()
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    g.clip()
    g.fillStyle = t.dark ? '#22222a' : '#ece3d2'
    g.fillRect(x, y, w, h)
    g.imageSmoothingQuality = 'high'
    fig.draw(g, x, y, w, h)
    if (!t.dark) {
      g.globalCompositeOperation = 'multiply'
      g.fillStyle = mix(t.paper, '#ffffff', 0.45)
      g.globalAlpha = alpha * 0.5
      g.fillRect(x, y, w, h)
    }
    g.restore()
    if (t.s.layout === 'line') {
      g.strokeStyle = t.rule
      g.lineWidth = 1.5
      g.strokeRect(x - 12, y - 12, w + 24, h + 24)
    }
  }
  const capY = y + h + (t.s.layout === 'top' ? 60 : 50)
  const { L } = margins(W, 'left')
  if (t.s.layout === 'tracked' || t.s.layout === 'split') {
    g.fillStyle = t.accent
    g.font = `700 17px ${MONO}`
    g.fillText(`FIG.${String(index + 1).padStart(2, '0')}${count > 1 ? `/${String(count).padStart(2, '0')}` : ''}`, L, capY)
    g.fillStyle = t.sub
    g.font = t.body(20)
    g.fillText(ellipsize(g, fig.caption, W - L - 84 - 150, 20, 0), L + 150, capY)
  } else {
    g.fillStyle = t.sub
    g.font = t.body(20)
    g.textAlign = t.s.layout === 'line' ? 'center' : 'left'
    g.fillText(`図 ${index + 1}${count > 1 ? ` / ${count}` : ''}　${fig.caption}`, t.s.layout === 'line' ? W / 2 : L, capY)
    g.textAlign = 'left'
  }
  g.restore()
}

export function drawFigurePage(g: CanvasRenderingContext2D, W: number, H: number, work: Work, t: PageTheme, fig: Figure, prev: Figure | null, fade: number, index: number, count: number, page: number) {
  drawPaper(g, W, H, 'left', t)
  if (t.s.layout === 'tracked') runningHead(g, W, work.title, t, 'left')
  const k = fade * fade * (3 - 2 * fade)
  if (prev && k < 1) drawFigure(g, W, H, prev, 1 - k, (index - 1 + count) % count, count, t)
  drawFigure(g, W, H, fig, prev ? k : 1, index, count, t)
  const text = work.url ? work.url.replace(/^https?:\/\//, '') : ''
  if (text) {
    g.font = t.label(17)
    g.fillStyle = t.sub
    g.fillText(text, margins(W, 'left').L, H - 118)
  }
  folio(g, W, H, page, t, 'left')
}

const ym = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${d.getFullYear()}年${d.getMonth() + 1}月`
}

export function drawNotesPage(g: CanvasRenderingContext2D, W: number, H: number, work: Work, t: PageTheme, page: number) {
  drawPaper(g, W, H, 'left', t)
  const { L, R } = margins(W, 'left')
  const bottom = H - 150
  let y = 140
  let no = 1

  const langs = (work.languages ?? []).slice(0, 5)
  if (langs.length) {
    heading(g, '使っている言語', no++, L, R, y, t)
    y += 40
    let x = L
    for (const l of langs) {
      const w = ((R - L) * l.share) / 100
      g.fillStyle = l.color ?? '#8b949e'
      if (t.s.layout === 'tracked') g.fillRect(x, y, Math.max(2, w - 2), 18)
      else {
        g.beginPath()
        g.roundRect(x, y, Math.max(4, w - 3), 14, 7)
        g.fill()
      }
      x += w
    }
    y += 56
    g.font = t.body(22)
    for (const l of langs) {
      g.fillStyle = l.color ?? '#8b949e'
      g.beginPath()
      g.arc(L + 8, y - 8, 7, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = t.ink
      g.fillText(l.name, L + 26, y)
      g.fillStyle = t.sub
      g.textAlign = 'right'
      g.fillText(`${l.share}%`, R, y)
      g.textAlign = 'left'
      y += 36
    }
    y += 34
  }

  heading(g, '記録', no++, L, R, y, t)
  y += 50
  const rows: [string, string][] = [
    ['作りはじめ', ym(work.createdAt)],
    ['最後の更新', ym(work.pushedAt)],
    ['コミット', work.commitCount != null ? `${work.commitCount} 回` : '—'],
  ]
  if (work.contributors?.length) rows.push(['制作', work.contributors.map((c) => c.login ?? c.name).slice(0, 3).join('、')])
  for (const [k, v] of rows) {
    g.fillStyle = t.sub
    g.font = t.body(21)
    g.fillText(k, L, y)
    g.fillStyle = t.ink
    g.font = t.body(23)
    g.fillText(v, L + 170, y)
    g.fillStyle = t.rule
    g.fillRect(L, y + 14, R - L, 1)
    y += 44
  }
  y += 30

  const commits = work.commits ?? []
  if (commits.length && y < bottom - 120) {
    heading(g, '最近の更新', no++, L, R, y, t)
    y += 50
    commits.forEach((c, i) => {
      g.font = t.body(22)
      const lines = wrap(g, c.message, R - L - 40).slice(0, 2)
      if (y + lines.length * 34 + 30 > bottom) return
      bullet(g, i, L, y, t)
      g.fillStyle = t.ink
      g.font = t.body(22)
      lines.forEach((l, j) => g.fillText(l, L + 40, y + j * 34))
      y += lines.length * 34
      g.fillStyle = t.sub
      g.font = t.label(15)
      g.fillText(ym(c.date), L + 40, y)
      y += 40
    })
  }

  const text = work.url ? work.url.replace(/^https?:\/\//, '') : ''
  if (text) {
    g.font = t.label(17)
    g.fillStyle = t.sub
    g.fillText(text, L, H - 118)
  }
  folio(g, W, H, page, t, 'left')
}

export function mediaFigures(work: Work, onReady: () => void): Figure[] {
  return (work.media ?? []).map((m) => {
    const isVideo = m.type === 'video' || /\.(webm|mp4|mov)$/i.test(m.src)
    const caption = m.alt ?? work.title
    if (isVideo) {
      const v = document.createElement('video')
      v.src = m.src
      v.muted = true
      v.playsInline = true
      v.loop = (work.media?.length ?? 0) < 2
      v.preload = 'metadata'
      const fig: Figure = { aspect: 16 / 9, caption, video: v, transparent: false, draw: (g, x, y, w, h) => v.readyState >= 2 && g.drawImage(v, x, y, w, h) }
      v.addEventListener('loadedmetadata', () => {
        fig.aspect = v.videoWidth / v.videoHeight || fig.aspect
        onReady()
      })
      return fig
    }
    const img = new Image()
    img.decoding = 'async'
    img.src = m.src
    const fig: Figure = { aspect: 16 / 10, caption, video: null, transparent: false, draw: (g, x, y, w, h) => img.complete && img.naturalWidth > 0 && g.drawImage(img, x, y, w, h) }
    img.onload = () => {
      fig.aspect = img.naturalWidth / img.naturalHeight || fig.aspect
      fig.transparent = hasAlpha(img)
      onReady()
    }
    return fig
  })
}

export function drawCover(g: CanvasRenderingContext2D, W: number, H: number, work: Work, s: BookStyle) {
  g.fillStyle = s.ground
  g.fillRect(0, 0, W, H)
  g.fillStyle = g.createPattern(paperGrain(), 'repeat')!
  g.globalAlpha = s.scheme === 'black' || s.scheme === 'deep' ? 0.5 : 1
  g.fillRect(0, 0, W, H)
  g.globalAlpha = 1
  const lineFill = (y0: number, y1: number) => foil(g, s.line, 0, y0, W, y1)
  const M = 56
  let top = H * 0.12
  let bottom = H * 0.88
  let langOn = s.ink
  let langY = H - 96

  switch (s.deco) {
    case 'bands': {
      const b = H * 0.07
      g.fillStyle = s.accent
      g.fillRect(0, H * 0.05, W, b)
      g.fillRect(0, H * 0.95 - b, W, b)
      g.fillStyle = s.ground === s.accent ? s.ink : s.accent
      g.fillRect(0, H * 0.05 + b + 10, W, 4)
      g.fillRect(0, H * 0.95 - b - 14, W, 4)
      top = H * 0.05 + b + 40
      bottom = H * 0.95 - b - 40
      langY = bottom - 10
      break
    }
    case 'double':
    case 'gold': {
      g.strokeStyle = lineFill(0, H)
      g.lineWidth = s.deco === 'gold' ? 4 : 3
      g.strokeRect(M - 12, M - 12, W - 2 * M + 24, H - 2 * M + 24)
      g.lineWidth = 1.5
      g.strokeRect(M, M, W - 2 * M, H - 2 * M)
      if (s.deco === 'gold') {
        g.fillStyle = lineFill(0, H)
        for (const [x, y] of [[M, M], [W - M, M], [M, H - M], [W - M, H - M]]) {
          g.beginPath()
          g.moveTo(x, y - 16)
          g.lineTo(x + 16, y)
          g.lineTo(x, y + 16)
          g.lineTo(x - 16, y)
          g.fill()
        }
      }
      break
    }
    case 'hubs': {
      for (const yy of [H * 0.08, H * 0.12, H * 0.88, H * 0.92]) {
        g.fillStyle = 'rgba(0,0,0,.22)'
        g.fillRect(0, yy + 5, W, 4)
        g.fillStyle = 'rgba(255,255,255,.16)'
        g.fillRect(0, yy - 5, W, 3)
        g.fillStyle = lineFill(yy - 2, yy + 5)
        g.fillRect(0, yy, W, 3)
      }
      top = H * 0.18
      bottom = H * 0.82
      langY = bottom
      break
    }
    case 'frame': {
      g.strokeStyle = lineFill(0, H)
      g.lineWidth = 7
      g.strokeRect(M, M, W - 2 * M, H - 2 * M)
      break
    }
    case 'emblem': {
      emblem(g, W / 2, H * 0.64, W * 0.12, s.line, initialOf(work), s.font)
      bottom = H * 0.52
      break
    }
    case 'block': {
      const bh = H * 0.3
      g.fillStyle = s.accent
      g.fillRect(0, H - bh, W, bh)
      g.fillStyle = s.ground === s.accent ? s.ink : s.accent
      g.fillRect(0, H - bh - 14, W, 4)
      bottom = H - bh - 40
      langOn = s.onAccent
      langY = H - bh / 2 + 10
      break
    }
  }

  const tracking = s.layout === 'tracked' ? 0.2 : 0
  const title = caseOf(work.title, s.font, s.layout)
  const left = s.layout === 'top'
  const textW = W - 2 * (M + 48)
  let px = s.layout === 'tracked' ? 68 : 96
  const fit = () => {
    g.font = isCJK(title) ? `700 ${px}px ${s.font.serif ? '"Hiragino Mincho ProN", "Yu Mincho", serif' : '"LINE Seed JP", system-ui, sans-serif'}` : fontOf(s.font, px)
    if (tracking || trackedWidth(g, title, px, 0) <= textW) return [title]
    if (isCJK(title) || title.includes(' ')) return wrap(g, title, textW)
    const two = splitTitle(work.title)
    return two ? two.map((l) => caseOf(l, s.font, s.layout)) : [title]
  }
  let lines = fit()
  while ((lines.length > 3 || Math.max(...lines.map((l) => trackedWidth(g, l, px, tracking))) > textW) && px > 40) {
    px -= 2
    lines = fit()
  }
  if (lines.length > 3) lines = [lines[0], lines[1], lines[2].trimEnd() + '…']
  lines = lines.map((l) => ellipsize(g, l.trim(), textW, px, tracking))
  const lh = px * s.font.scale * 1.12
  const area = bottom - top
  const y0 = left ? top + px * s.font.scale * 0.9 : s.layout === 'split' ? top + area * 0.36 - ((lines.length - 1) * lh) / 2 : top + area * 0.46 - ((lines.length - 1) * lh) / 2
  g.fillStyle = foil(g, s.ink, 0, y0 - px, W, y0 + lines.length * lh)
  g.textBaseline = 'alphabetic'
  lines.forEach((l, i) => {
    const w = trackedWidth(g, l, px, tracking)
    fillTracked(g, l, left ? M + 48 : (W - w) / 2, y0 + i * lh, px, tracking)
  })
  const after = y0 + (lines.length - 1) * lh
  g.fillStyle = lineFill(0, H)
  if (s.layout === 'tracked') {
    g.fillRect(W / 2 - 90, y0 - px * 1.25, 180, 2)
    g.fillRect(W / 2 - 90, after + px * 0.55, 180, 2)
  } else if (left) g.fillRect(M + 48, after + px * 0.5, 90, 5)

  g.textAlign = 'center'
  const sub = work.language ? caseOf(work.language, s.font, 'tracked') : ''
  if (s.layout === 'split' && sub) {
    g.fillStyle = lineFill(0, H)
    g.fillRect(W / 2 - 40, top + area * 0.68, 80, 3)
    g.fillStyle = s.ink
    g.font = fontOf(s.font, 38)
    g.textAlign = 'left'
    const w = trackedWidth(g, sub, 38, 0.15)
    fillTracked(g, sub, (W - w) / 2, top + area * 0.68 + 70, 38, 0.15)
  } else if (sub) {
    g.fillStyle = langOn
    g.globalAlpha = 0.88
    g.font = `700 24px "Space Mono", ui-monospace, Menlo, monospace`
    g.textAlign = 'left'
    const w = trackedWidth(g, sub, 24, 0.18)
    fillTracked(g, sub, left ? M + 48 : (W - w) / 2, langY - (s.mark !== 'none' && s.deco !== 'block' && s.deco !== 'emblem' ? 70 : 0), 24, 0.18)
    g.globalAlpha = 1
  }
  if (s.mark !== 'none' && s.deco !== 'emblem') {
    const my = s.deco === 'block' ? langY - 74 : langY - 10
    const mx = left ? M + 48 + 24 : W / 2
    const markColor = s.deco === 'block' ? s.onAccent : s.line
    g.fillStyle = foil(g, markColor, mx - 30, my - 30, mx + 30, my + 30)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (s.mark === 'circle') {
      g.beginPath()
      g.arc(mx, my, 24, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = s.deco === 'block' ? s.accent : s.ground
      g.font = fontOf(s.font, 28)
      g.fillText(initialOf(work), mx, my + 2)
    } else {
      g.font = `700 26px "Space Mono", ui-monospace, Menlo, monospace`
      g.fillText(s.mark === 'abbr' ? abbr(work) : yearOf(work), mx, my)
    }
  }
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
}
