import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { skills } from '../data/skills'
import { site, withGrade } from '../data/site.config'
import { Dog } from '../dog/Dog'
import { TimelineSection } from '../ui/ProfileTimeline'
import { goBack, isContent } from '../scene/shared'
import { useScene } from '../scene/store'

export function meta() {
  return [{ title: `Profile — ${site.title}` }, { name: 'description', content: `${site.name} のプロフィール` }]
}

const profile = site.profile



function SkillChip({ name, paths }: { name: string; paths: string[] }) {
  return (
    <li className="inline-flex items-center gap-2 rounded-lg border border-dashed border-mizu-300/80 bg-white/40 px-2.5 py-1.5 text-[13px] leading-none text-mizu-900 dark:border-white/15 dark:bg-white/[0.04] dark:text-mizu-100">
      {paths.length > 0 ? (
        <span aria-hidden className="flex shrink-0 gap-1">
          {paths.map((d, i) => (
            <svg key={i} viewBox="0 0 24 24" width="15" height="15" className="fill-current opacity-80">
              <path d={d} />
            </svg>
          ))}
        </span>
      ) : (
        <span aria-hidden className="grid size-[15px] shrink-0 place-items-center rounded-[4px] border border-current text-[9px] font-bold opacity-70">
          {name.slice(0, 1)}
        </span>
      )}
      {name}
    </li>
  )
}

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2">
      {items.map((it) => (
        <li key={it}>{it}</li>
      ))}
    </ul>
  )
}

export default function Profile() {
  const shown = useScene((s) => s.focusPage)
  const lite = useScene((s) => s.lite)
  const navigate = useNavigate()
  const { tagline, intro, extra } = profile

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') navigate('/')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  const sections = [
    intro.length > 0 && {
      id: 'intro',
      title: 'About',
      body: (
        <div className="space-y-3 leading-relaxed">
          {intro.map((p) => (
            <p key={p} suppressHydrationWarning>
              {withGrade(p)}
            </p>
          ))}
        </div>
      ),
    },
    skills.length > 0 && {
      id: 'skills',
      title: 'Skills',
      body: (
        <div className="divide-y divide-dashed divide-mizu-200/80 border-y border-dashed border-mizu-200/80 dark:divide-white/10 dark:border-white/10">
          {skills.map((g, i) => (
            <div key={g.title} className="grid gap-2 py-3.5 sm:grid-cols-[215px_1fr] sm:items-center sm:gap-4">
              <h3 className="font-mono text-[12.5px] tracking-wide text-mizu-600 dark:text-mizu-300">
                {String(i + 1).padStart(2, '0')} {g.title}
              </h3>
              <ul className="flex flex-wrap gap-1.5">
                {g.items.map((it) => (
                  <SkillChip key={it.name} name={it.name} paths={(it.icons ?? []).map((icon) => icon.path)} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      ),
    },
    ...extra.map((g, i) => ({ id: `extra-${i}`, title: g.title, body: <Chips items={g.items} /> })),
  ].filter(Boolean) as { id: string; title: string; body: React.ReactNode }[]

  return (
    <>
    <TopFade />
    <main
      className="relative z-40 min-h-dvh text-mizu-900 transition-opacity duration-500 sm:absolute sm:inset-x-0 sm:top-0 sm:h-dvh dark:text-mizu-50"
      style={{ opacity: shown ? 1 : 0, pointerEvents: shown ? 'auto' : 'none' }}
      onClick={(e) => !isContent(e.target) && goBack()}
    >
      <header data-content className="relative flex items-center gap-4 px-5 pt-[64px] sm:absolute sm:top-0 sm:left-0 sm:gap-6 sm:px-8 sm:pt-[104px]">
        <div aria-hidden className="grid size-[88px] shrink-0 place-items-center overflow-hidden rounded-full sm:size-[120px]" style={lite ? { background: '#fff', boxShadow: '0 0 0 5px #fff' } : undefined}>
          {lite && <Dog pose="stand" size="78%" />}
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-4xl">{site.name}</h1>
          {tagline && <p className="mt-1 text-sm text-mizu-700 sm:text-base dark:text-mizu-300">{tagline}</p>}
        </div>
      </header>

      <div className="mt-2 sm:absolute sm:inset-x-0 sm:top-[240px] sm:bottom-0 sm:mt-0 sm:overflow-y-auto sm:[mask-image:linear-gradient(to_bottom,transparent,#000_24px)]">
      <div className="mx-auto max-w-5xl px-5 pt-6 pb-32 sm:px-8 sm:pb-24">
        {sections.length === 0 ? (
          <p className="text-mizu-700 md:pl-[300px] dark:text-mizu-300">準備中です。</p>
        ) : (
          sections.map((s) => (
            <section data-content key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="border-t border-mizu-200/70 py-8 first:border-t-0 md:grid md:grid-cols-[260px_1fr] md:gap-10 dark:border-mizu-800/70">
              <h2 id={`${s.id}-h`} className="mb-3 text-sm font-bold tracking-wide text-mizu-600 md:mb-0 md:self-start md:pt-6 md:text-lg dark:text-mizu-300">
                {s.title}
              </h2>
              <div className="md:pt-6">{s.body}</div>
            </section>
          ))
        )}
        <TimelineSection />
      </div>
      </div>
    </main>
    </>
  )
}

function TopFade() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const check = () => setOn(window.scrollY > 140)
    check()
    addEventListener('scroll', check, { passive: true })
    return () => removeEventListener('scroll', check)
  }, [])
  return <div aria-hidden className="pointer-events-none fixed inset-x-0 -top-20 z-[55] h-[140px] bg-gradient-to-b from-[#eef8fd] from-75% to-transparent transition-opacity duration-300 sm:hidden dark:from-mizu-950" style={{ opacity: on ? 1 : 0 }} />
}
