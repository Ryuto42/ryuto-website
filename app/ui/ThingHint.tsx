import { useEffect } from 'react'
import { setScene, useScene } from '../scene/store'

export function ThingHint() {
  const thing = useScene((s) => s.thing)

  useEffect(() => {
    if (!thing) return
    const t = window.setTimeout(() => setScene({ thing: null }), 2200)
    return () => window.clearTimeout(t)
  }, [thing])

  if (!thing) return null
  return (
    <div
      key={thing.key}
      role="status"
      className="pointer-events-none fixed z-20 -translate-x-1/2 -translate-y-[130%] rounded-full bg-white/95 px-4 py-2 text-sm font-bold whitespace-nowrap text-mizu-800 shadow-[0_6px_20px_rgba(29,87,124,0.18)]"
      style={{ left: thing.x, top: thing.y, animation: 'hint-in .28s var(--ease-spring) both' }}
    >
      {thing.text}
    </div>
  )
}
