import { setScene } from './store'

type Entry = { progress: number; url?: string; promise: Promise<string> }

const cache = new Map<string, Entry>()

export function modelUrl(file: string) {
  const v = import.meta.env.DEV ? undefined : __MODEL_VERSIONS__[file]
  return `/models/${file}${v ? `?v=${v}` : ''}`
}

export const MODELS = [
  { src: modelUrl('room.glb'), bytes: 183_000 },
  { src: modelUrl('dog.glb'), bytes: 734_000 },
  { src: modelUrl('resident.glb'), bytes: 121_000 },
] as const

function totalProgress() {
  let got = 0
  let all = 0
  for (const m of MODELS) {
    all += m.bytes
    got += m.bytes * (cache.get(m.src)?.progress ?? 0)
  }
  return all ? got / all : 0
}

export function startModels() {
  for (const m of MODELS) loadModel(m.src, m.bytes)
}

export function loadModel(src: string, expectedBytes: number, onProgress?: (p: number) => void): Entry {
  const hit = cache.get(src)
  if (hit) return hit
  const entry: Entry = { progress: 0, promise: Promise.resolve('') }
  entry.promise = (async () => {
    const res = await fetch(src)
    if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`)
    const total = Number(res.headers.get('content-length')) || expectedBytes
    const reader = res.body?.getReader()
    if (!reader) {
      const blob = await res.blob()
      entry.progress = 1
      onProgress?.(1)
      setScene({ progress: totalProgress() })
      return (entry.url = URL.createObjectURL(blob))
    }
    const chunks: Uint8Array<ArrayBuffer>[] = []
    let got = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value as Uint8Array<ArrayBuffer>)
      got += value.byteLength
      entry.progress = Math.min(0.99, got / total)
      onProgress?.(entry.progress)
      setScene({ progress: totalProgress() })
    }
    entry.progress = 1
    onProgress?.(1)
    setScene({ progress: totalProgress() })
    return (entry.url = URL.createObjectURL(new Blob(chunks, { type: 'model/gltf-binary' })))
  })().catch(() => {
    setScene({ lite: true })
    return new Promise<string>(() => {})
  })
  cache.set(src, entry)
  return entry
}

export function useModelUrl(src: string, expectedBytes: number, onProgress?: (p: number) => void) {
  const entry = loadModel(src, expectedBytes, onProgress)
  if (!entry.url) throw entry.promise
  return entry.url
}
