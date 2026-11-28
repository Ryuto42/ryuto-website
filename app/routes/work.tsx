import { Archive, GitCommitHorizontal, GitFork, Star, Users } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { site } from '../data/site.config'
import { workBySlug } from '../data/works'
import { worksSel } from '../scene/shared'
import { PlacePage } from '../ui/PlacePage'
import { WorkChips, WorkMedia } from '../ui/WorkBits'
import type { Route } from './+types/work'

export function meta({ params }: Route.MetaArgs) {
  const w = workBySlug(params.slug)
  return [{ title: `${w?.title ?? 'Works'} — ${site.title}` }, { name: 'description', content: w?.description ?? `${site.name} が作ったもの` }]
}

const ymd = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tokyo' }) : '—')

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="text-xs font-bold tracking-wide text-mizu-700 dark:text-mizu-300">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  )
}

export default function WorkPage() {
  const { slug } = useParams()
  const w = workBySlug(slug)

  const gallery = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (gallery.current) gallery.current.scrollLeft = 0
  }, [w])

  useEffect(() => {
    worksSel.slug = w?.slug ?? null
    return () => {
      worksSel.slug = null
    }
  }, [w])

  if (!w)
    return (
      <PlacePage title="見つかりません" backTo="/works">
        <p>
          この作品はありません。<Link to="/works" className="underline">Works の一覧</Link>にもどる。
        </p>
      </PlacePage>
    )

  const s = w.summary
  const media = w.media ?? []
  return (
    <PlacePage wide title={w.title} backTo="/works" morphName={`work-${w.slug}`} lead={w.description ?? undefined}>
      <WorkChips work={w} />

      {media.length > 0 && (
        <div ref={gallery} className="-mx-1 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2">
          {media.map((m) => (
            <div key={m.src} className="h-52 shrink-0 snap-start sm:h-60">
              <WorkMedia media={m} alt={`${w.title} の画像`} className="h-full w-auto max-w-none" />
            </div>
          ))}
        </div>
      )}

      {(s?.paragraphs?.length ?? 0) > 0 && (
        <Section title="概要">
          <div className="space-y-3 leading-relaxed">
            {s!.paragraphs!.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </Section>
      )}

      {(s?.bullets.length ?? 0) > 0 && (
        <Section title="特徴">
          <ul className="list-disc space-y-1 pl-5">
            {s!.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </Section>
      )}

      {(w.languages?.length ?? 0) > 0 && (
        <Section title="言語">
          <div className="flex h-2.5 overflow-hidden rounded-full bg-white/50">
            {w.languages!.map((l) => (
              <span key={l.name} style={{ width: `${l.share}%`, background: l.color ?? '#8b949e' }} title={`${l.name} ${l.share}%`} />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {w.languages!.map((l) => (
              <li key={l.name} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: l.color ?? '#8b949e' }} />
                {l.name} <span className="text-mizu-700 tabular-nums dark:text-mizu-300">{l.share}%</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(w.contributors?.length ?? 0) > 0 && (
        <Section title="制作者">
          <ul className="flex flex-wrap gap-2">
            {w.contributors!.map((c) => (
              <li key={c.login ?? c.name} className="flex items-center gap-1.5 rounded-full border border-white/50 bg-white/45 px-3 py-1 text-sm dark:border-white/10 dark:bg-white/10">
                <Users size={13} />
                {c.login ? (
                  <a href={`https://github.com/${c.login}`} target="_blank" rel="noreferrer" className="font-bold hover:underline">
                    {c.login}
                  </a>
                ) : (
                  <span className="font-bold">{c.name}</span>
                )}
                <span className="text-xs text-mizu-700 tabular-nums dark:text-mizu-300">{c.commits} コミット</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(w.commits?.length ?? 0) > 0 && (
        <Section title="最近の更新">
          <ol className="space-y-2">
            {w.commits!.map((c) => (
              <li key={c.date + c.message} className="flex gap-3 text-sm">
                <GitCommitHorizontal size={16} className="mt-0.5 shrink-0 text-mizu-600" />
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{c.message}</span>
                  <span className="text-xs text-mizu-700 dark:text-mizu-300">
                    {ymd(c.date)}
                    {c.author ? ` · ${c.author}` : ''}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      <Section title="情報">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-mizu-700 dark:text-mizu-300">公開</dt>
            <dd>{w.private ? '非公開' : '公開'}</dd>
          </div>
          <div>
            <dt className="text-xs text-mizu-700 dark:text-mizu-300">作成</dt>
            <dd>{ymd(w.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-mizu-700 dark:text-mizu-300">最終更新</dt>
            <dd>{ymd(w.pushedAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-mizu-700 dark:text-mizu-300">コミット</dt>
            <dd className="tabular-nums">{w.commitCount ?? '—'}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-mizu-700 dark:text-mizu-300">
              <Star size={11} /> スター
            </dt>
            <dd className="tabular-nums">{w.stars}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-mizu-700 dark:text-mizu-300">
              <GitFork size={11} /> フォーク
            </dt>
            <dd className="tabular-nums">{w.forks ?? 0}</dd>
          </div>
        </dl>
        {w.archived && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-mizu-700">
            <Archive size={12} /> アーカイブ済み
          </p>
        )}
      </Section>
    </PlacePage>
  )
}
