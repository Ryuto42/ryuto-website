import { useState, type ComponentType } from 'react'
import { Clock, House, Maximize2, Minimize2, Moon, RotateCcw, Sparkles, Sun } from 'lucide-react'
import { type SceneProps } from './proto/home'
import { HomeRoom } from './proto/homes/room'
import { HomeStars } from './proto/homes/stars'
import { NETS, type Net } from '../lib/load'

type Pattern = { id: string; label: string; Icon: typeof Sun; C: ComponentType<SceneProps>; steps: [string, string][] }

const PATTERNS: Pattern[] = [
  {
    id: 'room',
    label: '部屋',
    Icon: House,
    C: HomeRoom,
    steps: [
      ['ローディング', '暗い部屋で、ベッドの犬にカメラが寄っています。読み込みに合わせて鼻ちょうちんがふくらみ、100%で少し震えてからパチン。'],
      ['ホームへ', '犬が飛び起きると部屋の灯りがつき、カメラが引いて部屋全体が見えます。'],
      ['ページ遷移', '本棚（Works）や写真立て（Profile）を押すと、犬が歩いて行って吠え、カメラがその物に寄ってから円形にページが開きます。もどるとカメラが引きます。'],
    ],
  },
  {
    id: 'stars',
    label: '星座',
    Icon: Sparkles,
    C: HomeStars,
    steps: [
      ['ローディング', '尾根で眠る犬にカメラが寄っています。星が映る鼻ちょうちんが、読み込みに合わせてふくらみます。'],
      ['ホームへ', 'パチンと割れたしずくが空へ昇って星になり、カメラが夜空を見上げます。星座の線がいったん引かれて、ゆっくり消えます。'],
      ['ページ遷移', '星座を押すと犬が「ワン」と吠え、その星座へ飛び込むように空がズームし、星の光とともに円形にページが開きます。'],
    ],
  },
]

const nowHour = () => {
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60
}
const fmt = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`

export function Lab() {
  const [pi, setPi] = useState(0)
  const [replay, setReplay] = useState(0)
  const [hour, setHour] = useState(nowHour)
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [full, setFull] = useState(false)
  const [net, setNet] = useState<Net>('normal')

  const pat = PATTERNS[pi]
  const C = pat.C

  return (
    <div className={`min-h-svh ${dark ? 'dark bg-[#08121e] text-mizu-50' : 'bg-mizu-50 text-ink'}`}>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-mizu-500">ryuto.pages.dev</p>
            <h1 className="text-2xl font-extrabold">アニメーション試作</h1>
          </div>
          <nav className="flex rounded-full bg-white/70 p-1 shadow-sm dark:bg-white/5">
            {PATTERNS.map((p, i) => (
              <button
                key={p.id}
                onClick={() => setPi(i)}
                className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold whitespace-nowrap transition-colors ${pi === i ? 'bg-mizu-400 text-white' : 'opacity-60 hover:opacity-100'}`}
              >
                <p.Icon size={16} />
                {p.label}
              </button>
            ))}
          </nav>
        </header>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-bold opacity-60">回線のはやさ</span>
          {NETS.map((x) => (
            <button
              key={x.id}
              onClick={() => {
                setNet(x.id)
                setReplay((r) => r + 1)
              }}
              className={`rounded-full px-3 py-1.5 font-bold transition-colors ${net === x.id ? 'bg-mizu-400 text-white' : 'bg-white/70 dark:bg-white/5'}`}
            >
              {x.label}
            </button>
          ))}
        </div>

        <div
          className={`stage overflow-hidden ${full ? 'fixed inset-0 z-50' : 'relative h-[min(74svh,720px)] rounded-[28px] shadow-[0_20px_60px_rgb(30_90_140/.15)]'}`}
          style={{ isolation: 'isolate' }}
        >
          <C key={`${pat.id}-${replay}`} hour={hour} dark={dark} net={net} />
          <div className="absolute right-3 bottom-3 z-[60] flex gap-2">
            <button onClick={() => setReplay((r) => r + 1)} className="grid size-10 place-items-center rounded-full bg-white/85 text-ink shadow backdrop-blur hover:bg-white" aria-label="最初から">
              <RotateCcw size={18} />
            </button>
            <button onClick={() => setFull((f) => !f)} className="grid size-10 place-items-center rounded-full bg-white/85 text-ink shadow backdrop-blur hover:bg-white" aria-label="全画面">
              {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <ol className="grid max-w-3xl gap-2.5 text-sm leading-relaxed sm:grid-cols-3">
            {pat.steps.map(([t, d], i) => (
              <li key={t} className="rounded-2xl bg-white/60 p-3.5 dark:bg-white/5">
                <p className="font-extrabold">
                  <span className="mr-1.5 text-mizu-400">{i + 1}</span>
                  {t}
                </p>
                <p className="mt-1 opacity-75">{d}</p>
              </li>
            ))}
          </ol>
          <div className="flex shrink-0 items-center gap-3 text-sm font-bold">
            <Clock size={16} className="opacity-60" />
            <input type="range" min={0} max={23.99} step={0.25} value={hour} onChange={(e) => setHour(+e.target.value)} className="w-36 accent-mizu-400" aria-label="時刻" />
            <span className="w-12 tabular-nums">{fmt(hour)}</span>
            <button onClick={() => setHour(nowHour())} className="rounded-full bg-white/70 px-3 py-1.5 dark:bg-white/5">
              いま
            </button>
            <button onClick={() => setDark((d) => !d)} className="grid size-9 place-items-center rounded-full bg-white/70 dark:bg-white/5" aria-label="ダークモード切替">
              {dark ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
