import { useEffect, useRef } from 'react'
import { avatarSpot, FACE_FILL, focus } from '../scene/shared'

const DARK = '#151d26'
const PAGE = '#eef8fd'
const PAGE_DARK = '#172330'

export function IrisOverlay() {
  const veil = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const seen = { direct: null as boolean | null, reveal: 1, still: 0, wait: 0, x: 0, y: 0, r: 0 }
    const tick = () => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (focus.r > 0) {
        if (seen.direct === null) {
          seen.direct = focus.p >= 1
          seen.reveal = seen.direct ? 0 : 1
        }
        if (seen.reveal < 1) {
          const home = avatarSpot(innerWidth)
          const moved = Math.abs(focus.x - seen.x) + Math.abs(focus.y - seen.y) + Math.abs(focus.r - seen.r)
          seen.still = moved < 0.6 && Math.hypot(focus.x - home.x, focus.y - home.y) < 1.5 ? seen.still + 1 : 0
          seen.wait += dt
          if (seen.still > 8 || seen.wait > 2.5) seen.reveal = Math.min(1, seen.reveal + dt / 0.45)
        }
        seen.x = focus.x
        seen.y = focus.y
        seen.r = focus.r
      } else if (focus.p === 0) seen.direct = null
      const v = veil.current
      const g = ring.current
      if (v && g) {
        const show = focus.iris > 0.001 || focus.page > 0.001
        v.style.display = g.style.display = show ? 'block' : 'none'
        if (show) {
          const w = innerWidth
          const h = innerHeight
          const k = focus.iris * focus.iris * (3 - 2 * focus.iris)
          const target = focus.r > 0 ? focus.r / FACE_FILL : 0
          const spot = avatarSpot(w)
          const x = focus.r > 0 ? focus.x : spot.x
          const y = focus.r > 0 ? focus.y : spot.y
          const r = Math.hypot(w, h) * (1 - k) + target * k
          const reveal = focus.r > 0 ? seen.reveal * seen.reveal * (3 - 2 * seen.reveal) : 1
          const mask = `radial-gradient(circle at ${x}px ${y}px, rgb(0 0 0 / ${1 - reveal}) ${r}px, #000 ${r + 1}px)`
          v.style.maskImage = mask
          v.style.webkitMaskImage = mask
          const top = v.firstElementChild as HTMLElement | null
          if (top) {
            top.style.background = document.documentElement.classList.contains('dark') ? PAGE_DARK : PAGE
            top.style.opacity = String(focus.page)
          }
          g.style.transform = `translate(${x - r}px, ${y - r}px)`
          g.style.width = g.style.height = `${2 * r}px`
          g.style.opacity = String(focus.page * (target > 0 ? reveal : 0))
        }
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <>
      <div ref={veil} aria-hidden className="absolute inset-x-0 top-0 z-30 h-[calc(100lvh+var(--below))]" style={{ display: 'none', background: DARK }}>
        <div className="absolute inset-0" />
      </div>
      <div
        ref={ring}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 z-30 rounded-full shadow-[0_0_0_5px_#fff,0_6px_24px_rgba(29,87,124,0.18)]"
        style={{ display: 'none' }}
      />
    </>
  )
}
