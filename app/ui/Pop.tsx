import type { CSSProperties } from 'react'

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
        className="absolute -translate-x-1/2 -translate-y-[190%] text-2xl font-bold whitespace-nowrap text-white"
        style={{ animation: 'pop-text .7s ease forwards', textShadow: '0 2px 10px rgb(20 60 100 / .5)' }}
      >
        パチン!
      </span>
    </div>
  )
}
