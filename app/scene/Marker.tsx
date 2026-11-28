import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { listenKeys, updateControl } from './nav/control'
import { marker } from './shared'

const LIFE = 0.7

export function Marker() {
  const ring = useRef<THREE.Mesh>(null)
  const camera = useThree((s) => s.camera)
  useEffect(() => listenKeys(), [])
  useFrame((_, dt) => {
    updateControl(camera)
    const m = ring.current
    if (!m) return
    if (marker.t < 0 || marker.t > LIFE) {
      m.visible = false
      return
    }
    marker.t += dt
    const k = marker.t / LIFE
    m.visible = true
    m.position.set(marker.x, 0.015, marker.z)
    m.scale.setScalar(0.6 + 0.6 * k)
    ;(m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k)
  })
  return (
    <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false} renderOrder={5}>
      <ringGeometry args={[0.07, 0.1, 40]} />
      <meshBasicMaterial color="#3aa3dc" transparent depthWrite={false} />
    </mesh>
  )
}
