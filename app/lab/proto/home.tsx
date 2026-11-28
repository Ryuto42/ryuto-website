import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { FolderGit2, PawPrint, UserRound } from 'lucide-react'
import { Dog } from '../../dog/Dog'
import { useWander } from '../../lib/hooks'
import { greeting, mix, skyAt, type Sky } from '../../lib/sky'

export type SceneProps = { hour: number; dark: boolean; net?: import('../../lib/load').Net }

const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 37.7) % 100,
  y: (i * 23.3) % 62,
  s: 1 + ((i * 7) % 3),
  d: (i % 5) * 0.7,
}))

function Stars({ opacity }: { opacity: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 transition-opacity duration-700" style={{ opacity }}>
      {STARS.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: s.s,
            height: s.s,
            animation: `twinkle ${2.4 + s.d}s ease-in-out ${s.d}s infinite`,
          }}
        />
      ))}
    </div>
  )
}

function Celestial({ sky }: { sky: Sky }) {
  const { x, y, isMoon } = sky.sun
  return (
    <div
      className="pointer-events-none absolute size-[clamp(44px,9cqmin,84px)] -translate-1/2 rounded-full transition-[left,top] duration-700"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        background: isMoon ? 'radial-gradient(circle at 38% 38%, #fffbe8, #e9e4c8)' : 'radial-gradient(circle, #fff6cf, #ffd36e)',
        boxShadow: isMoon ? '0 0 40px 6px rgb(255 250 220 / .25)' : '0 0 70px 18px rgb(255 214 110 / .45)',
      }}
    >
      {isMoon && <span className="absolute top-[18%] right-[-14%] size-[86%] rounded-full" style={{ background: sky.top }} />}
    </div>
  )
}

function Clouds({ opacity, tint = '#ffffff' }: { opacity: number; tint?: string }) {
  const clouds = [
    { top: '14%', w: 'clamp(90px,18cqw,180px)', dur: 70, delay: -10 },
    { top: '28%', w: 'clamp(70px,13cqw,130px)', dur: 95, delay: -60 },
    { top: '8%', w: 'clamp(60px,10cqw,110px)', dur: 120, delay: -30 },
  ]
  return (
    <div className="pointer-events-none absolute inset-0 transition-opacity duration-700" style={{ opacity }}>
      {clouds.map((c, i) => (
        <svg
          key={i}
          viewBox="0 0 120 50"
          className="absolute left-0"
          style={{ top: c.top, width: c.w, animation: `cloud-drift ${c.dur}s linear ${c.delay}s infinite` }}
        >
          <path d="M18 44 Q4 44 6 33 Q8 22 22 25 Q26 8 46 12 Q60 0 76 14 Q96 10 98 28 Q116 28 112 40 Q110 46 98 44 Z" fill={tint} opacity=".9" />
        </svg>
      ))}
    </div>
  )
}

function WalkingDog({ dogRef, pose, facing, size, line }: { dogRef: React.RefObject<HTMLDivElement | null>; pose: ReturnType<typeof useWander>['pose']; facing: 'left' | 'right'; size: string; line?: boolean }) {
  return (
    <div ref={dogRef} className="absolute bottom-0 left-0 will-change-[translate]">
      <div className="relative -translate-x-1/2 translate-y-[6%]">
        {pose === 'bark' && (
          <span className="absolute -top-2 left-[70%] rounded-full bg-white px-2 py-0.5 text-xs font-bold text-ink shadow" style={{ animation: 'bark-bubble 1.2s ease forwards' }}>
            ワン
          </span>
        )}
        <Dog pose={pose} facing={facing} size={size} line={line} />
      </div>
    </div>
  )
}

