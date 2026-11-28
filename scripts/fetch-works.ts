import { execSync } from 'node:child_process'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

type WorkConfig = {
  repo: string
  slug?: string
  title?: string
  description?: string
  order?: number
  color?: string
  height?: number
  tags?: string[]
  featured?: boolean
  media?: { src: string; type?: 'image' | 'video'; alt?: string }[]
}

export type Summary = { heading: string | null; paragraph: string | null; bullets: string[]; paragraphs: string[]; sections: string[] }

const OUTPUT = fileURLToPath(new URL('../app/data/works.json', import.meta.url))
const MEDIA_OUT = fileURLToPath(new URL('../public/works/', import.meta.url))
const MEDIA_DIR = fileURLToPath(new URL('../public/.works-next/', import.meta.url))
const MAX_MEDIA = 4
const MAX_IMAGE_BYTES = 4_000_000
const MAX_VIDEO_BYTES = 15_000_000
const README_PATHS = ['README.md', 'readme.md', 'README']

const stripInline = (s: string) =>
  s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const TOC = /^(目次|もくじ|contents|table of contents|toc)$/i
const cleanHeading = (s: string) => s.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim()
const isAnchorList = (s: string) => /^\[[^\]]*\]\(#[^)]*\)\s*$/.test(s.trim())
function isLinkRow(line: string) {
  const links = line.match(/\[[^\]]*\]\([^)]*\)/g)?.length ?? 0
  const seps = line.match(/\s[・|｜•·]\s/g)?.length ?? 0
  return links >= 2 && seps >= 2
}

export function extractSummary(readme: string | null | undefined): Summary {
  const empty: Summary = { heading: null, paragraph: null, bullets: [], paragraphs: [], sections: [] }
  if (!readme) return empty
  const lines = readme.replace(/\r\n?/g, '\n').split('\n')
  let heading: string | null = null
  let paragraph: string | null = null
  const bullets: string[] = []
  const paragraphs: string[] = []
  const sections: string[] = []
  let inFence = false
  let para: string[] = []
  let paraDone = false
  let toc = false

  const flush = () => {
    if (para.length) {
      const text = stripInline(para.join(' '))
      if (text && !paraDone) {
        paragraph = text.length > 300 ? text.slice(0, 299) + '…' : text
        paraDone = true
      }
      if (text && paragraphs.length < 4) paragraphs.push(text.length > 500 ? text.slice(0, 499) + '…' : text)
    }
    para = []
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (/^(```|~~~)/.test(line)) {
      inFence = !inFence
      flush()
      continue
    }
    if (inFence) continue
    const h = /^#{1,6}\s+(.*?)\s*#*$/.exec(line)
    if (h) {
      flush()
      const t = cleanHeading(stripInline(h[1]))
      toc = TOC.test(t)
      if (!heading) heading = t || null
      else if (t && !toc && sections.length < 12) sections.push(t)
      continue
    }
    const b = /^[-*+]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line)
    if (b) {
      flush()
      if (toc || isAnchorList(b[1])) continue
      const t = stripInline(b[1])
      if (t && bullets.length < 5) bullets.push(t)
      continue
    }
    if (!line) {
      flush()
      continue
    }
    if (/^(>|\||---|===|\d+\.\s)/.test(line)) {
      flush()
      continue
    }
    if (!stripInline(line)) {
      flush()
      continue
    }
    if (isLinkRow(line)) {
      flush()
      continue
    }
    para.push(line)
  }
  flush()
  return { heading, paragraph, bullets, paragraphs, sections }
}

const kebab = (s: string) =>
  s
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

function buildQuery(repos: string[]) {
  const parts = repos.map((full, i) => {
    const [owner, name] = full.split('/')
    const readmes = README_PATHS.map(
      (p, j) => `r${j}: object(expression: ${JSON.stringify('HEAD:' + p)}) { ... on Blob { text } }`,
    ).join('\n')
    return `w${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
      name description url homepageUrl isPrivate pushedAt createdAt stargazerCount forkCount isFork isArchived
      primaryLanguage { name color }
      languages(first: 6, orderBy: { field: SIZE, direction: DESC }) { totalSize edges { size node { name color } } }
      defaultBranchRef { name target { ... on Commit { history(first: 100) { totalCount nodes { messageHeadline committedDate url author { name user { login } } } } } } }
      repositoryTopics(first: 20) { nodes { topic { name } } }
      ${readmes}
    }`
  })
  return `query {\n${parts.join('\n')}\n}`
}

async function gql(token: string, query: string, variables: Record<string, unknown> = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'ryuto-website-fetch-works',
    },
    body: JSON.stringify({ query, variables }),
  })
  if (!res.ok) throw new Error(`GitHub API が HTTP ${res.status} を返しました`)
  const json = (await res.json()) as { data?: Record<string, any>; errors?: { message: string }[] }
  if (json.errors?.length) throw new Error(`GitHub API エラー: ${json.errors.map((e) => e.message).join('; ')}`)
  if (!json.data) throw new Error('GitHub API の応答に data がありません')
  return json.data
}

async function listOwnRepos(token: string) {
  const out: string[] = []
  let after: string | null = null
  for (;;) {
    const data = await gql(
      token,
      `query($after: String) { viewer { repositories(first: 100, after: $after, ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
        nodes { nameWithOwner } pageInfo { hasNextPage endCursor } } } }`,
      { after },
    )
    const page = data.viewer.repositories
    out.push(...page.nodes.map((n: { nameWithOwner: string }) => n.nameWithOwner))
    if (!page.pageInfo.hasNextPage) return out
    after = page.pageInfo.endCursor
  }
}

export function readmeMediaUrls(readme: string | null) {
  if (!readme) return []
  const found: string[] = []
  const add = (u: string) => {
    const url = u.trim().replace(/^<|>$/g, '').split(/\s+/)[0]
    if (!url || /shields\.io|badge|badgen|travis-ci|codecov|\.svg(\?|$)/i.test(url)) return
    if (!found.includes(url)) found.push(url)
  }
  const re = /!\[[^\]]*\]\(([^)]+)\)|<(?:img|video|source)[^>]*\ssrc=["']([^"']+)["']|^(https:\/\/github\.com\/user-attachments\/assets\/[\w-]+)\s*$/gim
  for (const m of readme.matchAll(re)) add(m[1] ?? m[2] ?? m[3])
  return found
}

async function saveReadmeMedia(readme: string | null, repo: string, branch: string, slug: string, token: string) {
  const saved: { src: string; type: 'image' | 'video'; alt?: string }[] = []
  for (const raw of readmeMediaUrls(readme)) {
    if (saved.length >= MAX_MEDIA) break
    let url = raw
    if (!/^https?:\/\//.test(url)) url = `https://raw.githubusercontent.com/${repo}/${branch}/${url.replace(/^\.?\//, '')}`
    else url = url.replace(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\//, 'https://raw.githubusercontent.com/$1/')
    const host = new URL(url).hostname
    const github = host === 'github.com' || host.endsWith('githubusercontent.com')
    try {
      const res = await fetch(url, { headers: github ? { Authorization: `Bearer ${token}`, 'User-Agent': 'ryuto-website-fetch-works' } : { 'User-Agent': 'ryuto-website-fetch-works' }, redirect: 'follow' })
      if (!res.ok) continue
      const type = res.headers.get('content-type') ?? ''
      const ext = /png/.test(type) ? 'png' : /jpe?g/.test(type) ? 'jpg' : /gif/.test(type) ? 'gif' : /webp/.test(type) ? 'webp' : /mp4/.test(type) ? 'mp4' : /webm/.test(type) ? 'webm' : /quicktime/.test(type) ? 'mov' : null
      if (!ext) continue
      const video = /^(mp4|webm|mov)$/.test(ext)
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.byteLength > (video ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) continue
      const dir = `${MEDIA_DIR}${slug}/`
      await mkdir(dir, { recursive: true })
      const name = `${saved.length + 1}.${video ? ext : 'webp'}`
      if (video) await writeFile(dir + name, buf)
      else await sharp(buf, { animated: ext === 'gif' }).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 80 }).toFile(dir + name)
      saved.push({ src: `/works/${slug}/${name}`, type: video ? 'video' : 'image' })
    } catch {
    }
  }
  return saved
}

const ALLOW_FILE = fileURLToPath(new URL('../works.allow.txt', import.meta.url))

export function parseAllowList(text: string | null | undefined) {
  return (text ?? '')
    .split(/[\n,]/)
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean)
}

