import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { cleanPath, morphTo, panelEnter, placeOf, view } from '../scene/shared'
import { useScene } from '../scene/store'

export function PlacePage({ title, lead, bare, wide, side = 'right', backTo = '/', morphName, children }: { title: string; lead?: ReactNode; bare?: boolean; wide?: boolean; side?: 'left' | 'right'; backTo?: string; morphName?: string; children: ReactNode }) {
  const mine = placeOf(cleanPath(useLocation().pathname))
  const shown = useScene((s) => s.placePage === 'all' || (s.placePage !== null && s.placePage === mine))
  const lite = useScene((s) => s.lite === true)
  const navigate = useNavigate()
  const el = useRef<HTMLElement>(null)
  const sec = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!panelEnter.pending) return
    panelEnter.pending = false
    const inner = sec.current?.querySelector<HTMLElement>('[data-scroll]')
    inner?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 110, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) morphTo(backTo)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, backTo])

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const t = sec.current ?? el.current
      if (t) {
        const k = view.at === mine ? view.page : 0
        if (k >= 1) t.style.clipPath = ''
        else {
          const r = t === el.current ? { left: 0, top: 0 } : t.getBoundingClientRect()
          t.style.clipPath = `circle(${Math.hypot(innerWidth, innerHeight) * k}px at ${view.x - r.left}px ${view.y - r.top}px)`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [mine])

  return (
    <main
      ref={el}
      className="relative z-40 min-h-dvh text-mizu-900 transition-opacity duration-300 md:fixed md:inset-0 md:min-h-0 md:overflow-hidden"
      style={{ opacity: bare && !shown ? 0 : 1, pointerEvents: 'none' }}
    >
      {bare ? (
        <div className="h-dvh md:h-full" style={{ pointerEvents: shown ? 'auto' : 'none' }}>{children}</div>
      ) : (
      <div className={`flex min-h-dvh ${lite ? 'items-start' : 'items-end'} justify-end p-4 ${lite ? 'pt-[64px]' : wide ? 'pt-[38dvh]' : 'pt-[30dvh]'} pb-[calc(96px+env(safe-area-inset-bottom))] sm:p-8 md:h-full md:min-h-0 md:items-center md:pt-24 ${lite ? 'md:justify-center' : side === 'left' ? 'md:justify-start' : ''}`}>
        <section ref={sec} data-content data-morph={morphName} style={{ opacity: shown ? 1 : 0, pointerEvents: shown ? 'auto' : 'none', viewTransitionName: morphName }} className={`glass-panel flex transition-opacity duration-300 w-full flex-col rounded-[28px] md:max-h-[calc(100dvh-8rem)] md:overflow-hidden ${wide ? 'md:w-[min(52vw,760px)]' : 'md:w-[min(48vw,600px)]'} dark:text-mizu-50`}>
          <div data-scroll className="p-5 sm:p-8 md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain">
            <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
            {lead && <div className="mt-1 text-sm text-mizu-700 dark:text-mizu-300">{lead}</div>}
            <div className="mt-5 leading-relaxed">{children}</div>
          </div>
        </section>
      </div>
      )}
    </main>
  )
}
