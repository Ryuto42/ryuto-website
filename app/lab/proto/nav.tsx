import { startTransition, useState, ViewTransition, type RefObject } from 'react'
import { ArrowLeft } from 'lucide-react'
import { PageBody } from './transitions'

export type SubPage = 'profile' | 'works'
type Point = { x: number; y: number }

export function useCircleNav(stage: RefObject<HTMLElement | null>) {
  const [page, setPage] = useState<SubPage | null>(null)

  const setOrigin = (p: Point) => {
    const s = stage.current?.getBoundingClientRect()
    if (!s) return
    document.documentElement.style.setProperty('--cx', `${p.x - s.left}px`)
    document.documentElement.style.setProperty('--cy', `${p.y - s.top}px`)
  }

  const go = (next: SubPage, from: Point | Element) => {
    if (from instanceof Element) {
      const r = from.getBoundingClientRect()
      setOrigin({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
    } else setOrigin(from)
    startTransition(() => setPage(next))
  }
  const back = () => startTransition(() => setPage(null))

  return { page, go, back }
}

export function PageLayer({ nav, dark, enter = 'circle', exit = 'circle-out' }: { nav: ReturnType<typeof useCircleNav>; dark: boolean; enter?: string; exit?: string }) {
  if (!nav.page) return null
  return (
    <ViewTransition key={nav.page} enter={enter} exit={exit}>
      <div className="absolute inset-0 z-40">
        <PageBody page={nav.page} dark={dark} />
        <button
          onClick={nav.back}
          className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-2 text-sm font-bold text-ink shadow backdrop-blur"
        >
          <ArrowLeft size={16} />
          もどる
        </button>
      </div>
    </ViewTransition>
  )
}
