import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import type { DogPose } from '../dog/Dog'

export function usePhases<T extends string>(steps: readonly (readonly [T, number])[]) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (i >= steps.length - 1) return
    const t = setTimeout(() => setI(i + 1), steps[i][1])
    return () => clearTimeout(t)
  }, [i, steps])
  return steps[i][0]
}

type WanderOpts = {
  speed?: number
  margin?: number
  command?: RefObject<number | null>
  yAt?: (x: number, w: number) => number
  poseAt?: (x: number, w: number) => DogPose | null
}

const IDLE: DogPose[] = ['stand', 'sniff', 'stand', 'sniff', 'bark']

export function useWander(
  track: RefObject<HTMLElement | null>,
  dog: RefObject<HTMLElement | null>,
  opts: WanderOpts = {},
) {
  const [pose, setPose] = useState<DogPose>('walk')
  const [facing, setFacing] = useState<'left' | 'right'>('right')
  const getOpts = useEffectEvent(() => opts)

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let x = 0.25
    let target = 0.7
    let mode: 'walk' | 'idle' = 'walk'
    let idleUntil = 0
    let curPose: DogPose = 'walk'
    let curFacing: 'left' | 'right' = 'right'
    const apply = (p: DogPose, f: 'left' | 'right') => {
      if (p !== curPose) setPose((curPose = p))
      if (f !== curFacing) setFacing((curFacing = f))
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const el = track.current
      const d = dog.current
      if (!el || !d) return
      const w = el.clientWidth || 1
      const o = getOpts()
      const m = o.margin ?? 0.07
      const cmd = o.command?.current
      if (cmd != null && o.command) {
        target = Math.min(1 - m, Math.max(m, cmd))
        o.command.current = null
        mode = 'walk'
      }
      if (mode === 'walk') {
        const step = ((o.speed ?? 70) * dt) / w
        const dir = Math.sign(target - x)
        if (Math.abs(target - x) <= step) {
          x = target
          mode = 'idle'
          idleUntil = now + 1400 + Math.random() * 2600
          apply(IDLE[Math.floor(Math.random() * IDLE.length)], curFacing)
        } else {
          x += dir * step
          apply(o.poseAt?.(x * w, w) ?? 'walk', dir > 0 ? 'right' : 'left')
        }
      } else if (now > idleUntil) {
        target = m + Math.random() * (1 - 2 * m)
        if (Math.abs(target - x) < 0.15) target = x > 0.5 ? x - 0.3 : x + 0.3
        mode = 'walk'
      }
      const y = o.yAt?.(x * w, w) ?? 0
      d.style.translate = `${x * w}px ${y}px`
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [track, dog])

  return { pose, facing }
}

export function useHydrated() {
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  return hydrated
}
