import { useLayoutEffect } from 'react'
import { PrefetchPageLinks } from 'react-router'
import { site } from '../data/site.config'
import { WORKS } from '../data/works'
import { fadeOnly, morphTo, worksScroll, worksSel } from '../scene/shared'
import { PlacePage } from '../ui/PlacePage'
import { WorkChips, WorkThumb } from '../ui/WorkBits'

export function meta() {
  return [{ title: `Works — ${site.title}` }, { name: 'description', content: `${site.name} が作ったもの` }]
}

function revealCard(card: HTMLElement) {
  const sc = scrollerOf(card)
  if (!sc) return
  const page = sc === document.scrollingElement
  const box = page ? { top: 0, bottom: innerHeight } : sc.getBoundingClientRect()
  const r = card.getBoundingClientRect()
  const pad = page ? 96 : 12
  if (r.top < box.top + pad) sc.scrollTop -= box.top + pad - r.top
  else if (r.bottom > box.bottom - pad) sc.scrollTop += r.bottom - (box.bottom - pad)
}

function scrollerOf(el: Element | null) {
  const inner = el?.closest<HTMLElement>('[data-scroll]') ?? document.querySelector<HTMLElement>('main [data-scroll]')
  if (inner && inner.scrollHeight > inner.clientHeight + 1 && getComputedStyle(inner).overflowY !== 'visible') return inner
  return document.scrollingElement as HTMLElement | null
}

export default function Works() {
  useLayoutEffect(() => {
    const panel = document.querySelector<HTMLElement>('main [data-scroll]')
    const sc = scrollerOf(panel)
    if (sc) sc.scrollTop = worksScroll.top
    const card = worksScroll.slug && document.querySelector<HTMLElement>(`[data-work-card="${worksScroll.slug}"]`)
    if (card) revealCard(card)
  }, [])
  const open = (slug: string, card: HTMLElement) => {
    for (const el of document.querySelectorAll<HTMLElement>('[data-work-card]')) el.style.viewTransitionName = ''
    if (!fadeOnly()) card.style.viewTransitionName = `work-${slug}`
    revealCard(card)
    worksScroll.top = scrollerOf(card)?.scrollTop ?? 0
    morphTo(`/works/${slug}`)
  }
  return (
    <PlacePage wide morphName="works-list" title="Works">
      {WORKS.length > 0 && <PrefetchPageLinks page={`/works/${WORKS[0].slug}`} />}
      {WORKS.length === 0 ? (
        <p className="text-mizu-700 dark:text-mizu-300">準備中です。</p>
      ) : (
        <ul className="space-y-3">
          {WORKS.map((w) => (
            <li key={w.slug} onPointerEnter={() => (worksSel.hover = w.slug)} onPointerLeave={() => worksSel.hover === w.slug && (worksSel.hover = null)}>
              <div
                role="link"
                tabIndex={0}
                onClick={(e) => open(w.slug, e.currentTarget)}
                onKeyDown={(e) => e.key === 'Enter' && open(w.slug, e.currentTarget)}
                data-work-card={w.slug}
                style={{ viewTransitionName: worksScroll.slug === w.slug && !fadeOnly() ? `work-${w.slug}` : undefined }}
                className="group flex cursor-pointer gap-4 rounded-2xl border border-white/50 bg-white/40 p-3 fade-hover dark:border-white/10 dark:bg-white/5"
              >
                <WorkThumb work={w} className="aspect-[16/10] w-28 shrink-0 self-center rounded-xl sm:w-36" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-0.5">
                  <h2 className="truncate text-base font-bold">{w.title}</h2>
                  <p className="line-clamp-2 text-sm text-mizu-800 dark:text-mizu-200">{w.description ?? w.summary?.paragraph ?? '説明はまだありません。'}</p>
                  <div className="mt-auto pt-1">
                    <WorkChips work={w} language={false} />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </PlacePage>
  )
}
