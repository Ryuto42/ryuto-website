import { modelUrl } from '../scene/loader'
import { Bounds, OrbitControls, useAnimations, useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Pause, Play } from 'lucide-react'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { addFurShells, furAlphaForTransparent } from '../scene/dogFur'
import { useHydrated } from '../lib/hooks'
import { THINGS } from '../scene/nav/zones'

const MODELS = {
  dog: { label: '犬', url: modelUrl('dog.glb') },
  resident: { label: '住人', url: modelUrl('resident.glb') },
  room: { label: '家具', url: modelUrl('room.glb') },
} as const
type ModelId = keyof typeof MODELS
const FURNITURE = ['Bed', 'Bookshelf', 'Desk', 'Chair', 'Laptop', 'DeskLamp', 'Mug', 'Door', 'Mailbox', 'Plant', 'PhotoFrame', 'DogBed', 'Bowl', 'Ball', 'YogaMat', 'Rug']
const ANIM_LABEL: Record<string, string> = {
  idle: '待機', walk: '歩く', run: '走る', sniff: '嗅ぐ', sit: 'おすわり', sleep: '寝る', lie: '伏せる', wake: '起きる', bark: '吠える', jump: 'ジャンプ', eat: '食べる', play: '遊ぶ', wag: 'しっぽ',
  type: 'タイピング', read: '読書', stretch: '伸び', wave: '手を振る', throw: '投げる', phone: 'スマホ', sitstretch: '座って伸び', sitwave: '座って手を振る', pet: 'なでる', gaze: '見上げる', browse: '本を選ぶ',
}

type Stats = { tris: number; verts: number; materials: string[]; bytes: number | null }

function measure(root: THREE.Object3D): Omit<Stats, 'bytes'> {
  let tris = 0
  let verts = 0
  const mats = new Set<string>()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.visible) return
    const g = m.geometry
    verts += g.attributes.position.count
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (mat.name) mats.add(mat.name)
  })
  return { tris: Math.round(tris), verts, materials: [...mats].sort() }
}

function Model({ id, part, anim, wire, onStats, onAnims }: { id: ModelId; part: string; anim: string | null; wire: boolean; onStats: (s: Omit<Stats, 'bytes'>) => void; onAnims: (a: string[]) => void }) {
  const { scene, animations } = useGLTF(MODELS[id].url)
  const group = useRef<THREE.Group>(null)
  const obj = useMemo(() => {
    if (id === 'room') {
      let root: THREE.Object3D = scene
      while (root.children.length === 1) root = root.children[0]
      const node = root.getObjectByName(part)?.clone() ?? new THREE.Group()
      node.position.set(0, 0, 0)
      return node
    }
    if (id === 'dog') addFurShells(scene)
    const c = cloneSkinned(scene)
    c.traverse((o) => {
      if (o.name === 'ResidentBook' || o.name === 'ResidentPhone') o.visible = false
    })
    return c
  }, [scene, id, part])
  const { actions, names } = useAnimations(id === 'room' ? [] : animations, group)

  useEffect(() => (id === 'dog' ? furAlphaForTransparent(obj) : undefined), [obj, id])

  useEffect(() => {
    onStats(measure(obj))
    onAnims(names)
  }, [obj, names, onStats, onAnims])

  useEffect(() => {
    const a = anim ? actions[anim] : null
    a?.reset().fadeIn(0.2).play()
    return () => {
      a?.fadeOut(0.2)
    }
  }, [anim, actions])

  useEffect(() => {
    const touched: [THREE.Material & { wireframe?: boolean }, boolean][] = []
    obj.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const w = mat as THREE.Material & { wireframe?: boolean }
        touched.push([w, !!w.wireframe])
        w.wireframe = wire
      }
    })
    return () => touched.forEach(([m, v]) => (m.wireframe = v))
  }, [obj, wire])

  return (
    <group ref={group}>
      <primitive object={obj} />
    </group>
  )
}

