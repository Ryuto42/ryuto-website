import * as THREE from 'three'
import { cleanPath, view } from './shared'

const HIDDEN_EVERY = 1

export type Clip = { x: number; y: number; w: number; h: number }

const st = { idle: HIDDEN_EVERY }

export function presentArea(dt: number): Clip | 'all' | null {
  const p = cleanPath(location.pathname)
  if (view.at === 'about' && view.p >= 1 && (p === '/about' || p.startsWith('/about/'))) {
    st.idle += dt
    if (st.idle < HIDDEN_EVERY) return null
    st.idle = 0
    return 'all'
  }
  st.idle = HIDDEN_EVERY
  return 'all'
}

const prevClear = new THREE.Color()

export function renderClipped(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null, clip: Clip | null) {
  gl.setRenderTarget(target)
  if (!clip) {
    gl.render(scene, camera)
    return
  }
  const bg = scene.background
  if (bg instanceof THREE.Color) {
    gl.getClearColor(prevClear)
    const a = gl.getClearAlpha()
    gl.setClearColor(bg, 1)
    gl.clear()
    gl.setClearColor(prevClear, a)
  } else gl.clear()
  if (target) {
    target.scissor.set(clip.x, clip.y, clip.w, clip.h)
    target.scissorTest = true
    gl.setRenderTarget(target)
  } else {
    gl.setScissor(clip.x, clip.y, clip.w, clip.h)
    gl.setScissorTest(true)
  }
  const ac = gl.autoClear
  scene.background = null
  gl.autoClear = false
  gl.render(scene, camera)
  gl.autoClear = ac
  scene.background = bg
  if (target) {
    target.scissorTest = false
    gl.setRenderTarget(target)
  } else gl.setScissorTest(false)
}

export function present(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, size: { width: number; height: number }, area: Clip | 'all') {
  renderClipped(gl, scene, camera, null, area === 'all' ? null : { ...area, y: size.height - area.y - area.h })
}