export function HomeSky({ hour, dark }: SceneProps) {
  const sky = skyAt(hour, dark)
  const track = useRef<HTMLDivElement>(null)
  const dog = useRef<HTMLDivElement>(null)
  const { pose, facing } = useWander(track, dog)
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: `linear-gradient(${sky.top}, ${sky.bottom})`, color: sky.text }}>
      <Stars opacity={sky.night} />
      <Celestial sky={sky} />
      <Clouds opacity={1 - sky.night * 0.85} />
      <div className="absolute inset-x-0 top-[24%] px-6 text-center" style={{ animation: 'rise-in .8s var(--ease-spring) both' }}>
        <p className="text-sm font-bold opacity-80">{greeting(hour)}</p>
        <h1 className="mt-1 text-[clamp(2.6rem,10cqw,5.6rem)] leading-none font-extrabold">Ryuto</h1>
        <nav className="mt-6 flex justify-center gap-3 text-sm font-bold">
          {[
            ['Profile', UserRound],
            ['Works', FolderGit2],
          ].map(([label, Icon]) => {
            const I = Icon as typeof UserRound
            return (
              <span key={label as string} className="flex items-center gap-1.5 rounded-full px-4 py-2 backdrop-blur" style={{ background: 'rgb(255 255 255 / .22)', boxShadow: 'inset 0 0 0 1px rgb(255 255 255 / .35)' }}>
                <I size={16} />
                {label as string}
              </span>
            )
          })}
        </nav>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[20%]" style={{ background: sky.ground }}>
        <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="absolute -top-[14px] h-[15px] w-full">
          <path d="M0 10 Q20 0 45 5 T100 3 V10 Z" fill={sky.ground} />
        </svg>
      </div>
      <div ref={track} className="absolute inset-x-0 bottom-[19%]">
        <WalkingDog dogRef={dog} pose={pose} facing={facing} size="clamp(70px,15cqw,120px)" />
      </div>
    </div>
  )
}

const HILL = Array.from({ length: 41 }, (_, i) => `${i * 2.5} ${(30 - 7 * Math.sin((i / 40) * Math.PI * 1.6 + 0.4)).toFixed(2)}`)

export function HomeHills({ hour, dark }: SceneProps) {
  const sky = skyAt(hour, dark)
  const root = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const dog = useRef<HTMLDivElement>(null)
  const command = useRef<number | null>(null)
  const [paws, setPaws] = useState<{ id: number; x: number; y: number }[]>([])
  const hillH = useRef(0)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => (hillH.current = el.clientHeight * 0.3))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const curve = (x: number, w: number) => -Math.sin(((x / w) * 100 + 4) / 108 * Math.PI * 1.6 + 0.4) * 0.07 * hillH.current
  const { pose, facing } = useWander(track, dog, { command, yAt: curve, speed: 85 })

  const far = mix(sky.top, sky.ground, 0.35)
  const midC = mix(sky.top, sky.ground, 0.68)
  const near = sky.ground

  return (
    <div
      ref={root}
      className="absolute inset-0 cursor-pointer overflow-hidden select-none"
      style={{ background: `linear-gradient(${sky.top}, ${sky.bottom})`, color: sky.text, '--px': 0 } as CSSProperties}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        e.currentTarget.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5) * 2))
      }}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        command.current = (e.clientX - r.left) / r.width
        const id = Date.now()
        setPaws((p) => [...p.slice(-4), { id, x: e.clientX - r.left, y: e.clientY - r.top }])
      }}
    >
      <Stars opacity={sky.night} />
      <Celestial sky={sky} />
      <Clouds opacity={1 - sky.night * 0.85} />
      <div className="absolute top-[12%] left-[7%] max-w-[80%]">
        <p className="text-sm font-bold opacity-80">{greeting(hour)}、</p>
        <h1 className="text-[clamp(2.4rem,9cqw,5rem)] leading-[1.05] font-extrabold">
          Ryuto の
          <br />
          ちいさな丘
        </h1>
        <p className="mt-3 text-sm opacity-75">クリックした場所へ歩いていきます</p>
      </div>
      {[
        { c: far, h: '56%', d: 'M0 60 Q18 20 40 42 T78 30 T100 40 V100 H0Z', k: -6 },
        { c: midC, h: '42%', d: 'M0 50 Q22 18 48 38 T100 30 V100 H0Z', k: -14 },
      ].map((l, i) => (
        <svg key={i} viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute -inset-x-[4%] bottom-0 transition-[translate] duration-500 ease-out" style={{ height: l.h, width: '108%', translate: `calc(var(--px) * ${l.k}px) 0` }}>
          <path d={l.d} fill={l.c} />
        </svg>
      ))}
      <div className="absolute inset-x-0 bottom-0 h-[30%] transition-[translate] duration-500 ease-out" style={{ translate: 'calc(var(--px) * -24px) 0' }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute -inset-x-[4%] top-0 h-full w-[108%]">
          <path d={`M${HILL.join(' L')} V100 H0Z`} fill={near} />
        </svg>
        <svg viewBox="0 0 60 60" className="absolute bottom-[58%] left-[80%] w-[clamp(54px,10cqw,96px)]">
          <path d="M8 30 L30 10 L52 30" fill="#e97f6b" stroke="#22364a" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="12" y="28" width="36" height="28" fill="#fff4e4" stroke="#22364a" strokeWidth="2.4" />
          <path d="M23 56 V44 a7 7 0 0 1 14 0 V56" fill="#22364a" />
        </svg>
        <div ref={track} className="absolute inset-x-0 top-[30%]">
          <WalkingDog dogRef={dog} pose={pose} facing={facing} size="clamp(62px,13cqw,108px)" />
        </div>
      </div>
      {paws.map((p) => (
        <PawPrint key={p.id} size={22} className="pointer-events-none absolute -translate-1/2" style={{ left: p.x, top: p.y, animation: 'paw-fade 1s ease forwards', color: sky.text }} />
      ))}
    </div>
  )
}

