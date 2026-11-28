import { House } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { site } from '../data/site.config'
import { Dog } from '../dog/Dog'
import { skyAt } from '../lib/sky'

const SleepyDog = lazy(() => import('../scene/SleepyDog'))

const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

export function meta() {
  return [{ title: `404 — ${site.title}` }, { name: 'robots', content: 'noindex, nofollow' }]
}

const STARS = Array.from({ length: 36 }, (_, i) => ({
  x: (i * 37.7 + 11) % 100,
  y: (i * 23.3 + (i % 5) * 9) % 62,
  s: 1.5 + (i % 3),
  d: (i % 7) * 0.45,
}))

const currentHour = () => {
  const q = new URLSearchParams(location.search)
  const h = Number(q.get('hour'))
  if (q.has('hour') && h >= 0 && h < 24) return h
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}

export default function NotFound() {
  const [hour, setHour] = useState(12)
  const [three, setThree] = useState(false)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    setThree(hasWebGL() && !saveData && !new URLSearchParams(location.search).has('lite'))
  }, [])
  useEffect(() => {
    const tick = () => setHour(currentHour())
    tick()
    const t = window.setInterval(tick, 60_000)
    return () => window.clearInterval(t)
  }, [])

  const sky = skyAt(hour)

  return (
    <main
      className="fixed inset-0 grid place-items-center overflow-hidden px-6"
      style={{ background: `linear-gradient(${sky.top}, ${sky.bottom})`, color: sky.text }}
    >
      {sky.night > 0.15 &&
        STARS.map((s, i) => (
          <span
            key={i}
            aria-hidden
            className="absolute rounded-full bg-white"
            style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, opacity: sky.night, animation: `twinkle 2.6s ease-in-out ${s.d}s infinite` }}
          />
        ))}
      <div className="relative flex flex-col items-center gap-3 text-center">
        <h1 className="text-[clamp(4rem,18vw,9rem)] leading-none font-extrabold tracking-tight">404</h1>
        <div className="relative aspect-[4/3] w-[min(86vw,440px,52vh)]">
          {three && (
            <div className={`absolute inset-0 transition-opacity duration-700 [mask-image:linear-gradient(to_bottom,#000_92%,transparent)] ${shown ? 'opacity-100' : 'opacity-0'}`}>
              <Suspense fallback={null}>
                <SleepyDog onReady={() => setShown(true)} />
              </Suspense>
            </div>
          )}
          <div className={`absolute inset-x-[11%] top-[18%] transition-opacity duration-500 ${shown ? 'opacity-0' : 'opacity-100'}`}>
            <Dog pose="sleep" size="100%" />
            <div
              className={`bubble ${sky.night > 0.5 ? 'bubble-night' : ''} pointer-events-none absolute aspect-square w-[34%]`}
              style={{ left: '93%', top: '72.6%', translate: '-14% -86%', transformOrigin: '14% 86%', animation: 'bubble-breathe 3s ease-in-out infinite' }}
            />
          </div>
        </div>
        <p className="mt-2 text-base font-bold">このページは見つかりませんでした。</p>
        <Link
          to="/"
          className="glass fade-hover mt-1 inline-flex items-center gap-2 rounded-full px-6 py-3 font-bold text-mizu-900 dark:text-mizu-50"
        >
          <House size={18} />
          ホームへ
        </Link>
      </div>
    </main>
  )
}
