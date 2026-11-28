import { ArrowLeft, BookOpen, Laptop, Mail, User } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { cleanPath, goBack, pageTo } from '../scene/shared'
import { useScene } from '../scene/store'

const LINKS = [
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/works', label: 'Works', icon: BookOpen },
  { to: '/about', label: 'About', icon: Laptop },
  { to: '/contact', label: 'Contact', icon: Mail },
]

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

  return (
    <>
      <nav aria-label="ページ" style={{ ...style, viewTransitionName: 'site-nav' }} className="site-nav fixed top-10 left-6 z-[60] hidden max-w-[calc(100vw-3rem)] items-center gap-2 overflow-x-auto p-0.5 transition-opacity duration-700 sm:flex">
        <button
          type="button"
          onClick={back}
          tabIndex={home ? -1 : undefined}
          aria-hidden={home || undefined}
          style={{ opacity: home ? 0 : 1, pointerEvents: home ? 'none' : undefined, transition: 'opacity .5s ease' }}
          className="glass fade-hover flex h-10 shrink-0 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-bold text-mizu-900 dark:text-mizu-50"
        >
          <ArrowLeft size={16} />
          Back
        </button>
        <div className="glass flex shrink-0 items-center gap-0.5 rounded-full p-1">
          {LINKS.map(({ to, label, icon: Icon }) => {
            const on = pathname === to || pathname.startsWith(to + '/')
            return (
              <Link
                key={to}
                to={to}
                prefetch="render"
                onClick={go(to, on)}
                aria-current={on ? 'page' : undefined}
                className={`fade-hover flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors duration-300 ${on ? 'bg-white/60 text-mizu-600 shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:bg-white/12 dark:text-mizu-100' : 'text-mizu-900 dark:text-mizu-50'}`}
              >
                <Icon size={15} />
                {label}
              </Link>
            )
          })}
        </div>
      </nav>

      <div className="pointer-events-none fixed top-3 left-4 z-[60] sm:hidden" style={{ opacity: shown && !home ? 1 : 0, transition: 'opacity .5s ease', viewTransitionName: 'site-back' }}>
        <button
          type="button"
          onClick={back}
          aria-label="Back"
          tabIndex={home ? -1 : undefined}
          style={{ pointerEvents: shown && !home ? 'auto' : 'none' }}
          className="glass fade-hover flex h-10 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-bold text-mizu-900 dark:text-mizu-50"
        >
          <ArrowLeft size={16} />
          Back
        </button>
      </div>

      <div style={{ opacity: style.opacity, viewTransitionName: 'site-nav-bar' }} className="site-nav pointer-events-none fixed inset-x-0 bottom-[calc(14px+env(safe-area-inset-bottom))] z-[60] flex justify-center transition-opacity duration-700 sm:hidden">
      <nav aria-label="ページ" style={{ pointerEvents: shown ? 'auto' : 'none' }} className="glass flex items-center gap-1 rounded-full p-1.5 text-mizu-900 dark:text-mizu-50">
        {LINKS.map(({ to, label, icon: Icon }) => {
          const on = pathname === to || pathname.startsWith(to + '/')
          return (
            <Link
              key={to}
              to={to}
              prefetch="render"
              onClick={go(to, on)}
              aria-label={label}
              aria-current={on ? 'page' : undefined}
              className={`grid size-11 place-items-center rounded-full transition-colors duration-300 ${on ? 'bg-white/60 text-mizu-600 shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:bg-white/12 dark:text-mizu-100' : ''}`}
            >
              <Icon size={21} />
            </Link>
          )
        })}
      </nav>
      </div>
    </>
  )
}
