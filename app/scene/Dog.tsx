import { useAnimations, useGLTF } from '@react-three/drei'
import { modelUrl, useModelUrl } from './loader'
import { createPortal, useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { actors, dogDrive, driveDog, jumpReq, userInput } from './actors'
import { setDogRoot } from './nav/control'
import { findPath, isFree } from './nav/navgrid'
import { zoneAt, zoneById, zoneCenter } from './nav/zones'
import { NoseBubble, type NoseBubbleHandle } from './NoseBubble'
import { BED } from './Intro'
import { addFurShells } from './dogFur'
import { noseAnchor, ONCE, smoothClips } from './dogModel'
import { usePoseHit } from './hitProxy'
import { hintSpot, intro, view } from './shared'
import { getScene, setScene, useScene, type DogState } from './store'

const URL = modelUrl('dog.glb')
const RUG = new THREE.Vector3(0.25, 0, 0.25)
const BED_RADIUS = 0.3
const FACE_CAMERA = Math.PI / 4
const SLEEP_YAW = FACE_CAMERA + Math.PI / 3
const DOG_SCALE = 1.3
const SPEED: Partial<Record<string, number>> = { walk: 0.24, run: 0.64 }
const TIME_SCALE: Partial<Record<string, number>> = { walk: 1.07, run: 0.95 }
const FADE: Partial<Record<string, number>> = { sleep: 0.12, wake: 0.2, lie: 0.3 }
const IDLE_MS = 30_000
const HINT_Y = 0.48

export function Dog() {
  const group = useRef<THREE.Group>(null)
  const { scene, animations: raw } = useGLTF(useModelUrl(URL, 775000))
  const animations = useMemo(() => smoothClips(raw), [raw])
  const { actions, mixer } = useAnimations(animations, group)
  const want = useScene((s) => s.anim)
  const current = useRef<string | null>(null)
  const settled = useRef<string>(getScene().anim)
  const queue = useRef<string[]>([])
  const orbit = useRef<{ angle: number; radius: number } | null>(null)
  const bubble = useRef<NoseBubbleHandle>(null)
  const [pokes, setPokes] = useState(0)
  const jumpNext = useRef(false)
  const lookCamera = useRef(0)
  const yawVel = useRef(0)
  const wasManual = useRef(false)
  const tmpV = useRef(new THREE.Vector3())
  const look = useRef({ w: 0, qh: new THREE.Quaternion(), qp: new THREE.Quaternion(), r: new THREE.Quaternion(), pos: new THREE.Vector3(), f: new THREE.Vector3(), d: new THREE.Vector3() })

  const shells = useMemo(() => {
    addFurShells(scene)
    const out: THREE.Object3D[] = []
    scene.traverse((o) => o.name.startsWith('DogFurShell') && out.push(o))
    return out.sort((a, b) => a.renderOrder - b.renderOrder)
  }, [scene])
  const lod = useRef(0)
  const head = useMemo(() => scene.getObjectByName('head') ?? scene, [scene])
  const anchor = useMemo(() => noseAnchor(scene, head), [scene, head])
  const hit = usePoseHit(scene, group)

  useLayoutEffect(() => {
    setDogRoot(group.current)
    return () => setDogRoot(null)
  }, [])

  useLayoutEffect(() => {
    actors.dogHead = head
    actors.dogMouth.copy(anchor.at).addScaledVector(anchor.up, -0.015 * anchor.unit).addScaledVector(anchor.forward, -0.012 * anchor.unit)
    return () => {
      actors.dogHead = null
    }
  }, [head, anchor])

  useLayoutEffect(() => {
    const g = group.current
    if (!g || !view.at) return
    const [x, z] = zoneCenter(view.at)
    const [fx, fz] = zoneById(view.at).face
    g.position.set(x, 0, z)
    g.rotation.set(0, Math.atan2(fx - x, fz - z), 0)
    dogDrive.face = new THREE.Vector3(fx, 0, fz)
  }, [])

  useLayoutEffect(() => {
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        if (!o.name.startsWith('DogFurShell')) o.castShadow = true
        o.frustumCulled = false
      }
    })
  }, [scene])

  useEffect(() => {
    const play = (name: string) => {
      const next = actions[name]
      if (!next) return
      const prev = current.current ? actions[current.current] : null
      next.reset()
      next.setLoop(ONCE.has(name) ? THREE.LoopOnce : THREE.LoopRepeat, Infinity)
      next.clampWhenFinished = true
      next.timeScale = TIME_SCALE[name] ?? 1
      next.play()
      const fade = FADE[name] ?? 0.25
      if (prev && prev !== next) next.crossFadeFrom(prev, fade, false)
      else next.fadeIn(fade)
      current.current = name
      if (!ONCE.has(name)) settled.current = name
      if (name === 'wake') bubble.current?.pop()
    }

    const advance = () => {
      const name = queue.current.shift()
      if (name) play(name)
    }

    const onFinished = (e: { action: THREE.AnimationAction }) => {
      if (!current.current || e.action !== actions[current.current]) return
      if (current.current === 'wake') settled.current = 'idle'
      if (queue.current.length) return advance()
      if (getScene().anim === settled.current) play(settled.current)
      else setScene({ anim: settled.current as DogState })
    }

    if (intro.snapSleep) {
      intro.snapSleep = false
      mixer.stopAllAction()
      current.current = null
      settled.current = 'sleep'
      group.current?.position.copy(BED)
      group.current?.rotation.set(0, SLEEP_YAW, 0)
    }

    const seq: string[] = []
    const waking = current.current === 'wake' && !!actions.wake?.isRunning()
    if (settled.current === 'sleep' && want !== 'sleep' && !waking) seq.push('wake')
    if (want === 'sleep' && settled.current !== 'sleep') seq.push('lie')
    if (jumpNext.current) {
      jumpNext.current = false
      seq.push('jump')
    }
    const running = !!current.current && !!actions[current.current]?.isRunning()
    if (want !== current.current || seq.length || (!running && !ONCE.has(want))) seq.push(want)
    queue.current = seq
    if (!waking) advance()

    mixer.addEventListener('finished', onFinished)
    return () => mixer.removeEventListener('finished', onFinished)
  }, [actions, mixer, want, pokes])

  useEffect(() => {
    let timer = window.setTimeout(sleepNow, IDLE_MS)
    function sleepNow() {
      const s = getScene()
      const busy = dogDrive.target || dogDrive.owner === 'focus' || s.life === 'ball' || s.life === 'pet' || s.life === 'eat'
      const g = group.current
      if (s.phase !== 'ready' || busy || !g) {
        timer = window.setTimeout(sleepNow, IDLE_MS)
        return
      }
      const free = !s.life || s.life === 'desk'
      const onBed = Math.hypot(g.position.x - BED.x, g.position.z - BED.z) < BED_RADIUS
      if (free && !onBed) driveDog(BED, { gait: 'walk', then: 'sleep' })
      else setScene({ anim: 'sleep' })
    }
    const onInput = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(sleepNow, IDLE_MS)
      const s = getScene()
      if (s.phase === 'ready' && s.anim === 'sleep') setScene({ anim: 'idle' })
    }
    const events = ['pointerdown', 'keydown', 'wheel'] as const
    events.forEach((e) => window.addEventListener(e, onInput, { passive: true }))
    return () => {
      window.clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, onInput))
    }
  }, [])

  useFrame(({ camera, size }, dt) => {
    const g = group.current
    if (!g) return
    const persp = camera as THREE.PerspectiveCamera
    const px = (0.5 * size.height) / (camera.position.distanceTo(g.position) * Math.tan(THREE.MathUtils.degToRad(persp.fov ?? 40) / 2) * persp.zoom)
    const up = [600, 320]
    const down = [520, 270]
    let level = lod.current
    if (level > 0 && px > up[level - 1]) level--
    else if (level < 2 && px < down[level]) level++
    if (level !== lod.current || !shells[0]?.userData.lod) {
      lod.current = level
      const every = [1, 2, 3][level]
      shells.forEach((o, i) => {
        o.userData.lod = true
        o.visible = (i + 1) % every === 0 || i === shells.length - 1
      })
    }
    const name = current.current ?? ''
    const speed = SPEED[name]
    const tdt = Math.min(dt, 0.05)
    const turnTo = (yaw: number, rate: number) => {
      const diff = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y))
      g.rotation.y += diff * Math.min(1, tdt * rate)
      yawVel.current = 0
    }
    const easeTo = (yaw: number, w: number) => {
      const diff = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y))
      yawVel.current += (w * w * diff - 2 * w * yawVel.current) * tdt
      g.rotation.y += yawVel.current * tdt
    }
    if (jumpReq.pending) {
      jumpReq.pending = false
      if (getScene().phase === 'ready' && name !== 'jump' && name !== 'wake') {
        jumpNext.current = true
        if (getScene().anim === 'sleep') setScene({ anim: 'idle' })
        setPokes((n) => n + 1)
      }
    }
    const drive = dogDrive
    const manual = drive.manual
    if (manual) {
      orbit.current = null
      const gait = drive.manualRun ? 'run' : 'walk'
      if (name !== 'jump' && getScene().anim !== gait) setScene({ anim: gait })
      turnTo(Math.atan2(manual.x, manual.z), 10)
      if (name === gait || name === 'jump') {
        const step = (SPEED[gait] ?? 0.3) * dt
        const { x, z } = g.position
        const nx = x + manual.x * step
        const nz = z + manual.z * step
        const stuck = !isFree(x, z)
        if (stuck || isFree(nx, nz)) g.position.set(nx, g.position.y, nz)
        else if (isFree(nx, z)) g.position.x = nx
        else if (isFree(x, nz)) g.position.z = nz
      }
      wasManual.current = true
    } else if (wasManual.current) {
      wasManual.current = false
      if (getScene().anim === 'walk' || getScene().anim === 'run') setScene({ anim: 'idle' })
    } else if (drive.target) {
      orbit.current = null
      drive.path ??= findPath(g.position, drive.target)
      while (drive.path.length > 1 && Math.hypot(drive.path[0].x - g.position.x, drive.path[0].z - g.position.z) < 0.06) drive.path.shift()
      const next = drive.path[0] ?? drive.target
      const dx = next.x - g.position.x
      const dz = next.z - g.position.z
      const dist = Math.hypot(dx, dz)
      if (dist > 0.05) {
        if (name !== 'jump' && getScene().anim !== drive.gait) setScene({ anim: drive.gait })
        if (name === drive.gait || name === 'jump') {
          turnTo(Math.atan2(dx, dz), 8)
          const step = Math.min(dist, (SPEED[drive.gait] ?? 0.3) * dt)
          g.position.x += (dx / dist) * step
          g.position.z += (dz / dist) * step
        }
      } else {
        drive.target = null
        drive.path = null
        drive.arrived = true
        setScene({ anim: drive.then })
      }
    } else if (speed) {
      if (!orbit.current) {
        const dx = g.position.x - RUG.x
        const dz = g.position.z - RUG.z
        orbit.current = { angle: Math.atan2(dx, dz), radius: THREE.MathUtils.clamp(Math.hypot(dx, dz), 0.45, 1.0) }
      }
      const o = orbit.current
      o.angle += (speed / o.radius) * dt
      g.position.x = RUG.x + Math.sin(o.angle) * o.radius
      g.position.z = RUG.z + Math.cos(o.angle) * o.radius
      g.rotation.y = o.angle + Math.PI / 2
    } else if ((name === 'sleep' || name === 'lie') && Math.hypot(g.position.x - BED.x, g.position.z - BED.z) < BED_RADIUS) {
      turnTo(SLEEP_YAW, name === 'lie' ? 4 : 2)
    } else if (!name || name === 'wake') {
      yawVel.current = 0
    } else if (name !== 'sleep' && name !== 'lie') {
      const look = lookCamera.current > 0 ? camera.position : (drive.face ?? camera.position)
      const yaw = Math.atan2(look.x - g.position.x, look.z - g.position.z)
      if (lookCamera.current > 0) turnTo(yaw, 7)
      else easeTo(yaw, 3.2)
    }
    lookCamera.current = Math.max(0, lookCamera.current - dt)
    if (!speed) orbit.current = null
    const onBed = Math.hypot(g.position.x - BED.x, g.position.z - BED.z) < BED_RADIUS
    g.position.y = THREE.MathUtils.damp(g.position.y, onBed ? BED.y : 0, 10, dt)

    const st = getScene()
    if (st.phase === 'ready') {
      const zone = view.want || view.p > 0 || dogDrive.owner !== 'user' || !userInput.brought ? null : zoneAt(g.position.x, g.position.z)
      if (zone !== st.zone) setScene({ zone })
      if (zone) {
        const p = tmpV.current.set(g.position.x, g.position.y + HINT_Y, g.position.z).project(camera)
        hintSpot.x = ((p.x + 1) / 2) * innerWidth
        hintSpot.y = ((1 - p.y) / 2) * innerHeight
      }
    }

    look.current.w += (actors.dogLookUp - look.current.w) * Math.min(1, dt * 4)
    if (look.current.w > 0.001) {
      const L = look.current
      head.updateWorldMatrix(true, false)
      head.getWorldQuaternion(L.qh)
      head.getWorldPosition(L.pos)
      L.f.copy(anchor.forward).applyQuaternion(L.qh).normalize()
      L.d.copy(camera.position).sub(L.pos).normalize()
      L.d.lerp(L.f, 1 - 0.75 * L.w).normalize()
      L.r.setFromUnitVectors(L.f, L.d)
      L.qh.premultiply(L.r)
      head.parent!.getWorldQuaternion(L.qp)
      head.quaternion.copy(L.qp.invert().multiply(L.qh))
    }

    const sleep = actions.sleep
    if (getScene().phase === 'dark' && !intro.skip) {
      const p = head.localToWorld(anchor.at.clone()).project(camera)
      intro.screen.x = (p.x + 1) / 2
      intro.screen.y = (1 - p.y) / 2
      const shiver = Math.min(1, intro.shiver * 6) * 0.025 * Math.sin(performance.now() * 0.09)
      bubble.current?.setSize(0.12 + 0.88 * intro.shown + shiver)
    } else if (name === 'sleep' && sleep) {
      const phase = sleep.time / sleep.getClip().duration
      bubble.current?.setSize(0.35 + 0.65 * (0.5 - 0.5 * Math.sin(phase * Math.PI * 2)))
    } else if (name !== 'wake') {
      bubble.current?.setSize(0)
    }
  })

  const onPoke = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (getScene().phase !== 'ready') return
    jumpNext.current = true
    lookCamera.current = 2.5
    if (getScene().anim === 'sleep') setScene({ anim: 'idle' })
    setPokes((n) => n + 1)
  }

  return (
    <group
      ref={group}
      name="DogRoot"
      position={BED.toArray()}
      rotation={[0, SLEEP_YAW, 0]}
      scale={DOG_SCALE}
      dispose={null}
      onPointerDown={onPoke}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      <primitive object={scene} />
      <mesh ref={hit}>
        <boxGeometry />
        <meshBasicMaterial visible={false} />
      </mesh>
      {createPortal(<NoseBubble ref={bubble} at={anchor.at} forward={anchor.forward} up={anchor.up} maxRadius={0.042 * anchor.unit} />, head)}
    </group>
  )
}

