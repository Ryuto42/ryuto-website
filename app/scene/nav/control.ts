import type { ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { dogDrive, driveDog, freeDog, jumpReq, takeDog, USER_HOLD_MS, userInput } from '../actors'
import { focus, goBack, hoverSpot, marker, nav, view, zoneGo } from '../shared'
import { getScene, setScene } from '../store'
import { FLOORISH, THINGS, zoneById, zoneCenter, type ZoneId } from './zones'

export function canControl() {
  return getScene().phase === 'ready' && !focus.want && focus.p === 0 && !view.want && view.p === 0 && !going
}

function noteMoved() {
  if (!getScene().moved) setScene({ moved: true })
}

export function firstHit(e: { intersections: THREE.Intersection[] }) {
  return e.intersections.find((i) => {
    for (let o: THREE.Object3D | null = i.object; o; o = o.parent) if (o.userData.passThrough) return false
    return true
  })
}

export function onRoomClick(e: ThreeEvent<MouseEvent>, root: THREE.Object3D) {
  const first = firstHit(e)
  if (!first || (!canControl() && !view.want && !focus.want)) return
  let named: THREE.Object3D | null = first.object
  while (named && !FLOORISH.has(named.name) && !THINGS[named.name] && named !== root) named = named.parent
  let inRoom = false
  for (let o: THREE.Object3D | null = first.object; o; o = o.parent) if (o === root) inRoom = true
  if (!inRoom || !named || named === root) return
  e.stopPropagation()
  if (view.want || focus.want) return goBack()

  if (FLOORISH.has(named.name)) {
    const p = first.point
    if (!takeDog('user')) return
    dogDrive.manual = null
    const from = dogPos()
    const far = from ? Math.hypot(p.x - from.x, p.z - from.z) > 0.7 : true
    driveDog(new THREE.Vector3(p.x, 0, p.z), { gait: far ? 'run' : 'walk', then: 'idle', by: 'user' })
    marker.x = p.x
    marker.z = p.z
    marker.t = 0
    noteMoved()
    return
  }
  const thing = THINGS[named.name]
  if (thing.zone) return openPlace(thing.zone)
  setScene({ thing: { text: thing.name, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, key: performance.now() } })
}

export function placeAt(e: ThreeEvent<PointerEvent>, root: THREE.Object3D): ZoneId | null {
  const first = firstHit(e)
  let inRoom = false
  for (let o: THREE.Object3D | null = first?.object ?? null; o; o = o.parent) if (o === root) inRoom = true
  if (!first || !inRoom) return null
  for (let o: THREE.Object3D | null = first.object; o && o !== root; o = o.parent) if (THINGS[o.name]) return THINGS[o.name].zone ?? null
  return null
}

export function openPlace(id: ZoneId) {
  if (going || !canControl()) return
  const z = zoneById(id)
  const [x, zz] = zoneCenter(id)
  dogDrive.manual = null
  takeDog('focus', 'place')
  driveDog(new THREE.Vector3(x, 0, zz), { gait: 'run', then: 'sit', face: new THREE.Vector3(z.face[0], 0, z.face[1]), by: 'focus', src: 'place' })
  setScene({ zone: null, thing: null, hover: null })
  nav.go(z.to)
}

let dogRoot: THREE.Object3D | null = null
export const setDogRoot = (o: THREE.Object3D | null) => {
  dogRoot = o
}
export const dogPos = () => dogRoot?.position ?? null

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
}
const held = new Set<string>()
let shift = false

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

export function listenKeys() {
  const down = (e: KeyboardEvent) => {
    shift = e.shiftKey
    if (e.code === 'Space' && !e.repeat && !typing(e.target) && (e.target as HTMLElement | null)?.tagName !== 'BUTTON' && (e.target as HTMLElement | null)?.tagName !== 'A' && canControl()) {
      e.preventDefault()
      jumpReq.pending = true
      if (takeDog('user')) noteMoved()
      return
    }
    if (!KEYS[e.code] || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
    if (!canControl()) return
    e.preventDefault()
    held.add(e.code)
  }
  const up = (e: KeyboardEvent) => {
    shift = e.shiftKey
    held.delete(e.code)
  }
  const clear = () => held.clear()
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', clear)
  return () => {
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', clear)
  }
}

const screenUp = new THREE.Vector3()
const screenRight = new THREE.Vector3()

export function updateControl(camera: THREE.Camera) {
  let sx = 0
  let sy = 0
  if (canControl()) for (const k of held) {
    sx += KEYS[k][0]
    sy += KEYS[k][1]
  }
  else held.clear()

  if (sx || sy) {
    if (takeDog('user')) {
      camera.getWorldDirection(screenUp).setY(0).normalize()
      screenRight.set(-screenUp.z, 0, screenUp.x)
      const dir = (dogDrive.manual ??= new THREE.Vector3())
      dir.copy(screenUp).multiplyScalar(sy).addScaledVector(screenRight, sx).normalize()
      dogDrive.manualRun = shift
      dogDrive.target = null
      dogDrive.path = null
      noteMoved()
    }
  } else if (dogDrive.manual) {
    dogDrive.manual = null
    userInput.last = performance.now()
  }

  if (dogDrive.owner === 'user' && !dogDrive.manual && performance.now() - userInput.last > USER_HOLD_MS) freeDog('user')
}

let going = false

export function enterZone(id: ZoneId) {
  if (going || !canControl()) return
  going = true
  const z = zoneById(id)
  takeDog('focus', 'place')
  dogDrive.manual = null
  dogDrive.target = null
  dogDrive.face = new THREE.Vector3(z.face[0], 0, z.face[1])
  setScene({ anim: 'bark', zone: null })
  window.setTimeout(() => {
    going = false
    if (!view.want && !focus.want && location.pathname === '/') nav.go(z.to)
  }, 650)
}

zoneGo.enter = enterZone

export function hoverThing(e: { nativeEvent: PointerEvent } | null, text: string | null) {
  const t = e && e.nativeEvent.pointerType === 'mouse' && canControl() ? text : null
  if (e) {
    hoverSpot.x = e.nativeEvent.clientX
    hoverSpot.y = e.nativeEvent.clientY
  }
  if (getScene().hover !== t) setScene({ hover: t })
}
