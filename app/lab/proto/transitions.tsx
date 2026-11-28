import { addTransitionType, startTransition, useRef, useState, ViewTransition, type CSSProperties, type ReactNode } from 'react'
import { FolderGit2, Globe, House, Lock, PawPrint, UserRound } from 'lucide-react'
import { Dog, type DogPose } from '../../dog/Dog'
import { wait } from '../../lib/sky'
import type { SceneProps } from './home'

export type Page = 'home' | 'profile' | 'works'
const PAGES: { id: Page; label: string; Icon: typeof House }[] = [
  { id: 'home', label: 'Home', Icon: House },
  { id: 'profile', label: 'Profile', Icon: UserRound },
  { id: 'works', label: 'Works', Icon: FolderGit2 },
]
const ORDER: Record<Page, number> = { home: 0, profile: 1, works: 2 }
const TINT: Record<Page, [string, string]> = {
  home: ['#eaf7fe', '#0f2236'],
  profile: ['#fff4e6', '#1b2338'],
  works: ['#eef0ff', '#191c33'],
}

function Bark({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <span className="absolute -top-3 left-[62%] z-10 rounded-2xl rounded-bl-sm bg-white px-2.5 py-1 text-sm font-extrabold whitespace-nowrap text-ink shadow-md" style={{ animation: 'bark-bubble .55s var(--ease-spring) forwards', transformOrigin: 'bottom left' }}>
      ワン!
    </span>
  )
}

function Skeleton({ w }: { w: string }) {
  return <div className="h-2.5 rounded-full bg-current opacity-10" style={{ width: w }} />
}

export function PageBody({ page, dark, dog }: { page: Page; dark: boolean; dog?: ReactNode }) {
  const bg = TINT[page][dark ? 1 : 0]
  return (
    <div className="absolute inset-0 overflow-hidden p-[6cqw] pt-[5cqh]" style={{ background: bg }}>
      {page === 'home' && (
        <>
          <p className="text-sm font-bold text-mizu-500">Home</p>
          <h2 className="mt-2 text-[clamp(2rem,7cqw,4rem)] leading-tight font-extrabold">
            Hello,
            <br />
            I'm Ryuto.
          </h2>
          <p className="mt-3 max-w-md text-sm opacity-70">ここに短い自己紹介が入ります。</p>
          {dog && <div className="absolute bottom-[7%] left-[8%]">{dog}</div>}
        </>
      )}
      {page === 'profile' && (
        <>
          <p className="text-sm font-bold text-orange-400">Profile</p>
          <div className="mt-4 flex items-center gap-5">
            <div className="grid size-[clamp(72px,14cqw,112px)] place-items-center rounded-full bg-mizu-200 text-mizu-700">
              <PawPrint size={36} />
            </div>
            <div className="flex-1 space-y-2.5">
              <p className="text-2xl font-extrabold">Ryuto</p>
              <Skeleton w="70%" />
              <Skeleton w="45%" />
            </div>
          </div>
          <div className="mt-8 space-y-3">
            <Skeleton w="92%" />
            <Skeleton w="84%" />
            <Skeleton w="60%" />
          </div>
          {dog && <div className="absolute top-[12%] right-[7%]">{dog}</div>}
        </>
      )}
      {page === 'works' && (
        <>
          <p className="text-sm font-bold text-indigo-400">Works</p>
          <div className="mt-[9cqh] grid grid-cols-2 gap-3">
            {['project-a', 'project-b', 'project-c', 'project-d'].map((n, i) => (
              <div key={n} className="rounded-2xl p-4" style={{ background: dark ? 'rgb(255 255 255 / .06)' : '#fff', boxShadow: '0 6px 20px rgb(40 60 120 / .07)' }}>
                <div className="flex items-center gap-1.5 text-xs font-bold opacity-60">
                  {i % 2 ? <Lock size={12} /> : <Globe size={12} />}
                  {i % 2 ? 'private' : 'public'}
                </div>
                <p className="mt-1.5 font-extrabold">{n}</p>
                <div className="mt-2">
                  <Skeleton w="80%" />
                </div>
              </div>
            ))}
          </div>
          {dog && <div className="absolute top-[11%] left-[52%]">{dog}</div>}
        </>
      )}
    </div>
  )
}

