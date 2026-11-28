import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { driveDog, releaseFocus } from './actors'
import { zoneById, zoneCenter } from './nav/zones'
import { motion, view } from './shared'
import { getScene, setScene } from './store'
import { shotFor } from './views'

const IN_SEC = 1.6
const OUT_SEC = 1.1

const smooth = (a: number, b: number, t: number) => {
  const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1)
  return x * x * (3 - 2 * x)
}

export function View() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const tmp = useRef(new THREE.Vector3())
  const lastAt = useRef(view.at)

  useFrame((_, dt) => {
    if (!view.want) releaseFocus('place')

    if (view.at !== view.want) {
      if (view.at && view.p > 0) view.p = Math.max(0, view.p - (dt / OUT_SEC) * (motion.reduced ? 3 : 1))
      else view.at = view.want
    } else if (view.at) {
      view.p = Math.min(1, view.p + (dt / IN_SEC) * (motion.reduced ? 3 : 1))
    }
    if (view.at !== lastAt.current) {
      lastAt.current = view.at
      if (view.at && view.at !== 'contact') {
        const [x, z] = zoneCenter(view.at)
        const f = zoneById(view.at).face
        driveDog(new THREE.Vector3(x, 0, z), { gait: 'run', then: 'sit', face: new THREE.Vector3(f[0], 0, f[1]), by: 'focus', src: 'place' })
      }
    }
    view.cam = smooth(0, 0.7, view.p)
    view.page = smooth(0.62, 1, view.p)

    const shown = view.page > 0.5 ? view.at : null
    if (shown !== getScene().placePage) setScene({ placePage: shown })

    if (view.at) {
      const p = tmp.current.copy(shotFor(view.at, size.width).target).project(camera)
      view.x = ((p.x + 1) / 2) * size.width
      view.y = ((1 - p.y) / 2) * size.height
    }
  })
  return null
}
