import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { actors, dogDrive, driveDog } from './actors'
import { view } from './shared'
import { setScene } from './store'

const UNDER_BOX = new THREE.Vector3(0.48, 0, -1.22)
const BRING = new THREE.Vector3(0.74, 0, -0.98)
const MAILBOX = new THREE.Vector3(0.75, 0, -1.73)

type Step = 'idle' | 'toBox' | 'reach' | 'bring' | 'done'

export function Letter() {
  const env = useRef<THREE.Group>(null)
  const st = useRef({ step: 'idle' as Step, t: 0 })
  const tmp = useRef(new THREE.Vector3())

  useFrame(({ camera }, dt) => {
    const s = st.current
    const g = env.current
    if (!g) return
    const open = view.at === 'contact' && view.want === 'contact'
    if (!open) {
      if (s.step !== 'idle') s.step = 'idle'
      actors.dogLookUp = 0
      g.scale.setScalar(0.0001)
      return
    }
    s.t += dt
    if (s.step === 'idle') {
      if (driveDog(UNDER_BOX, { gait: 'run', then: 'idle', face: MAILBOX, by: 'focus', src: 'place' })) {
        s.step = 'toBox'
        s.t = 0
      }
    } else if (s.step === 'toBox' && dogDrive.arrived && !dogDrive.target) {
      s.step = 'reach'
      s.t = 0
      setScene({ anim: 'jump' })
    } else if (s.step === 'reach' && s.t > 0.55) {
      s.step = 'bring'
      s.t = 0
      driveDog(BRING, { gait: 'run', then: 'wag', face: camera.position.clone().setY(0), by: 'focus', src: 'place' })
    } else if (s.step === 'bring' && dogDrive.arrived && !dogDrive.target) {
      s.step = 'done'
    }
    actors.dogLookUp = s.step === 'done' ? 1 : 0

    const carrying = (s.step === 'bring' || s.step === 'done' || (s.step === 'reach' && s.t > 0.3)) && !!actors.dogHead
    g.scale.setScalar(carrying ? 1 : 0.0001)
    if (carrying && actors.dogHead) {
      actors.dogHead.localToWorld(tmp.current.copy(actors.dogMouth))
      g.position.copy(tmp.current)
      actors.dogHead.getWorldQuaternion(g.quaternion)
    }
  })

  return (
    <group ref={env} scale={0.0001}>
      <mesh castShadow>
        <boxGeometry args={[0.085, 0.004, 0.058]} />
        <meshStandardMaterial color="#fbf8f3" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.0025, -0.012]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[0.03, 0.001, 0.03]} />
        <meshStandardMaterial color="#5fbbe9" roughness={0.6} />
      </mesh>
    </group>
  )
}
