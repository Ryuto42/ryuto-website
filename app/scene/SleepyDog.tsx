import { ContactShadows, useAnimations, useGLTF } from '@react-three/drei'
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { addFurShells } from './dogFur'
import { noseAnchor, smoothClips } from './dogModel'
import { modelUrl } from './loader'
import { NoseBubble, type NoseBubbleHandle } from './NoseBubble'

const VIEW = new THREE.Vector3(-0.38, 0.38, 1).normalize()
const SUN = new THREE.Vector3(-0.6, 0.85, -0.81).multiplyScalar(5)

function SleepingDog({ onReady, onFloor }: { onReady: () => void; onFloor: (y: number) => void }) {
  const group = useRef<THREE.Group>(null)
  const bubble = useRef<NoseBubbleHandle>(null)
  const { scene, animations: raw } = useGLTF(modelUrl('dog.glb'))
  const animations = useMemo(() => smoothClips(raw.map((c) => c.clone())), [raw])
  const { actions } = useAnimations(animations, group)
  const head = useMemo(() => {
    addFurShells(scene)
    return scene.getObjectByName('head') ?? scene
  }, [scene])
  const anchor = useMemo(() => noseAnchor(scene, head), [scene, head])
  const ready = useEffectEvent(onReady)
  const floor = useEffectEvent(onFloor)
  const fitted = useRef(0)
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera

  useEffect(() => {
    const saved: [THREE.Material, THREE.BlendingEquation | null, THREE.BlendingSrcFactor | null, THREE.BlendingDstFactor | null][] = []
    scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return
      o.frustumCulled = false
      if (!o.name.startsWith('DogFurShell')) return
      const m = (o as THREE.Mesh).material as THREE.Material
      saved.push([m, m.blendEquationAlpha, m.blendSrcAlpha, m.blendDstAlpha])
      m.blendEquationAlpha = THREE.MaxEquation
      m.blendSrcAlpha = THREE.OneFactor
      m.blendDstAlpha = THREE.OneFactor
    })
    const sleep = actions.sleep
    sleep?.reset().play()
    return () => {
      sleep?.stop()
      for (const [m, eq, src, dst] of saved) {
        m.blendEquationAlpha = eq
        m.blendSrcAlpha = src
        m.blendDstAlpha = dst
      }
    }
  }, [scene, actions])

  useFrame(() => {
    const sleep = actions.sleep
    if (!sleep) return
    if (fitted.current < 6 && ++fitted.current === 6) {
      scene.updateMatrixWorld(true)
      const body = scene.getObjectByName('DogWeb') as THREE.SkinnedMesh | undefined
      if (body?.isSkinnedMesh) {
        body.computeBoundingBox()
        const box = new THREE.Box3().copy(body.boundingBox!).applyMatrix4(body.matrixWorld)
        floor(box.min.y)
        const center = box.getCenter(new THREE.Vector3())
        const radius = box.getSize(new THREE.Vector3()).length() / 2
        camera.position.copy(center).addScaledVector(VIEW, (radius * 0.8) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
        camera.lookAt(center)
      }
      ready()
    }
    const phase = sleep.time / sleep.getClip().duration
    bubble.current?.setSize(0.35 + 0.65 * (0.5 - 0.5 * Math.sin(phase * Math.PI * 2)))
  })

  return (
    <group ref={group} dispose={null}>
      <primitive object={scene} />
      {createPortal(<NoseBubble ref={bubble} at={anchor.at} forward={anchor.forward} up={anchor.up} maxRadius={0.042 * anchor.unit} />, head)}
    </group>
  )
}

export default function SleepyDog({ onReady }: { onReady: () => void }) {
  const [floorY, setFloorY] = useState(0)
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 30, position: [0, 0.3, 1], near: 0.01, far: 10 }}
      gl={{ alpha: true, premultipliedAlpha: false, antialias: true, toneMapping: THREE.NeutralToneMapping }}
    >
      <hemisphereLight args={['#ffffff', '#d9c2a6', 0.9]} />
      <directionalLight position={SUN.toArray()} intensity={2.6} />
      <directionalLight position={[0.4, 0.6, 1.2]} intensity={0.55} color="#ffe6c4" />
      <Suspense fallback={null}>
        <SleepingDog onReady={onReady} onFloor={setFloorY} />
        <ContactShadows position={[0, floorY, 0]} opacity={0.32} scale={0.9} blur={2.4} far={0.25} />
      </Suspense>
    </Canvas>
  )
}
