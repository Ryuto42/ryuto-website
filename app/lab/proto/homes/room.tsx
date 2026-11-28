import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Dog, type DogPose } from '../../../dog/Dog'
import { greeting, lum, mix, skyAt } from '../../../lib/sky'
import { useCircleNav, PageLayer } from '../nav'
import type { SceneProps } from '../home'
import { NoseBubble, Pop, useCenterIn, useIntro } from '../patterns/kit'
import './room.css'

const TX = 36
const TY = 18
const OX = 400
const OY = 196
const WALL = 186
const VB = { x: 0, y: -8, w: 800, h: 584 }

const X = (u: number, v: number) => OX + (u - v) * TX
const Y = (u: number, v: number, z = 0) => OY + (u + v) * TY - z
const P = (u: number, v: number, z = 0) => `${X(u, v)},${Y(u, v, z)}`
const poly = (...p: string[]) => p.join(' ')
const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n))

const planeU = (u: number, v0: number, v1: number, z0: number, z1: number) =>
  poly(P(u, v0, z0), P(u, v1, z0), P(u, v1, z1), P(u, v0, z1))
const planeV = (v: number, u0: number, u1: number, z0: number, z1: number) =>
  poly(P(u0, v, z0), P(u1, v, z0), P(u1, v, z1), P(u0, v, z1))

type Cols = { top: string; front: string; side: string }

function Box({ u, v, w, d, h, z = 0, c }: { u: number; v: number; w: number; d: number; h: number; z?: number; c: Cols }) {
  const u1 = u + w
  const v1 = v + d
  const t = z + h
  return (
    <>
      <polygon points={poly(P(u, v, t), P(u1, v, t), P(u1, v1, t), P(u, v1, t))} fill={c.top} />
      <polygon points={poly(P(u, v1, z), P(u1, v1, z), P(u1, v1, t), P(u, v1, t))} fill={c.front} />
      <polygon points={poly(P(u1, v, z), P(u1, v1, z), P(u1, v1, t), P(u1, v, t))} fill={c.side} />
    </>
  )
}

const BOOK_COLORS = ['#4f9fd0', '#e7b64f', '#8cbf9a', '#d9806a', '#2f6f9f', '#f1e6cf', '#7fb7d9', '#c9d37a']
const SHELF_ROWS = [8, 46, 84, 122]
const BOOKS = SHELF_ROWS.flatMap((z0, r) => {
  const out: { v: number; w: number; z: number; h: number; c: string }[] = []
  let v = 6.85
  for (let i = 0; ; i++) {
    const w = 0.16 + ((i * 7 + r * 3) % 4) * 0.04
    if (v + w > 9.4) break
    out.push({ v, w, z: z0, h: 22 + ((i * 5 + r * 2) % 5) * 3, c: BOOK_COLORS[(i * 3 + r) % BOOK_COLORS.length] })
    v += w + 0.012
  }
  return out
})

const STARS = Array.from({ length: 12 }, (_, i) => ({
  x: 200 + ((i * 37) % 128),
  y: 70 + ((i * 53) % 100),
  r: 1 + (i % 3) * 0.5,
  d: (i % 5) * 0.6,
}))

const GOTO = {
  shelf: { u: 2.3, v: 8.1, tu: 0.7, tv: 8.1 },
  frame: { u: 2.4, v: 1.7, tu: 2.4, tv: 0 },
  desk: { u: 7.3, v: 3.0, tu: 7.3, tv: 1 },
} as const
type Key = keyof typeof GOTO

