import { useAnimations, useGLTF } from '@react-three/drei'
import { modelUrl, useModelUrl } from './loader'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { hoverThing } from './nav/control'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { actors, dogDrive, driveDog, lifeHooks, releaseDog, releaseFocus, residentCtl, takeDog } from './actors'
import { BallPlay } from './BallPlay'
import { BED } from './Intro'
import { BLINKS, EXPRESSIONS, OUTFITS, outfitFor, period, pickScene, type Expression, type LifeScene } from './life'
import { setDynamic } from './nav/navgrid'
import { usePoseHit } from './hitProxy'
import { focus, nav, view } from './shared'
import { getScene, nowHour, setScene, useScene } from './store'

const URL = modelUrl('resident.glb')
export const RES_SCALE = 1.2
const ROOM_EYE = new THREE.Vector3(1, 0.78, 1).normalize().multiplyScalar(8.8).add(new THREE.Vector3(0, 0.55, 0))
const SEAT = 0.3 * RES_SCALE
const ONCE = new Set(['throw', 'stretch', 'sitstretch'])
const SEATED = new Set<LifeScene>(['sleep', 'desk', 'eat', 'read', 'phone', 'pet', 'window'])
const ON_FLOOR = new Set<LifeScene>(['ball', 'pet', 'shelf'])
const BODY_R = 0.22
const WAKE_SEC = 1.7

type Spot = { pos: [number, number, number]; yaw: number; anim: string; expr: Expression; prop?: 'book' | 'phone' }

export const SPOTS: Record<LifeScene, Spot> = {
  sleep: { pos: [-1.3, 0.62, -0.42], yaw: 0, anim: 'sleep', expr: 'sleep' },
  desk: { pos: [-0.05, 0.475 - SEAT, -0.93], yaw: Math.PI, anim: 'type', expr: 'focus' },
  eat: { pos: [-0.05, 0.475 - SEAT, -0.93], yaw: Math.PI, anim: 'eat', expr: 'smile' },
  read: { pos: [-0.98, 0.54 - SEAT, -0.3], yaw: Math.PI / 2, anim: 'read', expr: 'smile', prop: 'book' },
  phone: { pos: [-0.98, 0.54 - SEAT, -0.75], yaw: Math.PI / 2, anim: 'phone', expr: 'smile', prop: 'phone' },
  ball: { pos: [-0.35, 0, 0.1], yaw: Math.PI / 4, anim: 'idle', expr: 'smile' },
  pet: { pos: [0.0, -SEAT, 0.5], yaw: Math.PI / 4, anim: 'pet', expr: 'laugh' },
  window: { pos: [-1.2, 0.54 - SEAT, -0.85], yaw: -Math.PI / 2, anim: 'gaze', expr: 'smile' },
  shelf: { pos: [-1.05, 0, 0.75], yaw: -Math.PI / 2, anim: 'browse', expr: 'focus' },
}

const v = (x: number, z: number) => new THREE.Vector3(x, 0, z)
const BOWL = v(1.55, 0.25)
const PET_DOG = (() => {
  const { pos, yaw } = SPOTS.pet
  const [lx, lz] = [-0.24, 0.36]
  return v(pos[0] + lx * Math.cos(yaw) + lz * Math.sin(yaw), pos[2] - lx * Math.sin(yaw) + lz * Math.cos(yaw))
})()
const TO_CAMERA = new THREE.Vector3(1, 0, 1).normalize()

const home = (scene: LifeScene) => new THREE.Vector3(...SPOTS[scene].pos).setY(0)

function arrangeDog(scene: LifeScene) {
  const me = home(scene)
  if (scene === 'sleep') driveDog(BED, { gait: 'walk', then: 'sleep' })
  else if (scene === 'read') driveDog(v(-0.5, -0.05), { gait: 'walk', then: 'sit', face: me })
  else if (scene === 'phone') driveDog(v(0.35, 0.3), { gait: 'walk', then: 'sleep' })
  else if (scene === 'eat') driveDog(v(1.36, 0.25), { gait: 'walk', then: 'eat', face: BOWL })
  else if (scene === 'pet') driveDog(PET_DOG, { gait: 'walk', then: 'sit', face: me })
  else if (scene === 'window') driveDog(v(-0.55, -0.6), { gait: 'walk', then: 'sit', face: v(-1.8, -0.8) })
  else if (scene === 'shelf') driveDog(v(-0.55, 1.0), { gait: 'walk', then: 'sniff', face: me })
  else if (scene !== 'ball') {
    releaseDog()
    const a = getScene().anim
    if (a === 'walk' || a === 'run') setScene({ anim: 'idle' })
  }
}

function tile(tex: THREE.Texture | null | undefined, i: number, n: number) {
  if (!tex) return
  tex.repeat.set(1, 1 / n)
  tex.offset.set(0, i / n)
}

