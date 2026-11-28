import { useGLTF } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import * as THREE from 'three'
import { modelUrl, useModelUrl } from './loader'
import { canControl, firstHit, hoverThing, onRoomClick, placeAt } from './nav/control'
import { zoneById } from './nav/zones'
import { buildGrid } from './nav/navgrid'

export const ROOM_URL = modelUrl('room.glb')
const ROOM_BYTES = 183_000

export const roomMaterials: Partial<Record<'Sky' | 'Screen' | 'LampShade', THREE.MeshStandardMaterial>> = {}
export const roomObjects: Partial<Record<'Ball', THREE.Object3D>> = {}

export function Room() {
  const url = useModelUrl(ROOM_URL, ROOM_BYTES)
  const { scene } = useGLTF(url)

  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o.name === 'Ball') roomObjects.Ball = o
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const mat = m.material as THREE.MeshStandardMaterial
      if (mat.name === 'Sky' || mat.name === 'Screen' || mat.name === 'LampShade') roomMaterials[mat.name] = mat
      const isOutside = mat.name === 'Sky'
      m.castShadow = !isOutside && m.name !== 'Floor' && m.name !== 'Rug'
      m.receiveShadow = !isOutside
    })
    buildGrid(scene)
  }, [scene])

  return (
    <primitive
      object={scene}
      dispose={null}
      onClick={(e: ThreeEvent<MouseEvent>) => onRoomClick(e, scene)}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        let inRoom = false
        for (let o: THREE.Object3D | null = firstHit(e)?.object ?? null; o; o = o.parent) if (o === scene) inRoom = true
        if (!inRoom) return
        const z = canControl() ? placeAt(e, scene) : null
        document.body.style.cursor = z ? 'pointer' : ''
        hoverThing(e, z ? zoneById(z).label : null)
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
        hoverThing(null, null)
      }}
    />
  )
}
