import { useEffect, useRef, useState } from 'react'
import { zoneById } from '../scene/nav/zones'
import { useLocation } from 'react-router'
import { cleanPath, hintSpot, hoverSpot, zoneGo } from '../scene/shared'
import { useScene } from '../scene/store'

export function ZoneHint() {
  const zone = useScene((s) => s.zone)
  const el = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!zone) return
    let raf = 0
    const tick = () => {
      if (el.current) el.current.style.transform = `translate(${hintSpot.x}px, ${hintSpot.y}px) translate(-50%, -100%)`
      raf = requestAnimationFrame(tick)
    }
    tick()
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.key !== 'Enter' || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON'))) return
      e.preventDefault()
      zoneGo.enter(zone)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
    }
  }, [zone])

  if (!zone) return null
  return (
    <button
      ref={el}
      type="button"
      onClick={() => zoneGo.enter(zone)}
      className="fixed top-0 left-0 z-20 flex items-center gap-2 rounded-full bg-white py-2 pr-2 pl-4 text-sm font-bold whitespace-nowrap text-mizu-800 shadow-[0_6px_20px_rgba(29,87,124,0.22)] fade-hover"
      style={{ animation: 'hint-in .28s var(--ease-spring) both' }}
    >
      {zoneById(zone).label}
      <kbd className="hidden rounded-full bg-mizu-100 px-2 py-0.5 font-sans text-xs text-mizu-700 sm:inline">Enter</kbd>
    </button>
  )
}

export function HoverHint() {
  const text = useScene((s) => s.hover)
  const home = cleanPath(useLocation().pathname) === '/'
  const el = useRef<HTMLDivElement>(null)
  const [last, setLast] = useState<string | null>(null)
  if (text && text !== last) setLast(text)
  const on = !!text && home

  useEffect(() => {
    if (!last) return
    let raf = 0
    const tick = () => {
      if (el.current) el.current.style.transform = `translate(${hoverSpot.x}px, ${hoverSpot.y - 18}px) translate(-50%, -100%)`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [last])

  useEffect(() => {
    if (on) return
    const t = window.setTimeout(() => setLast(null), 220)
    return () => window.clearTimeout(t)
  }, [on])

  if (!last || !home) return null
  return (
    <div
      ref={el}
      aria-hidden
      className={`pointer-events-none fixed top-0 left-0 z-20 flex items-center gap-2 rounded-full bg-white py-2 pr-2 pl-4 text-sm font-bold whitespace-nowrap text-mizu-800 shadow-[0_6px_20px_rgba(29,87,124,0.22)] transition-opacity duration-200 starting:opacity-0 ${on ? 'opacity-100' : 'opacity-0'}`}
    >
      <span>{last}</span>
      <kbd className="rounded-full bg-mizu-100 px-2 py-0.5 font-sans text-xs text-mizu-700">クリック</kbd>
    </div>
  )
}
