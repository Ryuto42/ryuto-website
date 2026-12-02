import { ArrowLeft, BookOpen, Laptop, Mail, User } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { cleanPath, goBack, pageTo } from '../scene/shared'
import { useScene } from '../scene/store'

const LINKS = [
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/works', label: 'Works', icon: BookOpen },
  { to: '/about', label: 'About', icon: Laptop },
  { to: '/contact', label: 'Contact', icon: Mail },
]

const MORPH = [
  { scale: '1 1', offset: 0 },
  { scale: '1.13 0.93', offset: 0.38 },
  { scale: '0.98 1.02', offset: 0.7 },
  { scale: '1 1', offset: 1 },
]

function Capsule({ index }: { index: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const last = useRef(index)
  const wasShown = useRef(false)
  useLayoutEffect(() => {
    const root = ref.current?.parentElement
    if (!root) return
    const measure = () => {
      const link = root.querySelectorAll<HTMLElement>('a')[index]
      if (!link || index < 0 || !link.offsetWidth) return
      setBox({ x: link.offsetLeft, y: link.offsetTop, w: link.offsetWidth, h: link.offsetHeight })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(root)
    return () => ro.disconnect()
  }, [index])
  useLayoutEffect(() => {
    if (index >= 0 && last.current >= 0 && last.current !== index) ref.current?.animate(MORPH, { duration: 440, easing: 'linear' })
    if (index >= 0) last.current = index
  }, [index])
  const shown = index >= 0 && !!box
  const slide = wasShown.current && shown
  useLayoutEffect(() => {
    wasShown.current = shown
  })
  return (
    <span
      ref={ref}
      aria-hidden
      className="glass-selection pointer-events-none absolute rounded-full"
      style={{
        left: 0,
        top: 0,
        transform: `translate(${box?.x ?? 0}px, ${box?.y ?? 0}px)`,
        width: box?.w ?? 0,
        height: box?.h ?? 0,
        opacity: shown ? 1 : 0,
        transition: slide ? 'transform .44s cubic-bezier(0.33, 1.12, 0.35, 1), width .44s cubic-bezier(0.33, 1.12, 0.35, 1), opacity .26s ease' : 'opacity .26s ease',
      }}
    />
  )
}

export function SiteNav() {
  const pathname = cleanPath(useLocation().pathname)
  const home = pathname === '/'
  const shown = useScene((s) => !home || s.phase === 'ready' || s.lite === true)
  const back = goBack
  const go = (to: string, on: boolean) => (e: React.MouseEvent) => {
    if (home || on) return
    e.preventDefault()
    pageTo(to)
  }
  const style = { opacity: shown ? 1 : 0, pointerEvents: shown ? undefined : 'none' } as const
  const active = LINKS.findIndex(({ to }) => pathname === to || pathname.startsWith(to + '/'))
  const on = 'text-mizu-600 dark:text-mizu-200'

  return (
    <>
      <nav aria-label="ページ" style={style} className="site-nav fixed top-10 left-6 z-[60] hidden max-w-[calc(100vw-3rem)] items-center gap-2 p-0.5 transition-opacity duration-700 sm:flex">
        <button
          type="button"
          onClick={back}
          tabIndex={home ? -1 : undefined}
          aria-hidden={home || undefined}
          data-vt="nav-back"
          style={{ opacity: home ? 0 : 1, pointerEvents: home ? 'none' : undefined, transition: 'opacity .5s ease', viewTransitionName: shown ? 'nav-back' : 'none' }}
          className="glass fade-hover flex h-10 shrink-0 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-bold text-mizu-900 dark:text-mizu-50"
        >
          <ArrowLeft size={16} />
          Back
        </button>
        <div data-glass="bar" data-vt="nav-bar" style={{ viewTransitionName: shown ? 'nav-bar' : 'none' }} className="glass flex shrink-0 items-center gap-0.5 rounded-full p-1">
          <Capsule index={active} />
          {LINKS.map(({ to, label, icon: Icon }, i) => (
              <Link
                key={to}
                to={to}
                prefetch="render"
                onClick={go(to, i === active)}
                aria-current={i === active ? 'page' : undefined}
                className={`fade-hover relative flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors duration-300 ${i === active ? on : 'text-mizu-900 dark:text-mizu-50'}`}
              >
                <Icon size={15} />
                {label}
              </Link>
            ))}
        </div>
      </nav>

      <div className="pointer-events-none fixed top-3 left-4 z-[60] sm:hidden" style={{ opacity: shown && !home ? 1 : 0, transition: 'opacity .5s ease' }}>
        <button
          type="button"
          onClick={back}
          aria-label="Back"
          tabIndex={home ? -1 : undefined}
          data-vt="nav-back-m"
          style={{ pointerEvents: shown && !home ? 'auto' : 'none', viewTransitionName: shown && !home ? 'nav-back-m' : 'none' }}
          className="glass fade-hover flex h-10 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-bold text-mizu-900 dark:text-mizu-50"
        >
          <ArrowLeft size={16} />
          Back
        </button>
      </div>

      <div style={{ opacity: style.opacity }} className="site-nav pointer-events-none fixed inset-x-0 bottom-[calc(14px+env(safe-area-inset-bottom))] z-[60] flex justify-center transition-opacity duration-700 sm:hidden">
        <nav aria-label="ページ" data-glass="bar" data-vt="nav-bar-m" style={{ pointerEvents: shown ? 'auto' : 'none', viewTransitionName: shown ? 'nav-bar-m' : 'none' }} className="glass flex items-center gap-1 rounded-full p-1.5 text-mizu-900 dark:text-mizu-50">
          <Capsule index={active} />
          {LINKS.map(({ to, label, icon: Icon }, i) => (
            <Link
              key={to}
              to={to}
              prefetch="render"
              onClick={go(to, i === active)}
              aria-label={label}
              aria-current={i === active ? 'page' : undefined}
              className={`relative grid size-11 place-items-center rounded-full transition-colors duration-300 ${i === active ? on : ''}`}
            >
              <Icon size={21} />
            </Link>
          ))}
        </nav>
      </div>
    </>
  )
}