export function Resident() {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(useModelUrl(URL, 121000))
  const hit = usePoseHit(scene, group)
  const { actions, mixer } = useAnimations(animations, group)
  const life = useScene((s) => s.life)
  const hour = useScene((s) => s.hour)
  const ready = useScene((s) => s.phase === 'ready')
  const current = useRef<string | null>(null)
  const shownFace = useRef<string | null>(null)
  const timers = useRef({ blink: 3, blinking: 0, focused: false, stretch: 15 })
  const waking = useRef(0)
  const yawn = useRef(false)
  const lastPeriod = useRef<string | null>(null)

  const parts = useMemo(() => {
    const mats: Record<string, THREE.MeshStandardMaterial> = {}
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = true
      m.frustumCulled = false
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mats[mat.name] = mat as THREE.MeshStandardMaterial
    })
    return {
      mats,
      props: { book: scene.getObjectByName('ResidentBook'), phone: scene.getObjectByName('ResidentPhone') },
      hand: scene.getObjectByName('handR') ?? scene.getObjectByName('hand.R') ?? null,
    }
  }, [scene])

  useLayoutEffect(() => {
    actors.residentHand = parts.hand
    actors.residentHead = scene.getObjectByName('head') ?? null
    actors.residentRoot = group.current
    return () => {
      actors.residentHand = null
      actors.residentHead = null
      actors.residentRoot = null
    }
  }, [parts, scene])

  useEffect(() => {
    const h = hour ?? nowHour()
    const p = period(h)
    if (!getScene().life || (lastPeriod.current !== null && p !== lastPeriod.current)) setScene({ life: pickScene(h) })
    lastPeriod.current = p
  }, [hour])

  useLayoutEffect(() => {
    if (!life || !group.current) return
    const spot = SPOTS[life]
    group.current.position.set(...spot.pos)
    group.current.rotation.set(0, spot.yaw, 0)
    residentCtl.base = residentCtl.anim = spot.anim
    residentCtl.expr = spot.expr
    residentCtl.face = null
    for (const [name, obj] of Object.entries(parts.props)) if (obj) obj.visible = spot.prop === name
    setDynamic(ON_FLOOR.has(life) ? [{ x: spot.pos[0], z: spot.pos[2], r: BODY_R }] : [])
  }, [life, parts])

  useLayoutEffect(() => {
    if (!life) return
    const o = OUTFITS[outfitFor(life, hour ?? nowHour())]
    const { mats } = parts
    tile(mats.ResidentTop?.map, OUTFITS.indexOf(o), OUTFITS.length)
    mats.ResidentSleeve?.color.set(o.sleeve)
    mats.ResidentFore?.color.set(o.fore)
    mats.ResidentPants?.color.set(o.pants)
    mats.ResidentShoes?.color.set(o.shoes)
  }, [life, hour, parts])

  useEffect(() => {
    if (life && ready) arrangeDog(life)
    lifeHooks.rearrange = () => {
      if (life && getScene().phase === 'ready' && focus.p === 0) arrangeDog(life)
    }
  }, [life, ready])

  useEffect(() => {
    const onFinished = (e: { action: THREE.AnimationAction }) => {
      const name = current.current
      if (name && e.action === actions['Res_' + name] && ONCE.has(name)) residentCtl.anim = waking.current > 0 ? 'sit' : residentCtl.base
    }
    mixer.addEventListener('finished', onFinished)
    return () => mixer.removeEventListener('finished', onFinished)
  }, [actions, mixer])

  const body = useMemo(() => {
    const meshes: THREE.Mesh[] = []
    scene.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh))
    return { meshes, rc: new THREE.Raycaster(), out: [] as THREE.Intersection[] }
  }, [scene])
  const onBody = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    if (getScene().life === 'sleep') return true
    const { meshes, rc, out } = body
    rc.ray.copy(e.ray)
    out.length = 0
    for (const m of meshes) {
      if (!m.visible) continue
      const cast = (m as THREE.SkinnedMesh).isSkinnedMesh ? THREE.SkinnedMesh.prototype.raycast : THREE.Mesh.prototype.raycast
      cast.call(m, rc, out)
      if (out.length) return true
    }
    return false
  }

  const onTap = (e: ThreeEvent<PointerEvent>) => {
    if (!onBody(e)) return
    e.stopPropagation()
    const s = getScene()
    if (!s.life || s.phase !== 'ready' || focus.p > 0 || view.want || view.p > 0 || waking.current > 0) return
    if (s.life !== 'sleep') return nav.go('/profile')
    const g = group.current
    if (g) g.position.set(...SPOTS.read.pos)
    residentCtl.anim = 'sitstretch'
    residentCtl.expr = 'sleep'
    residentCtl.face = e.camera.position.clone()
    waking.current = WAKE_SEC
    yawn.current = true
  }

  useFrame(({ camera }, dt) => {
    const g = group.current
    if (!g || !life) return
    const t = timers.current
    const spot = SPOTS[life]

    if (waking.current > 0) {
      waking.current -= dt
      if (yawn.current && actors.residentHead) {
        yawn.current = false
        const p = actors.residentHead.localToWorld(new THREE.Vector3(0, 0.3, 0)).project(camera)
        setScene({ thing: { text: 'ふわぁ…', x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, key: performance.now() } })
      }
      if (waking.current < WAKE_SEC - 0.7 && residentCtl.expr === 'sleep') residentCtl.expr = 'smile'
      if (waking.current <= 0) {
        waking.current = 0
        if (!view.want && !focus.want && location.pathname === '/') nav.go('/profile')
        else {
          g.position.set(...spot.pos)
          residentCtl.anim = residentCtl.base
          residentCtl.expr = spot.expr
          residentCtl.face = null
        }
      }
    }

    const focusing = focus.p > 0
    const waving = residentCtl.anim === 'wave' || residentCtl.anim === 'sitwave'
    if (focusing && !t.focused) {
      t.focused = true
      if (life === 'sleep') g.position.set(...SPOTS.read.pos)
      residentCtl.face = ROOM_EYE.clone()
      residentCtl.anim = SEATED.has(life) ? 'sitwave' : 'wave'
      residentCtl.expr = 'laugh'
      if (life !== 'ball') {
        const me = home(life)
        dogDrive.manual = null
        driveDog(me.clone().addScaledVector(TO_CAMERA, 0.55), { gait: 'run', then: 'wag', face: me, by: 'focus', src: 'profile' })
      } else takeDog('focus', 'profile')
    } else if (t.focused && focusing && focus.page >= 1 && waving) {
      residentCtl.anim = SEATED.has(life) ? 'sit' : 'idle'
      residentCtl.expr = 'smile'
    } else if (t.focused && !focusing) {
      t.focused = false
      if (life === 'sleep') g.position.set(...spot.pos)
      residentCtl.face = null
      residentCtl.anim = residentCtl.base
      residentCtl.expr = spot.expr
      releaseFocus('profile', true)
    } else if (!focusing && life === 'desk' && ready && current.current === 'type') {
      t.stretch -= dt
      if (t.stretch <= 0) {
        residentCtl.anim = 'sitstretch'
        t.stretch = 14 + Math.random() * 12
      }
    }

    const want = residentCtl.anim
    if (want !== current.current) {
      const next = actions['Res_' + want]
      if (next) {
        const prev = current.current ? actions['Res_' + current.current] : null
        next.reset()
        next.setLoop(ONCE.has(want) ? THREE.LoopOnce : THREE.LoopRepeat, Infinity)
        next.clampWhenFinished = true
        next.play()
        if (prev && prev !== next) next.crossFadeFrom(prev, 0.25, false)
        current.current = want
      }
    }

    t.blink -= dt
    if (t.blink <= 0) {
      t.blinking = 0.13
      t.blink = 2.5 + Math.random() * 3
    }
    t.blinking = Math.max(0, t.blinking - dt)
    const blinkFace = t.blinking > 0 ? BLINKS[residentCtl.expr] : undefined
    const face = blinkFace ?? residentCtl.expr
    if (face !== shownFace.current) {
      tile(parts.mats.ResidentFace?.map, EXPRESSIONS.indexOf(face), EXPRESSIONS.length)
      shownFace.current = face
    }

    const look = residentCtl.face
    const yaw = look ? Math.atan2(look.x - g.position.x, look.z - g.position.z) : spot.yaw
    const diff = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y))
    g.rotation.y += diff * Math.min(1, dt * 5)
  })

  const tappable = ready
  return (
    <>
      <group
        ref={group}
        scale={RES_SCALE}
        dispose={null}
        userData={{ passThrough: true }}
        onPointerDown={onTap}
        onClick={(e) => onBody(e) && e.stopPropagation()}
        onPointerMove={(e) => {
          if (!tappable || !onBody(e)) return
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          hoverThing(e, 'プロフィールを見る')
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
          hoverThing(null, null)
        }}
      >
        <primitive object={scene} />
        <mesh ref={hit}>
          <boxGeometry />
          <meshBasicMaterial visible={false} />
        </mesh>
        {life === 'sleep' && (
          <mesh position={[0, 0.12 / RES_SCALE, 0]}>
            <boxGeometry args={[1.15 / RES_SCALE, 0.6 / RES_SCALE, 1.15 / RES_SCALE]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        )}
      </group>
      <BallPlay active={life === 'ball'} home={SPOTS.ball.pos} />
    </>
  )
}

