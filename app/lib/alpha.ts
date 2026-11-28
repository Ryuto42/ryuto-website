import { useEffect, useState } from 'react'

const cache = new Map<string, boolean>()
let probe: CanvasRenderingContext2D | null = null

export function hasAlpha(img: HTMLImageElement) {
  const hit = cache.get(img.src)
  if (hit !== undefined) return hit
  let found = false
  try {
    const N = 48
    probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    if (probe) {
      probe.canvas.width = probe.canvas.height = N
      probe.clearRect(0, 0, N, N)
      probe.drawImage(img, 0, 0, N, N)
      const d = probe.getImageData(0, 0, N, N).data
      for (let i = 3; i < d.length; i += 4)
        if (d[i] < 250) {
          found = true
          break
        }
    }
  } catch {
    found = false
  }
  cache.set(img.src, found)
  return found
}

export function useHasAlpha(src: string | undefined) {
  const [v, setV] = useState<boolean | null>(null)
  useEffect(() => {
    if (!src) return
    const hit = cache.get(new URL(src, location.href).href)
    if (hit !== undefined) return setV(hit)
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => setV(hasAlpha(img))
    img.src = src
    return () => {
      img.onload = null
    }
  }, [src])
  return v
}
