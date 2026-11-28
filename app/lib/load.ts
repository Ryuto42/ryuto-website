import { useEffect, useEffectEvent, useState } from 'react'

export type Net = 'instant' | 'fast' | 'normal' | 'slow' | 'jitter'

export const NETS: { id: Net; label: string }[] = [
  { id: 'instant', label: '一瞬' },
  { id: 'fast', label: '速い' },
  { id: 'normal', label: 'ふつう' },
  { id: 'slow', label: '遅い' },
  { id: 'jitter', label: 'ムラあり' },
]

const PLANS: Record<Net, [number, number][]> = {
  instant: [[110, 1]],
  fast: [[150, 0.3], [300, 0.72], [480, 1]],
  normal: [[200, 0.15], [500, 0.35], [900, 0.56], [1300, 0.8], [1700, 1]],
  slow: [[400, 0.08], [1200, 0.2], [2000, 0.33], [2800, 0.5], [3600, 0.7], [4400, 0.87], [5000, 1]],
  jitter: [[200, 0.12], [500, 0.38], [1900, 0.42], [2300, 0.78], [3400, 0.8], [3700, 1]],
}

export function useLoadProgress(net: Net, onFrame: (shown: number, now: number) => void) {
  const [done, setDone] = useState(false)
  const frame = useEffectEvent(onFrame)

  useEffect(() => {
    const plan = PLANS[net]
    const start = performance.now()
    let last = start
    let shown = 0
    let raf = 0
    const tick = (now: number) => {
      const t = now - start
      let target = 0
      for (const [at, v] of plan) if (t >= at) target = v
      const dt = (now - last) / 1000
      last = now
      shown += (target - shown) * (1 - Math.exp(-dt * 9))
      if (target === 1 && shown > 0.985) {
        frame(1, now)
        setDone(true)
        return
      }
      frame(shown, now)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [net])

  return done
}

export function useAfter(ms: number, when = true) {
  const [hit, setHit] = useState(false)
  useEffect(() => {
    if (!when) return
    const t = setTimeout(() => setHit(true), ms)
    return () => clearTimeout(t)
  }, [ms, when])
  return hit
}
