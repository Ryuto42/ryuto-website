import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { actors, dogDrive, driveDog, releaseDog, residentCtl } from './actors'
import { THROW_RELEASE } from './life'
import { roomObjects } from './Room'
import { focus } from './shared'
import { getScene } from './store'

const R = 0.045
const THROW_SEC = 1.0
const FLY_SEC = 0.85
const TARGETS = [
  [0.95, 0.25],
  [0.5, 1.2],
  [1.35, 0.0],
  [0.15, 1.3],
  [0.85, -0.4],
  [1.4, 1.45],
].map(([x, z]) => new THREE.Vector3(x, R, z))

type Mode = 'hold' | 'windup' | 'fly' | 'ground' | 'carry' | 'give' | 'paused'

export function BallPlay({ active, home }: { active: boolean; home: [number, number, number] }) {
  const ball = useRef<THREE.Mesh>(null)
  const s = useRef({ mode: 'hold' as Mode, t: 0, i: 0, aimed: false, from: new THREE.Vector3(), to: new THREE.Vector3(), laugh: 0 })
  const tmp = useRef(new THREE.Vector3())

  useEffect(() => {
    if (roomObjects.Ball) roomObjects.Ball.visible = !active
    if (!active) return
    s.current.mode = 'hold'
    s.current.t = 0
    return () => {
      if (roomObjects.Ball) roomObjects.Ball.visible = true
      releaseDog()
      residentCtl.face = null
    }
  }, [active])

  useFrame((_, dt) => {
    const b = ball.current
    if (!active || !b) return
    const st = s.current
    st.t += dt
    const hand = actors.residentHand
    const handPos = hand ? hand.localToWorld(tmp.current.set(0, 0.045, 0.0)).clone() : new THREE.Vector3(...home).setY(0.6)
    const me = new THREE.Vector3(...home).setY(0)
    const ready = getScene().phase === 'ready'

    if (st.laugh > 0) {
      st.laugh -= dt
      if (st.laugh <= 0) residentCtl.expr = 'smile'
    }

    const mine = dogDrive.owner === 'life'
    if (!mine && (st.mode === 'ground' || st.mode === 'carry' || (st.mode === 'fly' && st.t >= FLY_SEC))) {
      st.to.copy(b.position).setY(R)
      st.mode = 'paused'
      residentCtl.face = null
      residentCtl.anim = residentCtl.base
    }

    if (st.mode === 'paused') {
      b.position.copy(st.to)
      if (mine) {
        const dir = st.to.clone().sub(me).setY(0).normalize()
        if (driveDog(st.to.clone().addScaledVector(dir, -0.16), { gait: 'run', then: 'idle', face: st.to })) {
          residentCtl.face = st.to
          st.mode = 'ground'
          st.t = 1
        }
      }
    } else if (st.mode === 'hold') {
      b.position.copy(handPos)
      if (ready && mine && focus.p === 0 && st.t > 1.4 && !dogDrive.target) {
        if (!st.aimed) {
          st.to.copy(TARGETS[st.i++ % TARGETS.length])
          residentCtl.face = st.to
          st.aimed = true
        }
        if (st.t > 1.9) {
          residentCtl.anim = 'throw'
          st.mode = 'windup'
          st.aimed = false
          st.t = 0
        }
      }
    } else if (st.mode === 'windup') {
      b.position.copy(handPos)
      if (st.t >= THROW_RELEASE * THROW_SEC) {
        st.from.copy(handPos)
        st.mode = 'fly'
        st.t = 0
        const dir = st.to.clone().sub(me).setY(0).normalize()
        driveDog(st.to.clone().addScaledVector(dir, -0.16), { gait: 'run', then: 'idle', face: st.to })
      }
    } else if (st.mode === 'fly') {
      const k = Math.min(1, st.t / FLY_SEC)
      b.position.lerpVectors(st.from, st.to, k)
      b.position.y += Math.sin(Math.PI * k) * 0.55 * (1 - k * 0.3)
      if (k >= 1) {
        st.mode = 'ground'
        st.t = 0
      }
    } else if (st.mode === 'ground') {
      b.position.copy(st.to)
      b.position.y = R + Math.abs(Math.sin(st.t * 9)) * 0.06 * Math.exp(-st.t * 4)
      if (dogDrive.arrived && !dogDrive.target && actors.dogHead) {
        st.mode = 'carry'
        st.t = 0
        const back = me.clone().add(st.to.clone().sub(me).setY(0).normalize().multiplyScalar(0.42))
        driveDog(back, { gait: 'run', then: 'wag', face: me })
      }
    } else if (st.mode === 'carry') {
      if (actors.dogHead) b.position.copy(actors.dogHead.localToWorld(tmp.current.copy(actors.dogMouth)))
      if (st.t > 0.25 && dogDrive.arrived && !dogDrive.target) {
        st.mode = 'give'
        st.t = 0
        st.from.copy(b.position)
        residentCtl.face = null
        residentCtl.expr = 'laugh'
        st.laugh = 1.6
      }
    } else if (st.mode === 'give') {
      const k = Math.min(1, st.t / 0.35)
      b.position.lerpVectors(st.from, handPos, k)
      b.position.y += Math.sin(Math.PI * k) * 0.08
      if (k >= 1) {
        st.mode = 'hold'
        st.t = 0
      }
    }
  })

  return (
    <mesh ref={ball} visible={active} castShadow>
      <sphereGeometry args={[R, 20, 14]} />
      <meshStandardMaterial color="#f2c94c" roughness={0.6} />
    </mesh>
  )
}
