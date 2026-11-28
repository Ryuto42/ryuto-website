import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { SHADOW_ONLY_LAYER } from './Lighting'
import { workColor, WORKS, type Work } from '../data/works'
import { bookStyles, loadBookFonts, paintSpine, type BookStyle } from './bookStyle'
import { MagicBook, magic } from './MagicBook'
import { ShelfDecor, type Span } from './ShelfDecor'
import { hoverThing, openPlace } from './nav/control'
import { zoneById } from './nav/zones'
import { morphTo, view, worksSel } from './shared'
import { getScene } from './store'

const SPINE_X = -1.5
const DEPTH = 0.2
const Z0 = 0.29
const Z1 = 1.31
const BOARD0 = 0.055
const STEP = 0.348
const BOARD_T = 0.03
const TOP_ROOM = 0.45
const ROW_ORDER = [2, 3, 1, 4, 0]

type Book = { work: Work; pos: THREE.Vector3; w: number; h: number; color: string; style: BookStyle; level: number }

function layout(works: Work[]): Book[] {
  const sorted = [...works].reverse().sort((a, b) => Number(b.featured) - Number(a.featured))
  const styles = bookStyles(sorted, workColor)
  const books: Book[] = []
  let row = 0
  let z = Z0
  for (const [i, work] of sorted.entries()) {
    const style = styles[i]
    const { w, h } = style
    if (z + w > Z1) {
      row++
      z = Z0
    }
    if (row >= ROW_ORDER.length) break
    const level = ROW_ORDER[row]
    const y = BOARD0 + level * STEP
    books.push({ work, pos: new THREE.Vector3(SPINE_X - DEPTH / 2, y + h / 2, z + w / 2), w, h, color: workColor(work), style, level })
    z += w + 0.004
  }
  return books
}

function freeSpans(books: Book[]): Span[] {
  const spans: Span[] = []
  for (let level = 0; level <= 5; level++) {
    const y = BOARD0 + level * STEP
    const room = level < 5 ? STEP - BOARD_T : TOP_ROOM
    let z = Z0
    for (const b of books.filter((b) => b.level === level).sort((a, b) => a.pos.z - b.pos.z)) {
      if (b.pos.z - b.w / 2 > z) spans.push({ level, y, z0: z, z1: b.pos.z - b.w / 2, room })
      z = Math.max(z, b.pos.z + b.w / 2)
    }
    if (Z1 > z) spans.push({ level, y, z0: z, z1: Z1, room })
  }
  return spans
}

let grain: HTMLCanvasElement | null = null
function clothGrain() {
  if (grain) return grain
  grain = document.createElement('canvas')
  grain.width = grain.height = 128
  const g = grain.getContext('2d')!
  const img = g.createImageData(128, 128)
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.random() < 0.5 ? 0 : 255
    img.data[i + 3] = 6 + Math.random() * 10
  }
  g.putImageData(img, 0, 0)
  return grain
}

