import { BatteryFull, Box, ExternalLink, FileText, Heart, History, Layers, PawPrint, RefreshCw, RotateCcw, Settings as Gear, Wifi, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { CHANGELOG, CREDITS, TECH } from '../data/about'
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from '../lib/settings'
import { MODELS } from '../scene/loader'
import { applyQualityPref } from '../scene/quality'
import { useHydrated } from '../lib/hooks'
import { cleanPath, closePcApp, goBack, isContent, pcApp, pcQuad, view } from '../scene/shared'
import { getScene } from '../scene/store'
import { PcHome } from './PcHome'

const ModelViewer = lazy(() => import('./ModelViewer'))

const TABS = [
  { id: 'tech', label: '使用技術', icon: Layers },
  { id: 'models', label: 'モデル', icon: Box },
  { id: 'license', label: 'ライセンス', icon: FileText },
  { id: 'credit', label: 'クレジット', icon: Heart },
  { id: 'settings', label: '設定', icon: Gear },
  { id: 'changelog', label: '更新履歴', icon: History },
] as const
type Tab = (typeof TABS)[number]['id']

const ICON_BG: Record<Tab, string> = {
  tech: 'linear-gradient(135deg,#b9b3e3,#7f78c9)',
  models: 'linear-gradient(135deg,#f6c26b,#e9963f)',
  license: 'linear-gradient(135deg,#a8d8b5,#5f9f78)',
  credit: 'linear-gradient(135deg,#f8b9b2,#e6766c)',
  settings: 'linear-gradient(135deg,#c3ccd8,#7c8ba0)',
  changelog: 'linear-gradient(135deg,#e6d2b8,#c99b70)',
}

const ICON_COLOR: Record<Tab, string> = {
  tech: '#7f78c9',
  models: '#e9963f',
  license: '#4f9a6d',
  credit: '#e6766c',
  settings: '#6f7f96',
  changelog: '#b98858',
}

function quadMatrix(w: number, h: number, q: ArrayLike<number>) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = Array.from(q)
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3
  let a13 = 0
  let a23 = 0
  if (dx3 || dy3) {
    const det = dx1 * dy2 - dx2 * dy1
    a13 = (dx3 * dy2 - dx2 * dy3) / det
    a23 = (dx1 * dy3 - dx3 * dy1) / det
  }
  const m = [(x1 - x0 + a13 * x1) / w, (y1 - y0 + a13 * y1) / w, 0, a13 / w, (x3 - x0 + a23 * x3) / h, (y3 - y0 + a23 * y3) / h, 0, a23 / h, 0, 0, 1, 0, x0, y0, 0, 1]
  return `matrix3d(${m.join(',')})`
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

export function PcScreen() {
  const pathname = cleanPath(useLocation().pathname)
  const onAbout = pathname === '/about' || pathname.startsWith('/about/')
  const [alive, setAlive] = useState(onAbout)
  const el = useRef<HTMLDivElement>(null)

  const apply = useRef<() => boolean>(() => true)
  const wasFlat = useRef(false)
  apply.current = () => {
    const d = el.current
    if (!onAbout && view.at !== 'about') return false
    if (!d) return true
    const W = innerWidth
    const H = innerHeight
    const k = view.at === 'about' ? view.cam : 0
    const flat = getScene().lite || (onAbout && view.at === 'about' && view.p >= 1)
    if (flat) {
      if (!wasFlat.current && d.style.opacity !== '' && Number(d.style.opacity) < 1) d.animate([{ opacity: Number(d.style.opacity) }, { opacity: 1 }], { duration: 450, easing: 'ease-out' })
      wasFlat.current = true
      d.style.transform = ''
      d.style.opacity = '1'
      d.style.pointerEvents = ''
      return true
    }
    wasFlat.current = false
    if (view.at !== 'about' || !pcQuad.ok) {
      d.style.opacity = '0'
      d.style.pointerEvents = 'none'
    } else {
      const f = smooth(0.72, 1, k)
      const full = [0, 0, W, 0, W, H, 0, H]
      const q = full.map((v, i) => pcQuad.pts[i] + (v - pcQuad.pts[i]) * f)
      d.style.transform = quadMatrix(W, H, q)
      d.style.opacity = String(smooth(0, 0.08, k))
      d.style.pointerEvents = k >= 0.99 ? '' : 'none'
    }
    return true
  }

  useIsoLayoutEffect(() => {
    if (onAbout) setAlive(true)
    apply.current()
  }, [onAbout, alive])

  useEffect(() => {
    pcQuad.onUpdate = () => apply.current()
    return () => {
      pcQuad.onUpdate = null
    }
  }, [])

  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (!apply.current()) {
        setAlive(false)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [onAbout])

  if (!alive && !onAbout) return null
  return (
    <div ref={el} className="absolute top-0 left-0 z-40 h-[calc(100lvh+var(--below))] w-screen origin-top-left overflow-hidden will-change-transform">
      <PcDesktop onAbout={onAbout} />
    </div>
  )
}

function PcDesktop({ onAbout }: { onAbout: boolean }) {
  const pathname = cleanPath(useLocation().pathname)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const hydrated = useHydrated()
  const fromUrl: Tab | null = pathname.endsWith('/models') ? 'models' : hydrated ? ((TABS.find((t) => t.id === params.get('tab'))?.id ?? null) as Tab | null) : null
  const last = useRef<Tab | null>(fromUrl)
  if (onAbout) last.current = fromUrl
  const tab = onAbout ? fromUrl : last.current
  const current = TABS.find((t) => t.id === tab)
  useEffect(() => {
    if (!tab) pcApp.pushed = false
  }, [tab])
  const [now, setNow] = useState<Date | null>(null)
  const [home, setHome] = useState(true)
  useEffect(() => {
    setNow(new Date())
    const t = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  useEffect(() => {
    if (!onAbout) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      if (tab) closePcApp()
      else navigate('/', { preventScrollReset: true })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [tab, navigate, onAbout])
  const href = (id: Tab) => (id === 'models' ? '/about/models' : `/about?tab=${id}`)
  const clock = now ? `${now.getMonth() + 1}月${now.getDate()}日(${'日月火水木金土'[now.getDay()]}) ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` : ''

  return (
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#7fc4ea] font-sans" onClick={(e) => onAbout && !isContent(e.target) && !(e.target as HTMLElement).closest('section') && goBack()}>
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_60%_at_15%_10%,#eaf7fd_0%,transparent_60%),radial-gradient(60%_70%_at_90%_20%,#b9b3e3_0%,transparent_55%),radial-gradient(80%_70%_at_60%_110%,#2585bd_0%,transparent_60%),linear-gradient(160deg,#bfe6f7,#5fbbe9_55%,#3a8fcf)]" />

        <div data-content className="relative z-10 hidden h-8 shrink-0 items-center gap-4 bg-white/40 sm:flex pr-4 pl-3 text-[13px] text-[#1d1f23] backdrop-blur-xl">
          <PawPrint size={15} strokeWidth={2.2} aria-label={current?.label ?? 'ホーム'} />
          <span className="ml-auto flex items-center gap-3">
            <Wifi size={14} aria-hidden />
            <BatteryFull size={16} aria-hidden />
            <span className="tabular-nums">{clock}</span>
          </span>
        </div>
        <h1 className="sr-only">このサイトについて</h1>

        <div className="flex-1" />
        {home && <PcHome apps={TABS.map((t) => ({ id: t.id, label: t.label, icon: t.icon, color: ICON_COLOR[t.id], to: href(t.id) }))} now={now} onClose={() => setHome(false)} />}

        <div className="absolute inset-x-0 bottom-3 z-20 hidden justify-center sm:flex">
          <div data-content className="flex items-end gap-1.5 rounded-2xl border border-white/40 bg-white/30 px-2 pt-2 pb-1.5 shadow-[0_8px_30px_rgba(18,47,69,0.25)] backdrop-blur-xl">
            <Link to="/about" replace preventScrollReset onClick={(e) => { setHome(true); if (tab) { e.preventDefault(); closePcApp() } }} aria-label="ホーム" title="ホーム" className="group fade-hover relative flex flex-col items-center outline-none">
              <span className="pointer-events-none absolute -top-9 hidden rounded-md bg-[#2b2d31]/90 px-2 py-0.5 text-[11px] whitespace-nowrap text-white group-hover:block group-focus-visible:block">ホーム</span>
              <span className="grid size-9 place-items-center rounded-[22%] bg-white text-[#2f97d6] shadow-[0_3px_8px_rgba(18,47,69,0.3)] sm:size-12">
                <PawPrint size={22} strokeWidth={2.2} />
              </span>
              <span aria-hidden className={`mt-1 size-1 rounded-full ${home ? 'bg-[#1d1f23]/70' : 'bg-transparent'}`} />
            </Link>
            <span aria-hidden className="mx-0.5 mb-2 h-10 w-px self-center bg-white/50" />
            {TABS.map(({ id, label, icon: Icon }) => (
              <Link key={id} to={href(id)} replace={!!tab} preventScrollReset onClick={() => !tab && (pcApp.pushed = true)} aria-label={label} title={label} className="group fade-hover relative flex flex-col items-center outline-none">
                <span className="pointer-events-none absolute -top-9 hidden rounded-md bg-[#2b2d31]/90 px-2 py-0.5 text-[11px] whitespace-nowrap text-white group-hover:block group-focus-visible:block">{label}</span>
                <span
                  className="grid size-9 place-items-center rounded-[22%] text-white shadow-[0_3px_8px_rgba(18,47,69,0.3)] sm:size-12"
                  style={{ background: ICON_BG[id] }}
                >
                  <Icon size={22} strokeWidth={2.2} />
                </span>
                <span aria-hidden className={`mt-1 size-1 rounded-full ${id === tab ? 'bg-[#1d1f23]/70' : 'bg-transparent'}`} />
              </Link>
            ))}
          </div>
        </div>

        {current && (
          <section
            key={current.id}
            aria-label={current.label}
            className="absolute inset-x-4 top-[100px] bottom-[calc(92px+var(--bar-gap))] sm:bottom-[104px] z-20 flex flex-col overflow-hidden rounded-[10px] border border-black/10 bg-white text-[#1d1f23] shadow-[0_22px_60px_rgba(0,0,0,0.35)] sm:inset-x-[18%] sm:top-28 dark:bg-[#26282c] dark:text-[#f2f2f2]"
            style={{ animation: 'window-in .26s var(--ease-spring) both' }}
          >
            <div className="flex h-9 shrink-0 items-center gap-2 border-b border-black/5 bg-[#f3f3f3] px-3 dark:border-white/10 dark:bg-[#2f3135]">
              <Link to="/about" replace preventScrollReset onClick={(e) => { e.preventDefault(); closePcApp() }} aria-label="閉じる" className="group grid size-3 place-items-center rounded-full bg-[#ff5f57] ring-1 ring-black/10">
                <X size={8} strokeWidth={3} className="text-[#7a1a14] opacity-0 group-hover:opacity-100" />
              </Link>
              <span aria-hidden className="size-3 rounded-full bg-[#febc2e] ring-1 ring-black/10" />
              <span aria-hidden className="size-3 rounded-full bg-[#28c840] ring-1 ring-black/10" />
              <h2 className="flex-1 text-center text-[13px] font-bold">{current.label}</h2>
              <span className="w-12" />
            </div>
            <div className={`min-h-0 flex-1 overflow-y-auto text-sm leading-relaxed ${tab === 'models' ? '' : 'p-5 sm:p-6'}`}>
              {tab === 'tech' && <Tech />}
              {tab === 'models' && (
                <Suspense fallback={<p className="p-6 text-mizu-700">モデルを読み込んでいます…</p>}>
                  <ModelViewer />
                </Suspense>
              )}
              {tab === 'license' && <Licenses />}
              {tab === 'credit' && <Credits />}
              {tab === 'settings' && <SettingsApp />}
              {tab === 'changelog' && <Changelog />}
            </div>
          </section>
        )}
      </div>
  )
}

function Tech() {
  return (
    <div className="space-y-5">
      {TECH.map((g) => (
        <section key={g.group}>
          <h2 className="font-bold text-mizu-700 dark:text-mizu-300">{g.group}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {g.items.map((it) => (
              <li key={it} className="rounded-full bg-mizu-50 px-3 py-1 dark:bg-mizu-900">
                {it}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

type Pkg = { name: string; version: string; license: string; url: string | null }

function Licenses() {
  const [list, setList] = useState<Pkg[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    fetch('/licenses.json')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setList, () => setFailed(true))
  }, [])
  return (
    <div className="space-y-3">
      <p>このサイトの JavaScript に含まれるオープンソースのパッケージです（本番ビルドから自動で作っています）。</p>
      {failed && <p className="text-mizu-700">一覧は本番ビルドでだけ作られます。</p>}
      {!list && !failed && <p className="text-mizu-700">読み込んでいます…</p>}
      {list && (
        <ul className="divide-y divide-mizu-100 dark:divide-mizu-900">
          {list.map((p) => (
            <li key={p.name} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate">
                {p.url ? (
                  <a href={p.url} target="_blank" rel="noreferrer" className="font-bold hover:underline">
                    {p.name}
                  </a>
                ) : (
                  <span className="font-bold">{p.name}</span>
                )}{' '}
                <span className="text-xs text-mizu-600">{p.version}</span>
              </span>
              <span className="shrink-0 rounded-full bg-mizu-50 px-2.5 py-0.5 text-xs dark:bg-mizu-900">{p.license}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Credits() {
  return (
    <ul className="space-y-3">
      {CREDITS.map((c) => (
        <li key={c.what} className="rounded-xl bg-mizu-50 p-3 dark:bg-mizu-900">
          <p className="font-bold">{c.what}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-mizu-800 dark:text-mizu-200">
            {c.url ? (
              <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                {c.who}
                <ExternalLink size={12} />
              </a>
            ) : (
              c.who
            )}
            {c.license && <span className="text-xs text-mizu-600">{c.license}</span>}
          </p>
        </li>
      ))}
    </ul>
  )
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <span className="font-bold">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex rounded-full bg-mizu-50 p-1 dark:bg-mizu-900">
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`flex-1 rounded-full px-3 py-1.5 text-[13px] font-bold whitespace-nowrap transition-colors duration-200 ${value === v ? 'bg-mizu-600 text-white' : 'text-mizu-800 dark:text-mizu-100'}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

function SettingsApp() {
  const [s, setS] = useState<Settings>(DEFAULT_SETTINGS)
  const [reloading, setReloading] = useState(false)
  useEffect(() => setS(loadSettings()), [])
  const update = (patch: Partial<Settings>) => {
    const next = { ...s, ...patch }
    setS(next)
    saveSettings(next)
    if (patch.quality) applyQualityPref(patch.quality)
  }
  const reloadModels = async () => {
    setReloading(true)
    await Promise.all(MODELS.map((m) => fetch(m.src, { cache: 'reload' }).catch(() => null)))
    location.reload()
  }
  const button = 'fade-hover inline-flex items-center gap-2 rounded-full bg-mizu-50 px-4 py-2 text-[13px] font-bold text-mizu-800 disabled:opacity-60 dark:bg-mizu-900 dark:text-mizu-100'
  return (
    <div className="mx-auto w-full max-w-xl space-y-5">
      <Choice label="テーマ" value={s.theme} options={[['auto', '時刻に合わせる'], ['light', 'ライト'], ['dark', 'ダーク']]} onChange={(theme) => update({ theme })} />
      <Choice label="画質" value={s.quality} options={[['auto', '自動'], ['high', '高'], ['medium', '中'], ['low', '低']]} onChange={(quality) => update({ quality })} />
      <Choice label="動き" value={s.motion} options={[['auto', '端末に合わせる'], ['reduce', '減らす'], ['full', 'すべて']]} onChange={(motion) => update({ motion })} />
      <div className="flex flex-wrap justify-center gap-2 border-t border-mizu-100 pt-5 dark:border-white/10">
        <button type="button" onClick={reloadModels} disabled={reloading} className={button}>
          <RefreshCw size={15} className={reloading ? 'animate-spin' : ''} />
          {reloading ? '読み込み直しています…' : 'モデルを読み込み直す'}
        </button>
        <button type="button" onClick={() => update(DEFAULT_SETTINGS)} className={button}>
          <RotateCcw size={15} />
          初期値に戻す
        </button>
      </div>
      <p className="text-center text-xs text-mizu-600 dark:text-mizu-300">設定はこの端末のブラウザに保存され、次に開いたときもこの設定で表示します。</p>
    </div>
  )
}

function Changelog() {
  return (
    <ol className="space-y-3">
      {CHANGELOG.map((c) => (
        <li key={c.date + c.text} className="flex gap-4">
          <time className="shrink-0 font-bold text-mizu-700 tabular-nums dark:text-mizu-300">{c.date}</time>
          <span>{c.text}</span>
        </li>
      ))}
    </ol>
  )
}
