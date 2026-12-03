import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { faceCenter, FACE_R } from './Focus'
import { lights } from './Lighting'
import { actors } from './actors'
import { dogPos } from './nav/control'
import { allMounted, avatarSpot, FACE_FILL, focus, intro, view } from './shared'
import { placeAnchor, shotFor } from './views'
import { getScene, setScene, useScene } from './store'

export const BED = new THREE.Vector3(1.05, 0.085, 0.95)
const SHOTS = {
  bed: { target: new THREE.Vector3(1.04, 0.15, 0.98), dist: 1.1, dir: new THREE.Vector3(1, 0.62, 1).normalize() },
  room: { target: new THREE.Vector3(0.0, 0.55, 0.0), dist: 8.8, dir: new THREE.Vector3(1, 0.78, 1).normalize() },
  roomTall: { target: new THREE.Vector3(0.0, 0.5, 0.05), dist: 6.1, dir: new THREE.Vector3(1, 0.9, 1).normalize() },
}

const PAN_MAX = 0.75
const primeCam = new THREE.PerspectiveCamera()
const RIGHT = new THREE.Vector3()
const pan = { x: 0 }

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const r = useRef({ target: new THREE.Vector3(), dir: new THREE.Vector3(), face: new THREE.Vector3(), front: new THREE.Vector3(), q: new THREE.Quaternion(), offset: false })
  useFrame((_, dt) => {
    const { target, dir, face, front, q } = r.current
    const k = ease(intro.pull)
    const room = size.width < 640 && size.width / size.height < 0.8 ? SHOTS.roomTall : SHOTS.room
    target.lerpVectors(SHOTS.bed.target, room.target, k)
    dir.lerpVectors(SHOTS.bed.dir, room.dir, k).normalize()
    let dist = Math.exp(THREE.MathUtils.lerp(Math.log(SHOTS.bed.dist), Math.log(room.dist), k))

    const tall = room === SHOTS.roomTall
    const right = RIGHT.set(room.dir.z, 0, -room.dir.x).normalize()
    const dog = dogPos()
    const want = tall && dog ? THREE.MathUtils.clamp((dog.x - room.target.x) * right.x + (dog.z - room.target.z) * right.z, -PAN_MAX, PAN_MAX) : 0
    pan.x += (want - pan.x) * (1 - Math.exp(-Math.min(dt, 0.1) * 2.2))
    target.addScaledVector(right, pan.x * k)

    let offX = 0
    let offY = 0
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const f = ease(focus.cam)
    if (f > 0 && faceCenter(face) && actors.residentRoot) {
      const spot = avatarSpot(size.width)
      const near = (FACE_R / halfH) * (size.height / 2 / (spot.r * FACE_FILL))
      front.set(0, 0, 1).applyQuaternion(actors.residentRoot.getWorldQuaternion(q)).setY(0).normalize()
      front.y = 0.12
      front.normalize()
      target.lerp(face, f)
      dir.lerp(front, f).normalize()
      dist = Math.exp(THREE.MathUtils.lerp(Math.log(dist), Math.log(near), f))
      offX = (size.width / 2 - spot.x) * f
      offY = (size.height / 2 - spot.y) * f
    }
    const v = ease(view.cam)
    if (v > 0 && view.at) {
      const shot = shotFor(view.at, size.width)
      const a = placeAnchor(size.width, size.height, view.at)
      const near = shot.size / (halfH * a.fill)
      target.lerp(shot.target, v)
      dir.lerp(shot.dir, v).normalize()
      dist = Math.exp(THREE.MathUtils.lerp(Math.log(dist), Math.log(near), v))
      offX = (size.width / 2 - a.x) * v
      offY = (size.height / 2 - a.y) * v
    }
    if (offX || offY) {
      camera.setViewOffset(size.width, size.height, offX, offY, size.width, size.height)
      r.current.offset = true
    } else if (r.current.offset) {
      camera.clearViewOffset()
      r.current.offset = false
    }
    camera.position.copy(target).addScaledVector(dir, dist)
    camera.lookAt(target)
  })
  return null
}

export function Intro() {
  const replay = useScene((s) => s.replay)
  const { gl, scene, camera, size } = useThree()
  const warm = useRef<'idle' | 'busy' | 'compiled' | 'done'>('idle')
  const t0 = useRef(0)
  const phaseAt = useRef(0)
  const simulate = useRef(false)
  const clock = useRef(0)
  const waited = useRef(0)

  useEffect(() => {
    const first = replay === 0
    simulate.current = !first
    intro.shown = 0
    intro.shiver = 0
    waited.current = 0
    intro.pull = 0
    lights.on = 0.06
    t0.current = clock.current
    phaseAt.current = clock.current
    if (first && intro.skip) {
      lights.on = 1
      intro.pull = 1
      intro.shown = 1
      setScene({ phase: 'dark' })
      return
    }
    intro.skip = false
    if (!first) {
      intro.snapSleep = true
      setScene({ phase: 'dark', anim: 'sleep', progress: 0 })
    } else {
      setScene({ phase: 'dark' })
    }
  }, [replay])

  const warmed = () => {
    if (warm.current === 'done') return true
    if (warm.current === 'idle' && allMounted()) {
      warm.current = 'busy'
      const done = () => {
        if (warm.current === 'busy') warm.current = 'compiled'
      }
      window.setTimeout(done, 5000)
      gl.compileAsync(scene, camera).then(done, done)
    } else if (warm.current === 'compiled') {
      const room = size.width < 640 && size.width / size.height < 0.8 ? SHOTS.roomTall : SHOTS.room
      primeCam.fov = (camera as THREE.PerspectiveCamera).fov
      primeCam.aspect = size.width / size.height
      primeCam.near = 0.05
      primeCam.far = 40
      primeCam.updateProjectionMatrix()
      primeCam.position.copy(room.target).addScaledVector(room.dir, room.dist)
      primeCam.lookAt(room.target)
      primeCam.updateMatrixWorld()
      gl.render(scene, primeCam)
      warm.current = 'done'
    }
    return false
  }

  useFrame((_, dt) => {
    clock.current += dt
    const now = clock.current
    const { phase, progress } = getScene()
    const since = now - phaseAt.current
    const go = (p: typeof phase) => {
      phaseAt.current = now
      setScene({ phase: p })
    }

    if (phase === 'dark' && intro.skip) {
      if (progress >= 1 && allMounted() && warmed()) go('ready')
    } else if (phase === 'dark') {
      const fast = !simulate.current && progress >= 1 && now - t0.current < 0.35
      const target = simulate.current ? Math.min(1, (now - t0.current) / 2.6) : progress
      intro.shown += (target - intro.shown) * (1 - Math.exp(-dt * (fast ? 20 : 6)))
      if (intro.shown > 0.985) waited.current += dt
      if (intro.shown > 0.985 && (intro.count >= 100 || waited.current > 3.5 || simulate.current)) {
        intro.shiver += dt
        if (intro.shiver > (fast ? 0.12 : 0.35) && allMounted() && warmed()) go('pop')
      }
    } else if (phase === 'pop') {
      if (since > 0.05 && getScene().anim === 'sleep') setScene({ anim: 'idle' })
      if (since > 0.3) go('wake')
    } else if (phase === 'wake') {
      const t = since
      lights.on = t < 0.08 ? 1 : t < 0.16 ? 0.3 : t < 0.24 ? 1 : t < 0.3 ? 0.55 : 1
      if (t > 1.0) go('pull')
    } else if (phase === 'pull') {
      lights.on = 1
      intro.pull = Math.min(1, since / 1.6)
      if (intro.pull >= 1) go('ready')
    }
  })

  return null
}
