import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { actors } from './actors'
import { focus, motion } from './shared'
import { getScene, setScene } from './store'

const TOTAL = 2.0
const IRIS: [number, number] = [0.3, 0.9]
const CAM: [number, number] = [0.85, 1.65]
const PAGE: [number, number] = [1.35, 2.0]
export const FACE_R = 0.17
const FACE_UP = 0.13

const smooth = ([a, b]: [number, number], t: number) => {
  const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1)
  return x * x * (3 - 2 * x)
}

export function faceCenter(out: THREE.Vector3) {
  return actors.residentHead ? actors.residentHead.localToWorld(out.set(0, FACE_UP, 0)) : null
}

export function Focus() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const tmp = useRef({ c: new THREE.Vector3(), e: new THREE.Vector3(), right: new THREE.Vector3() })

  useFrame((_, dt) => {
    const back = focus.want !== 'profile'
    focus.p = THREE.MathUtils.clamp(focus.p + (back ? -1.4 : 1) * (dt / TOTAL) * (motion.reduced ? 3 : 1), 0, 1)
    const t = focus.p * TOTAL
    focus.iris = smooth(IRIS, t)
    focus.cam = smooth(CAM, t)
    focus.page = smooth(PAGE, t)
    const shown = focus.page > 0.5
    if (shown !== getScene().focusPage) setScene({ focusPage: shown })

    const { c, e, right } = tmp.current
    if (!faceCenter(c)) return
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    e.copy(c).addScaledVector(right, FACE_R).project(camera)
    c.project(camera)
    focus.x = ((c.x + 1) / 2) * size.width
    focus.y = ((1 - c.y) / 2) * size.height
    focus.r = Math.hypot(((e.x - c.x) / 2) * size.width, ((e.y - c.y) / 2) * size.height)
  })
  return null
}
