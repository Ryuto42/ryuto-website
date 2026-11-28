import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { pcQuad, view } from './shared'

const CENTER = new THREE.Vector3(-0.05, 0.8563, -1.6107)
const NORMAL = new THREE.Vector3(0, 0.257, 0.966)
const TILT = -Math.atan2(NORMAL.y, NORMAL.z)
const W_SCREEN = 0.279
const H_SCREEN = 0.176
const COLORS = [
  ['#b9b3e3', '#7f78c9'],
  ['#f6c26b', '#e9963f'],
  ['#a8d8b5', '#5f9f78'],
  ['#f8b9b2', '#e6766c'],
  ['#9fb4e6', '#4f6fb8'],
  ['#e6d2b8', '#c99b70'],
]

export function LaptopScreen() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 570
    c.height = 360
    const g = c.getContext('2d')!
    const W = c.width
    const H = c.height
    const bg = g.createLinearGradient(0, 0, W * 0.4, H)
    bg.addColorStop(0, '#bfe6f7')
    bg.addColorStop(0.55, '#5fbbe9')
    bg.addColorStop(1, '#3a8fcf')
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    const glow = g.createRadialGradient(W * 0.9, H * 0.15, 10, W * 0.9, H * 0.15, W * 0.5)
    glow.addColorStop(0, 'rgba(185,179,227,.8)')
    glow.addColorStop(1, 'rgba(185,179,227,0)')
    g.fillStyle = glow
    g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(255,255,255,.45)'
    g.fillRect(0, 0, W, 16)
    const icon = (x: number, y: number, s: number, [a, b]: string[]) => {
      const grd = g.createLinearGradient(x, y, x + s, y + s)
      grd.addColorStop(0, a)
      grd.addColorStop(1, b)
      g.fillStyle = 'rgba(18,47,69,.25)'
      g.beginPath()
      g.roundRect(x + 1, y + 3, s, s, s * 0.22)
      g.fill()
      g.fillStyle = grd
      g.beginPath()
      g.roundRect(x, y, s, s, s * 0.22)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,.9)'
      g.beginPath()
      g.roundRect(x + s * 0.32, y + s * 0.32, s * 0.36, s * 0.36, s * 0.08)
      g.fill()
    }
    const wx = W * 0.16
    const wy = 30
    const ww = W * 0.68
    const wh = H - 104
    g.fillStyle = 'rgba(18,47,69,.18)'
    g.beginPath()
    g.roundRect(wx + 2, wy + 5, ww, wh, 10)
    g.fill()
    g.fillStyle = '#eef1f8'
    g.beginPath()
    g.roundRect(wx, wy, ww, wh, 10)
    g.fill()
    g.fillStyle = '#f6f7fb'
    g.beginPath()
    g.roundRect(wx, wy, ww, 18, [10, 10, 0, 0])
    g.fill()
    for (const [i, cc] of ['#ff5f57', '#febc2e', '#28c840'].entries()) {
      g.fillStyle = cc
      g.beginPath()
      g.arc(wx + 12 + i * 11, wy + 9, 3.5, 0, Math.PI * 2)
      g.fill()
    }
    const cx = wx + ww / 2
    g.fillStyle = '#c4613b'
    g.beginPath()
    g.ellipse(cx, wy + 58, 22, 18, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#26365e'
    g.font = '700 38px system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText('12:00', cx, wy + 122)
    g.fillStyle = 'rgba(38,54,94,.35)'
    g.fillRect(cx - 50, wy + 134, 100, 7)
    COLORS.forEach(([, b], i) => {
      const tx = cx - 2.5 * 50 + (i % 5) * 50 + 4
      const ty = wy + 158 + Math.floor(i / 5) * 50
      g.fillStyle = '#ffffff'
      g.beginPath()
      g.roundRect(tx, ty, 34, 34, 9)
      g.fill()
      g.fillStyle = b
      g.beginPath()
      g.roundRect(tx + 10, ty + 10, 14, 14, 4)
      g.fill()
    })
    g.textAlign = 'left'
    const dockW = COLORS.length * 46 + 14
    g.fillStyle = 'rgba(255,255,255,.35)'
    g.beginPath()
    g.roundRect((W - dockW) / 2, H - 58, dockW, 50, 14)
    g.fill()
    COLORS.forEach((col, i) => icon((W - dockW) / 2 + 10 + i * 46, H - 51, 36, col))
    const make = (cv: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(cv)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      return t
    }
    return make(c)
  }, [])

  const size = useThree((st) => st.size)
  const corners = useMemo(() => {
    const up = new THREE.Vector3(0, Math.cos(TILT), Math.sin(TILT))
    const right = new THREE.Vector3(1, 0, 0)
    const c = CENTER.clone().addScaledVector(NORMAL, 0.0016)
    const hw = W_SCREEN / 2
    const hh = H_SCREEN / 2
    return [
      c.clone().addScaledVector(right, -hw).addScaledVector(up, hh),
      c.clone().addScaledVector(right, hw).addScaledVector(up, hh),
      c.clone().addScaledVector(right, hw).addScaledVector(up, -hh),
      c.clone().addScaledVector(right, -hw).addScaledVector(up, -hh),
    ]
  }, [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const measure = (camera: THREE.Camera) => {
    if (view.at !== 'about') {
      pcQuad.ok = false
      return
    }
    corners.forEach((p, i) => {
      tmp.copy(p).project(camera)
      pcQuad.pts[i * 2] = ((tmp.x + 1) / 2) * size.width
      pcQuad.pts[i * 2 + 1] = ((1 - tmp.y) / 2) * size.height
    })
    pcQuad.ok = true
    pcQuad.onUpdate?.()
  }
  useFrame(() => {
    if (view.at !== 'about') pcQuad.ok = false
  })

  return (
    <mesh position={CENTER.clone().addScaledVector(NORMAL, 0.0016)} rotation={[TILT, 0, 0]} frustumCulled={false} onBeforeRender={(_r, _s, camera) => measure(camera)}>
      <planeGeometry args={[W_SCREEN, H_SCREEN]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  )
}
