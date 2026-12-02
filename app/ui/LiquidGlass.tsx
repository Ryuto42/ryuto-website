import { useEffect, useRef } from 'react'
import { SPECTRUM, isChromium, kindOf, lensMap, rimPictures } from '../lib/liquidGlass'

const NS = 'http://www.w3.org/2000/svg'
const CHANNELS = ['1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0']
const PROPS = ['--lg-rim-l', '--lg-rim-d', '--lg-filter']

type Entry = { key: string; id: string; filter?: SVGFilterElement }
type Lens = ReturnType<typeof lensMap> & { ready?: Promise<void> }

const rimCache = new Map<string, ReturnType<typeof rimPictures>>()
const lensCache = new Map<string, Lens>()
const LIMIT = 48
let seq = 0

function remember<V>(cache: Map<string, V>, key: string, make: () => V) {
  let v = cache.get(key)
  if (v) {
    cache.delete(key)
  } else {
    v = make()
    if (cache.size >= LIMIT) cache.delete(cache.keys().next().value!)
  }
  cache.set(key, v)
  return v
}

const FINISH = { control: ['saturate(1.5)', 'saturate(1.5)'], bar: ['saturate(1.95)', 'saturate(1.7)'] } as const

function groupRule(name: string, id: string, kind: keyof typeof FINISH) {
  const [light, dark] = FINISH[kind]
  const f = (finish: string) => `-webkit-backdrop-filter:blur(3px) url(#${id}) ${finish};backdrop-filter:blur(3px) url(#${id}) ${finish}`
  return `::view-transition-group(${name}){${f(light)}}:root.dark::view-transition-group(${name}){${f(dark)}}`
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const n = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v))
  return n
}

function buildFilter(id: string, w: number, h: number, lens: Lens) {
  const f = el('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })
  f.append(el('feImage', { href: lens.url, x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }))
  CHANNELS.forEach((m, i) => {
    f.append(el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: lens.reach * SPECTRUM[i], xChannelSelector: 'R', yChannelSelector: 'G', result: `d${i}` }))
    f.append(el('feColorMatrix', { in: `d${i}`, type: 'matrix', values: m, result: `c${i}` }))
  })
  f.append(el('feComposite', { in: 'c0', in2: 'c1', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'c01' }))
  f.append(el('feComposite', { in: 'c01', in2: 'c2', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0 }))
  return f
}

export function LiquidGlass() {
  const defs = useRef<SVGDefsElement>(null)

  useEffect(() => {
    const chromium = isChromium()
    const entries = new WeakMap<HTMLElement, Entry>()
    const tracked = new Set<HTMLElement>()
    const rules = new Map<string, string>()
    const sheet = document.createElement('style')
    document.head.append(sheet)
    let disposed = false
    const writeRules = () => {
      sheet.textContent = [...rules.values()].join('')
    }

    const update = (node: HTMLElement) => {
      const w = node.offsetWidth
      const h = node.offsetHeight
      if (w < 2 || h < 2) return
      const kind = kindOf(node)
      const radius = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, w / 2, h / 2)
      const density = Math.min(3, window.devicePixelRatio || 1)
      const key = `${kind}:${w}x${h}:${radius}:${density}`
      let entry = entries.get(node)
      if (entry?.key === key) return
      if (!entry) entries.set(node, (entry = { key: '', id: `lg-${++seq}` }))
      entry.key = key

      const rims = remember(rimCache, key, () => rimPictures(kind, w, h, radius, density))
      node.style.setProperty('--lg-rim-l', `url("${rims.light}")`)
      node.style.setProperty('--lg-rim-d', `url("${rims.dark}")`)

      if (!chromium || !defs.current) return
      const lk = `${w}x${h}:${radius}`
      const l: Lens = remember(lensCache, lk, (): Lens => lensMap(w, h, radius, Math.min(2, density)))
      const ready = (l.ready ??= (() => {
        const im = new Image()
        im.src = l.url
        return im.decode().catch(() => {})
      })())
      const e = entry
      ready.then(() => {
        if (disposed || e.key !== key || !defs.current || !tracked.has(node)) return
        const f = buildFilter(e.id, w, h, l)
        if (e.filter?.isConnected) e.filter.replaceWith(f)
        else defs.current.append(f)
        e.filter = f
        node.style.setProperty('--lg-filter', `url("#${e.id}")`)
        const name = node.dataset.vt
        if (name) {
          rules.set(name, groupRule(name, e.id, kind))
          writeRules()
        }
      })
    }

    const timers = new Map<HTMLElement, number>()
    const ro = new ResizeObserver((list) => {
      for (const e of list) {
        const node = e.target as HTMLElement
        if (!entries.get(node)?.key) {
          update(node)
          continue
        }
        clearTimeout(timers.get(node))
        timers.set(node, window.setTimeout(() => update(node), 120))
      }
    })
    const forget = (node: HTMLElement) => {
      tracked.delete(node)
      ro.unobserve(node)
      clearTimeout(timers.get(node))
      timers.delete(node)
      entries.get(node)?.filter?.remove()
      entries.delete(node)
      for (const p of PROPS) node.style.removeProperty(p)
      const name = node.dataset.vt
      if (name && rules.delete(name)) writeRules()
    }
    const scan = () => {
      for (const node of tracked) {
        if (node.isConnected && node.classList.contains('glass')) continue
        forget(node)
      }
      for (const node of document.querySelectorAll<HTMLElement>('.glass')) {
        if (!tracked.has(node)) {
          tracked.add(node)
          ro.observe(node)
        }
        update(node)
      }
    }
    let queued = 0
    const mo = new MutationObserver(() => {
      if (queued) return
      queued = requestAnimationFrame(() => {
        queued = 0
        scan()
      })
    })
    scan()
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-glass'] })
    return () => {
      disposed = true
      mo.disconnect()
      cancelAnimationFrame(queued)
      for (const node of [...tracked]) forget(node)
      ro.disconnect()
      sheet.remove()
    }
  }, [])

  return (
    <svg aria-hidden width="0" height="0" style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}>
      <defs ref={defs} />
    </svg>
  )
}
