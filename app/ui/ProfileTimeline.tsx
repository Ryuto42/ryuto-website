import type { LucideIcon } from 'lucide-react'
import { ArrowDownUp, ArrowUpRight, BadgeCheck, Baby, Briefcase, GraduationCap, LayoutList, Trophy } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { site, withGrade, type Timeline } from '../data/site.config'

type Cat = 'life' | 'education' | 'work' | 'award' | 'cert'
type Item = { key: string; cat: Cat; y: number | null; m: number; d: number; when?: string; title: string; note?: string; href?: string; linkLabel?: string }
type Filter = Cat | 'all'

const CATS: { id: Filter; label: string; icon: LucideIcon; color: string }[] = [
  { id: 'all', label: 'All', icon: LayoutList, color: '#26384b' },
  { id: 'education', label: 'Education', icon: GraduationCap, color: '#7a72c4' },
  { id: 'work', label: 'Work', icon: Briefcase, color: '#3d86b8' },
  { id: 'award', label: 'Award', icon: Trophy, color: '#c99a2e' },
  { id: 'cert', label: 'License', icon: BadgeCheck, color: '#c46f5f' },
]
const LIFE = { label: 'Life', icon: Baby, color: '#e08aa5' }
const catOf = (id: Cat) => (id === 'life' ? LIFE : CATS.find((c) => c.id === id)!)

function parseWhen(when?: string) {
  const m = when?.match(/(\d{4})年(?:(\d{1,2})月)?(?:(\d{1,2})日)?/)
  return m ? { y: Number(m[1]), m: Number(m[2] ?? 1), d: Number(m[3] ?? 1) } : { y: null, m: 0, d: 0 }
}

const toItems = (list: Timeline[], cat: Cat): Item[] =>
  list.map((t) => ({ key: `${cat}:${t.what}`, cat, ...parseWhen(t.when), when: t.when, title: t.what, note: t.note, href: t.links?.[0]?.url, linkLabel: t.links?.[0]?.label }))

function allItems(): Item[] {
  const p = site.profile
  return [...toItems([p.born], 'life'), ...toItems(p.education, 'education'), ...toItems(p.history, 'work'), ...toItems(p.awards, 'award'), ...toItems(p.certifications, 'cert')]
}

const ORDER_MS = 420
const ease = 'cubic-bezier(.2,.8,.2,1)'