export function HomeCards({ hour, dark }: SceneProps) {
  const sky = skyAt(hour, dark)
  const row = useRef<HTMLDivElement>(null)
  const c1 = useRef<HTMLDivElement>(null)
  const c2 = useRef<HTMLDivElement>(null)
  const dog = useRef<HTMLDivElement>(null)
  const gap = useRef<[number, number] | null>(null)

  useEffect(() => {
    const measure = () => {
      const a = c1.current
      const b = c2.current
      if (!a || !b) return
      gap.current = a.offsetTop === b.offsetTop ? [a.offsetLeft + a.offsetWidth, b.offsetLeft] : null
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (row.current) ro.observe(row.current)
    return () => ro.disconnect()
  }, [])

  const inGap = (x: number) => {
    const g = gap.current
    if (!g) return null
    const pad = 26
    return x > g[0] - pad && x < g[1] + pad ? (x - (g[0] - pad)) / (g[1] - g[0] + pad * 2) : null
  }
  const { pose, facing } = useWander(row, dog, {
    margin: 0.05,
    speed: 60,
    yAt: (x) => {
      const t = inGap(x)
      return t == null ? 0 : -Math.sin(t * Math.PI) * 46
    },
    poseAt: (x) => (inGap(x) != null ? 'jump' : null),
  })

  const bgA = mix(sky.top, '#ffffff', dark ? 0.05 : 0.55)
  const bgB = mix(sky.bottom, '#ffffff', dark ? 0.05 : 0.5)
  const ink = dark || sky.night > 0.5 ? '#eef6ff' : '#15314b'
  const card = dark || sky.night > 0.5 ? 'rgb(255 255 255 / .08)' : 'rgb(255 255 255 / .62)'

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: `linear-gradient(160deg, ${bgA}, ${bgB})`, color: ink }}>
      <div className="absolute -top-[20%] -left-[10%] size-[60cqmax] rounded-full blur-3xl" style={{ background: sky.top, opacity: 0.45, animation: 'blob-move 14s ease-in-out infinite' }} />
      <div className="absolute -right-[15%] -bottom-[25%] size-[55cqmax] rounded-full blur-3xl" style={{ background: sky.bottom, opacity: 0.55, animation: 'blob-move 18s ease-in-out -6s infinite reverse' }} />
      <Stars opacity={sky.night * 0.7} />
      <div className="relative flex h-full flex-col justify-center gap-[7cqh] px-[7cqw] pt-[6cqh]">
        <div>
          <p className="text-sm font-bold opacity-70">{greeting(hour)}</p>
          <h1 className="mt-1 text-[clamp(2rem,6.5cqw,4.2rem)] leading-tight font-extrabold">
            Ryuto の
            <br />
            ウェブサイトです。
          </h1>
        </div>
        <div ref={row} className="relative grid grid-cols-1 gap-[6cqw] sm:grid-cols-2">
          {[
            { ref: c1, Icon: UserRound, t: 'Profile', d: 'どんな人か' },
            { ref: c2, Icon: FolderGit2, t: 'Works', d: 'つくったもの' },
          ].map(({ ref, Icon, t, d }) => (
            <div key={t} ref={ref} className="rounded-3xl p-5 backdrop-blur-md transition-transform hover:-translate-y-1" style={{ background: card, boxShadow: 'inset 0 0 0 1px rgb(255 255 255 / .5), 0 10px 30px rgb(30 80 120 / .08)' }}>
              <Icon size={22} />
              <p className="mt-3 text-xl font-extrabold">{t}</p>
              <p className="text-sm opacity-70">{d}</p>
            </div>
          ))}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-0">
            <WalkingDog dogRef={dog} pose={pose} facing={facing} size="clamp(56px,10cqw,92px)" />
          </div>
        </div>
      </div>
    </div>
  )
}