export default function ModelViewer() {
  const [params, setParams] = useSearchParams()
  const hydrated = useHydrated()
  const qm = hydrated ? params.get('m') : null
  const qp = hydrated ? params.get('p') : null
  const id = (Object.keys(MODELS).find((k) => k === qm) ?? 'dog') as ModelId
  const part = FURNITURE.includes(qp ?? '') ? qp! : 'Bookshelf'
  const [anims, setAnims] = useState<string[]>([])
  const [anim, setAnim] = useState<string | null>(null)
  const [wire, setWire] = useState(false)
  const [spin, setSpin] = useState(true)
  const [stats, setStats] = useState<Omit<Stats, 'bytes'> | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const onModel = useCallback(
    (st: Omit<Stats, 'bytes'>) => {
      setStats(st)
      setShown(id + part)
    },
    [id, part],
  )
  const [bytes, setBytes] = useState<number | null>(null)

  useEffect(() => {
    setAnim(null)
    setBytes(null)
    fetch(MODELS[id].url, { method: 'HEAD' })
      .then((r) => Number(r.headers.get('content-length')) || null)
      .then(setBytes, () => {})
  }, [id])

  useEffect(() => {
    if (!anim && anims.length) setAnim(anims.find((a) => /(^|_)idle$/.test(a)) ?? anims[0])
  }, [anims, anim])

  const set = (next: Record<string, string>) => setParams({ ...Object.fromEntries(params), ...next }, { replace: true, preventScrollReset: true })
  const label = (a: string) => ANIM_LABEL[a.replace(/^Res_/, '')] ?? a.replace(/^Res_/, '')

  return (
    <div className="flex h-full min-h-[420px] flex-col lg:flex-row">
      <div className="relative min-h-[260px] flex-1 bg-gradient-to-b from-mizu-50 to-mizu-100 dark:from-mizu-900 dark:to-mizu-950">
        <Canvas camera={{ fov: 35, position: [1.2, 0.9, 1.6], near: 0.01, far: 50 }} dpr={[1, 1.75]} gl={{ alpha: true, premultipliedAlpha: false, antialias: true, toneMapping: THREE.NeutralToneMapping }} style={{ opacity: shown === id + part ? 1 : 0, transition: 'opacity .5s ease-out' }}>
          <hemisphereLight args={['#ffffff', '#c9b79f', 1.6]} />
          <directionalLight position={[2, 3, 2]} intensity={1.6} />
          <directionalLight position={[-2, 1.5, -1]} intensity={0.5} color="#bfe6f7" />
          <Suspense fallback={null}>
            <Bounds fit clip observe margin={1.25} key={id + part}>
              <Model id={id} part={part} anim={anim} wire={wire} onStats={onModel} onAnims={setAnims} />
            </Bounds>
          </Suspense>
          <OrbitControls makeDefault autoRotate={spin} autoRotateSpeed={1.2} enablePan={false} />
        </Canvas>
        <p className="pointer-events-none absolute bottom-2 left-3 text-xs text-mizu-700 dark:text-mizu-300">ドラッグで回転・ホイールやピンチで拡大</p>
      </div>
      <aside className="w-full shrink-0 space-y-4 border-t border-mizu-100 p-4 text-sm lg:w-64 lg:overflow-y-auto lg:border-t-0 lg:border-l dark:border-mizu-900">
        <div className="flex gap-1 rounded-full bg-mizu-50 p-1 dark:bg-mizu-900">
          {(Object.keys(MODELS) as ModelId[]).map((m) => (
            <button key={m} type="button" onClick={() => set({ m })} aria-pressed={m === id} className={`flex-1 rounded-full py-1.5 font-bold transition-colors ${m === id ? 'bg-mizu-500 text-white' : 'text-mizu-800 dark:text-mizu-200'}`}>
              {MODELS[m].label}
            </button>
          ))}
        </div>
        {id === 'room' && (
          <label className="block">
            <span className="text-xs font-bold text-mizu-700 dark:text-mizu-300">家具</span>
            <select value={part} onChange={(e) => set({ p: e.target.value })} className="mt-1 w-full rounded-lg border border-mizu-200 bg-white px-2 py-1.5 dark:border-mizu-800 dark:bg-mizu-950">
              {FURNITURE.map((f) => (
                <option key={f} value={f}>
                  {THINGS[f]?.name ?? { DogBed: '犬の寝床', Bowl: 'ご飯皿', Ball: 'ボール', Rug: 'ラグ' }[f] ?? f}
                </option>
              ))}
            </select>
          </label>
        )}
        {anims.length > 0 && id !== 'room' && (
          <label className="block">
            <span className="text-xs font-bold text-mizu-700 dark:text-mizu-300">アニメーション</span>
            <select value={anim ?? ''} onChange={(e) => setAnim(e.target.value)} className="mt-1 w-full rounded-lg border border-mizu-200 bg-white px-2 py-1.5 dark:border-mizu-800 dark:bg-mizu-950">
              {anims.map((a) => (
                <option key={a} value={a}>
                  {label(a)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={() => setWire((w) => !w)} aria-pressed={wire} className={`flex-1 rounded-lg px-3 py-1.5 font-bold ${wire ? 'bg-mizu-500 text-white' : 'bg-mizu-50 text-mizu-800 dark:bg-mizu-900 dark:text-mizu-200'}`}>
            ワイヤー
          </button>
          <button type="button" onClick={() => setSpin((s) => !s)} aria-pressed={spin} aria-label={spin ? '回転を止める' : '自動で回す'} className="grid w-10 place-items-center rounded-lg bg-mizu-50 text-mizu-800 dark:bg-mizu-900 dark:text-mizu-200">
            {spin ? <Pause size={15} /> : <Play size={15} />}
          </button>
        </div>
        {stats && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-mizu-600">ポリゴン</dt>
            <dd className="tabular-nums">{stats.tris.toLocaleString()} 三角形</dd>
            <dt className="text-mizu-600">頂点</dt>
            <dd className="tabular-nums">{stats.verts.toLocaleString()}</dd>
            <dt className="text-mizu-600">容量</dt>
            <dd className="tabular-nums">{bytes ? `${Math.round(bytes / 1024)} KB${id === 'room' ? '（部屋全体）' : ''}` : '—'}</dd>
            <dt className="text-mizu-600">素材</dt>
            <dd className="break-words">{stats.materials.join('、') || '—'}</dd>
          </dl>
        )}
      </aside>
    </div>
  )
}
