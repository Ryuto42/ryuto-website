import { modelUrl } from '../scene/loader'
import { OrbitControls, useAnimations, useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { addFurShells } from '../scene/dogFur'

export function meta() {
  return [{ title: 'Dog Lab' }]
}

function DogModel({ anim, round, fluff }: { anim: string; round: number; fluff: number }) {
  const { scene, animations } = useGLTF(modelUrl('dog.glb'))
  const obj = useMemo(() => {
    addFurShells(scene, { round, fluff })
    return cloneSkinned(scene)
  }, [scene, round, fluff])
  const group = useRef<THREE.Group>(null)
  const { actions, mixer } = useAnimations(animations, group)
  useEffect(() => {
    const a = actions[anim]
    a?.reset().play()
    const t = new URLSearchParams(location.search).get('t')
    if (a && t !== null) {
      a.paused = true
      a.time = Number(t) * a.getClip().duration
    }
    ;(window as unknown as { __labDog?: unknown }).__labDog = { actions, mixer, scene: obj }
    return () => {
      a?.stop()
    }
  }, [anim, actions, mixer, obj])
  return (
    <group ref={group}>
      <primitive object={obj} />
    </group>
  )
}

export default function LabDog() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  const q = new URLSearchParams(location.search)
  const anim = q.get('a') ?? 'idle'
  const d = Number(q.get('d') ?? 0.9)
  const face = q.has('face')
  const cy = Number(q.get('cy') ?? 0.3)
  const ty = Number(q.get('ty') ?? 0.24)
  return (
    <div className="fixed inset-0 z-10 bg-[#e9e4dc]">
      <Canvas
        dpr={2}
        camera={{ fov: 30, position: face ? [q.has('front') ? 0 : d * 0.35, 0.33, 0.15 + d] : [d * 0.55, cy, d], near: 0.01, far: 20 }}
        gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping }}
      >
        <color attach="background" args={['#e9e4dc']} />
        <hemisphereLight args={['#ffffff', '#b9a58c', 1.4]} />
        <directionalLight position={[-1.5, 2.5, 2]} intensity={2.2} />
        <directionalLight position={[2, 1, -1.5]} intensity={0.9} color="#fff1e0" />
        <Suspense fallback={null}>
          <DogModel anim={anim} round={Number(q.get('round') ?? 0)} fluff={Number(q.get('fluff') ?? 1)} />
        </Suspense>
        <OrbitControls makeDefault target={face ? [0, 0.3, 0.15] : [0, ty, 0.04]} enablePan />
      </Canvas>
    </div>
  )
}
