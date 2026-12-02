import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { Dog } from './Dog'
import { Focus } from './Focus'
import { CameraRig, Intro } from './Intro'
import { Letter } from './Letter'
import { Lighting } from './Lighting'
import { Marker } from './Marker'
import { NavDebug } from './nav/NavDebug'
import { Resident } from './Resident'
import { Books } from './Books'
import { LaptopScreen } from './LaptopScreen'
import { Room } from './Room'
import { View } from './View'
import { focus, goBack, mounted, view } from './shared'
import { GlassLayer } from './GlassLayer'
import { isChromium } from '../lib/liquidGlass'
import { governor, pacing } from './quality'
import { dogDrive } from './actors'
import { getScene } from './store'
import { present, presentArea } from './present'
import { setScene, useScene } from './store'

const BASE_FOV = 30
const MIN_ASPECT = 1.25

function FpsProbe() {
  const acc = useRef({ t: 0, n: 0 })
  useFrame((_, dt) => {
    governor.tick(dt)
    const a = acc.current
    a.t += dt
    a.n += 1
    if (a.t >= 0.5) {
      setScene({ fps: Math.round(a.n / a.t) })
      a.t = 0
      a.n = 0
    }
  })
  return null
}

function FitFov() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const aspect = useThree((s) => s.size.width / s.size.height)
  useEffect(() => {
    const k = Math.max(1, MIN_ASPECT / aspect)
    camera.fov = Math.min(68, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * k)))
    camera.updateProjectionMatrix()
  }, [camera, aspect])
  return null
}

function Present() {
  useFrame(({ gl, scene, camera, size }, dt) => {
    const area = presentArea(dt)
    if (area) present(gl, scene, camera, size, area)
  }, 1)
  return null
}

const BUSY: ReadonlySet<string> = new Set(['walk', 'run', 'jump', 'play', 'bark', 'wake', 'eat'])

function Pacer() {
  const advance = useThree((s) => s.advance)
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    let raf = 0
    let prev = 0
    let skip = 0
    let rendered = 0
    let input = performance.now()
    const gaps: number[] = []
    const poke = () => (input = performance.now())
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    events.forEach((e) => window.addEventListener(e, poke, { passive: true }))
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (prev) {
        gaps.push(now - prev)
        if (gaps.length > 30) gaps.shift()
      }
      prev = now
      const frame = gaps.length ? [...gaps].sort((a, b) => a - b)[gaps.length >> 1] : 16.7
      const s = getScene()
      const root = document.documentElement
      const moving = (view.p > 0 && view.p < 1) || (focus.p > 0 && focus.p < 1) || s.phase !== 'ready' || root.classList.contains('vt-morph')
      const quiet = !moving && !BUSY.has(s.anim) && !dogDrive.target && now - input > 6000
      pacing.quiet = quiet
      const every = Math.max(1, Math.round((quiet ? 33.3 : 16.7) / frame))
      if (++skip < every) return
      skip = 0
      rendered++
      if (quiet || rendered % 2 === 0) gl.shadowMap.needsUpdate = true
      advance(now / 1000)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      events.forEach((e) => window.removeEventListener(e, poke))
      gl.shadowMap.autoUpdate = true
      pacing.quiet = false
    }
  }, [advance, gl])
  return null
}

function DevExpose() {
  const st = useThree()
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __three: st })
  }, [st])
  return null
}

function Mounted({ name }: { name: keyof typeof mounted }) {
  useEffect(() => {
    mounted[name] = true
    return () => {
      mounted[name] = false
    }
  }, [name])
  return null
}

const useNativeGlass = isChromium()

export default function Stage() {
  const phase = useScene((s) => s.phase)
  const dpr = useScene((s) => s.dpr)
  return (
    <Canvas frameloop="never" shadows="percentage" dpr={[1, dpr]} camera={{ fov: BASE_FOV, near: 0.05, far: 40 }} gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping }} onPointerMissed={() => (view.want || focus.want) && goBack()}
>
      <Lighting />
      <CameraRig />
      <Suspense fallback={null}>
        <Dog />
        <Intro />
        <Mounted name="dog" />
      </Suspense>
      <Suspense fallback={null}>
        <Resident />
        <Mounted name="resident" />
      </Suspense>
      {phase !== 'boot' && (
        <Suspense fallback={null}>
          <Room />
          <Books />
          <LaptopScreen />
          <Mounted name="room" />
        </Suspense>
      )}
      <Focus />
      <View />
      <Marker />
      <Letter />
      <FitFov />
      <FpsProbe />
      <Pacer />
      {useNativeGlass ? <Present /> : <GlassLayer />}
      <DevExpose />
      {import.meta.env.DEV && new URLSearchParams(location.search).has('nav') && <NavDebug />}
    </Canvas>
  )
}
