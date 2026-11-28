import { useSyncExternalStore } from 'react'
import type { LifeScene } from './life'
import type { ZoneId } from './nav/zones'
import type { Place } from './shared'

export const DOG_STATES = ['idle', 'walk', 'run', 'sniff', 'sit', 'sleep', 'eat', 'play', 'wag', 'bark', 'jump'] as const
export type DogState = (typeof DOG_STATES)[number]

export type Phase = 'boot' | 'dark' | 'pop' | 'wake' | 'pull' | 'ready'

type State = {
  anim: DogState
  fps: number
  phase: Phase
  progress: number
  hour: number | null
  replay: number
  life: LifeScene | null
  focusPage: boolean
  placePage: Place | 'all' | null
  zone: ZoneId | null
  thing: { text: string; x: number; y: number; key: number } | null
  hover: string | null
  moved: boolean
  lite: boolean | null
  tier: 'high' | 'medium' | 'low'
  dpr: number
}

let state: State = { anim: 'sleep', fps: 0, phase: 'boot', progress: 0, hour: null, replay: 0, life: null, focusPage: true, placePage: 'all', zone: null, thing: null, hover: null, moved: false, lite: null, tier: 'high', dpr: 1.75 }
const listeners = new Set<() => void>()

export function setScene(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export function getScene() {
  return state
}

export function useScene<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => pick(state),
    () => pick(state),
  )
}

export function nowHour() {
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60
}
