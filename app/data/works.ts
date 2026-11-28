import data from './works.json'
import overrides from '../../works.overrides.json'

export type Work = {
  slug: string
  repo: string
  title: string
  description: string | null
  language: string | null
  languageColor: string | null
  languages?: { name: string; color: string | null; share: number }[]
  topics: string[]
  tags: string[]
  pushedAt: string | null
  createdAt?: string | null
  forks?: number
  archived?: boolean
  fork?: boolean
  homepage?: string | null
  commitCount?: number
  commits?: { message: string; date: string; author: string | null }[]
  contributors?: { name: string; login: string | null; commits: number }[]
  stars: number
  private: boolean
  url: string | null
  summary: { heading: string | null; paragraph: string | null; bullets: string[]; paragraphs?: string[]; sections?: string[] } | null
  featured: boolean
  order: number | null
  color: string | null
  height: number | null
  media?: { src: string; type?: 'image' | 'video'; alt?: string }[]
}

type Summary = NonNullable<Work['summary']>
type Override = Partial<Omit<Work, 'slug' | 'repo' | 'summary'>> & { summary?: Partial<Summary>; hidden?: boolean }

function applyOverride(w: Work): Work | null {
  const o = (overrides as Record<string, Override>)[w.slug]
  const merged: Work = o ? { ...w, ...o, summary: o.summary ? { ...(w.summary ?? { heading: null, paragraph: null, bullets: [] }), ...o.summary } : w.summary } : w
  if (o?.hidden) return null
  if (o?.summary?.paragraphs && !o.summary.paragraph && merged.summary) merged.summary.paragraph = o.summary.paragraphs[0] ?? null
  return { ...merged, description: merged.description || merged.summary?.paragraph || null }
}

const real = (data as unknown as Work[]).map(applyOverride).filter((w): w is Work => !!w)
export const workBySlug = (slug: string | undefined) => WORKS.find((w) => w.slug === slug)

const createdKey = (w: Work) => w.createdAt ?? w.pushedAt ?? ''

export const WORKS: Work[] = [...real].sort((a, b) => {
  const oa = a.order ?? Infinity
  const ob = b.order ?? Infinity
  if (oa !== ob) return oa < ob ? -1 : 1
  return createdKey(b).localeCompare(createdKey(a))
})

const NO_LANGUAGE = '#8b949e'

export const workColor = (w: Work) => w.languageColor ?? w.color ?? NO_LANGUAGE

export function inkOn(hex: string) {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16)
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  return L > 0.5 ? '#1c2a3a' : '#ffffff'
}
