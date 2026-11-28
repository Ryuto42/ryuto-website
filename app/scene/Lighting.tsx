import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { skyAt } from '../lib/sky'
import { roomMaterials } from './Room'
import { getScene, nowHour, useScene } from './store'

export const LAMP_POS = new THREE.Vector3(-0.31, 1.08, -1.47)
export const SHADOW_ONLY_LAYER = 1

const SUN_DIR = new THREE.Vector3(-1, 0.85, -0.15).normalize()

export const lights = { on: 0.06 }

const WARM = new THREE.Color('#ffe2b8')
const DARK = new THREE.Color('#151d26')
const DAY_BG = new THREE.Color('#e3f1f9')
const WHITE = new THREE.Color('#ffffff')
const GROUND = new THREE.Color('#d9c2a6')
const SUN_DAY = new THREE.Color('#fff1dc')
const SUN_NIGHT = new THREE.Color('#9fb4e6')
const BLACK = new THREE.Color('#000000')

export function Lighting() {
  const tier = useScene((s) => s.tier)
  const { scene, gl } = useThree()
  const hemi = useRef<THREE.HemisphereLight>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const ceiling = useRef<THREE.PointLight>(null)
  const bg = useMemo(() => new THREE.Color(), [])
  const tmp = useMemo(() => new THREE.Color(), [])

  useEffect(() => {
    sun.current?.shadow.camera.layers.enable(SHADOW_ONLY_LAYER)
  }, [tier])

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    pmrem.dispose()
    scene.background = bg
    return () => {
      scene.environment = null
      scene.background = null
      env.dispose()
    }
  }, [gl, scene, bg])

  useFrame(() => {
    const { hour } = getScene()
    const sky = skyAt(hour ?? nowHour())
    const day = 1 - sky.night
    const on = lights.on
    bg.copy(sky.night > 0.5 ? DARK : DAY_BG).lerp(DARK, 1 - Math.min(1, on * 1.4))
    scene.environmentIntensity = (0.25 + 0.3 * day) * on

    if (hemi.current) {
      hemi.current.color.set(sky.top).lerp(WHITE, 0.6)
      hemi.current.groundColor.copy(GROUND)
      hemi.current.intensity = (0.35 + 0.5 * day) * on + 0.05
    }
    if (sun.current) {
      sun.current.color.copy(day > 0.5 ? SUN_DAY : SUN_NIGHT)
      sun.current.intensity = (0.5 + 2.1 * day) * Math.max(on, 0.15)
    }
    const night = sky.night
    if (lamp.current) lamp.current.intensity = (0.4 + 2.6 * night) * on
    if (ceiling.current) ceiling.current.intensity = 6 * night * on

    const m = roomMaterials
    if (m.Sky) {
      m.Sky.emissive.set(sky.bottom).lerp(tmp.set(sky.top), 0.35)
      m.Sky.emissiveIntensity = 0.9
      m.Sky.color.copy(BLACK)
    }
    if (m.Screen) m.Screen.emissiveIntensity = 0.6 + 0.6 * on
    if (m.LampShade) {
      m.LampShade.emissive.copy(WARM)
      m.LampShade.emissiveIntensity = 0.5 * night * on
    }
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#ffffff', '#d9c2a6', 0.6]} />
      <directionalLight
        ref={sun}
        position={SUN_DIR.clone().multiplyScalar(6).toArray()}
        castShadow={tier !== 'low'}
        shadow-mapSize={tier === 'high' ? [2048, 2048] : [1024, 1024]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
      />
      <pointLight ref={lamp} position={LAMP_POS.toArray()} color="#ffd9a8" distance={3} decay={1.6} />
      <pointLight ref={ceiling} position={[0.1, 2.2, 0.1]} color="#ffe6c4" distance={7} decay={1.4} />
    </>
  )
}
