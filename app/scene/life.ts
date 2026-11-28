import looks from '../data/resident-looks.json'

export const LIFE_SCENES = ['sleep', 'desk', 'read', 'phone', 'ball', 'pet', 'eat', 'window', 'shelf'] as const
export type LifeScene = (typeof LIFE_SCENES)[number]
export const DAY_SCENES: LifeScene[] = ['desk', 'read', 'phone', 'ball', 'pet', 'eat', 'window', 'shelf']

export const LIFE_LABEL: Record<LifeScene, string> = {
  sleep: '就寝',
  desk: 'PC 作業',
  read: '読書',
  phone: 'スマホ',
  ball: 'ボール遊び',
  pet: 'なでる',
  eat: '食事',
  window: '窓',
  shelf: '本棚',
}

export const EXPRESSIONS = looks.expressions
export type Expression = 'smile' | 'laugh' | 'focus' | 'sleep'
export const BLINKS: Partial<Record<Expression, string>> = { smile: 'smile_blink', focus: 'focus_blink' }
export const OUTFITS = looks.outfits
export const THROW_RELEASE = looks.throwRelease
const PAJAMAS = OUTFITS.findIndex((o) => o.name === 'pajamas')
const DAY_OUTFITS = OUTFITS.map((_, i) => i).filter((i) => i !== PAJAMAS)

export function isNight(hour: number) {
  return hour >= 23 || hour < 6
}

const isBedtime = (hour: number) => hour >= 22 && hour < 23

export function period(hour: number) {
  return isNight(hour) ? 'night' : isBedtime(hour) ? 'bedtime' : 'day'
}

export function pickScene(hour: number, avoid?: LifeScene | null): LifeScene {
  if (isNight(hour)) return 'sleep'
  if (isBedtime(hour)) return 'read'
  const pool = DAY_SCENES.filter((s) => s !== avoid)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function outfitFor(scene: LifeScene, hour: number, date = new Date()) {
  if (scene === 'sleep' || period(hour) !== 'day') return PAJAMAS
  const key = date.getFullYear() * 400 + date.getMonth() * 32 + date.getDate()
  let h = key * 2654435761
  h = (h ^ (h >>> 13)) >>> 0
  return DAY_OUTFITS[h % DAY_OUTFITS.length]
}
