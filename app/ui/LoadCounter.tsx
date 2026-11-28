import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { cleanPath, intro, placeOf } from '../scene/shared'
import { getScene, useScene } from '../scene/store'

const SPEED = 30
const SHOW_AFTER_MS = 350
const ROW = 1.7
const WIN = 1.7

function Reel({ pos, len, show }: { pos: number; len: number; show: boolean }) {
  return (
    <span className="relative inline-block transition-[width,opacity] duration-300" style={{ height: `${WIN}em`, width: show ? '0.74em' : 0, opacity: show ? 1 : 0, clipPath: 'inset(0 -0.4em)' }}>
      <span className="absolute inset-x-0 top-0 flex flex-col will-change-transform" style={{ transform: `translateY(${(WIN - ROW) / 2 - pos * ROW}em)` }}>
        {Array.from({ length: len }, (_, i) => (
          <span key={i} className="block text-center" style={{ height: `${ROW}em`, lineHeight: `${ROW}em` }}>
            {i % 10}
          </span>
        ))}
      </span>
    </span>
  )
}

const fade = (dir: string) => `linear-gradient(${dir}, #000 25%, transparent)`

export function LoadCounter() {
  const phase = useScene((s) => s.phase)
  const lite = useScene((s) => s.lite)
  const [v, setV] = useState(0)
  const [gone, setGone] = useState(false)
  const [instant, setInstant] = useState(false)
  const cur = useRef(0)
  const path = cleanPath(useLocation().pathname)
  const onDark = !placeOf(path) && path !== '/profile'
  const overDock = placeOf(path) === 'about'

  useEffect(() => {
    if (lite !== false) return
    const t0 = performance.now()
    let last = t0
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const s = getScene()
      const loaded = s.phase !== 'boot' && (s.phase !== 'dark' || s.progress >= 1)
      const goal = loaded ? 100 : Math.max(Math.min(8, ((now - t0) / 1000) * 10), s.progress * 97)
      if ((loaded || s.progress >= 1) && now - t0 < SHOW_AFTER_MS) {
        cur.current = 100
        intro.count = 100
        setV(100)
        setGone(true)
        setInstant(true)
        return
      }
      const speed = loaded ? Math.max(SPEED, (100 - cur.current) / 0.4) : SPEED
      const step = loaded ? speed * dt : Math.min(speed * dt, Math.max(0, goal - cur.current) * Math.min(1, dt * 6) + dt * 4)
      cur.current = Math.min(goal, cur.current + step)
      intro.count = Math.floor(cur.current + 1e-6)
      setV(cur.current)
      if (cur.current < 100) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [lite])

  const n = Math.floor(v + 1e-6)
  useEffect(() => {
    if (n < 100) return
    const t = window.setTimeout(() => setGone(true), 700)
    return () => window.clearTimeout(t)
  }, [n])

  if (lite === true || instant || (gone && phase !== 'boot')) return null
  const raw = v - n
  const x = Math.max(0, (raw - 0.35) / 0.65)
  const frac = x * x * (3 - 2 * x)
  const tens = Math.floor(n / 10) + (n % 10 === 9 ? frac : 0)
  const hundreds = Math.floor(n / 100) + (n % 100 === 99 ? frac : 0)
  const done = phase !== 'boot' && phase !== 'dark'
  const band = (top: boolean) =>
    ({
      WebkitBackdropFilter: 'blur(3px)',
      backdropFilter: 'blur(3px)',
      maskImage: fade(top ? 'to bottom' : 'to top'),
      WebkitMaskImage: fade(top ? 'to bottom' : 'to top'),
    }) as const
  const win = 'linear-gradient(to bottom, transparent, #000 30%, #000 70%, transparent)'
  return (
    <div
      role="progressbar"
      aria-label="読み込み中"
      aria-valuenow={n}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`pointer-events-none fixed inset-x-0 z-[45] flex justify-center transition-opacity duration-500 ${onDark ? 'bottom-[calc(96px+env(safe-area-inset-bottom))] sm:bottom-6' : `top-[calc(28px+env(safe-area-inset-top))] sm:top-auto ${overDock ? 'sm:bottom-[112px]' : 'sm:bottom-6'}`}`}
      style={{ opacity: done ? 0 : 1 }}
    >
      <span className={`flex items-center gap-1.5 font-bold tabular-nums ${onDark ? 'text-mizu-100' : 'text-mizu-700 dark:text-mizu-200'}`}>
        <span className="relative flex px-[0.2em] text-[30px]" style={{ maskImage: win, WebkitMaskImage: win }}>
          <Reel pos={hundreds} len={2} show={v >= 99} />
          <Reel pos={tens} len={11} show={v >= 9} />
          <Reel pos={n + frac} len={102} show />
          <span aria-hidden className="absolute inset-x-0 top-0 h-[30%]" style={band(true)} />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[30%]" style={band(false)} />
        </span>
        <span className="text-sm opacity-70">%</span>
      </span>
    </div>
  )
}
