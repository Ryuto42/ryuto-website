import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/zen-old-mincho/500.css'
import '@fontsource/zen-old-mincho/700.css'
import '../ui/card/card.css'
import { Mail } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { reveal, site } from '../data/site.config'
import { CARD_H, Waves, type Frame, type Geom, type Ribbon } from '../ui/card/Waves'
import { GitHubMark } from '../ui/WorkBits'

export function meta() {
  return [{ title: `${site.name} — Card` }, { name: 'robots', content: 'noindex, nofollow' }]
}

const RIBBONS: Ribbon[] = [
  { y: -70, amp: 46, k: 0.0062, speed: 0.42, phase: 0.3, thick: 120, tilt: -0.2 },
  { y: -40, amp: 34, k: 0.008, speed: -0.32, phase: 2.2, thick: 70, tilt: -0.17 },
  { y: -95, amp: 54, k: 0.005, speed: 0.28, phase: 4.1, thick: 44, tilt: -0.23 },
  { y: -20, amp: 26, k: 0.0105, speed: 0.5, phase: 1.2, thick: 24, tilt: -0.15 },
]

const SPRING = { stiffness: 140, damping: 18 }
const INTRO_MS = 1650

function XMark() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  )
}

function InstagramMark() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

const ICON = {
  x: <XMark />,
  instagram: <InstagramMark />,
  github: (
    <span className="block size-full [&>svg]:size-full">
      <GitHubMark size={24} />
    </span>
  ),
  email: <Mail width="100%" height="100%" strokeWidth={1.6} />,
}

