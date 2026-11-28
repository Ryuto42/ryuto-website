import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Dog } from '../../../dog/Dog'
import { greeting, mix, skyAt } from '../../../lib/sky'
import { PageLayer, useCircleNav, type SubPage } from '../nav'
import type { SceneProps } from '../home'
import { useAfter } from '../../../lib/load'
import { NoseBubble, Pop, useCenterIn, useIntro } from '../patterns/kit'
import './stars.css'

type Con = {
  id: SubPage | 'deco'
  name: string
  x: number
  y: number
  size: string
  pts: [number, number][]
  edges: [number, number][]
}

const CONS: Con[] = [
  {
    id: 'profile', name: 'Profile', x: 28, y: 42, size: 'clamp(120px,27cqmin,250px)',
    pts: [[92, 42], [80, 34], [74, 20], [64, 40], [40, 42], [20, 44], [8, 28], [62, 80], [24, 80]],
    edges: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [3, 7], [5, 8]],
  },
  {
    id: 'works', name: 'Works', x: 72, y: 26, size: 'clamp(120px,27cqmin,250px)',
    pts: [[52, 14], [84, 40], [68, 27], [16, 84], [82, 86], [42, 48], [26, 36], [48, 28]],
    edges: [[0, 1], [2, 3], [4, 5], [5, 6], [5, 7]],
  },
  {
    id: 'deco', name: '', x: 54, y: 56, size: 'clamp(70px,15cqmin,140px)',
    pts: [[10, 60], [32, 30], [52, 52], [74, 20], [92, 44]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
]

function rng(seed: number) {
  let s = seed
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const layer = (n: number, seed: number, min: number, max: number) => {
  const r = rng(seed)
  return Array.from({ length: n }, () => ({ x: r() * 100, y: r() * 82, s: min + r() * (max - min), o: 0.4 + r() * 0.6, tw: r() < 0.3, d: r() * 3 }))
}
const FAR = layer(60, 7, 1, 1.6)
const MID = layer(36, 19, 1.4, 2.2)
const NEAR = layer(18, 31, 2, 3)

const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v))

function StarLayer({ stars, k, op }: { stars: typeof FAR; k: number; op: number }) {
  return (
    <div className="stars-layer" style={{ '--k': k, opacity: op } as CSSProperties}>
      {stars.map((s, i) => (
        <span
          key={i}
          className={`stars-dot ${s.tw ? 'stars-tw' : ''}`}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, opacity: s.o, animationDelay: `${s.d}s` }}
        />
      ))}
    </div>
  )
}

const DOG_X = 28.75

