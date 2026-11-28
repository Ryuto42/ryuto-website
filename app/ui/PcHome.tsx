import type { LucideIcon } from 'lucide-react'
import { X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Dog, type DogPose } from '../dog/Dog'
import { greeting } from '../lib/sky'
import { pcApp } from '../scene/shared'

type App = { id: string; label: string; icon: LucideIcon; color: string; to: string }

const LINES = [
  'ここはこのサイトの PC です。下のアプリを開くと、仕組みや使っている技術を見られます。',
  '「モデル」では、ぼくや住人を回して見られるよ。',
  '部屋の物は、ぜんぶ Blender のスクリプトで作られているんだって。',
  'Cookie もアクセス解析も使っていないよ。くわしくは「プライバシー」で。',
]

const DOODLES: [number, number, number, number, number][] = [
  [8, 12, 0, 34, -12], [22, 6, 3, 26, 8], [31, 34, 1, 40, -20], [6, 44, 2, 30, 15], [16, 74, 4, 28, 0],
  [86, 10, 0, 30, 18], [93, 32, 2, 34, -8], [79, 46, 3, 24, 10], [90, 70, 1, 36, 25], [72, 84, 4, 26, -15],
  [42, 90, 0, 26, 30], [60, 8, 2, 24, -25], [4, 92, 3, 22, 5], [97, 90, 0, 24, -10],
]

function Doodle({ kind }: { kind: number }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (kind === 0)
    return (
      <g {...common}>
        <ellipse cx="12" cy="15" rx="5" ry="4" />
        <circle cx="6" cy="9" r="1.8" />
        <circle cx="10" cy="6" r="1.8" />
        <circle cx="14" cy="6" r="1.8" />
        <circle cx="18" cy="9" r="1.8" />
      </g>
    )
  if (kind === 1) return <path {...common} d="M5 9a2 2 0 1 1 3-2l8 8a2 2 0 1 1 2 3 2 2 0 1 1-3 2L7 12a2 2 0 1 1-2-3Z" />
  if (kind === 2) return <path {...common} d="M5 19C5 10 11 5 19 5c0 8-5 14-14 14Zm0 0 8-8" />
  if (kind === 3) return <path {...common} d="M12 4c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10Z" />
  return <path {...common} d="m12 4 2.2 5 5.3.5-4 3.6 1.2 5.3L12 15.7 7.3 18.4l1.2-5.3-4-3.6 5.3-.5Z" />
}

export function PcHome({ apps, now, onClose }: { apps: App[]; now: Date | null; onClose: () => void }) {
  const [line, setLine] = useState(0)
  const [bubble, setBubble] = useState(true)
  const [pose, setPose] = useState<DogPose>('stand')

  const poke = () => {
    setBubble(true)
    setLine((n) => (n + 1) % LINES.length)
    setPose('bark')
    window.setTimeout(() => setPose('stand'), 700)
  }

  const hh = now ? String(now.getHours()).padStart(2, '0') : '--'
  const mm = now ? String(now.getMinutes()).padStart(2, '0') : '--'

  return (
    <section
      aria-label="ホーム"
      className="absolute inset-x-3 top-[64px] bottom-[calc(92px+var(--bar-gap))] z-10 sm:bottom-[96px] flex flex-col overflow-hidden rounded-[12px] border border-black/10 bg-[#eef1f8] text-[#26365e] shadow-[0_22px_60px_rgba(0,0,0,0.3)] sm:inset-x-[14%] sm:top-24"
      style={{ animation: 'window-in .26s var(--ease-spring) both' }}
    >
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-black/5 bg-[#f6f7fb] px-3">
        <button type="button" onClick={() => innerWidth >= 640 && onClose()} aria-label="閉じる" className="group grid size-3 place-items-center rounded-full bg-[#ff5f57] ring-1 ring-black/10">
          <X size={8} strokeWidth={3} className="text-[#7a1a14] opacity-0 group-hover:opacity-100" />
        </button>
        <span aria-hidden className="size-3 rounded-full bg-[#febc2e] ring-1 ring-black/10" />
        <span aria-hidden className="size-3 rounded-full bg-[#28c840] ring-1 ring-black/10" />
        <h2 className="flex-1 text-center text-[13px] font-bold">ホーム</h2>
        <span className="w-12" />
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full text-[#8f9fd4]/60">
          {DOODLES.map(([x, y, k, s, r], i) => (
            <svg key={i} x={`${x}%`} y={`${y}%`} width={s} height={s} viewBox="0 0 24 24" overflow="visible">
              <g transform={`rotate(${r} 12 12)`}>
                <Doodle kind={k} />
              </g>
            </svg>
          ))}
        </svg>

        <div className="relative mx-auto flex max-w-xl flex-col items-center px-6 pt-6 pb-10 lg:max-w-3xl">
          <div className="relative min-h-[108px] w-full max-w-[340px]">
            {bubble && (
              <div role="status" className="relative rounded-[22px] bg-white px-5 py-4 pr-9 text-[14px] leading-relaxed shadow-[0_4px_16px_rgba(38,54,94,0.08)]" style={{ animation: 'hint-in .28s var(--ease-spring) both' }}>
                {LINES[line]}
                <button type="button" onClick={() => setBubble(false)} aria-label="吹き出しを閉じる" className="absolute top-3 right-3 grid size-6 place-items-center rounded-full text-[#8a94b3] hover:bg-[#eef1f8]">
                  <X size={14} />
                </button>
                <span aria-hidden className="absolute -bottom-2 left-[62%] size-4 rotate-45 rounded-sm bg-white" />
              </div>
            )}
          </div>
          <button type="button" onClick={poke} aria-label="わんこに話しかける" className="mt-2 w-32 fade-hover">
            <Dog pose={pose} size="100%" />
          </button>
          <p className="mt-1 text-[72px] leading-none font-bold tracking-tight tabular-nums sm:text-[88px]" aria-label={now ? `${hh}時${mm}分` : undefined}>
            {hh}
            <span className="mx-2 inline-block -translate-y-[0.08em] text-[0.8em] opacity-80">:</span>
            {mm}
          </p>
          <p className="mt-3 text-xl sm:text-2xl">{now ? `${greeting(now.getHours() + now.getMinutes() / 60)}、ようこそ。` : 'ようこそ。'}</p>

          <nav aria-label="アプリ" className="mt-10 grid w-full grid-cols-[repeat(auto-fill,minmax(92px,1fr))] justify-items-center gap-y-7 lg:grid-cols-6">
            {apps.map(({ id, label, icon: Icon, color, to }) => (
              <Link key={id} to={to} preventScrollReset onClick={() => (pcApp.pushed = true)} className="group fade-hover flex w-[92px] flex-col items-center gap-2 rounded-xl text-center outline-none">
                <span className="grid size-[68px] place-items-center rounded-[20px] bg-white shadow-[0_4px_14px_rgba(38,54,94,0.1)] ">
                  <Icon size={32} strokeWidth={2} style={{ color }} />
                </span>
                <span className="text-[15px]">{label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  )
}
