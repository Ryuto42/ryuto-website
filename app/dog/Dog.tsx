import type { CSSProperties } from 'react'

export type DogPose =
  | 'stand'
  | 'walk'
  | 'run'
  | 'sniff'
  | 'bark'
  | 'crouch'
  | 'jump'
  | 'surprised'
  | 'sleep'

type Props = {
  pose?: DogPose
  facing?: 'left' | 'right'
  size?: number | string
  line?: boolean
  className?: string
  style?: CSSProperties
}

type Pt = [number, number]
type Part = { d: string; fill?: string }

const L = 'var(--dog-line)'
const F = 'var(--dog-fur)'
const SH = 'var(--dog-shade)'
const TOP = 'var(--dog-snout)'
const SW = 2.2
const NOSE: CSSProperties = { fill: 'color-mix(in srgb, var(--dog-line) 62%, var(--dog-pink))' }

const r1 = (n: number) => Math.round(n * 10) / 10

function fluff(pts: Pt[], k = 0.3): string {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]
    const mx = (a[0] + b[0]) / 2
    const my = (a[1] + b[1]) / 2
    let nx = b[1] - a[1]
    let ny = a[0] - b[0]
    if (nx * (mx - cx) + ny * (my - cy) < 0) {
      nx = -nx
      ny = -ny
    }
    d += `Q${r1(mx + nx * k)} ${r1(my + ny * k)} ${r1(b[0])} ${r1(b[1])}`
  })
  return d + 'Z'
}

function puff(cx: number, cy: number, rx: number, ry: number, n: number, k?: number, rot = 0): string {
  const pts: Pt[] = []
  for (let i = 0; i < n; i++) {
    const t = rot + (i / n) * Math.PI * 2
    pts.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry])
  }
  return fluff(pts, k)
}

function Blob({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((p, i) => (
        <path key={`o${i}`} d={p.d} fill={L} stroke={L} strokeWidth={SW * 2} strokeLinejoin="round" />
      ))}
      {parts.map((p, i) => (
        <path key={`f${i}`} d={p.d} fill={p.fill ?? F} />
      ))}
    </>
  )
}

function Limb({ d, far = false }: { d: string; far?: boolean }) {
  return (
    <>
      <path d={d} stroke={L} strokeWidth={13.4} strokeLinecap="round" fill="none" />
      <path d={d} stroke={far ? SH : F} strokeWidth={9} strokeLinecap="round" fill="none" />
    </>
  )
}

function Leg({ x, cls, far }: { x: number; cls: string; far?: boolean }) {
  return (
    <g className={`leg ${cls}`} style={{ transformOrigin: `${x}px 66px` }}>
      <path d={`M${x} 66 L${x} 83`} stroke={L} strokeWidth={13.4} strokeLinecap="round" />
      <ellipse cx={x + 1.5} cy={86.5} rx={6.6} ry={5} fill={far ? SH : F} stroke={L} strokeWidth={SW} />
      <path d={`M${x} 66 L${x} 83`} stroke={far ? SH : F} strokeWidth={9} strokeLinecap="round" />
    </g>
  )
}

const BODY = puff(66, 61, 27, 14.5, 15, 0.32)
const TAIL = puff(33, 41, 7.5, 7.5, 8, 0.34)
const HEAD = puff(105, 37, 22, 21, 15, 0.28, 0.2)
const KNOT = puff(102, 19, 12.5, 9, 9, 0.32)
const KNOT_HI = puff(103, 20, 8, 5.5, 7, 0.3)
const MUZZLE = puff(124, 44, 9, 7, 8, 0.26)
const EAR = fluff(
  [
    [89, 25],
    [96, 30],
    [97, 40],
    [98, 50],
    [98, 58],
    [94, 64],
    [88, 61],
    [82, 64],
    [80, 56],
    [82, 45],
    [84, 34],
  ],
  0.3,
)
const EAR_FAR = puff(81, 45, 7, 13, 8, 0.3, 0.4)
const CHEST = puff(99, 57, 10, 9.5, 8, 0.3)

const S_BODY = puff(64, 74, 34, 18, 17, 0.3)
const S_FOOT = puff(60, 88.5, 7.5, 4, 7, 0.26)
const S_TAIL = puff(27, 63, 7, 7, 8, 0.34)
const S_PAW = puff(116, 88, 9.5, 4.6, 8, 0.26)
const S_HEAD = puff(106, 69, 20, 18.5, 14, 0.28, 0.2)
const S_KNOT = puff(101, 53, 11.5, 8.5, 9, 0.32)
const S_KNOT_HI = puff(102, 54, 7.5, 5, 7, 0.3)
const S_MUZZLE = puff(122.5, 74.5, 8.5, 6.5, 8, 0.26)
const S_EAR = fluff(
  [
    [93, 58],
    [99, 63],
    [100, 71],
    [100, 78],
    [96, 83],
    [91, 81],
    [86, 83],
    [83, 76],
    [86, 66],
  ],
  0.3,
)

