export const intro = {
  shown: 0,
  shiver: 0,
  pull: 0,
  snapSleep: false,
  skip: false,
  screen: { x: 0.5, y: 0.5 },
  count: 0,
}

export const focus = {
  want: null as 'profile' | null,
  p: 0,
  iris: 0,
  cam: 0,
  page: 0,
  x: 0,
  y: 0,
  r: 0,
}

export const FACE_FILL = 0.74

export const BACK_ROW = 72

export function avatarSpot(width: number) {
  const small = width < 640
  const r = small ? 44 : 60
  const pad = small ? 20 : 32
  const top = pad + (small ? 44 : BACK_ROW)
  return { x: pad + r, y: top + r, r, pad }
}

export const nav = { go: (_to: string, _opts?: { viewTransition?: boolean; replace?: boolean; preventScrollReset?: boolean }) => {} }

export type Place = 'works' | 'about' | 'contact'
export const PLACES: Place[] = ['works', 'about', 'contact']
export const cleanPath = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname)

export const placeOf = (pathname: string) => PLACES.find((p) => pathname === `/${p}` || pathname.startsWith(`/${p}/`)) ?? null

export const view = {
  want: null as Place | null,
  at: null as Place | null,
  p: 0,
  cam: 0,
  page: 0,
  x: 0,
  y: 0,
}

export const hoverSpot = { x: 0, y: 0 }

export const hintSpot = { x: 0, y: 0 }

export const zoneGo = { enter: (_id: Place) => {} }

export const marker = { x: 0, z: 0, t: -1 }

export const worksSel = { slug: null as string | null, hover: null as string | null }

export const motion = { reduced: false }

export const popReplay = { active: false, from: '' }
const currentPath = () => (popReplay.active ? new URL(popReplay.from, location.origin).pathname : location.pathname)

export const pcQuad = { pts: new Float32Array(8), ok: false, onUpdate: null as (() => void) | null }

export const backTarget = (pathname: string, search = '') => {
  const p = cleanPath(pathname)
  if (/^\/works\/./.test(p)) return '/works'
  if (p === '/about/models' || (p === '/about' && /[?&]tab=/.test(search))) return '/about'
  return '/'
}

export function goBack() {
  if (cleanPath(location.pathname) === '/') return
  const to = backTarget(location.pathname, location.search)
  if (to === '/about') return closePcApp()
  morphTo(to)
}

export const pcApp = { pushed: false }

export function closePcApp() {
  if (pcApp.pushed) {
    pcApp.pushed = false
    return history.back()
  }
  nav.go('/about', { replace: true, preventScrollReset: true })
}

const isWorkDetail = (p: string) => /^\/works\/./.test(cleanPath(p))
const isWorks = (p: string) => cleanPath(p) === '/works'

export const isWebKit = () => typeof navigator !== 'undefined' && /AppleWebKit/.test(navigator.userAgent) && !/(Chrome|Chromium|Edg)\//.test(navigator.userAgent)
export const isAndroid = () => typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent)
export const fadeOnly = () => isWebKit() || isAndroid()

let morphGlass: HTMLElement | null = null

function placeMorphGlass() {
  const root = document.documentElement
  const panel = document.querySelector<HTMLElement>('main section[data-morph]')
  if (!panel) return
  const r = panel.getBoundingClientRect()
  const el = document.createElement('div')
  const low = root.classList.contains('lg-low')
  const dark = root.classList.contains('dark')
  const blur = low ? 'none' : 'blur(10px) saturate(1.5)'
  const tint = low ? (dark ? 'rgb(23 33 44 / 0.88)' : 'rgb(255 255 255 / 0.84)') : dark ? 'rgb(24 34 44 / 0.7)' : 'rgb(255 255 255 / 0.64)'
  Object.assign(el.style, { position: 'fixed', left: '0', top: '0', width: `${r.width}px`, height: `${r.height}px`, transform: `translate(${r.left}px, ${r.top}px)`, transformOrigin: '0 0', borderRadius: '28px', background: tint, backdropFilter: blur, webkitBackdropFilter: blur, pointerEvents: 'none', zIndex: '39' })
  document.body.appendChild(el)
  morphGlass = el
}

function moveMorphGlass(name: string, toDetail: boolean) {
  const root = document.documentElement
  const move = document.getAnimations().find((a) => (a.effect as KeyframeEffect | null)?.pseudoElement === `::view-transition-group(${name})` && (a as CSSAnimation).animationName?.startsWith('-ua-'))
  if (!morphGlass || !move) return
  const frames = (move.effect as KeyframeEffect).getKeyframes()
  const box = ({ transform, width, height }: ComputedKeyframe | CSSStyleDeclaration) => ({ transform, width, height }) as Keyframe
  const list = getComputedStyle(root, '::view-transition-group(works-list)')
  const panel = list.width && list.width !== 'auto' ? box(list) : null
  const from = toDetail ? (panel ?? box(frames[0])) : box(frames[0])
  const to = toDetail ? box(frames[frames.length - 1]) : (panel ?? box(frames[frames.length - 1]))
  Object.assign(morphGlass.style, to)
  const a = morphGlass.animate([{ ...from, easing: frames[0].easing }, to], move.effect!.getTiming())
  if (move.startTime !== null) a.startTime = move.startTime
}

let endTransition: (() => void) | null = null