function useFlip(deps: unknown[]) {
  const root = useRef<HTMLDivElement>(null)
  const before = useRef(new Map<string, DOMRect>())
  const capture = () => {
    before.current = new Map()
    root.current?.querySelectorAll<HTMLElement>('[data-flip]').forEach((el) => before.current.set(el.dataset.flip!, el.getBoundingClientRect()))
  }
  useLayoutEffect(() => {
    const prev = before.current
    if (!prev.size) return
    before.current = new Map()
    root.current?.querySelectorAll<HTMLElement>('[data-flip]').forEach((el, i) => {
      const r = el.getBoundingClientRect()
      const p = prev.get(el.dataset.flip!)
      if (p) {
        const dx = p.left - r.left
        const dy = p.top - r.top
        if (Math.abs(dx) + Math.abs(dy) > 0.5) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: ORDER_MS, easing: ease })
      } else el.animate([{ opacity: 0, transform: 'translateY(10px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 60 + Math.min(i, 8) * 25, easing: ease, fill: 'backwards' })
    })
  }, deps)
  return { root, capture }
}

export function TimelineSection() {
  const [filter, setFilter] = useState<Filter>('all')
  const [newest, setNewest] = useState(false)
  const { root, capture } = useFlip([filter, newest])

  const groups = useMemo(() => {
    const items = allItems().filter((i) => filter === 'all' || i.cat === filter)
    const dir = newest ? -1 : 1
    const order = new Map(items.map((i, n) => [i.key, n]))
    const dated = items.filter((i) => i.y !== null).sort((a, b) => dir * (a.y! - b.y! || a.m - b.m || a.d - b.d || order.get(a.key)! - order.get(b.key)!))
    const undated = items.filter((i) => i.y === null)
    const years = [...new Set(dated.map((i) => i.y!))]
    return [...years.map((y) => ({ key: String(y), label: String(y), list: dated.filter((i) => i.y === y) })), ...(undated.length ? [{ key: 'none', label: '時期の記載なし', list: undated }] : [])]
  }, [filter, newest])

  const change = (fn: () => void) => {
    capture()
    fn()
  }

  const filters = (vertical: boolean) => (
    <div role="tablist" aria-label="種類で絞り込む" className={vertical ? 'flex flex-col gap-1' : 'flex flex-1 justify-between'}>
      {CATS.map((c) => {
        const on = filter === c.id
        const Icon = c.icon
        return (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => change(() => setFilter(c.id))}
            aria-label={vertical ? undefined : c.label}
            className={`group relative flex items-center gap-2 rounded-full text-[13px] font-bold transition-colors duration-300 ${vertical ? 'px-2 py-1.5' : 'size-9 shrink-0 justify-center'} ${on ? 'text-white' : 'text-mizu-800 dark:text-mizu-100'}`}
          >
            <span aria-hidden className="absolute inset-0 rounded-full transition-[opacity,transform] duration-300" style={{ background: c.color, opacity: on ? 1 : 0, transform: on ? 'none' : 'scale(.92)' }} />
            <span className="relative grid size-6 place-items-center rounded-full transition-colors duration-300" style={{ color: on ? '#fff' : c.color }}>
              <Icon size={16} />
            </span>
            {vertical && <span className="relative">{c.label}</span>}
          </button>
        )
      })}
    </div>
  )

  const sort = (
    <button type="button" onClick={() => change(() => setNewest((v) => !v))} className="fade-hover inline-flex shrink-0 items-center gap-1.5 rounded-full border border-mizu-200 px-3 py-1.5 text-[12px] font-bold text-mizu-700 dark:border-white/15 dark:text-mizu-200">
      <ArrowDownUp size={13} className="transition-transform duration-500" style={{ transform: newest ? 'rotate(180deg)' : 'none' }} />
      {newest ? '新しい順' : '古い順'}
    </button>
  )

  return (
    <section data-content id="timeline" aria-labelledby="timeline-h" className="border-t border-mizu-200/70 py-8 md:grid md:grid-cols-[260px_1fr] md:gap-10 dark:border-mizu-800/70">
      <div className="hidden md:block">
        <div className="sticky top-6 space-y-5 pt-6">
          <h2 id="timeline-h" className="text-lg font-bold tracking-wide text-mizu-600 dark:text-mizu-300">
            Timeline
          </h2>
          {filters(true)}
          {sort}
        </div>
      </div>

      <div ref={root} className="md:pt-6">
        <h2 className="mb-3 text-sm font-bold tracking-wide text-mizu-600 md:hidden dark:text-mizu-300">Timeline</h2>
        <div className="sticky top-[60px] z-10 -mx-5 mb-4 px-5 pb-2 md:hidden">
          <div className="glass flex items-center gap-1 rounded-full p-1">
            {filters(false)}
            <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-mizu-900/15 dark:bg-white/20" />
            <button type="button" onClick={() => change(() => setNewest((v) => !v))} aria-label={newest ? '古い順にする' : '新しい順にする'} className="grid size-9 shrink-0 place-items-center rounded-full text-mizu-700 dark:text-mizu-100">
              <ArrowDownUp size={16} className="transition-transform duration-500" style={{ transform: newest ? 'rotate(180deg)' : 'none' }} />
            </button>
          </div>
        </div>
        <div className="space-y-9">
          {groups.map((g) => (
            <section key={g.key} aria-label={g.label} className="grid grid-cols-[48px_1fr] gap-2 sm:grid-cols-[64px_1fr] sm:gap-3">
              <h3 data-flip={`y:${g.key}`} className={`sticky top-[116px] self-start pt-3 font-bold tabular-nums md:top-6 ${g.key === 'none' ? 'text-[11px] leading-tight' : 'text-lg sm:text-xl'}`}>
                {g.key === 'none' ? '時期の記載なし' : g.label}
              </h3>
              <ol className="space-y-3">
                {g.list.map((it, i) => {
                  const c = catOf(it.cat)
                  const Icon = c.icon
                  const last = i === g.list.length - 1
                  return (
                    <li key={it.key} data-flip={it.key} className="relative grid grid-cols-[30px_1fr] gap-2.5 sm:grid-cols-[40px_1fr] sm:gap-4">
                      <span aria-hidden className="relative z-[1] mt-3 grid size-[30px] place-items-center rounded-full text-white sm:size-10" style={{ background: c.color }}>
                        <Icon size={15} />
                      </span>
                      {!last && <span aria-hidden className="absolute top-14 bottom-[-0.75rem] left-[14px] w-0.5 bg-mizu-200 sm:left-[19px] dark:bg-mizu-800" />}
                      <article className="rounded-2xl border border-mizu-200 bg-white/70 p-4 dark:border-mizu-800 dark:bg-white/5">
                        <p className="font-bold">{it.title}</p>
                        {it.note && <p suppressHydrationWarning className="mt-1 text-sm leading-relaxed text-mizu-800 dark:text-mizu-200">{withGrade(it.note)}</p>}
                        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mizu-600 dark:text-mizu-300">
                          <span className="font-bold" style={{ color: c.color }}>
                            {c.label}
                          </span>
                          {it.when && <span className="tabular-nums">· {it.when}</span>}
                          {it.href && (
                            <a href={it.href} target="_blank" rel="noreferrer" className="fade-hover ml-auto inline-flex items-center gap-0.5 font-bold text-mizu-600 underline decoration-mizu-300 underline-offset-4 dark:text-mizu-300">
                              {it.linkLabel}
                              <ArrowUpRight size={12} />
                            </a>
                          )}
                        </p>
                      </article>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </section>
  )
}
