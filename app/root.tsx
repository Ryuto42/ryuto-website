import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { House, RotateCw } from 'lucide-react'
import { Dog } from './dog/Dog'
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation, useMatches, useNavigate } from 'react-router'
import fontsHref from './fonts.css?url'
import './styles.css'
import { cleanPath, focus, intro, isPageSwap, motion, nav, placeOf, view } from './scene/shared'
import { getScene, nowHour, setScene, useScene } from './scene/store'
import { loadSettings, onSettings, THEME_COLOR, themeBootScript } from './lib/settings'
import { skyAt } from './lib/sky'
import { startModels } from './scene/loader'
import { initialQuality } from './scene/quality'
import { IntroOverlay } from './ui/IntroOverlay'
import { Guide } from './ui/Guide'
import { IrisOverlay } from './ui/IrisOverlay'
import { LoadCounter } from './ui/LoadCounter'
import { PcScreen } from './ui/PcScreen'
import { SiteNav } from './ui/SiteNav'
import { StageBoundary } from './ui/StageBoundary'
import { ThingHint } from './ui/ThingHint'
import { HoverHint, ZoneHint } from './ui/ZoneHint'

const Stage = lazy(() => import('./scene/Stage'))

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content={THEME_COLOR.light} />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <Meta />
        <Links />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var c=navigator.connection;if(c&&(c.saveData||/2g/.test(c.effectiveType||'')))return;var l=document.createElement('link');l.rel='stylesheet';l.href=${JSON.stringify(fontsHref)};document.head.appendChild(l)})()`,
          }}
        />
        <noscript>
          <link rel="stylesheet" href={fontsHref} />
          <style>{'.site-nav{opacity:1!important;pointer-events:auto!important}'}</style>
        </noscript>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function Root() {
  const [mounted, setMounted] = useState(false)
  const pathname = cleanPath(useLocation().pathname)
  const leaf = useMatches().at(-1)?.id
  const standalone = leaf === 'routes/not-found' || leaf === 'routes/card'
  const navigate = useNavigate()

  const lite = useScene((s) => s.lite)
  const phase = useScene((s) => s.phase)
  const directPlace = useRef(!!placeOf(pathname))
  const hour = useScene((s) => s.hour)
  const tier = useScene((s) => s.tier)

  useEffect(() => {
    document.documentElement.classList.toggle('lg-low', tier === 'low')
  }, [tier])

  useEffect(() => {
    const rm = matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => {
      const { theme, motion: m } = loadSettings()
      const dark = theme === 'dark' || (theme === 'auto' && skyAt(getScene().hour ?? nowHour()).night > 0.5)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light)
      motion.reduced = m === 'reduce' || (m === 'auto' && rm.matches)
    }
    apply()
    rm.addEventListener('change', apply)
    const off = onSettings(apply)
    const t = window.setInterval(apply, 60_000)
    return () => {
      rm.removeEventListener('change', apply)
      off()
      window.clearInterval(t)
    }
  }, [hour])

  useEffect(() => {
    setMounted(true)
    const m = loadSettings().motion
    motion.reduced = m === 'reduce' || (m === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches)
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    const q = new URLSearchParams(location.search)
    const lite = !hasWebGL() || !!saveData || q.has('lite')
    setScene({ lite, ...initialQuality() })
    if (!lite && !standalone) startModels()
    const h = Number(q.get('hour'))
    if (q.has('hour') && h >= 0 && h < 24) setScene({ hour: h })
    if (motion.reduced) intro.skip = true
    if (pathname === '/profile') {
      focus.p = 1
      intro.skip = true
    } else setScene({ focusPage: false })
    const place = placeOf(pathname)
    if (place) {
      view.want = view.at = place
      view.p = view.cam = view.page = 1
      intro.skip = true
      setScene({ anim: 'sit' })
    } else setScene({ placePage: null })
  }, [])

  useEffect(() => {
    nav.go = (to, opts) => navigate(to, opts)
  }, [navigate])

  const uaSwipe = useRef(0)
  useEffect(() => {
    let edgeAt = -1e9
    const onTouch = (e: TouchEvent) => {
      const x = e.touches[0]?.clientX ?? 0
      if (x < 28 || x > innerWidth - 28) edgeAt = performance.now()
    }
    const onPop = (e: PopStateEvent) => {
      const ua = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition
      if (!ua && performance.now() - edgeAt >= 1500) return
      uaSwipe.current = performance.now()
      if (!getScene().lite) snapTo(cleanPath(location.pathname))
    }
    addEventListener('touchstart', onTouch, { passive: true })
    addEventListener('popstate', onPop)
    return () => {
      removeEventListener('touchstart', onTouch)
      removeEventListener('popstate', onPop)
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('page-scroll', scrollsPage(pathname) || pathname === '/profile')
    root.classList.toggle('profile-page', pathname === '/profile')
    if (scrollsPage(pathname) || pathname === '/profile') return
    const top = () => window.scrollY !== 0 && window.scrollTo(0, 0)
    top()
    const raf = requestAnimationFrame(top)
    const t = window.setTimeout(top, 400)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(t)
    }
  }, [pathname])

  useEffect(() => {
    if (!scrollsPage(pathname)) return
    const root = document.documentElement
    const measure = () => {
      const docH = Math.max(document.body.offsetHeight, innerHeight)
      root.style.setProperty('--doc-h', `${docH}px`)
      root.style.setProperty('--max-scroll', `${Math.max(0, docH - root.clientHeight)}px`)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      removeEventListener('resize', measure)
    }
  }, [pathname])

  const prevPath = useRef<string | null>(null)
  useEffect(() => {
    focus.want = pathname === '/profile' ? 'profile' : null
    view.want = placeOf(pathname)
    const swiped = performance.now() - uaSwipe.current < 1000
    uaSwipe.current = 0
    if ((swiped || isPageSwap(prevPath.current, pathname)) && !getScene().lite) snapTo(pathname)
    prevPath.current = pathname
    if (getScene().lite) {
      view.at = view.want
      view.p = view.cam = view.page = view.want ? 1 : 0
      focus.p = focus.page = focus.want ? 1 : 0
      focus.iris = focus.cam = 0
      setScene({ placePage: view.want, focusPage: !!focus.want })
    }
  }, [pathname, lite])

  if (standalone) return <Outlet />

  return (
    <>
      <div className={scrollsPage(pathname) ? 'pin-frame fixed inset-0 -z-10' : 'contents'}>
      <div className={`-z-10 bg-mizu-100 dark:bg-mizu-950 ${scrollsPage(pathname) ? 'pin-room fixed inset-0 touch-pan-y' : `absolute inset-x-0 top-0 h-[calc(100lvh+var(--below))] ${pathname === '/profile' ? 'touch-pan-y' : 'touch-none'}`}`}>
        {mounted && lite === false && (
          <div className="absolute inset-0 transition-opacity duration-1000 ease-out" style={{ opacity: phase === 'boot' || (directPlace.current && phase !== 'ready') ? 0 : 1 }}>
          <StageBoundary>
            <Suspense fallback={null}>
              <Stage />
            </Suspense>
          </StageBoundary>
          </div>
        )}
      </div>
      </div>
      <IntroOverlay />
      <IrisOverlay />
      <PcScreen />
      <SiteNav />
      <Guide />
      <LoadCounter />
      <ZoneHint />
      <HoverHint />
      <ThingHint />
      <Outlet />
    </>
  )
}

const scrollsPage = (pathname: string) => placeOf(pathname) === 'works' || placeOf(pathname) === 'contact'

function snapTo(pathname: string) {
  focus.want = pathname === '/profile' ? 'profile' : null
  view.want = placeOf(pathname)
  view.at = view.want
  view.p = view.cam = view.page = view.want ? 1 : 0
  focus.p = focus.want ? 1 : 0
  setScene({ placePage: view.want, focusPage: !!focus.want })
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

export function ErrorBoundary() {
  const sky = skyAt(12)
  return (
    <main className="fixed inset-0 grid place-items-center px-6 text-center" style={{ background: `linear-gradient(${sky.top}, ${sky.bottom})`, color: sky.text }}>
      <div className="flex flex-col items-center gap-4">
        <div className="w-[min(60vw,240px)]">
          <Dog pose="surprised" size="100%" />
        </div>
        <h1 className="text-2xl font-extrabold">うまく表示できませんでした</h1>
        <p className="text-sm">読み込み直すと直ることがあります。</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => location.reload()} className="glass fade-hover inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-bold text-mizu-900 dark:text-mizu-50">
            <RotateCw size={16} />
            読み込み直す
          </button>
          <a href="/" className="glass fade-hover inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-bold text-mizu-900 dark:text-mizu-50">
            <House size={16} />
            ホームへ
          </a>
        </div>
      </div>
    </main>
  )
}
