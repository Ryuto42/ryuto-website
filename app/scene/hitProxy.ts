import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const noRaycast: THREE.Object3D['raycast'] = () => {}
const box = new THREE.Box3()
const inv = new THREE.Matrix4()
const v = new THREE.Vector3()

function boneBox(bones: THREE.Bone[], frame: THREE.Object3D, out: THREE.Box3) {
  inv.copy(frame.matrixWorld).invert()
  out.makeEmpty()
  for (const b of bones) out.expandByPoint(v.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv))
  return out
}

export function usePoseHit(root: THREE.Object3D, frame: React.RefObject<THREE.Object3D | null>) {
  const mesh = useRef<THREE.Mesh>(null)
  const { bones, pad } = useMemo(() => {
    root.updateMatrixWorld(true)
    const bones: THREE.Bone[] = []
    const skin = new THREE.Box3()
    const part = new THREE.Box3()
    const rootInv = root.matrixWorld.clone().invert()
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone)
      if ((o as THREE.Mesh).isMesh) o.raycast = noRaycast
    })
    root.traverseVisible((o) => {
      const m = o as THREE.SkinnedMesh
      if (!m.isMesh || o.name.startsWith('DogFurShell')) return
      if (m.isSkinnedMesh) m.computeBoundingBox()
      else m.geometry.computeBoundingBox()
      part.copy(m.isSkinnedMesh ? m.boundingBox! : m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootInv, m.matrixWorld))
      skin.union(part)
    })
    const d = skin.getSize(new THREE.Vector3()).sub(boneBox(bones, root, new THREE.Box3()).getSize(new THREE.Vector3())).multiplyScalar(0.5)
    const pad = [d.x, d.y, d.z].sort((a, b) => a - b)[1]
    return { bones, pad: Math.max(pad, 0) }
  }, [root])

  useFrame(() => {
    const m = mesh.current
    const f = frame.current
    if (!m || !f || !bones.length) return
    boneBox(bones, f, box).expandByScalar(pad)
    box.getCenter(m.position)
    box.getSize(m.scale)
  })
  return mesh
}
