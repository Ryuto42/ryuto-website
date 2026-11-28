import { useEffect, useId, useRef } from 'react'

export type Ribbon = { y: number; amp: number; k: number; speed: number; phase: number; thick: number; tilt: number }

export const CARD_W = 550
export const CARD_H = 910

export type Geom = { cx: number; cy: number; s: number }
export type Frame = { x: number; y: number; w: number; h: number }

const TONE = {
  light: { fill: ['#92d3f1', '#5fbbe9', '#bfe6f7'], fillAlpha: [0.1, 0.62, 0.34], top: 'rgba(255,255,255,0.95)', bottom: 'rgba(37,133,189,0.55)', blend: 'multiply' },
  dark: { fill: ['#5fbbe9', '#92d3f1', '#3aa3dc'], fillAlpha: [0.1, 0.24, 0.12], top: 'rgba(191,230,247,0.85)', bottom: 'rgba(95,187,233,0.45)', blend: 'screen' },
} as const

const T0 = typeof performance === 'undefined' ? 0 : performance.now()
const STEP = 18

function center(r: Ribbon, x: number, t: number) {
  return r.y + r.tilt * x + r.amp * Math.sin(r.k * x + r.speed * t + r.phase) + r.amp * 0.35 * Math.sin(r.k * 2.3 * x - r.speed * 0.7 * t + r.phase * 1.7)
}

function thickness(r: Ribbon, x: number, t: number) {
  return r.thick * (0.5 + 0.5 * Math.sin(r.k * 0.8 * x + r.speed * 0.5 * t + r.phase * 0.6))
}

function curve(p: number[][], move = true) {
  let d = `${move ? 'M' : 'L'}${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2
    const my = (p[i][1] + p[i + 1][1]) / 2
    d += `Q${p[i][0].toFixed(1)},${p[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`
  }
  const last = p[p.length - 1]
  return d + `L${last[0].toFixed(1)},${last[1].toFixed(1)}`
}

export function Waves({ ribbons, tone, frame, geom, className }: { ribbons: Ribbon[]; tone: keyof typeof TONE; frame: () => Frame; geom: () => Geom; className?: string }) {
  const id = useId().replace(/:/g, '')
  const svg = useRef<SVGSVGElement>(null)
  const paths = useRef<(SVGPathElement | null)[]>([])
  const c = TONE[tone]

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let box = ''
    const draw = (now: number) => {
      const t = still ? 0 : (now - T0) / 1000
      const f = frame()
      const g = geom()
      const vb = `0 0 ${f.w.toFixed(1)} ${f.h.toFixed(1)}`
      if (vb !== box && svg.current) {
        svg.current.setAttribute('viewBox', vb)
        box = vb
      }
      ribbons.forEach((r, i) => {
        const top: number[][] = []
        const bottom: number[][] = []
        for (let x = f.x - STEP * 2; x <= f.x + f.w + STEP * 2; x += STEP) {
          const u = (x - g.cx) / g.s
          const y = g.cy + center(r, u, t) * g.s
          const th = (thickness(r, u, t) * g.s) / 2
          top.push([x - f.x, y - th - f.y])
          bottom.push([x - f.x, y + th - f.y])
        }
        paths.current[i * 3]?.setAttribute('d', curve(top) + curve(bottom.reverse(), false) + 'Z')
        paths.current[i * 3 + 1]?.setAttribute('d', curve(top))
        paths.current[i * 3 + 2]?.setAttribute('d', curve(bottom.reverse()))
      })
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [ribbons, frame, geom])

  return (
    <svg ref={svg} preserveAspectRatio="none" aria-hidden className={className} style={{ mixBlendMode: c.blend }}>
      <defs>
        <linearGradient id={`${id}-f`} x1="0" x2="1" y1="0" y2="0">
          {c.fill.map((col, i) => (
            <stop key={i} offset={`${[0, 55, 100][i]}%`} stopColor={col} stopOpacity={c.fillAlpha[i]} />
          ))}
        </linearGradient>
      </defs>
      {ribbons.map((_, i) => (
        <g key={i}>
          <path ref={(el) => void (paths.current[i * 3] = el)} fill={`url(#${id}-f)`} />
          <path ref={(el) => void (paths.current[i * 3 + 1] = el)} fill="none" stroke={c.top} strokeWidth={1.3} />
          <path ref={(el) => void (paths.current[i * 3 + 2] = el)} fill="none" stroke={c.bottom} strokeWidth={0.9} />
        </g>
      ))}
    </svg>
  )
}