function Shell({ page, dark, onGo, children, footer }: { page: Page; dark: boolean; onGo: (p: Page) => void; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className={`absolute inset-0 flex flex-col ${dark ? 'bg-[#0b1624] text-mizu-50' : 'bg-white text-ink'}`}>
      <header className="flex items-center justify-between gap-2 px-4 py-3">
        <p className="flex items-center gap-1.5 font-extrabold">
          <PawPrint size={18} className="text-mizu-400" />
          Ryuto
        </p>
        <nav className="flex gap-1">
          {PAGES.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => onGo(id)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold transition-colors ${page === id ? (dark ? 'bg-mizu-900 text-mizu-100' : 'bg-mizu-100 text-mizu-700') : 'opacity-60 hover:opacity-100'}`}
            >
              <Icon size={16} />
              <span className="max-sm:hidden">{label}</span>
            </button>
          ))}
        </nav>
      </header>
      <div className="relative mx-3 flex-1 overflow-hidden rounded-3xl">{children}</div>
      {footer}
    </div>
  )
}

function Ground({ children, dark }: { children: ReactNode; dark: boolean }) {
  return (
    <div className="relative h-[19%] min-h-[96px]">
      <div className={`absolute inset-x-3 bottom-4 h-[3px] rounded-full ${dark ? 'bg-mizu-900' : 'bg-mizu-100'}`} />
      {children}
    </div>
  )
}

export function TransitionBark({ dark }: SceneProps) {
  const [page, setPage] = useState<Page>('home')
  const [pose, setPose] = useState<DogPose>('stand')
  const busy = useRef(false)

  async function go(next: Page) {
    if (busy.current || next === page) return
    busy.current = true
    setPose('bark')
    await wait(560)
    setPose('crouch')
    await wait(170)
    setPose('jump')
    startTransition(() => {
      addTransitionType(ORDER[next] > ORDER[page] ? 'forward' : 'back')
      setPage(next)
    })
    await wait(760)
    setPose('stand')
    busy.current = false
  }

  return (
    <Shell
      page={page}
      dark={dark}
      onGo={go}
      footer={
        <Ground dark={dark}>
          <div className="absolute bottom-3 left-[8%]" style={{ viewTransitionName: 't1-dog', animation: pose === 'jump' ? 'dog-hop .75s cubic-bezier(.3,.7,.4,1)' : undefined }}>
            <Bark show={pose === 'bark'} />
            <Dog pose={pose} size="clamp(70px,13cqw,104px)" />
          </div>
        </Ground>
      }
    >
      <ViewTransition update={{ forward: 'slide-forward', back: 'slide-back', default: 'none' }}>
        <div className="absolute inset-0">
          <PageBody page={page} dark={dark} />
        </div>
      </ViewTransition>
    </Shell>
  )
}

export function TransitionLeap({ dark }: SceneProps) {
  const [page, setPage] = useState<Page>('home')
  const [pose, setPose] = useState<DogPose>('stand')
  const busy = useRef(false)
  const main = useRef<HTMLDivElement>(null)
  const dogEl = useRef<HTMLDivElement>(null)

  async function go(next: Page) {
    if (busy.current || next === page) return
    busy.current = true
    setPose('bark')
    await wait(560)
    setPose('crouch')
    await wait(150)
    const m = main.current?.getBoundingClientRect()
    const d = dogEl.current?.getBoundingClientRect()
    if (m && d) {
      document.documentElement.style.setProperty('--cx', `${d.left - m.left + d.width / 2}px`)
      document.documentElement.style.setProperty('--cy', `${d.top - m.top + d.height / 2}px`)
    }
    setPose('jump')
    startTransition(() => setPage(next))
    await wait(900)
    setPose('stand')
    busy.current = false
  }

  const dog = (
    <div ref={dogEl} className="relative" style={{ viewTransitionName: 't2-dog' }}>
      <Bark show={pose === 'bark'} />
      <Dog pose={pose} facing={page === 'profile' ? 'left' : 'right'} size="clamp(64px,12cqw,96px)" />
    </div>
  )

  return (
    <Shell page={page} dark={dark} onGo={go}>
      <ViewTransition update="circle">
        <div ref={main} className="absolute inset-0 mb-3">
          <PageBody page={page} dark={dark} dog={dog} />
        </div>
      </ViewTransition>
    </Shell>
  )
}

export function TransitionCurtain({ dark }: SceneProps) {
  const [page, setPage] = useState<Page>('home')
  const [pose, setPose] = useState<DogPose>('stand')
  const [side, setSide] = useState<'left' | 'right'>('left')
  const [cur, setCur] = useState<{ state: 'off' | 'cover' | 'lift'; from: 'left' | 'right'; label: string }>({ state: 'off', from: 'left', label: '' })
  const busy = useRef(false)

  async function go(next: Page) {
    if (busy.current || next === page) return
    busy.current = true
    const from = side
    setPose('bark')
    await wait(450)
    setPose('run')
    setCur({ state: 'cover', from, label: PAGES[ORDER[next]].label })
    setSide(from === 'left' ? 'right' : 'left')
    await wait(740)
    setPage(next)
    setPose('stand')
    await wait(160)
    setCur((c) => ({ ...c, state: 'lift' }))
    await wait(760)
    setCur((c) => ({ ...c, state: 'off' }))
    busy.current = false
  }

  const facing = pose === 'run' ? side : side === 'left' ? 'right' : 'left'
  const hidden = cur.from === 'left' ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)'
  const curtainStyle: CSSProperties = {
    clipPath: cur.state === 'off' ? hidden : 'inset(0 0 0 0)',
    translate: cur.state === 'lift' ? '0 -102%' : '0 0',
    transition: cur.state === 'off' ? 'none' : cur.state === 'cover' ? 'clip-path .74s cubic-bezier(.6,0,.4,1)' : 'translate .75s cubic-bezier(.7,0,.3,1)',
  }

  return (
    <Shell
      page={page}
      dark={dark}
      onGo={go}
      footer={
        <Ground dark={dark}>
          <div className="absolute bottom-3 -translate-x-1/2" style={{ left: side === 'left' ? '7%' : '93%', transition: 'left .74s cubic-bezier(.6,0,.4,1)' }}>
            <Bark show={pose === 'bark'} />
            <Dog pose={pose} facing={facing} size="clamp(70px,13cqw,104px)" />
          </div>
        </Ground>
      }
    >
      <PageBody page={page} dark={dark} />
      <div className="absolute inset-0 z-10 grid place-items-center overflow-hidden bg-mizu-300" style={curtainStyle}>
        {Array.from({ length: 14 }, (_, i) => (
          <PawPrint key={i} size={28} className="absolute text-white/35" style={{ left: `${(i * 23) % 92}%`, top: `${(i * 37) % 88}%`, rotate: `${(i * 47) % 60 - 30}deg` }} />
        ))}
        <p className="relative text-[clamp(2.4rem,9cqw,5rem)] font-extrabold text-white">{cur.label}</p>
      </div>
    </Shell>
  )
}
