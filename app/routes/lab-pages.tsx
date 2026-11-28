import { useEffect, useRef } from 'react'
import { workColor, WORKS, type Work } from '../data/works'
import { drawInfoPage, drawNotesPage, loadPageFonts, PAGE_RES, PAGE_W, pageTheme } from '../scene/bookPages'
import { bookStyles, loadBookFonts, type BookStyle } from '../scene/bookStyle'

export function meta() {
  return [{ title: 'Book Pages Lab' }]
}

const ASPECT = 1.42

function Pages({ work, style }: { work: Work; style: BookStyle }) {
  const left = useRef<HTMLCanvasElement>(null)
  const right = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const t = pageTheme(style)
    const paint = () => {
      for (const [c, draw] of [
        [left.current, (g: CanvasRenderingContext2D, W: number, H: number) => drawInfoPage(g, W, H, work, t, 12)],
        [right.current, (g: CanvasRenderingContext2D, W: number, H: number) => drawNotesPage(g, W, H, work, t, 13)],
      ] as const) {
        if (!c) continue
        const g = c.getContext('2d')!
        g.setTransform(PAGE_RES, 0, 0, PAGE_RES, 0, 0)
        draw(g, PAGE_W, PAGE_W * ASPECT)
      }
    }
    paint()
    Promise.all([loadBookFonts(), loadPageFonts(work)]).then(paint)
  }, [work, style])
  const size = { width: PAGE_W * PAGE_RES, height: Math.round(PAGE_W * ASPECT * PAGE_RES) }
  return (
    <figure className="m-0">
      <figcaption className="mb-2 text-sm font-bold">
        {work.title} <span className="opacity-60">{style.layout} / {style.deco} / {style.scheme} / {style.font.id}</span>
      </figcaption>
      <div className="flex">
        <canvas ref={left} {...size} className="w-[340px]" />
        <canvas ref={right} {...size} className="w-[340px]" />
      </div>
    </figure>
  )
}

export default function LabPages() {
  const sorted = [...WORKS].reverse().sort((a, b) => Number(b.featured) - Number(a.featured))
  const styles = bookStyles(sorted, workColor)
  return (
    <main className="fixed inset-0 z-50 overflow-auto bg-neutral-200 p-6 text-neutral-900">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(700px,1fr))] gap-8">
        {sorted.map((w, i) => (
          <Pages key={w.slug} work={w} style={styles[i]} />
        ))}
      </div>
    </main>
  )
}