export function Dog({ pose = 'stand', facing = 'right', size = 120, line = false, className = '', style }: Props) {
  const s: CSSProperties = { width: size, ...style, scale: facing === 'left' ? '-1 1' : undefined }
  const cls = `dog ${line ? 'dog-line' : ''} ${className}`

  if (pose === 'sleep') {
    return (
      <svg viewBox="0 0 140 100" className={cls} data-pose="sleep" style={s} aria-hidden>
        <ellipse cx="72" cy="93" rx="52" ry="3.6" fill="rgb(0 0 0 / .1)" />
        <g className="breath">
          <Blob parts={[{ d: S_TAIL }, { d: S_BODY }]} />
          <path d="M36 87 C 28 74, 40 61, 56 66" stroke={L} strokeWidth={2} strokeLinecap="round" fill="none" opacity=".55" />
          <Blob parts={[{ d: S_FOOT }]} />
          <Blob parts={[{ d: S_PAW }]} />
          <Blob parts={[{ d: S_KNOT }, { d: S_HEAD }, { d: S_MUZZLE }, { d: S_KNOT_HI, fill: TOP }]} />
          <ellipse cx="130.2" cy="72.6" rx="2.6" ry="2.1" style={NOSE} />
          <path d="M124 78.6 q1.3 1.6 2.6 0 q1.3 1.6 2.6 0" stroke={L} strokeWidth={1.3} strokeLinecap="round" fill="none" />
          <path d="M111 67.5 q3.6 3.4 7.2 0" stroke={L} strokeWidth={2} strokeLinecap="round" fill="none" />
          <circle cx="114" cy="75" r="3" fill="var(--dog-pink)" opacity=".4" />
          <path d="M88 77 Q93 88 104 88" stroke={L} strokeWidth={8} strokeLinecap="round" fill="none" />
          <path d="M88 77 Q93 88 104 88" stroke="var(--dog-accent)" strokeWidth={4} strokeLinecap="round" fill="none" />
          <Blob parts={[{ d: S_EAR, fill: SH }]} />
        </g>
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 140 100" className={cls} data-pose={pose} style={s} aria-hidden>
      <ellipse cx="72" cy="93" rx="36" ry="3.6" fill="rgb(0 0 0 / .1)" />
      <g className="bob" style={{ transformOrigin: '70px 90px' }}>
        <Leg x={52} cls="leg-b leg-back" far />
        <Leg x={88} cls="leg-a leg-front" far />
        <Leg x={45} cls="leg-a leg-back" />
        <Leg x={95} cls="leg-b leg-front" />
        <g className="tail" style={{ transformOrigin: '41px 52px' }}>
          <Limb d="M42 52 C 38 50, 36 48, 35 45" />
          <Blob parts={[{ d: TAIL }]} />
        </g>
        <Blob parts={[{ d: BODY }, { d: CHEST }]} />
        <path d="M92 57 Q101 67 112 60" stroke={L} strokeWidth={8} strokeLinecap="round" fill="none" />
        <path d="M92 57 Q101 67 112 60" stroke="var(--dog-accent)" strokeWidth={4} strokeLinecap="round" fill="none" />
        <g className="head" style={{ transformOrigin: '98px 52px' }}>
          <g className="ear">
            <Blob parts={[{ d: EAR_FAR, fill: SH }]} />
          </g>
          <Blob parts={[{ d: KNOT }, { d: HEAD }, { d: MUZZLE }, { d: KNOT_HI, fill: TOP }]} />
          <ellipse cx="132.4" cy="41.4" rx="2.8" ry="2.3" style={NOSE} />
          <g className="eye" style={{ transformOrigin: '115px 33px' }}>
            <circle cx="115" cy="33" r="3.3" fill={L} />
            <circle cx="116.1" cy="31.9" r="1.1" fill="#fff" />
          </g>
          <g className="eye-big">
            <circle cx="115" cy="32" r="4.8" fill="#fff" stroke={L} strokeWidth={2} />
            <circle cx="116" cy="32" r="2.1" fill={L} />
          </g>
          <circle cx="113" cy="43" r="3.3" fill="var(--dog-pink)" opacity=".4" />
          <path className="mouth-closed" d="M126 48.2 q1.3 1.6 2.6 0 q1.3 1.6 2.6 0" stroke={L} strokeWidth={1.4} strokeLinecap="round" fill="none" />
          <path className="mouth-open" d="M123.5 47.5 q5 9 10 0 z" fill="#d9605a" stroke={L} strokeWidth={1.8} strokeLinejoin="round" />
          <path className="sweat" d="M86 12 q-3 5 0 7 q3 -2 0 -7z" fill="#9fdcf7" stroke={L} strokeWidth={1.4} />
          <g className="ear">
            <Blob parts={[{ d: EAR, fill: SH }]} />
          </g>
        </g>
      </g>
    </svg>
  )
}
