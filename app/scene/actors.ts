import * as THREE from 'three'
import type { Expression } from './life'
import { view } from './shared'
import type { DogState } from './store'

export const actors = {
  dogHead: null as THREE.Object3D | null,
  dogMouth: new THREE.Vector3(),
  residentHand: null as THREE.Object3D | null,
  residentHead: null as THREE.Object3D | null,
  residentRoot: null as THREE.Object3D | null,
  dogLookUp: 0,
}

export type Owner = 'life' | 'user' | 'focus'
export type FocusSrc = 'place' | 'profile'
const RANK: Record<Owner, number> = { life: 0, user: 1, focus: 2 }

export const dogDrive = {
  target: null as THREE.Vector3 | null,
  path: null as THREE.Vector3[] | null,
  gait: 'run' as 'walk' | 'run',
  then: 'idle' as DogState,
  face: null as THREE.Vector3 | null,
  arrived: false,
  owner: (view.at ? 'focus' : 'life') as Owner,
  focusBy: (view.at ? 'place' : null) as FocusSrc | null,
  manual: null as THREE.Vector3 | null,
  manualRun: false,
}

const canDrive = (by: Owner) => RANK[by] >= RANK[dogDrive.owner]

export function driveDog(target: THREE.Vector3, opts: { gait?: 'walk' | 'run'; then?: DogState; face?: THREE.Vector3 | null; by?: Owner; src?: FocusSrc } = {}) {
  const by = opts.by ?? 'life'
  if (!canDrive(by)) return false
  dogDrive.owner = by
  if (by === 'focus' && opts.src) dogDrive.focusBy = opts.src
  dogDrive.target = target.clone().setY(0)
  dogDrive.path = null
  dogDrive.gait = opts.gait ?? 'run'
  dogDrive.then = opts.then ?? 'idle'
  dogDrive.face = opts.face ?? null
  dogDrive.arrived = false
  return true
}

export function releaseDog(by: Owner = 'life') {
  if (!canDrive(by)) return
  dogDrive.target = null
  dogDrive.path = null
  dogDrive.face = null
  dogDrive.arrived = false
}

export const USER_HOLD_MS = 20_000
export const userInput = { last: 0, brought: false }

export function takeDog(by: Owner = 'user', src?: FocusSrc) {
  if (!canDrive(by)) return false
  dogDrive.owner = by
  if (by === 'focus' && src) dogDrive.focusBy = src
  if (by === 'user') {
    userInput.last = performance.now()
    userInput.brought = true
  }
  return true
}

export function freeDog(by: Owner) {
  if (dogDrive.owner !== by) return
  dogDrive.owner = 'life'
  dogDrive.manual = null
  releaseDog('life')
  lifeHooks.rearrange()
}

export function releaseFocus(src: FocusSrc, now = false) {
  if (dogDrive.owner !== 'focus' || dogDrive.focusBy !== src) return
  dogDrive.focusBy = null
  dogDrive.owner = 'user'
  userInput.last = performance.now()
  userInput.brought = false
  if (now) freeDog('user')
}

export const lifeHooks = { rearrange: () => {} }

export const residentCtl = {
  base: 'idle',
  anim: 'idle',
  expr: 'smile' as Expression,
  face: null as THREE.Vector3 | null,
}

export const jumpReq = { pending: false }
