import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { dogDrive } from '../actors'
import { navDebug } from './navgrid'

const MAX_PATH = 64

export function NavDebug() {
  const { N, CELL, HALF, blocked } = navDebug
  const cells = useRef<THREE.InstancedMesh>(null)
  const seen = useRef(-1)
  const line = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_PATH * 3), 3))
    return new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#2585bd', depthTest: false }))
  }, [])
  const m = useMemo(() => new THREE.Matrix4(), [])

  useFrame(({ scene }) => {
    const inst = cells.current
    if (inst && seen.current !== navDebug.version) {
      seen.current = navDebug.version
      let n = 0
      for (let i = 0; i < N * N; i++) {
        if (!blocked[i]) continue
        m.makeTranslation(-HALF + ((i % N) + 0.5) * CELL, 0.02, -HALF + (Math.floor(i / N) + 0.5) * CELL)
        inst.setMatrixAt(n++, m)
      }
      inst.count = n
      inst.instanceMatrix.needsUpdate = true
    }
    const dog = scene.getObjectByName('DogRoot')
    const pts = dogDrive.target && dogDrive.path && dog ? [dog.position, ...dogDrive.path] : []
    const pos = line.geometry.attributes.position as THREE.BufferAttribute
    pts.slice(0, MAX_PATH).forEach((p, i) => pos.setXYZ(i, p.x, 0.04, p.z))
    pos.needsUpdate = true
    line.geometry.setDrawRange(0, Math.min(pts.length, MAX_PATH))
  })

  return (
    <>
      <instancedMesh ref={cells} args={[undefined, undefined, N * N]} renderOrder={10}>
        <boxGeometry args={[CELL * 0.9, 0.005, CELL * 0.9]} />
        <meshBasicMaterial color="#e5484d" transparent opacity={0.35} depthWrite={false} />
      </instancedMesh>
      <primitive object={line} renderOrder={11} />
    </>
  )
}