export default function Card() {
  const [flipped, setFlipped] = useState(false)
  const [touched, setTouched] = useState(false)
  const [ready, setReady] = useState(false)
  const stage = useRef<HTMLElement>(null)
  const tilt = useRef<HTMLDivElement>(null)
  const float = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const front = useRef<HTMLElement>(null)
  const back = useRef<HTMLElement>(null)
  const spin = useRef({ x: 0, v: 0 })
  const contacts = useMemo(() => (ready ? site.contacts.map((c) => ({ ...c, user: reveal(c.user) })) : []), [ready])

  useEffect(() => {
    setReady(true)
    document.documentElement.classList.add('card-page')
    return () => document.documentElement.classList.remove('card-page')
  }, [])

  const geom = useCallback((): Geom => {
    const w = stage.current?.clientWidth ?? 1
    const h = stage.current?.clientHeight ?? 1
    const ch = card.current?.offsetHeight || CARD_H
    const fy = float.current ? new DOMMatrixReadOnly(getComputedStyle(float.current).transform).m42 : 0
    return { cx: w / 2, cy: h / 2 + fy, s: ch / CARD_H }
  }, [])
  const screenFrame = useCallback((): Frame => ({ x: 0, y: 0, w: stage.current?.clientWidth ?? 1, h: stage.current?.clientHeight ?? 1 }), [])
  const cardFrame = useCallback((): Frame => {
    const g = geom()
    const cw = card.current?.offsetWidth ?? 1
    const ch = card.current?.offsetHeight ?? 1
    return { x: g.cx - cw / 2, y: g.cy - ch / 2, w: cw, h: ch }
  }, [geom])

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (spin.current.x === 0 && back.current) back.current.style.opacity = '0'
    }, INTRO_MS)
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    const el = card.current
    const target = flipped ? 180 : 0
    if (!el || (spin.current.x === target && spin.current.v === 0)) return
    const s = spin.current
    const apply = () => {
      el.style.transform = `rotateY(${s.x}deg)`
      const a = ((s.x % 360) + 360) % 360
      const showFront = a <= 90 || a >= 270
      if (front.current) front.current.style.opacity = showFront ? '1' : '0'
      if (back.current) back.current.style.opacity = showFront ? '0' : '1'
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.x = target
      s.v = 0
      apply()
      return
    }
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      for (let i = 0; i < 8; i++) {
        const acc = -SPRING.stiffness * (s.x - target) - SPRING.damping * s.v
        s.v += acc * (dt / 8)
        s.x += s.v * (dt / 8)
      }
      const done = Math.abs(s.x - target) < 0.01 && Math.abs(s.v) < 0.01
      if (done) {
        s.x = target
        s.v = 0
      }
      apply()
      if (!done) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [flipped])

  useEffect(() => {
    const el = stage.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const goal = { x: 0, y: 0 }
    const now = { x: 0, y: 0 }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      goal.x = (e.clientX / innerWidth) * 2 - 1
      goal.y = (e.clientY / innerHeight) * 2 - 1
    }
    const onLeave = () => {
      goal.x = goal.y = 0
    }
    let raf = 0
    const tick = () => {
      now.x += (goal.x - now.x) * 0.08
      now.y += (goal.y - now.y) * 0.08
      const t = tilt.current
      if (t) {
        t.style.transform = `rotateX(${(-now.y * 7).toFixed(2)}deg) rotateY(${(now.x * 9).toFixed(2)}deg)`
        t.style.setProperty('--gx', `${50 + now.x * 45}%`)
        t.style.setProperty('--gy', `${40 + now.y * 40}%`)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  const flip = () => {
    setFlipped((f) => !f)
    setTouched(true)
  }

  const open = (c: (typeof site.contacts)[number]) => {
    const to = reveal(c.to)
    if (c.kind === 'email') {
      const a = document.createElement('a')
      a.href = `mailto:${to}`
      a.click()
    } else window.open(to, '_blank', 'noopener,noreferrer')
  }

  const [jp, en] = [site.profile.tagline, site.name]
  const block = (e: React.SyntheticEvent) => e.preventDefault()

  return (
    <main ref={stage} className="fixed inset-0 grid touch-manipulation place-items-center overflow-hidden bg-[#070b11] select-none [-webkit-touch-callout:none]">
      <div aria-hidden className="card-bg pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_50%,rgba(58,163,220,0.2),transparent_70%)]" />
        <Waves ribbons={RIBBONS} tone="dark" frame={screenFrame} geom={geom} className="absolute inset-0 h-full w-full" />
      </div>

      <svg aria-hidden viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full">
        <path
          className="card-line"
          pathLength={1}
          d="M-40,470 C260,400 520,560 800,450 S1340,370 1640,430"
          fill="none"
          stroke="#92d3f1"
          strokeWidth={2.2}
          style={{ filter: 'drop-shadow(0 0 8px #5fbbe9)' }}
        />
      </svg>

      <div className="relative" style={{ perspective: '1400px' }}>
        <div ref={tilt} style={{ transformStyle: 'preserve-3d' }}>
          <div className="card-intro">
            <div ref={float} className="card-float">
              <div
                ref={card}
                role="button"
                tabIndex={0}
                aria-pressed={flipped}
                aria-label={flipped ? '名刺の表を見る' : '名刺の裏を見る'}
                onClick={flip}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    flip()
                  }
                }}
                onContextMenu={block}
                onDragStart={block}
                className="card-size relative cursor-pointer rounded-[14px] outline-none [transform-style:preserve-3d] focus-visible:ring-2 focus-visible:ring-mizu-300"
              >
                <section ref={front} className="card-face card-paper" aria-hidden={flipped}>
                  <Waves ribbons={RIBBONS} tone="light" frame={cardFrame} geom={geom} className="card-waves absolute inset-0 h-full w-full" />
                  <div className="card-glare pointer-events-none absolute inset-0" />
                  <div className="absolute inset-x-[10%] bottom-[9%] text-[#0f1b26]">
                    <p className="card-reveal card-font-jp text-[9.4cqw] leading-none font-bold tracking-[0.14em]" style={{ animationDelay: '1.45s' }}>
                      {jp}
                    </p>
                    <p className="card-reveal card-font-en mt-[3.2cqw] text-[4.2cqw] font-semibold tracking-[0.34em] text-[#2585bd] uppercase" style={{ animationDelay: '1.55s' }}>
                      {en}
                    </p>
                    <span aria-hidden className="card-rule mt-[5cqw] mb-[4.4cqw] block h-px w-[62%] bg-gradient-to-r from-[#3aa3dc] via-[#92d3f1] to-transparent" style={{ animationDelay: '1.6s' }} />
                    {site.affiliation.map((line, i) => (
                      <p key={line} className="card-reveal card-font-jp text-[3.7cqw] leading-[1.75] tracking-[0.12em] text-[#3a4a57]" style={{ animationDelay: `${1.7 + i * 0.07}s` }}>
                        {line}
                      </p>
                    ))}
                  </div>
                </section>

                <section ref={back} className="card-face card-back card-paper text-[#0f1b26]" aria-hidden={!flipped}>
                  <Waves ribbons={RIBBONS} tone="light" frame={cardFrame} geom={geom} className="absolute inset-0 h-full w-full" />
                  <div className="card-glare pointer-events-none absolute inset-0" />
                  <div className="absolute inset-x-[10%] top-[9%]">
                    <p className="card-font-en text-[10cqw] leading-none font-medium italic">Contact</p>
                    <span aria-hidden className="mt-[4cqw] block h-px w-[40%] bg-gradient-to-r from-[#3aa3dc] to-transparent" />
                  </div>
                  <div className="absolute inset-x-[10%] bottom-[8%]">
                    <ul className="space-y-[1.4cqw]" onCopy={block} onCut={block}>
                      {contacts.map((c) => (
                        <li key={c.kind}>
                          <button
                            type="button"
                            tabIndex={flipped ? 0 : -1}
                            onClick={(e) => {
                              e.stopPropagation()
                              open(c)
                            }}
                            onKeyDown={(e) => e.stopPropagation()}
                            aria-label={`${c.label}: ${c.user}`}
                            className="group -ml-[1cqw] flex w-full items-center gap-[3.4cqw] rounded-[2.4cqw] py-[1.6cqw] pr-[2cqw] pl-[1cqw] text-left transition-colors hover:bg-[#0f1b26]/[0.05]"
                          >
                            <span className="grid size-[8.4cqw] shrink-0 place-items-center rounded-full border border-[#3aa3dc]/50 bg-white/60 p-[1.9cqw] text-[#1f6a98] transition-colors group-hover:border-[#2585bd] group-hover:text-[#0f1b26]">
                              {ICON[c.kind]}
                            </span>
                            <span className="card-font-en min-w-0 text-[5.2cqw] leading-tight font-medium tracking-[0.04em] break-all [font-variant-numeric:lining-nums]">
                              {c.kind === 'email' ? c.user : `@${c.user}`}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              </div>
            </div>
          </div>
        </div>
        <div aria-hidden className="card-shadow absolute inset-x-[12%] -bottom-[7%] h-[5%] rounded-[50%] bg-black/70 blur-xl" />
      </div>

      <p
        className={`card-hint card-font-en pointer-events-none absolute bottom-[max(5vh,24px)] text-[13px] tracking-[0.3em] text-[#92d3f1]/70 uppercase transition-opacity duration-700 ${touched ? 'opacity-0' : ''}`}
      >
        Tap to flip
      </p>
    </main>
  )
}
