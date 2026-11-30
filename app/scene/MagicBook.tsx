import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Work } from '../data/works'
import { bookFontsReady, loadBookFonts, type BookStyle } from './bookStyle'
import { drawCover, drawFigurePage, drawInfoPage, drawNotesPage, loadPageFonts, mediaFigures, PAGE_RES, PAGE_W, pageTheme, type Figure } from './bookPages'
import { view, worksSel } from './shared'

export const magic: Record<string, number> = {}

const IN_SEC = 1.9
const OUT_SEC = 0.9
const NEAR = 1.5
const COVER_T = 0.004
const SLIDE_SEC = 4.2
const CURL = 0.007
const SPARKS = 140

const freeArea = { left: 1, top: 0.4, at: 0 }

function free(now: number) {
  if (now - freeArea.at > 300) {
    freeArea.at = now
    const r = document.querySelector('section[data-content]')?.getBoundingClientRect()
    const left = r ? r.left / innerWidth : 0
    const top = r ? r.top / innerHeight : 0
    freeArea.left = left > 0.2 && left < 0.95 ? left - 0.02 : 1
    freeArea.top = top > 0.15 && top < 0.9 ? top - 0.02 : 0.4
  }
  return freeArea
}

const seg = (t: number, a: number, b: number) => {
  const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1)
  return x * x * (3 - 2 * x)
}

function curledPage(w: number, h: number, gutter: 'left' | 'right') {
  const geo = new THREE.PlaneGeometry(w, h, 28, 1)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const t = gutter === 'left' ? (x + w / 2) / w : (w / 2 - x) / w
    pos.setZ(i, CURL * (1 - Math.exp(-t * 7)) * (1 - 0.18 * t))
  }
  geo.computeVertexNormals()
  return geo
}

function pageCanvas(aspect: number, res = PAGE_RES) {
  const c = document.createElement('canvas')
  c.width = Math.round(PAGE_W * res)
  c.height = Math.round(PAGE_W * aspect * res)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const g = c.getContext('2d')!
  const paint = (fn: (g: CanvasRenderingContext2D, W: number, H: number) => void) => {
    g.setTransform(res, 0, 0, res, 0, 0)
    fn(g, PAGE_W, c.height / res)
    tex.needsUpdate = true
  }
  return { c, g, tex, paint }
}