export function HomeStars({ hour, dark, net = 'normal' }: SceneProps) {
  const stage = useRef<HTMLDivElement>(null)
  const nav = useCircleNav(stage)
  const [active, setActive] = useState<string | null>(null)
  const [warp, setWarp] = useState<{ x: number; y: number; on: boolean } | null>(null)
  const [barking, setBarking] = useState(false)
  const bub = useRef<HTMLDivElement>(null)
  const pct = useRef<HTMLSpanElement>(null)
  const phase = useIntro(net, bub, pct, 1900)
  const ready = phase === 'home'
  const asleep = phase === 'loading' || phase === 'ripe'
  const looking = asleep || phase === 'pop'
  const pop = useCenterIn(stage, bub, phase === 'pop')
  const settled = useAfter(1400, ready)
  const reveal = phase === 'intro' || (ready && !settled)

  useEffect(() => {
    if (!nav.page) setWarp((w) => w && { ...w, on: false })
  }, [nav.page])

  const sky = skyAt(hour, dark)
  const n = sky.night
  const starOp = Math.min(1, n * 1.15)
  const conOp = 0.5 + 0.5 * n
  const lineIdle = 0.6 - 0.35 * n
  const lineCol = mix('#ffffff', '#d4e8ff', n)
  const far = mix(sky.bottom, sky.ground, 0.45)
  const near = mix(sky.ground, '#08111f', 0.25 + 0.25 * n)

  const tgt = useRef({ x: 0, y: 0 })
  const cur = useRef({ x: 0, y: 0 })
  const raf = useRef(0)
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; moved: boolean } | null>(null)
  const nightRef = useRef(n)
  useEffect(() => { nightRef.current = n }, [n])

  const kick = () => {
    if (raf.current) return
    const step = () => {
      const c = cur.current
      const t = tgt.current
      c.x += (t.x - c.x) * 0.06
      c.y += (t.y - c.y) * 0.06
      const el = stage.current
      el?.style.setProperty('--px', c.x.toFixed(4))
      el?.style.setProperty('--py', c.y.toFixed(4))
      if (Math.abs(t.x - c.x) + Math.abs(t.y - c.y) > 0.0008) raf.current = requestAnimationFrame(step)
      else raf.current = 0
    }
    raf.current = requestAnimationFrame(step)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const shoot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let timer = 0
    const fire = () => {
      const el = shoot.current
      if (el && nightRef.current > 0.3 && !document.hidden) {
        const r = Math.random()
        el.style.left = `${8 + r * 55}%`
        el.style.top = `${4 + Math.random() * 28}%`
        el.animate(
          [
            { opacity: 0, transform: 'translate(0,0) rotate(24deg) scaleX(.3)' },
            { opacity: 1, offset: 0.15 },
            { opacity: 0, transform: 'translate(32cqw,15cqw) rotate(24deg) scaleX(1)' },
          ],
          { duration: 1000, easing: 'ease-in' },
        )
      }
      timer = window.setTimeout(fire, 3500 + Math.random() * 4500)
    }
    timer = window.setTimeout(fire, 2000)
    return () => clearTimeout(timer)
  }, [])

  const onMove = (e: PointerEvent) => {
    const el = stage.current
    if (!el) return
    const b = el.getBoundingClientRect()
    if (e.pointerType === 'mouse') {
      tgt.current = { x: clamp(((e.clientX - b.left) / b.width - 0.5) * 2), y: clamp(((e.clientY - b.top) / b.height - 0.5) * 2) }
      kick()
    } else if (drag.current) {
      const d = drag.current
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      if (Math.abs(dx) + Math.abs(dy) > 8) d.moved = true
      tgt.current = { x: clamp(d.tx - (dx / b.width) * 2.4), y: clamp(d.ty - (dy / b.height) * 2.4) }
      kick()
    }
  }
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') drag.current = { x: e.clientX, y: e.clientY, tx: tgt.current.x, ty: tgt.current.y, moved: false }
  }
  const onUp = () => {
    window.setTimeout(() => (drag.current = null), 0)
  }

  const leap = (id: SubPage, el: Element) => {
    const sb = stage.current?.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    if (!sb) return
    const pt = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    setActive(id)
    setBarking(true)
    window.setTimeout(() => {
      setBarking(false)
      setWarp({ x: ((pt.x - sb.left) / sb.width) * 100, y: ((pt.y - sb.top) / sb.height) * 100, on: true })
      window.setTimeout(() => nav.go(id, pt), 240)
    }, 420)
  }

  const open = (c: Con, e: { currentTarget: Element; pointerType?: string }, mouse: boolean) => {
    if (c.id === 'deco' || !ready || barking) return
    if (drag.current?.moved) return
    if (mouse || active === c.id) leap(c.id, e.currentTarget)
    else setActive(c.id)
  }

  const ease = 'cubic-bezier(.6,0,.2,1)'
  const skyStyle: CSSProperties = warp?.on
    ? { transformOrigin: `${warp.x}% ${warp.y}%`, scale: '2.4', opacity: 0.5, transition: 'scale .75s cubic-bezier(.55,0,.8,.3), opacity .75s ease' }
    : looking
      ? { translate: '0 -14cqh', opacity: 0.28, transition: 'none' }
      : { transformOrigin: warp ? `${warp.x}% ${warp.y}%` : '50% 50%', translate: '0 0', scale: '1', opacity: 1, transition: `translate 1.7s ${ease}, opacity 1.4s ease, scale .7s cubic-bezier(.2,.7,.3,1)` }
  const landStyle: CSSProperties = warp?.on
    ? { translate: '0 26cqh', opacity: 0.6, transition: 'translate .7s cubic-bezier(.55,0,.8,.3), opacity .7s' }
    : looking
      ? { transformOrigin: `${DOG_X}% 84%`, translate: '34cqw -20cqh', scale: '2.1', transition: 'none' }
      : { transformOrigin: `${DOG_X}% 84%`, translate: '0 0', scale: '1', opacity: 1, transition: warp ? 'translate .8s cubic-bezier(.2,.7,.3,1), opacity .6s' : `translate 1.7s ${ease}, scale 1.7s ${ease}, opacity .6s` }

  return (
    <div
      ref={stage}
      className="stars-root absolute inset-0 overflow-hidden"
      style={{ background: `linear-gradient(${sky.top}, ${sky.bottom})`, color: sky.text }}
      onPointerMove={onMove}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onClick={(e) => {
        if (e.target === e.currentTarget && !drag.current?.moved) setActive(null)
      }}
    >
      <div className="absolute inset-0" style={skyStyle}>
      <StarLayer stars={FAR} k={0.35} op={starOp * 0.8} />
      <StarLayer stars={MID} k={0.7} op={starOp} />
      <StarLayer stars={NEAR} k={1.2} op={starOp} />

      <div ref={shoot} className="pointer-events-none absolute h-px w-[18cqw] opacity-0" style={{ background: 'linear-gradient(90deg, transparent, #fff)', transformOrigin: '100% 50%' }} />

      <div className="stars-layer cons" style={{ '--k': 0.8 } as CSSProperties}>
        {CONS.map((c) => {
          const on = active === c.id || (reveal && c.id !== 'deco')
          const d = c.edges.map(([a, b]) => `M${c.pts[a][0]} ${c.pts[a][1]}L${c.pts[b][0]} ${c.pts[b][1]}`).join('')
          return (
            <div
              key={c.id}
              className="stars-con"
              data-on={on}
              role={c.id === 'deco' ? undefined : 'button'}
              tabIndex={c.id === 'deco' ? -1 : 0}
              aria-label={c.name || undefined}
              style={{ left: `${c.x}%`, top: `${c.y}%`, '--cs': c.size, pointerEvents: c.id === 'deco' || !ready ? 'none' : 'auto' } as CSSProperties}
              onPointerEnter={(e) => e.pointerType === 'mouse' && c.id !== 'deco' && setActive(c.id)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
              onFocus={() => c.id !== 'deco' && setActive(c.id)}
              onKeyDown={(e) => e.key === 'Enter' && open(c, e, true)}
              onClick={(e) => {
                e.stopPropagation()
                open(c, e, (e.nativeEvent as globalThis.PointerEvent).pointerType === 'mouse' || e.detail === 0)
              }}
            >
              <svg viewBox="0 0 100 100" className="size-full overflow-visible">
                <path d={d} fill="none" stroke={lineCol} strokeWidth={1} strokeDasharray="0.1 3" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="dots" style={{ opacity: lineIdle, strokeWidth: 2 }} />
                <path d={d} fill="none" stroke={lineCol} strokeWidth={1.4} strokeLinecap="round" pathLength={1} className="solid" style={{ strokeDasharray: undefined }} />
                {c.pts.map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r={on ? 2.6 : 2} fill="#fff" opacity={conOp} style={{ transition: 'r .3s' }} />
                ))}
              </svg>
              {c.name && (
                <div className="label pointer-events-none absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap text-center" style={{ color: sky.text }}>
                  <div className="text-base font-bold">{c.name}</div>
                  <div className="text-xs opacity-80">ひらく</div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      </div>

      <div className="pointer-events-none absolute inset-0 bg-[#050b16]" style={{ opacity: looking ? 0.55 : 0, transition: 'opacity 1.6s ease' }} />

      <div className="pointer-events-none absolute inset-y-0 -inset-x-[30%]" style={landStyle}>
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-[30cqh] w-full" viewBox="0 0 100 30" preserveAspectRatio="none">
        <path d="M0 16 L12 8 L22 13 L34 4 L48 14 L62 6 L78 15 L90 8 L100 13 L100 30 L0 30Z" fill={far} />
      </svg>
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-[24cqh] w-full" viewBox="0 0 100 24" preserveAspectRatio="none">
        <path d="M0 14 L6 11 L10 8 L32 8 L40 12 L56 10 L72 15 L86 9 L100 13 L100 24 L0 24Z" fill={near} />
      </svg>
      <div className="absolute inset-x-0 top-full h-[50cqh]" style={{ background: near }} />
      <div className="pointer-events-none absolute" style={{ left: `${DOG_X}%`, bottom: 'calc(24cqh * 16 / 24 - 3px)', translate: '-50% 0' }}>
        <div className="relative" style={{ animation: phase === 'pop' ? 'hop .45s var(--ease-smooth)' : undefined }}>
          {barking && (
            <span className="absolute -top-3 left-[62%] rounded-xl bg-white px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-ink shadow" style={{ animation: 'bark-bubble .5s var(--ease-spring) forwards' }}>
              ワン!
            </span>
          )}
          <Dog pose={asleep ? 'sleep' : phase === 'pop' ? 'surprised' : barking ? 'bark' : 'stand'} facing="right" size="clamp(60px,12cqmin,104px)" />
          {(asleep || phase === 'pop') && <NoseBubble bref={bub} phase={phase} tint="night" size="30%" />}
        </div>
      </div>
      </div>

      {asleep && (
        <p className="pointer-events-none absolute inset-x-0 bottom-[6%] z-10 text-center text-xs font-bold text-white/70" style={{ animation: 'fade-in .3s ease .2s both' }}>
          すやすや… <span ref={pct} className="tabular-nums">0%</span>
        </p>
      )}
      {(phase === 'pop' || phase === 'intro') && pop && <Pop x={pop.x} y={pop.y} w={pop.w} mode="rise" />}

      {n < 0.25 && ready && (
        <p className="pointer-events-none absolute bottom-[calc(24cqh+8px)] right-4 text-xs opacity-70">夜になると星座がよく見えます</p>
      )}

      <div className="pointer-events-none absolute left-5 top-4 transition-opacity duration-700" style={{ color: sky.text, opacity: ready ? 1 : 0 }}>
        <div className="text-2xl font-bold">Ryuto</div>
        <div className="text-sm opacity-80">{greeting(hour)}</div>
      </div>

      <PageLayer nav={nav} dark enter="star-in" exit="star-out" />
    </div>
  )
}
