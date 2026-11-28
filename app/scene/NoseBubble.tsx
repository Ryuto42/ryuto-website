import { useFrame } from '@react-three/fiber'
import { useImperativeHandle, useMemo, useRef, type Ref } from 'react'
import * as THREE from 'three'

const vertexShader = `
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    vP = position;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const fragmentShader = `
  uniform float uTime;
  uniform float uOpacity;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    vec3 n = normalize(vN);
    float rim = 1.0 - abs(dot(n, normalize(vV)));
    float film = 0.5 + 0.5 * sin(vP.y * 5.0 + uTime * 0.6) * sin(vP.x * 4.0 - uTime * 0.4);
    float hue = rim * 1.4 + film * 0.5 + uTime * 0.03;
    vec3 iri = 0.5 + 0.5 * cos(6.2831 * (hue + vec3(0.0, 0.33, 0.67)));
    iri = mix(vec3(0.55, 0.78, 0.95), iri, 0.7);
    vec3 l = normalize(vec3(0.4, 0.8, 0.5));
    float spec = pow(max(dot(reflect(-l, n), normalize(vV)), 0.0), 30.0);
    float edge = smoothstep(0.75, 0.98, rim);
    vec3 col = mix(iri * 0.85, vec3(0.35, 0.55, 0.75), edge * 0.5) + spec;
    float a = (0.18 + 0.7 * pow(rim, 1.6) + spec) * uOpacity;
    gl_FragColor = vec4(col, min(a, 1.0));
  }
`

export type NoseBubbleHandle = {
  setSize: (size: number) => void
  pop: () => void
}

type V3 = THREE.Vector3

type Props = {
  ref?: Ref<NoseBubbleHandle>
  maxRadius?: number
  at: V3
  forward: V3
  up: V3
}

export function NoseBubble({ ref, maxRadius = 0.042, at, forward, up }: Props) {
  const mesh = useRef<THREE.Mesh>(null)
  const size = useRef(0)
  const shown = useRef(0)
  const popT = useRef(-1)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 } },
        transparent: true,
        depthWrite: false,
      }),
    [],
  )

  useImperativeHandle(ref, () => ({
    setSize: (s) => {
      size.current = Math.max(0, Math.min(1.1, s))
    },
    pop: () => {
      if (shown.current > 0.05) popT.current = 0
      size.current = 0
    },
  }))

  useFrame((state, dt) => {
    const m = mesh.current
    if (!m) return
    material.uniforms.uTime.value = state.clock.elapsedTime
    if (popT.current >= 0) {
      popT.current += dt
      const k = popT.current / 0.14
      m.scale.setScalar(Math.max(shown.current, 0.001) * maxRadius * (1 + 0.5 * k))
      material.uniforms.uOpacity.value = Math.max(0, 1 - k)
      if (k >= 1) {
        popT.current = -1
        shown.current = 0
        m.visible = false
      }
      return
    }
    shown.current = THREE.MathUtils.damp(shown.current, size.current, 6, dt)
    m.visible = shown.current > 0.01
    material.uniforms.uOpacity.value = Math.min(1, shown.current * 4)
    const r = shown.current * maxRadius
    m.scale.setScalar(Math.max(r, 0.0001))
    m.position.copy(at).addScaledVector(forward, r * 0.9).addScaledVector(up, r * 0.3)
  })

  return (
    <mesh ref={mesh} material={material} visible={false} renderOrder={10}>
      <sphereGeometry args={[1, 32, 20]} />
    </mesh>
  )
}
