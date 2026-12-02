import { BookOpen, Info, Laptop, Mail, MousePointerClick, Move, User, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { cleanPath } from '../scene/shared'
import { useScene } from '../scene/store'

const SEEN = 'ryuto-guide-seen'
const AUTO_HIDE_MS = 14_000

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-grid min-w-6 place-items-center rounded-md border border-mizu-900/15 bg-white/70 px-1.5 py-px font-sans text-[11px] font-bold text-mizu-800 shadow-[0_1px_0_rgba(29,87,124,0.15)] dark:border-white/15 dark:bg-white/10 dark:text-mizu-100">{children}</kbd>
}

function Row({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-mizu-500/12 text-mizu-600 dark:bg-white/10 dark:text-mizu-200">{icon}</span>
      <div className="min-w-0">
        <p className="text-[13px] font-bold">{title}</p>
        <div className="mt-0.5 text-[12.5px] leading-relaxed text-mizu-800 dark:text-mizu-200">{children}</div>
      </div>
    </li>
  )
}

export function Guide() {
  const home = cleanPath(useLocation().pathname) === '/'
  const ready = useScene((s) => s.phase === 'ready')
  const lite = useScene((s) => s.lite)
  const [open, setOpen] = useState(false)
  const [touch, setTouch] = useState(false)

  useEffect(() => {
    setTouch(matchMedia('(pointer: coarse)').matches)
  }, [])

  useEffect(() => {
    if (!home || !ready || lite !== false) return
    let seen = true
    try {
      seen = localStorage.getItem(SEEN) === '1'
      localStorage.setItem(SEEN, '1')
    } catch {
      seen = false
    }
    if (seen) return
    const show = window.setTimeout(() => setOpen(true), 600)
    const hide = window.setTimeout(() => setOpen(false), 600 + AUTO_HIDE_MS)
    return () => {
      window.clearTimeout(show)
      window.clearTimeout(hide)
    }
  }, [home, ready, lite])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (lite !== false) return null
  const shown = !home || ready

  return (
    <div data-content className="pointer-events-none fixed top-3 right-4 z-[60] flex flex-col items-end sm:top-10 sm:right-6" style={{ opacity: shown ? 1 : 0, transition: 'opacity .7s' }}>
      <button
        type="button"
        data-vt="nav-info"
        style={{ pointerEvents: shown ? 'auto' : 'none', viewTransitionName: shown ? 'nav-info' : 'none' }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? '案内を閉じる' : '案内'}
        data-glass="control" className="glass fade-hover grid size-10 place-items-center rounded-full text-mizu-900 dark:text-mizu-50"
      >
        {open ? <X size={18} /> : <Info size={18} />}
      </button>
      <section
        aria-label="案内"
        aria-hidden={!open}
        className="glass-panel mt-2 w-[min(288px,calc(100vw-2rem))] origin-top-right rounded-[22px] p-5 text-mizu-900 dark:text-mizu-50"
        style={{ opacity: open ? 1 : 0, transform: open ? 'none' : 'translateY(-6px) scale(.96)', pointerEvents: open ? 'auto' : 'none', visibility: open ? 'visible' : 'hidden', transition: 'opacity .35s ease, transform .45s var(--ease-spring), visibility .35s' }}
      >
        <h2 className="text-base font-bold">ようこそ</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-mizu-800 dark:text-mizu-200">小林 琉斗のポートフォリオです。犬と部屋を歩きながら見ていってください。</p>
        <ul className="mt-3.5 space-y-3">
          {touch ? (
            <>
              <Row icon={<Move size={15} />} title="犬を動かす">床をタップした所へ歩きます。</Row>
              <Row icon={<MousePointerClick size={15} />} title="ページを開く">
                部屋の物か下のバーをタップ。何もない所で戻ります。
                <PlaceList />
              </Row>
            </>
          ) : (
            <>
              <Row icon={<Move size={15} />} title="犬を動かす">
                <span className="flex flex-wrap items-center gap-1">
                  <Kbd>WASD</Kbd>
                  <span>で歩く、</span>
                  <Kbd>Shift</Kbd>
                  <span>で走る、</span>
                  <Kbd>Space</Kbd>
                  <span>でジャンプ。</span>
                </span>
              </Row>
              <Row icon={<MousePointerClick size={15} />} title="ページを開く">
                部屋の物をクリック。<Kbd>Esc</Kbd> か何もない所で戻ります。
                <PlaceList />
              </Row>
            </>
          )}
        </ul>
      </section>
    </div>
  )
}

function PlaceList() {
  const items = [
    { icon: <BookOpen size={13} />, thing: '本棚', page: 'Works' },
    { icon: <Laptop size={13} />, thing: 'PC', page: 'About' },
    { icon: <Mail size={13} />, thing: '郵便受け', page: 'Contact' },
    { icon: <User size={13} />, thing: '住人', page: 'Profile' },
  ]
  return (
    <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 whitespace-nowrap">
      {items.map((i) => (
        <span key={i.page} className="flex items-center gap-1">
          <span className="text-mizu-600 dark:text-mizu-300">{i.icon}</span>
          {i.thing}
          <span className="text-mizu-600 dark:text-mizu-300">→{i.page}</span>
        </span>
      ))}
    </span>
  )
}
