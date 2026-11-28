import { useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'
import { useLoadProgress, type Net } from '../../../lib/load'

export type Phase = 'loading' | 'ripe' | 'pop' | 'intro' | 'home'

const wobble = (now: number) => 1 + Math.sin(now / 240) * 0.04

export function useIntro(net: Net, bubble: RefObject<HTMLElement | null>, pct?: RefObject<HTMLElement | null>, introMs = 1400) {
  const done = useLoadProgress(net, (p, now) => {
    const b = bubble.current
    if (b) {
      const s = 0.3 + p * 1.0
      const w = wobble(now)
      b.style.scale = `${s * w} ${s / w}`
    }
    if (pct?.current) pct.current.textContent = `${Math.round(p * 100)}%`
  })
  const [phase, setPhase] = useState<Phase>('loading')
  useEffect(() => {
    if (!done) return
    const steps: [Phase, number][] = [
      ['ripe', 0],
      ['pop', 320],
      ['intro', 320 + 480],
      ['home', 320 + 480 + introMs],
    ]
    const ts = steps.map(([p, at]) => setTimeout(() => setPhase(p), at))
    return () => ts.forEach(clearTimeout)
  }, [done, introMs])
  return phase
}

export function useCenterIn(stage: RefObject<HTMLElement | null>, el: RefObject<HTMLElement | null>, when: boolean) {
  const [c, setC] = useState<{ x: number; y: number; w: number } | null>(null)
  useLayoutEffect(() => {
    if (!when || !stage.current || !el.current) return
    const s = stage.current.getBoundingClientRect()
    const b = el.current.getBoundingClientRect()
    setC({ x: b.left - s.left + b.width / 2, y: b.top - s.top + b.height / 2, w: b.width })
  }, [when, stage, el])
  return c
}

export function NoseBubble({ bref, phase, tint, size = '28%' }: { bref: RefObject<HTMLDivElement | null>; phase: Phase; tint?: 'night'; size?: string }) {
  const hidden = phase === 'pop' || phase === 'intro' || phase === 'home'
  return (
    <div
      ref={bref}
      className={`bubble pointer-events-none absolute aspect-square ${tint === 'night' ? 'bubble-night' : ''}`}
      style={{
        width: size,
        left: '91%',
        top: '70%',
        translate: '-14% -86%',
        transformOrigin: '14% 86%',
        scale: 0.3,
        opacity: hidden ? 0 : 1,
        animation: phase === 'ripe' ? 'bubble-ripe .16s ease-in-out infinite alternate' : undefined,
      }}
    />
  )
}

export function Pop({ x, y, w, mode = 'burst' }: { x: number; y: number; w: number; mode?: 'burst' | 'rise' }) {
  const count = mode === 'rise' ? 16 : 12
  return (
    <div className="pointer-events-none absolute z-50" style={{ left: x, top: y }}>
      <div className="absolute -translate-1/2 rounded-full border-[3px] border-white/90" style={{ width: w * 1.1, height: w * 1.1, animation: 'pop-ring .38s ease-out forwards' }} />
      {Array.from({ length: count }, (_, i) => {
        const a = mode === 'rise' ? -160 + (i / (count - 1)) * 140 : (i * 360) / count + (i % 2) * 11
        const d = mode === 'rise' ? w * (1.6 + ((i * 7) % 5) * 0.55) : w * (0.55 + (i % 3) * 0.18)
        return (
          <span
            key={i}
            className={mode === 'rise' ? 'drop drop-star' : 'drop'}
            style={{ '--a': `${a}deg`, '--d': `${d}px`, '--sz': `${5 + (i % 3) * 2.5}px`, animationDelay: mode === 'rise' ? `0s, ${0.9 + (i % 4) * 0.3}s` : undefined } as CSSProperties}
          />
        )
      })}
      <span
        className="absolute -translate-x-1/2 -translate-y-[190%] text-2xl font-extrabold whitespace-nowrap text-white"
        style={{ animation: 'pop-text .7s ease forwards', textShadow: '0 2px 10px rgb(20 60 100 / .5)' }}
      >
        パチン!
      </span>
    </div>
  )
}