export function MagicBook({ work, look, home, h, w, depth }: { work: Work; look: BookStyle; home: THREE.Vector3; h: number; w: number; depth: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const root = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)
  const spine = useRef<THREE.Mesh>(null)
  const clearer = useRef<THREE.Mesh>(null)
  const points = useRef<THREE.Points>(null)
  const st = useRef({ p: 0, slide: 0, slideT: 0, frameT: 0, fade: 1, dirty: true, playing: false, playFailed: false })
  const tmp = useMemo(() => ({ dest: new THREE.Vector3(), dir: new THREE.Vector3(), q: new THREE.Quaternion(), q0: new THREE.Quaternion(), mid: new THREE.Vector3(), pos: new THREE.Vector3() }), [])

  const half = w / 2
  const pageW = depth - 0.008
  const pageH = h - 0.01
  const aspect = pageH / pageW

  const sheet = useMemo(() => {
    const left = pageCanvas(aspect)
    const rightP = pageCanvas(aspect)
    const n = 2 + 2 * (Math.abs([...work.slug].reduce((a, c) => a + c.charCodeAt(0), 0)) % 40)
    const theme = pageTheme(look)
    left.paint((g, W, H) => drawInfoPage(g, W, H, work, theme, n))
    const cover = pageCanvas(h / depth, 1)
    drawCover(cover.g, cover.c.width, cover.c.height, work, look)
    cover.tex.needsUpdate = true
    return { left, right: rightP, cover, folio: n, theme }
  }, [work, look, aspect, h, depth])

  useEffect(() => {
    let alive = true
    loadPageFonts(work).then(() => {
      if (!alive) return
      sheet.left.paint((g, W, H) => drawInfoPage(g, W, H, work, sheet.theme, sheet.folio))
      st.current.dirty = true
    })
    return () => {
      alive = false
    }
  }, [sheet, work])

  useEffect(() => {
    if (bookFontsReady) return
    let alive = true
    loadBookFonts().then(() => {
      if (!alive) return
      drawCover(sheet.cover.g, sheet.cover.c.width, sheet.cover.c.height, work, look)
      sheet.cover.tex.needsUpdate = true
    })
    return () => {
      alive = false
    }
  }, [sheet, work, look])

  const figures = useMemo<Figure[]>(() => {
    return mediaFigures(work, () => (st.current.dirty = true))
  }, [work])

  const geos = useMemo(() => ({ left: curledPage(pageW, pageH, 'right'), right: curledPage(pageW, pageH, 'left') }), [pageW, pageH])

  const mats = useMemo(() => {
    const cover = new THREE.MeshStandardMaterial({ color: look.ground, roughness: 0.55, emissive: look.ground, emissiveIntensity: 0.25 })
    const paper = new THREE.MeshStandardMaterial({ color: '#efe4d0', roughness: 0.95 })
    const leftPage = new THREE.MeshStandardMaterial({ map: sheet.left.tex, emissiveMap: sheet.left.tex, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.92, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 })
    const rightPage = new THREE.MeshStandardMaterial({ map: sheet.right.tex, emissiveMap: sheet.right.tex, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.92, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 })
    const front = new THREE.MeshStandardMaterial({ map: sheet.cover.tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: sheet.cover.tex, emissiveIntensity: 0.2 })
    return { cover, paper, leftPage, rightPage, front }
  }, [look, sheet])

  const spark = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(SPARKS * 3)
    const col = new Float32Array(SPARKS * 3)
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const dot = document.createElement('canvas')
    dot.width = dot.height = 32
    const g2 = dot.getContext('2d')!
    const grad = g2.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.35, 'rgba(255,255,255,0.8)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g2.fillStyle = grad
    g2.fillRect(0, 0, 32, 32)
    const mat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: 0.03, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })
    const life = new Float32Array(SPARKS)
    const vel = new Float32Array(SPARKS * 3)
    const base = Array.from({ length: SPARKS }, (_, i) => new THREE.Color(['#bfe6f7', '#ffffff', '#ffe6a8', '#92d3f1'][i % 4]))
    return { geo, mat, life, vel, base, next: 0, awake: false }
  }, [])

  useEffect(
    () => () => {
      for (const f of figures) {
        if (!f.video) continue
        f.video.pause()
        f.video.removeAttribute('src')
        f.video.load()
      }
      sheet.left.tex.dispose()
      sheet.right.tex.dispose()
      sheet.cover.tex.dispose()
      geos.left.dispose()
      geos.right.dispose()
      Object.values(mats).forEach((m) => m.dispose())
      spark.geo.dispose()
      spark.mat.map?.dispose()
      spark.mat.dispose()
    },
    [figures, sheet, geos, mats, spark],
  )

  const emit = (at: THREE.Vector3, n: number, spread: number) => {
    spark.awake = true
    const pos = spark.geo.attributes.position as THREE.BufferAttribute
    for (let k = 0; k < n; k++) {
      const i = spark.next++ % SPARKS
      pos.setXYZ(i, at.x + (Math.random() - 0.5) * spread, at.y + (Math.random() - 0.5) * spread, at.z + (Math.random() - 0.5) * spread)
      spark.vel[i * 3] = (Math.random() - 0.5) * 0.25
      spark.vel[i * 3 + 1] = Math.random() * 0.3 + 0.05
      spark.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.25
      spark.life[i] = 0.7 + Math.random() * 0.6
    }
  }

  useFrame((_, dt) => {
    const g = root.current
    const s = st.current
    if (!g) return
    const ready = view.at === 'works' && view.p >= 0.95
    const open = worksSel.slug === work.slug
    s.p = THREE.MathUtils.clamp(s.p + (open && ready ? dt / IN_SEC : -dt / OUT_SEC), 0, 1)
    magic[work.slug] = s.p
    const p = s.p
    g.visible = p > 0
    if (!g.visible) return

    const { dest, dir, q, q0, mid, pos } = tmp
    dir.copy(view.at === 'works' ? new THREE.Vector3(-1.63, 0.95, 0.8) : home).sub(camera.position).normalize()
    dest.copy(camera.position).addScaledVector(dir, NEAR)
    const wide = size.width >= 768
    const area = free(performance.now())
    dest.project(camera)
    if (wide) dest.x = area.left - 1
    else {
      dest.x = 0
      dest.y = 1 - area.top
    }
    dest.unproject(camera)
    const depthAlong = NEAR * dir.dot(camera.getWorldDirection(new THREE.Vector3()))
    const visH = 2 * depthAlong * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const visW = visH * (size.width / size.height)
    const availW = (wide ? 0.88 * area.left : 0.9) * visW
    const availH = (wide ? 0.66 : 0.85 * area.top) * visH
    const scale = Math.min(availW / (2 * depth), availH / h)

    const pull = seg(p, 0, 0.18)
    const fly = seg(p, 0.14, 0.62)
    const opening = seg(p, 0.58, 0.9)
    const pages = seg(p, 0.8, 1)

    pos.copy(home).setX(home.x + 0.14 * pull)
    mid.copy(pos).lerp(dest, 0.5).add(new THREE.Vector3(0, 0.35, 0))
    const u = fly
    const from = pos.clone()
    g.position.set(
      (1 - u) * (1 - u) * from.x + 2 * (1 - u) * u * mid.x + u * u * dest.x,
      (1 - u) * (1 - u) * from.y + 2 * (1 - u) * u * mid.y + u * u * dest.y,
      (1 - u) * (1 - u) * from.z + 2 * (1 - u) * u * mid.z + u * u * dest.z,
    )
    q0.identity()
    q.copy(camera.quaternion)
    g.quaternion.copy(q0).slerp(q, fly)
    g.scale.setScalar(1 + (scale - 1) * fly)
    const shift = new THREE.Vector3((depth / 2) * fly * (1 - opening), 0, 0).applyQuaternion(g.quaternion).multiplyScalar(g.scale.x)
    g.position.add(shift)
    g.position.y += Math.sin(performance.now() / 700) * 0.008 * pages

    if (right.current) right.current.rotation.y = -Math.PI * (1 - opening)
    if (spine.current) spine.current.visible = opening < 0.35
    mats.cover.emissiveIntensity = 0.25 + 0.5 * Math.sin(Math.PI * fly)
    const front = fly > 0.05
    clearer.current && (clearer.current.visible = front)
    g.traverse((o) => (o.renderOrder = front ? 21 : 0))
    mats.leftPage.opacity = mats.rightPage.opacity = seg(opening, 0.45, 0.8)

    if (fly > 0 && fly < 1 && open) emit(g.position, 3, 0.06 * g.scale.x)
    if (opening > 0 && opening < 1 && open) emit(g.position, 4, depth * g.scale.x)
    if (points.current) points.current.visible = spark.awake
    if (spark.awake) {
      const sp = spark.geo.attributes.position as THREE.BufferAttribute
      const sc = spark.geo.attributes.color as THREE.BufferAttribute
      let alive = false
      for (let i = 0; i < SPARKS; i++) {
        spark.life[i] = Math.max(0, spark.life[i] - dt)
        if (spark.life[i] > 0) alive = true
        const k = Math.min(1, spark.life[i])
        sp.setXYZ(i, sp.getX(i) + spark.vel[i * 3] * dt, sp.getY(i) + spark.vel[i * 3 + 1] * dt, sp.getZ(i) + spark.vel[i * 3 + 2] * dt)
        const c = spark.base[i]
        sc.setXYZ(i, c.r * k, c.g * k, c.b * k)
      }
      sp.needsUpdate = true
      sc.needsUpdate = true
      spark.awake = alive
    }

    if (!figures.length) {
      if (s.dirty) {
        sheet.right.paint((g, W, H) => drawNotesPage(g, W, H, work, sheet.theme, sheet.folio + 1))
        s.dirty = false
      }
      return
    }
    const fig = figures[s.slide % figures.length]
    if (pages > 0.5) {
      s.slideT += dt
      const broken = !!fig.video && (fig.video.error !== null || s.playFailed)
      if (fig.video && !broken && fig.video.paused && !s.playing) {
        s.playing = true
        fig.video.play().then(
          () => (s.playing = false),
          () => {
            s.playing = false
            s.playFailed = true
          },
        )
      }
      const done = broken ? s.slideT > 1 : fig.video ? fig.video.ended || (fig.video.loop && s.slideT > 12) : s.slideT > SLIDE_SEC
      if (done && figures.length > 1) {
        fig.video?.pause()
        if (fig.video) fig.video.currentTime = 0
        s.slide++
        s.slideT = 0
        s.fade = 0
        s.playFailed = false
      }
    } else if (fig.video && !fig.video.paused) fig.video.pause()
    const fading = s.fade < 1
    s.fade = Math.min(1, s.fade + dt * 1.6)
    const show = figures[s.slide % figures.length]
    const prev = figures.length > 1 ? figures[(s.slide - 1 + figures.length) % figures.length] : null
    s.frameT += dt
    const videoDue = !!show.video && !show.video.paused && s.frameT >= 1 / 30
    if (s.dirty || fading || videoDue) {
      s.frameT = 0
      sheet.right.paint((g, W, H) => drawFigurePage(g, W, H, work, sheet.theme, show, prev, s.fade, s.slide % figures.length, figures.length, sheet.folio + 1))
      s.dirty = false
    }
  })

  return (
    <>
      <mesh
        ref={clearer}
        visible={false}
        renderOrder={20}
        frustumCulled={false}
        onBeforeRender={(gl) => gl.clearDepth()}
      >
        <planeGeometry args={[0.0001, 0.0001]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <group ref={root} visible={false} onClick={(e) => e.stopPropagation()}>
        <group>
          <mesh position={[-depth / 2, 0, -half - COVER_T / 2]} material={mats.cover}>
            <boxGeometry args={[depth, h, COVER_T]} />
          </mesh>
          <mesh position={[-depth / 2 + 0.002, 0, -half / 2]} material={mats.paper}>
            <boxGeometry args={[pageW, pageH, half]} />
          </mesh>
          <mesh position={[-depth / 2 + 0.002, 0, 0.0006]} geometry={geos.left} material={mats.leftPage} renderOrder={21} />
        </group>
        <group ref={right} rotation={[0, -Math.PI, 0]}>
          <mesh position={[depth / 2, 0, -half - COVER_T / 2]} material={mats.cover}>
            <boxGeometry args={[depth, h, COVER_T]} />
          </mesh>
          <mesh position={[depth / 2 - 0.002, 0, -half / 2]} material={mats.paper}>
            <boxGeometry args={[pageW, pageH, half]} />
          </mesh>
          <mesh position={[depth / 2 - 0.002, 0, 0.0006]} geometry={geos.right} material={mats.rightPage} renderOrder={21} />
          <mesh position={[depth / 2, 0, -half - COVER_T - 0.0004]} rotation={[0, Math.PI, 0]} material={mats.front}>
            <planeGeometry args={[depth, h]} />
          </mesh>
        </group>
        <mesh ref={spine} position={[0.001, 0, 0]} material={mats.cover}>
          <boxGeometry args={[0.002, h, w + COVER_T * 2]} />
        </mesh>
      </group>
      <points ref={points} geometry={spark.geo} material={spark.mat} frustumCulled={false} renderOrder={30} />
    </>
  )
}