function navWithTransition(to: string, cls: string, keepScroll = false, onReady?: () => void) {
  endTransition?.()
  const root = document.documentElement
  const classes = cls.split(' ')
  if (classes.includes('vt-morph')) placeMorphGlass()
  root.classList.add(...classes)
  const doc = document as Document & { startViewTransition: (cb: () => unknown) => { finished: Promise<void>; ready: Promise<void> } }
  const original = doc.startViewTransition.bind(doc)
  let done = false
  const finish = () => {
    if (done) return
    done = true
    if (endTransition === finish) endTransition = null
    doc.startViewTransition = original
    root.classList.remove(...classes)
    morphGlass?.remove()
    morphGlass = null
  }
  endTransition = finish
  doc.startViewTransition = (cb) => {
    doc.startViewTransition = original
    const t = original(cb)
    t.finished.finally(finish)
    if (onReady) t.ready.then(() => !done && onReady(), () => {})
    return t
  }
  window.setTimeout(finish, 3000)
  nav.go(to, { viewTransition: true, preventScrollReset: keepScroll })
}

export function morphTo(to: string) {
  const from = currentPath()
  const pair = (isWorks(from) && isWorkDetail(to)) || (isWorkDetail(from) && isWorks(to))
  const keep = isWorks(to)
  if (pair && fadeOnly()) return fadePanelTo(to, keep)
  const morph = 'startViewTransition' in document && pair
  if (!morph) {
    const fade = 'startViewTransition' in document && cleanPath(to) === '/' && cleanPath(from) !== '/' && cleanPath(from) !== '/profile' && placeOf(cleanPath(from)) !== 'about'
    if (fade && isAndroid()) return fadePanelTo(to, false)
    return fade ? navWithTransition(to, 'vt-page') : nav.go(to)
  }
  const slug = (isWorkDetail(to) ? cleanPath(to) : cleanPath(from)).split('/')[2]
  worksScroll.slug = slug
  const toDetail = isWorkDetail(to)
  navWithTransition(to, toDetail ? 'vt-morph' : 'vt-morph vt-back', keep, () => moveMorphGlass(`work-${slug}`, toDetail))
}

export const panelEnter = { pending: false }

function fadePanelTo(to: string, keep: boolean) {
  const panel = document.querySelector<HTMLElement>('main section[data-content]')
  if (panel) {
    const r = panel.getBoundingClientRect()
    const top = Math.max(0, r.top)
    const bottom = Math.min(innerHeight, r.bottom)
    const frame = document.createElement('div')
    Object.assign(frame.style, { position: 'fixed', left: `${r.left}px`, top: `${top}px`, width: `${r.width}px`, height: `${Math.max(0, bottom - top)}px`, overflow: 'hidden', zIndex: '41', pointerEvents: 'none', borderRadius: r.top >= 0 && r.bottom <= innerHeight ? '28px' : '' })
    const ghost = panel.cloneNode(true) as HTMLElement
    ghost.removeAttribute('data-content')
    const cls = document.documentElement.classList
    const dark = cls.contains('dark')
    const low = cls.contains('lg-low')
    const blur = low ? 'none' : 'blur(10px) saturate(1.5)'
    const tint = low ? (dark ? 'rgb(23 33 44 / 0.88)' : 'rgb(255 255 255 / 0.84)') : dark ? 'rgb(24 34 44 / 0.7)' : 'rgb(255 255 255 / 0.64)'
    Object.assign(ghost.style, { position: 'absolute', left: '0', top: `${r.top - top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', viewTransitionName: 'none', backdropFilter: blur, webkitBackdropFilter: blur, background: tint })
    frame.appendChild(ghost)
    document.body.appendChild(frame)
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => frame.remove())
  }
  panelEnter.pending = true
  nav.go(to, { preventScrollReset: keep })
}

export function pageTo(to: string) {
  const from = cleanPath(currentPath())
  const target = cleanPath(to)
  if (from === '/' || target === '/' || from === target || !('startViewTransition' in document)) return nav.go(to)
  if (isAndroid()) return fadePanelTo(to, false)
  navWithTransition(to, 'vt-page')
}

export const isPageSwap = (from: string | null, to: string) =>
  !!from && cleanPath(from) !== '/' && cleanPath(to) !== '/' && placeOf(from) !== placeOf(to)

export const worksScroll = { top: 0, slug: null as string | null }

export const isContent = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('[data-content], a, button, input, select, textarea, video, label, dialog')

export const mounted = { dog: false, resident: false, room: false }
export const allMounted = () => mounted.dog && mounted.resident && mounted.room


const isWorksPair = (a: string, b: string) => (isWorks(a) && isWorkDetail(b)) || (isWorkDetail(a) && isWorks(b))

export function replayHistory(from: string, to: string) {
  const f = cleanPath(new URL(from, location.origin).pathname)
  const t = cleanPath(new URL(to, location.origin).pathname)
  if (f === t) {
    if (f === '/about') pcApp.pushed = false
    return nav.go(to, { preventScrollReset: true })
  }
  if (isWorks(f) && isWorkDetail(t)) {
    const slug = t.split('/')[2]
    for (const el of document.querySelectorAll<HTMLElement>('[data-work-card]')) el.style.viewTransitionName = ''
    const card = document.querySelector<HTMLElement>(`[data-work-card="${slug}"]`)
    if (card && !fadeOnly()) card.style.viewTransitionName = `work-${slug}`
    const scroller = card?.closest<HTMLElement>('[data-scroll]')
    worksScroll.top = scroller && scroller.scrollHeight > scroller.clientHeight + 1 ? scroller.scrollTop : (document.scrollingElement?.scrollTop ?? 0)
  }
  if (t === '/' || isWorksPair(f, t)) return morphTo(to)
  if (f === '/') return nav.go(to)
  pageTo(to)
}
