import { BookOpen, Laptop, Mail, RotateCcw, User } from 'lucide-react'
import { Link } from 'react-router'
import { Dog } from '../dog/Dog'
import { site } from '../data/site.config'
import { LIFE_LABEL, LIFE_SCENES, pickScene } from '../scene/life'
import { DPR_STEPS, governor, save, type Tier } from '../scene/quality'
import { DOG_STATES, nowHour, setScene, useScene, type DogState } from '../scene/store'

export function meta() {
  return [{ title: site.title }, { name: 'description', content: `${site.name} の個人サイト。犬を連れて部屋の中を歩けます。` }]
}

const LABEL: Record<DogState, string> = {
  idle: '待機',
  walk: '歩く',
  run: '走る',
  sniff: '嗅ぐ',
  sit: 'おすわり',
  sleep: '寝る',
  eat: '食べる',
  play: '遊ぶ',
  wag: 'しっぽ',
  bark: '吠える',
  jump: 'ジャンプ',
}

const fmt = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`

const LINKS = [
  { to: '/profile', label: 'Profile', hint: '自己紹介', icon: User },
  { to: '/works', label: 'Works', hint: '作ったもの', icon: BookOpen },
  { to: '/about', label: 'About', hint: '仕組みと技術', icon: Laptop },
  { to: '/contact', label: 'Contact', hint: '連絡先', icon: Mail },
]

export default function Home() {
  const phase = useScene((s) => s.phase)
  const lite = useScene((s) => s.lite)
  const ready = phase === 'ready' || lite === true

  return (
    <>
      <h1 className="sr-only">Ryuto</h1>
      {import.meta.env.DEV && !lite && (
        <div className="pointer-events-none fixed right-0 bottom-0 z-10 p-4 pb-[88px] transition-opacity duration-700 sm:p-6" style={{ opacity: ready ? 1 : 0 }}>
          <DevPanel ready={ready} />
        </div>
      )}
      {lite && <HomeLinks />}
    </>
  )
}

function HomeLinks() {
  return (
      <div className="fixed inset-0 z-10 grid place-items-center overflow-y-auto p-4 pt-28">
        <div className="w-full max-w-md">
          <div className="mx-auto w-40">
            <Dog pose="stand" size="100%" />
          </div>
          <nav aria-label="ページ" className="mt-6 grid grid-cols-2 gap-3">
            {LINKS.map(({ to, label, hint, icon: Icon }) => (
              <Link key={to} to={to} className="rounded-3xl bg-white p-4 shadow-sm fade-hover dark:bg-mizu-900">
                <Icon size={20} className="text-mizu-500" />
                <span className="mt-2 block font-bold text-mizu-900 dark:text-mizu-50">{label}</span>
                <span className="block text-xs text-mizu-700 dark:text-mizu-300">{hint}</span>
              </Link>
            ))}
          </nav>
        </div>
      </div>
    )
}

function setQuality(q: { tier: Tier; dpr: number }) {
  governor.locked = true
  setScene(q)
  save(q)
}

function DevPanel({ ready }: { ready: boolean }) {
  const anim = useScene((s) => s.anim)
  const fps = useScene((s) => s.fps)
  const tier = useScene((s) => s.tier)
  const dpr = useScene((s) => s.dpr)
  const replay = useScene((s) => s.replay)
  const hourSetting = useScene((s) => s.hour)
  const life = useScene((s) => s.life)
  const hour = hourSetting ?? nowHour()
  return (
    <div className={`flex max-w-sm flex-col items-end gap-2 ${ready ? 'pointer-events-auto' : ''}`}>
        <div className="flex flex-wrap justify-end gap-1 rounded-3xl bg-white/80 p-1 text-sm shadow-sm backdrop-blur">
          {DOG_STATES.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setScene({ anim: a })}
              className={`rounded-full px-3 py-1.5 font-bold transition-colors ${anim === a ? 'bg-mizu-500 text-white' : 'text-mizu-800 hover:bg-mizu-100'}`}
            >
              {LABEL[a]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap justify-end gap-1 rounded-3xl bg-white/80 p-1 text-sm shadow-sm backdrop-blur">
          {LIFE_SCENES.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setScene({ life: l })}
              className={`rounded-full px-3 py-1.5 font-bold transition-colors ${life === l ? 'bg-mizu-700 text-white' : 'text-mizu-800 hover:bg-mizu-100'}`}
            >
              {LIFE_LABEL[l]}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setScene({ life: pickScene(hour, life) })}
            className="rounded-full px-3 py-1.5 font-bold text-mizu-800 hover:bg-mizu-100"
          >
            おまかせ
          </button>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-white/80 py-1 pr-1 pl-3 text-xs shadow-sm backdrop-blur">
          <span className="w-10 tabular-nums">{fmt(hour)}</span>
          <input
            type="range"
            min={0}
            max={23.99}
            step={0.25}
            value={hour}
            onChange={(e) => setScene({ hour: Number(e.target.value) })}
            className="w-32 accent-mizu-500"
            aria-label="時刻"
          />
          <button
            type="button"
            onClick={() => setScene({ replay: replay + 1 })}
            className="grid size-7 place-items-center rounded-full text-mizu-700 hover:bg-mizu-100"
            aria-label="イントロをもう一度"
            title="イントロをもう一度"
          >
            <RotateCcw size={15} />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1 rounded-3xl bg-white/80 p-1 text-xs shadow-sm backdrop-blur">
          <span className="px-2 tabular-nums">{fps} fps</span>
          {(['high', 'medium', 'low'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setQuality({ tier: t, dpr })} className={`rounded-full px-2.5 py-1 font-bold ${tier === t ? 'bg-mizu-500 text-white' : 'text-mizu-800 hover:bg-mizu-100'}`}>
              {t}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-mizu-200" />
          {DPR_STEPS.map((d) => (
            <button key={d} type="button" onClick={() => setQuality({ tier, dpr: d })} className={`rounded-full px-2.5 py-1 font-bold tabular-nums ${dpr === d ? 'bg-mizu-700 text-white' : 'text-mizu-800 hover:bg-mizu-100'}`}>
              ×{d}
            </button>
          ))}
        </div>
      </div>
  )
}