const BED = { u: 8.3, v: 7.6 }
const LABEL: Record<Key, { text: string; x: number; y: number }> = {
  shelf: { text: 'Works', x: X(0.7, 8.1), y: Y(0.7, 8.1, 176) },
  frame: { text: 'Profile', x: X(2.4, 0), y: Y(2.4, 0, 184) },
  desk: { text: 'PC', x: X(7.3, 1), y: Y(7.3, 1, 140) },
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const dogLeft = (u: number, v: number) => `${((X(u, v) - VB.x) / VB.w) * 100}%`
const dogTop = (u: number, v: number) => `${((Y(u, v) - VB.y) / VB.h) * 100}%`

function Tag({ x, y, text }: { x: number; y: number; text: string }) {
  const w = [...text].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 16 : 9), 0) + 22
  return (
    <g className="room-lbl" style={{ transformOrigin: `${x}px ${y}px` }}>
      <rect x={x - w / 2} y={y - 15} width={w} height={26} rx={13} fill="#22364a" />
      <text x={x} y={y + 3} textAnchor="middle" fontSize={14} fontWeight={700} fill="#fff">
        {text}
      </text>
    </g>
  )
}

export function HomeRoom({ hour, dark, net = 'normal' }: SceneProps) {
  const stage = useRef<HTMLDivElement>(null)
  const nav = useCircleNav(stage)
  const sky = skyAt(hour, dark)
  const n = sky.night
  const sh = (c: string) => mix(c, '#0d1830', n * 0.55)

  const [pose, setPose] = useState<DogPose>('sleep')
  const [facing, setFacing] = useState<'left' | 'right'>('left')
  const [hover, setHover] = useState<Key | null>(null)
  const [bubble, setBubble] = useState(false)
  const [focus, setFocus] = useState<{ x: number; y: number; on: boolean } | null>(null)

  const cam = useRef<HTMLDivElement>(null)
  const bub = useRef<HTMLDivElement>(null)
  const pct = useRef<HTMLSpanElement>(null)
  const phase = useIntro(net, bub, pct, 1500)
  const ready = phase === 'home'
  const asleep = phase === 'loading' || phase === 'ripe'
  const pop = useCenterIn(stage, bub, phase === 'pop')

  useEffect(() => {
    if (phase === 'pop') setPose('surprised')
    if (phase === 'home') setPose('stand')
  }, [phase])

  useEffect(() => {
    if (!nav.page) setFocus((f) => f && { ...f, on: false })
  }, [nav.page])

  const dogEl = useRef<HTMLDivElement>(null)
  const objEl = useRef<Partial<Record<Key, SVGGElement | null>>>({})
  const st = useRef({ u: BED.u, v: BED.v, busy: false, alive: true, idle: 0 })

  useEffect(() => {
    const s = st.current
    s.alive = true
    return () => {
      s.alive = false
      clearTimeout(s.idle)
    }
  }, [])

  const place = (u: number, v: number) => {
    const s = st.current
    s.u = u
    s.v = v
    const el = dogEl.current
    if (!el) return
    el.style.left = dogLeft(u, v)
    el.style.top = dogTop(u, v)
  }

  const walkTo = (u: number, v: number) =>
    new Promise<void>((resolve) => {
      const s = st.current
      const u0 = s.u
      const v0 = s.v
      const dur = (Math.hypot(u - u0, v - v0) / 3.2) * 1000
      const t0 = performance.now()
      const step = (now: number) => {
        const t = dur === 0 ? 1 : Math.min(1, (now - t0) / dur)
        place(u0 + (u - u0) * t, v0 + (v - v0) * t)
        if (t < 1 && s.alive) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })

  const faceToward = (du: number, dv: number) => {
    const dx = du - dv
    if (Math.abs(dx) > 0.05) setFacing(dx > 0 ? 'right' : 'left')
  }

  const goHome = async () => {
    const s = st.current
    if (s.busy || !s.alive) return
    s.busy = true
    faceToward(BED.u - s.u, BED.v - s.v)
    setPose('walk')
    await walkTo(BED.u, BED.v)
    if (!s.alive) return
    setFacing('left')
    setPose('sleep')
    s.busy = false
  }

  const visit = async (key: Key) => {
    const s = st.current
    if (s.busy || !ready) return
    s.busy = true
    clearTimeout(s.idle)
    const g = GOTO[key]
    setPose('surprised')
    await sleep(500)
    if (!s.alive) return
    faceToward(g.u - s.u, g.v - s.v)
    setPose('walk')
    await walkTo(g.u, g.v)
    if (!s.alive) return
    faceToward(g.tu - g.u, g.tv - g.v)
    setPose('bark')
    await sleep(800)
    if (!s.alive) return
    if (key === 'desk') {
      setBubble(true)
      await sleep(1800)
      setBubble(false)
    } else {
      const el = objEl.current[key]
      const c = cam.current?.getBoundingClientRect()
      if (el && c) {
        const r = el.getBoundingClientRect()
        setFocus({ x: ((r.left + r.width / 2 - c.left) / c.width) * 100, y: ((r.top + r.height / 2 - c.top) / c.height) * 100, on: true })
        await sleep(520)
        nav.go(key === 'shelf' ? 'works' : 'profile', el)
      }
    }
    if (!s.alive) return
    setPose('stand')
    s.busy = false
    s.idle = window.setTimeout(goHome, 7000)
  }

  const obj = (key: Key, label: string) => ({
    ref: (el: SVGGElement | null) => {
      objEl.current[key] = el
    },
    className: 'room-obj',
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onClick: () => visit(key),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') visit(key)
    },
    onPointerEnter: () => setHover(key),
    onPointerLeave: () => setHover(null),
    onFocus: () => setHover(key),
    onBlur: () => setHover(null),
  })

  const bg = mix('#e4f3fb', '#0f1a2c', Math.max(n, dark ? 0.85 : 0))
  const fg = lum(bg) > 0.45 ? '#22364a' : '#eef6ff'

  const wallL = sh('#b9dff3')
  const wallR = sh('#d2ebf8')
  const floor = sh('#e2cfaa')
  const wood = sh('#c89a6b')
  const woodDk = sh('#a8794e')

  const p = clamp((hour - 6) / 12)
  const sunH = Math.sin(Math.PI * p)
  const len = 1.8 + (1 - sunH) * 4.5
  const dv = (p - 0.5) * 6
  const near = len * 0.35
  const lightCol = mix('#fff6d0', '#ffd09a', 1 - sunH)
  const lightA = 0.55 * (1 - n)
  const pt = (s: number, t: number) => P(near + (len - near) * s, 1.9 + 3.8 * t + dv * s)
  const pane = (s0: number, s1: number, t0: number, t1: number) =>
    poly(pt(s0, t0), pt(s0, t1), pt(s1, t1), pt(s1, t0))

  const lampOn = clamp((n - 0.35) / 0.35)
  const screen = mix('#eaf6fc', '#58b4ea', n)
  const screenLn = mix('#8fc3e0', '#e6f6ff', n)

  const sx = 195 + (sky.sun.x / 100) * 137
  const sy = 58 + (sky.sun.y / 100) * 157

  const dogStart = { left: dogLeft(BED.u, BED.v), top: dogTop(BED.u, BED.v) }
  const bedX = ((X(BED.u, BED.v) - VB.x) / VB.w) * 100
  const bedY = ((Y(BED.u, BED.v) - 20 - VB.y) / VB.h) * 100
  const camAt = (x: number, y: number, k: number) => ({ transformOrigin: `${x}% ${y}%`, transform: `translate(${50 - x}%, ${50 - y}%) scale(${k})` })
  const camStyle: CSSProperties =
    phase === 'loading' || phase === 'ripe' || phase === 'pop'
      ? { ...camAt(bedX, bedY, 2.7), transition: 'none' }
      : focus?.on
        ? { ...camAt(focus.x, focus.y, 1.9), transition: 'transform .55s cubic-bezier(.55,0,.3,1)' }
        : {
            transformOrigin: focus ? `${focus.x}% ${focus.y}%` : `${bedX}% ${bedY}%`,
            transform: 'none',
            transition: phase === 'intro' ? 'transform 1.45s cubic-bezier(.65,0,.25,1) .1s' : 'transform .7s cubic-bezier(.4,0,.2,1)',
          }

  return (
    <div ref={stage} className="absolute inset-0 overflow-hidden" style={{ background: phase === 'home' || phase === 'intro' ? bg : '#070d18', color: fg, transition: 'background-color 1.2s ease' }}>
      <div className="pointer-events-none absolute top-[clamp(12px,3cqmin,28px)] left-[clamp(14px,3.5cqmin,32px)] z-10 transition-[opacity,translate] duration-700" style={{ opacity: ready ? 1 : 0, translate: ready ? '0 0' : '0 -8px' }}>
        <h2 className="m-0 text-[clamp(18px,4.4cqmin,30px)] leading-tight font-bold">Ryuto の部屋</h2>
        <p className="m-0 mt-0.5 text-[clamp(13px,2.6cqmin,18px)] opacity-75">{greeting(hour)}</p>
      </div>

      <div
        className="absolute top-1/2 left-1/2 -translate-1/2"
        style={{ width: `min(96cqw, ${96 * (VB.w / VB.h)}cqh)`, aspectRatio: `${VB.w} / ${VB.h}` }}
      >
      <div ref={cam} className="absolute inset-0" style={camStyle}>
        <svg viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id="room-wsky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={sky.top} />
              <stop offset="1" stopColor={sky.bottom} />
            </linearGradient>
            <clipPath id="room-win">
              <polygon points={planeU(0, 1.9, 5.7, 78, 166)} />
            </clipPath>
            <clipPath id="room-floor">
              <polygon points={poly(P(0, 0), P(10, 0), P(10, 10), P(0, 10))} />
            </clipPath>
            <radialGradient id="room-lamp">
              <stop offset="0" stopColor="#ffd98a" stopOpacity="0.75" />
              <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="room-pc">
              <stop offset="0" stopColor="#8fd4ff" stopOpacity="0.7" />
              <stop offset="1" stopColor="#8fd4ff" stopOpacity="0" />
            </radialGradient>
          </defs>

          <polygon points={poly(P(0, 10), P(10, 10), P(10, 10, -14), P(0, 10, -14))} fill={sh('#bda27a')} />
          <polygon points={poly(P(10, 0), P(10, 10), P(10, 10, -14), P(10, 0, -14))} fill={sh('#a58b66')} />
          <polygon points={poly(P(0, 0), P(10, 0), P(10, 10), P(0, 10))} fill={floor} />
          {Array.from({ length: 9 }, (_, i) => (
            <line key={i} x1={X(i + 1, 0)} y1={Y(i + 1, 0)} x2={X(i + 1, 10)} y2={Y(i + 1, 10)} stroke={sh('#b89a6e')} strokeOpacity={0.35} />
          ))}
          <polygon points={poly(P(0, 0), P(0, 10), P(0, 10, WALL), P(0, 0, WALL))} fill={wallL} />
          <polygon points={poly(P(0, 0), P(10, 0), P(10, 0, WALL), P(0, 0, WALL))} fill={wallR} />

          <polygon points={poly(P(3.2, 3.4), P(7.4, 3.4), P(7.4, 7.4), P(3.2, 7.4))} fill={sh('#8fcbe9')} />
          <polygon points={poly(P(3.55, 3.75), P(7.05, 3.75), P(7.05, 7.05), P(3.55, 7.05))} fill={sh('#b4dff3')} />
          <polygon points={poly(P(3.55, 3.75), P(7.05, 3.75), P(7.05, 7.05), P(3.55, 7.05))} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="6 5" />

          <g clipPath="url(#room-floor)" fill={lightCol} fillOpacity={lightA}>
            <polygon points={pane(0, 0.47, 0, 0.47)} />
            <polygon points={pane(0, 0.47, 0.53, 1)} />
            <polygon points={pane(0.53, 1, 0, 0.47)} />
            <polygon points={pane(0.53, 1, 0.53, 1)} />
          </g>
          <ellipse cx={X(7.2, 3.4)} cy={Y(7.2, 3.4)} rx={120} ry={60} fill="url(#room-pc)" opacity={n * 0.45} />
          <ellipse cx={X(4.4, 1.6)} cy={Y(4.4, 1.6)} rx={170} ry={85} fill="url(#room-lamp)" opacity={lampOn * 0.6} />

          <polygon points={planeU(0, 1.7, 5.9, 70, 174)} fill={sh('#f3f8fb')} />
          <g clipPath="url(#room-win)">
            <rect x={195} y={58} width={137} height={157} fill="url(#room-wsky)" />
            <rect x={195} y={190} width={137} height={40} fill={sky.ground} />
            {STARS.map((s, i) => (
              <circle key={i} cx={s.x - 4} cy={s.y - 6} r={s.r} fill="#fff" opacity={n} style={{ animation: `twinkle ${2.4 + s.d}s ease-in-out ${s.d}s infinite` }} />
            ))}
            <circle cx={sx} cy={sy} r={sky.sun.isMoon ? 11 : 13} fill={sky.sun.isMoon ? '#f4f1e4' : '#fff1b8'} />
            <line x1={X(0, 3.8)} y1={Y(0, 3.8, 78)} x2={X(0, 3.8)} y2={Y(0, 3.8, 166)} stroke="#f3f8fb" strokeWidth={4} />
            <line x1={X(0, 1.9)} y1={Y(0, 1.9, 122)} x2={X(0, 5.7)} y2={Y(0, 5.7, 122)} stroke="#f3f8fb" strokeWidth={4} />
          </g>
          <Box u={0} v={1.7} w={0.45} d={4.2} h={4} z={68} c={{ top: sh('#ffffff'), front: sh('#dbe9f0'), side: sh('#c5d8e2') }} />

          <g {...obj('frame', 'Profile')}>
            <polygon points={planeV(0, 1.4, 3.4, 100, 166)} fill={sh('#f6efe2')} />
            <polygon points={planeV(0, 1.55, 3.25, 108, 158)} fill={sh('#9fd3ee')} />
            <polygon
              points={poly(P(1.55, 0, 108), P(1.55, 0, 125), P(2.0, 0, 135), P(2.5, 0, 123), P(2.9, 0, 132), P(3.25, 0, 128), P(3.25, 0, 108))}
              fill={sh('#8cbf9a')}
            />
            <polygon points={poly(P(2.7, 0, 148), P(2.95, 0, 152), P(2.7, 0, 156), P(2.45, 0, 152))} fill={sh('#fff1b8')} />
          </g>

          <g {...obj('shelf', 'Works')}>
            <Box u={0} v={6.6} w={1.4} d={3} h={160} c={{ top: sh('#d6ad7e'), front: woodDk, side: sh('#8c623e') }} />
            {SHELF_ROWS.map((z) => (
              <polygon key={z} points={planeU(1.4, 6.6, 9.6, z - 4, z)} fill={wood} />
            ))}
            <polygon points={planeU(1.4, 6.6, 9.6, 156, 160)} fill={wood} />
            {BOOKS.map((b, i) => (
              <polygon key={i} points={planeU(1.4, b.v, b.v + b.w, b.z, b.z + b.h)} fill={sh(b.c)} />
            ))}
          </g>

          <g>
            <ellipse cx={X(4.4, 0.8)} cy={Y(4.4, 0.8)} rx={14} ry={7} fill={sh('#4a5a6c')} />
            <line x1={X(4.4, 0.8)} y1={Y(4.4, 0.8)} x2={X(4.4, 0.8)} y2={Y(4.4, 0.8, 112)} stroke={sh('#4a5a6c')} strokeWidth={4} />
            <polygon
              points={`${X(4.4, 0.8) - 20},${Y(4.4, 0.8, 104)} ${X(4.4, 0.8) + 20},${Y(4.4, 0.8, 104)} ${X(4.4, 0.8) + 13},${Y(4.4, 0.8, 134)} ${X(4.4, 0.8) - 13},${Y(4.4, 0.8, 134)}`}
              fill={mix(sh('#f2dfae'), '#ffe9a8', lampOn)}
            />
          </g>

          <g {...obj('desk', 'PC')}>
            {[[5.3, 0.1], [9.1, 0.1], [5.3, 1.95], [9.1, 1.95]].map(([u, v], i) => (
              <Box key={i} u={u} v={v} w={0.25} d={0.25} h={58} c={{ top: wood, front: woodDk, side: sh('#8c623e') }} />
            ))}
            <Box u={5.2} v={0} w={4.2} d={2.2} h={6} z={58} c={{ top: sh('#e8c79b'), front: wood, side: woodDk }} />
            <Box u={7.1} v={0.7} w={0.4} d={0.4} h={12} z={64} c={{ top: sh('#6c7c8c'), front: sh('#58687a'), side: sh('#4a5a6c') }} />
            <Box u={6.3} v={0.7} w={2.0} d={0.2} h={50} z={76} c={{ top: sh('#58687a'), front: sh('#3d4c5e'), side: sh('#2f3d4e') }} />
            <polygon points={planeV(0.9, 6.4, 8.2, 82, 120)} fill={screen} />
            {[0, 1, 2].map((i) => (
              <polygon key={i} points={planeV(0.9, 6.55, 7.3 + i * 0.25, 108 - i * 10, 112 - i * 10)} fill={screenLn} />
            ))}
            <Box u={6.6} v={1.4} w={1.4} d={0.5} h={2} z={64} c={{ top: sh('#dfe8ee'), front: sh('#b9c6d0'), side: sh('#a2b0bb') }} />
          </g>

          <g>
            <ellipse cx={X(BED.u, BED.v)} cy={Y(BED.u, BED.v) + 9} rx={78} ry={39} fill={sh('#b9705b')} />
            <ellipse cx={X(BED.u, BED.v)} cy={Y(BED.u, BED.v)} rx={78} ry={39} fill={sh('#d98f78')} />
            <ellipse cx={X(BED.u, BED.v)} cy={Y(BED.u, BED.v) + 2} rx={58} ry={28} fill={sh('#f3d5c4')} />
          </g>

          {hover && !bubble && <Tag {...LABEL[hover]} />}
          {bubble && <Tag {...LABEL.desk} text="準備中" />}
        </svg>

        <div
          className="pointer-events-none absolute inset-0 z-[4]"
          style={{
            background: `radial-gradient(circle at ${bedX}% ${bedY}%, rgb(255 214 150 / .16) 0, rgb(8 14 28 / .55) 7%, rgb(6 11 22 / .94) 20%)`,
            opacity: phase === 'home' ? 0 : 1,
            animation: phase === 'intro' ? 'lights-on 1s ease-out .15s both' : undefined,
          }}
        />

        <div
          ref={dogEl}
          className="pointer-events-none absolute z-[5] w-[clamp(46px,11%,118px)] -translate-x-1/2 -translate-y-[86%]"
          style={dogStart}
        >
          <div className="relative" style={{ scale: facing === 'left' ? '-1 1' : undefined, animation: phase === 'pop' ? 'hop .45s var(--ease-smooth)' : undefined }}>
            <Dog pose={pose} facing="right" size="100%" />
            {phase !== 'home' && phase !== 'intro' && <NoseBubble bref={bub} phase={phase} size="30%" />}
          </div>
        </div>
      </div>
      </div>

      {asleep && (
        <p className="pointer-events-none absolute inset-x-0 bottom-[7%] z-10 text-center text-xs font-bold text-mizu-100/70" style={{ animation: 'fade-in .3s ease .2s both' }}>
          すやすや… <span ref={pct} className="tabular-nums">0%</span>
        </p>
      )}
      {phase === 'pop' && pop && <Pop x={pop.x} y={pop.y} w={pop.w} />}

      <PageLayer nav={nav} dark={dark} />
    </div>
  )
}
