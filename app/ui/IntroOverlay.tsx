import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { cleanPath, intro, placeOf } from '../scene/shared'
import { useScene } from '../scene/store'
import { Pop } from './Pop'

export function IntroOverlay() {
  const phase = useScene((s) => s.phase)
  const lite = useScene((s) => s.lite)
  const { pathname } = useLocation()
  const dark = phase === 'boot' && !lite && !placeOf(pathname) && cleanPath(pathname) !== '/profile'
  const [pop, setPop] = useState<{ x: number; y: number; key: number } | null>(null)
  const [veil, setVeil] = useState(true)
  useEffect(() => {
    if (dark) return setVeil(true)
    const t = window.setTimeout(() => setVeil(false), 1100)
    return () => window.clearTimeout(t)
  }, [dark])

  useEffect(() => {
    if (phase !== 'pop') return
    setPop({ x: intro.screen.x * innerWidth, y: intro.screen.y * innerHeight, key: performance.now() })
    const t = window.setTimeout(() => setPop(null), 900)
    return () => window.clearTimeout(t)
  }, [phase])

  return (
    <>
      {veil && <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-lvh bg-night transition-opacity duration-1000"
        style={{ opacity: dark ? 1 : 0, visibility: dark ? 'visible' : 'hidden', transition: 'opacity 1s ease-out, visibility 1s' }}
      />}
      {pop && (
        <div className="pointer-events-none fixed inset-0 z-40">
          <Pop key={pop.key} x={pop.x} y={pop.y} w={70} />
        </div>
      )}
    </>
  )
}