async function readAllowList() {
  const file = await readFile(ALLOW_FILE, 'utf8').catch(() => null)
  const env = process.env.WORKS_ALLOW
  if (file === null && !env) return null
  return [...parseAllowList(file), ...parseAllowList(env)]
}

function resolveToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN
  try {
    return execSync('gh auth token', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || undefined
  } catch {
    return undefined
  }
}

async function main() {
  const token = resolveToken()
  if (token) process.env.GITHUB_TOKEN = token
  let works: WorkConfig[] = []
  let exclude: string[] = []
  try {
    const mod = await import('../app/data/works.config.ts')
    works = mod.works ?? []
    exclude = mod.exclude ?? []
  } catch (e) {
    console.warn(`[fetch-works] works.config.ts を読み込めません: ${(e as Error).message}`)
  }
  if (!token) {
    if (process.env.CF_PAGES) throw new Error('GITHUB_TOKEN が設定されていません（Pages の環境変数を確認してください）')
    console.warn('[fetch-works] GITHUB_TOKEN が無いため取得をスキップします（既存の works.json は変更しません）')
    return
  }
  const allow = await readAllowList()
  if (allow) {
    const skip = new Set(exclude.map((r) => r.toLowerCase()))
    const own = await listOwnRepos(token)
    const owner = own[0]?.split('/')[0]
    const byLower = new Map(own.map((r) => [r.toLowerCase(), r]))
    const configured = new Map(works.map((w) => [w.repo.toLowerCase(), w]))
    const picked: WorkConfig[] = []
    for (const entry of allow) {
      const key = (entry.includes('/') ? entry : `${owner}/${entry}`).toLowerCase()
      const repo = byLower.get(key)
      if (!repo) {
        console.warn(`[fetch-works] 許可リストの ${entry} が見つかりません`)
        continue
      }
      if (skip.has(key) || picked.some((w) => w.repo === repo)) continue
      picked.push({ ...configured.get(key), repo })
    }
    works = picked
  } else {
    const skip = new Set(exclude.map((r) => r.toLowerCase()))
    works = works.filter((w) => !skip.has(w.repo.toLowerCase()))
  }
  if (!works.length) {
    if (process.env.CF_PAGES) throw new Error('載せるリポジトリがありません（Pages の環境変数 WORKS_ALLOW を確認してください）')
    console.warn('[fetch-works] 載せるリポジトリが無い（works.allow.txt も WORKS_ALLOW も works.config.ts の works も空）ため取得をスキップします（既存の works.json は変更しません）')
    return
  }
  for (const w of works) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(w.repo)) throw new Error(`repo の形式が不正です: ${w.repo}`)
  }

  const data: Record<string, any> = {}
  for (let i = 0; i < works.length; i += 15) {
    const chunk = works.slice(i, i + 15)
    const part = await gql(token, buildQuery(chunk.map((w) => w.repo)))
    chunk.forEach((_, j) => (data[`w${i + j}`] = part[`w${j}`]))
  }

  await rm(MEDIA_DIR, { recursive: true, force: true })
  await mkdir(MEDIA_DIR, { recursive: true })
  const out = []
  for (const [i, cfg] of works.entries()) {
    const r = data[`w${i}`]
    if (!r) throw new Error(`リポジトリが取得できません: ${cfg.repo}`)
    const readme: string | null = [0, 1, 2].map((j) => r[`r${j}`]?.text as string | undefined).find((t) => t) ?? null
    const isPrivate = Boolean(r.isPrivate)
    const slug = cfg.slug ?? kebab(r.name)
    const history = r.defaultBranchRef?.target?.history
    const commits = (history?.nodes ?? []) as { messageHeadline: string; committedDate: string; url: string; author: { name: string | null; user: { login: string } | null } }[]
    const people = new Map<string, { name: string; login: string | null; commits: number }>()
    for (const c of commits) {
      const key = c.author.user?.login ?? c.author.name ?? '?'
      const p = people.get(key) ?? { name: c.author.name ?? key, login: c.author.user?.login ?? null, commits: 0 }
      p.commits++
      people.set(key, p)
    }
    const total = r.languages?.totalSize || 1
    const media = [...(cfg.media ?? []), ...(await saveReadmeMedia(readme, cfg.repo, r.defaultBranchRef?.name ?? 'HEAD', slug, token))]
    out.push({
      slug,
      repo: cfg.repo,
      title: cfg.title ?? r.name,
      description: cfg.description ?? r.description ?? null,
      language: r.primaryLanguage?.name ?? null,
      languageColor: r.primaryLanguage?.color ?? null,
      languages: (r.languages?.edges ?? []).map((e: any) => ({ name: e.node.name as string, color: (e.node.color as string | null) ?? null, share: Math.round((e.size / total) * 1000) / 10 })),
      topics: (r.repositoryTopics?.nodes ?? []).map((n: any) => n.topic.name as string),
      tags: cfg.tags ?? [],
      pushedAt: r.pushedAt ?? null,
      createdAt: r.createdAt ?? null,
      stars: r.stargazerCount ?? 0,
      forks: r.forkCount ?? 0,
      archived: Boolean(r.isArchived),
      fork: Boolean(r.isFork),
      private: isPrivate,
      url: isPrivate ? null : (r.url as string),
      homepage: (r.homepageUrl as string | null) || null,
      commitCount: history?.totalCount ?? 0,
      commits: commits.slice(0, 6).map((c) => ({ message: c.messageHeadline, date: c.committedDate, author: c.author.user?.login ?? c.author.name ?? null })),
      contributors: [...people.values()].sort((a, b) => b.commits - a.commits),
      summary: extractSummary(readme),
      featured: cfg.featured ?? false,
      order: cfg.order ?? null,
      color: cfg.color ?? null,
      height: cfg.height ?? null,
      media,
    })
  }

  out.sort((a, b) => {
    const oa = a.order ?? Infinity
    const ob = b.order ?? Infinity
    if (oa !== ob) return oa < ob ? -1 : 1
    return String(b.createdAt ?? b.pushedAt ?? '').localeCompare(String(a.createdAt ?? a.pushedAt ?? ''))
  })

  await rm(MEDIA_OUT, { recursive: true, force: true })
  await rename(MEDIA_DIR, MEDIA_OUT)
  await writeFile(OUTPUT, JSON.stringify(out, null, 2) + '\n')
  console.log(`[fetch-works] ${out.length} 件を ${OUTPUT} に書き出しました`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(`[fetch-works] ${(e as Error).message.replaceAll(process.env.GITHUB_TOKEN ?? '\0', '***')}`)
    process.exit(1)
  })
}