function spineTexture(b: Book) {
  const W = 128
  const H = Math.min(2048, Math.round((W * b.h) / b.w))
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  paintSpine(g, W, H, b.work, b.style, g.createPattern(clothGrain(), 'repeat'))
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

export function Books() {
  const books = useMemo(() => layout(WORKS), [])
  const spans = useMemo(() => freeSpans(books), [books])
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const browse = useRef({ i: -1, t: 4 })
  const [flying, setFlying] = useState<string[]>([])
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const shadowProxy = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), books.length)
    const mx = new THREE.Matrix4()
    books.forEach((b, i) => m.setMatrixAt(i, mx.compose(b.pos, new THREE.Quaternion(), new THREE.Vector3(DEPTH, b.h, b.w))))
    m.castShadow = true
    m.layers.set(SHADOW_ONLY_LAYER)
    m.raycast = () => {}
    return m
  }, [geo, books])

  const mats = useMemo(
    () =>
      books.map((b) => {
        const body = new THREE.MeshStandardMaterial({ color: b.style.ground, roughness: 0.7, emissive: b.color, emissiveIntensity: 0 })
        const pages = new THREE.MeshStandardMaterial({ color: '#f6ecd9', roughness: 0.9 })
        const spine = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65, emissive: '#ffffff', emissiveIntensity: 0 })
        return { body, pages, spine, list: [spine, body, pages, pages, body, body] }
      }),
    [books],
  )

  useEffect(() => {
    let alive = true
    const draw = () =>
      books.forEach((b, i) => {
        if (!alive) return
        mats[i].spine.map?.dispose()
        mats[i].spine.map = spineTexture(b)
        mats[i].spine.needsUpdate = true
      })
    draw()
    const start = () => loadBookFonts().then(() => alive && draw())
    const idle = 'requestIdleCallback' in window
    const id = idle ? window.requestIdleCallback(start, { timeout: 2500 }) : window.setTimeout(start, 800)
    return () => {
      alive = false
      if (idle) window.cancelIdleCallback(id)
      else window.clearTimeout(id)
    }
  }, [books, mats])

  useFrame((_, dt) => {
    const onWorks = view.at === 'works' && view.p > 0
    const b = browse.current
    if (!onWorks && getScene().life === 'shelf' && books.length) {
      b.t -= dt
      if (b.t <= 0) {
        b.i = b.i >= 0 ? -1 : Math.floor(Math.random() * books.length)
        b.t = b.i >= 0 ? 2.6 : 4 + Math.random() * 4
      }
    } else b.i = -1

    const sel = onWorks ? worksSel.slug : null
    if (sel || flying.length) {
      const want = books.filter((bk) => bk.work.slug === sel || (magic[bk.work.slug] ?? 0) > 0).map((bk) => bk.work.slug)
      if (want.join() !== flying.join()) setFlying(want)
    }

    const t = performance.now() / 1000
    books.forEach((book, i) => {
      const m = meshes.current[i]
      if (!m) return
      m.visible = !((magic[book.work.slug] ?? 0) > 0.02)
      const hover = onWorks && worksSel.hover === book.work.slug && sel !== book.work.slug
      const out = hover ? 0.035 : i === b.i ? 0.06 : 0
      m.position.x = THREE.MathUtils.damp(m.position.x, book.pos.x + out, 8, dt)
      const glow = hover ? 0.55 + 0.15 * Math.sin(t * 5) : 0
      for (const mat of [mats[i].body, mats[i].spine]) mat.emissiveIntensity = THREE.MathUtils.damp(mat.emissiveIntensity, glow, 10, dt)
    })
  })

  const onClick = (e: ThreeEvent<MouseEvent>, work: Work) => {
    e.stopPropagation()
    if (view.at === 'works' && view.p >= 1) morphTo(`/works/${work.slug}`)
    else openPlace('works')
  }

  return (
    <group>
      <primitive object={shadowProxy} />
      {books.map((b, i) => (
        <mesh
          key={b.work.slug}
          ref={(m) => {
            meshes.current[i] = m
          }}
          geometry={geo}
          material={mats[i].list}
          position={b.pos}
          scale={[DEPTH, b.h, b.w]}
          receiveShadow
          onClick={(e) => onClick(e, b.work)}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            if (view.at !== 'works') return hoverThing(e, zoneById('works').label)
            worksSel.hover = b.work.slug
            document.body.style.cursor = 'pointer'
          }}
          onPointerMove={(e) => view.at !== 'works' && hoverThing(e, zoneById('works').label)}
          onPointerOut={() => {
            if (worksSel.hover === b.work.slug) worksSel.hover = null
            document.body.style.cursor = ''
            hoverThing(null, null)
          }}
        />
      ))}
      {books
        .filter((b) => flying.includes(b.work.slug))
        .map((b) => (
          <MagicBook key={b.work.slug} work={b.work} look={b.style} home={new THREE.Vector3(SPINE_X, b.pos.y, b.pos.z)} h={b.h} w={b.w} depth={DEPTH} />
        ))}
      <ShelfDecor spans={spans} x={SPINE_X - DEPTH / 2} />
    </group>
  )
}
