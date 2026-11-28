import { loadSettings, type QualityPref } from '../lib/settings'
import { focus, view } from './shared'
import { getScene, setScene } from './store'

export type Tier = 'high' | 'medium' | 'low'
export const DPR_STEPS = [1.75, 1.5, 1.25, 1]

const KEY = 'ryuto-quality-v3'

type Saved = { tier: Tier; dpr: number }
const TTL_MS = 7 * 24 * 60 * 60 * 1000

function load(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as (Saved & { at?: number }) | null
    if (!v || !DPR_STEPS.includes(v.dpr) || !v.at || Date.now() - v.at > TTL_MS) return null
    return { tier: v.tier, dpr: v.dpr }
  } catch {
    return null
  }
}

export function save(v: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...v, at: Date.now() }))
  } catch {
  }
}

type Conn = { effectiveType?: string; downlink?: number; saveData?: boolean }

function fixedQuality(q: QualityPref): Saved | null {
  if (q === 'auto') return null
  return { tier: q, dpr: q === 'high' ? DPR_STEPS[0] : q === 'medium' ? DPR_STEPS[1] : 1 }
}

export function initialQuality(): Saved {
  const forced = new URLSearchParams(location.search).get('quality') as Tier | null
  if (forced === 'high' || forced === 'medium' || forced === 'low') return { tier: forced, dpr: forced === 'low' ? 1 : DPR_STEPS[0] }
  const fixed = fixedQuality(loadSettings().quality)
  if (fixed) {
    governor.locked = true
    return fixed
  }
  const saved = load()
  if (saved) return saved
  return detectQuality()
}

export function applyQualityPref(q: QualityPref) {
  const fixed = fixedQuality(q)
  governor.locked = !!fixed
  governor.cooldown = 3
  if (fixed) return setScene(fixed)
  try {
    localStorage.removeItem(KEY)
  } catch {
  }
  setScene(detectQuality())
}

function detectQuality(): Saved {
  const conn = (navigator as Navigator & { connection?: Conn }).connection
  const slowNet = !!conn && (/(^|-)2g|3g/.test(conn.effectiveType ?? '') || (conn.downlink ?? 10) < 1.5)
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  const cores = navigator.hardwareConcurrency ?? 8
  const touch = matchMedia('(pointer: coarse)').matches
  if (slowNet) return { tier: 'low', dpr: 1 }
  if (touch && (mem <= 4 || cores <= 4)) return { tier: 'medium', dpr: 1.25 }
  if (touch) return { tier: 'medium', dpr: 1.5 }
  return { tier: 'high', dpr: DPR_STEPS[0] }
}

export const pacing = { quiet: false }

const SAMPLE_SEC = 3
const TARGET_FPS = 40
const order: Tier[] = ['high', 'medium', 'low']

export const governor = {
  t: 0,
  frames: 0,
  cooldown: 3,
  locked: false,
  tick(dt: number) {
    if (this.locked) return
    const s = getScene()
    const moving = (view.p > 0 && view.p < 1) || (focus.p > 0 && focus.p < 1) || document.documentElement.classList.contains('vt-morph')
    if (s.phase !== 'ready' || document.visibilityState !== 'visible' || dt > 0.25 || moving || pacing.quiet) {
      this.t = 0
      this.frames = 0
      return
    }
    if (this.cooldown > 0) {
      this.cooldown -= dt
      return
    }
    this.t += dt
    this.frames++
    if (this.t < SAMPLE_SEC) return
    const fps = this.frames / this.t
    this.t = 0
    this.frames = 0
    if (fps >= TARGET_FPS) return
    const i = DPR_STEPS.indexOf(s.dpr)
    if (i >= 0 && i < DPR_STEPS.length - 1 && !(s.tier === 'high' && i >= 2)) {
      setScene({ dpr: DPR_STEPS[i + 1] })
    } else if (s.tier !== 'low') {
      setScene({ tier: order[order.indexOf(s.tier) + 1] })
    } else if (i < DPR_STEPS.length - 1) {
      setScene({ dpr: DPR_STEPS[DPR_STEPS.length - 1] })
    } else return
    const n = getScene()
    save({ tier: n.tier, dpr: n.dpr })
    this.cooldown = 2
  },
}
