import type { Place } from '../shared'

export type ZoneId = Place

type Zone = {
  id: ZoneId
  to: string
  label: string
  rect: [number, number, number, number]
  face: [number, number]
}

export const ZONES: Zone[] = [
  { id: 'works', to: '/works', label: 'Works を見る', rect: [-1.5, 0.15, -0.6, 1.7], face: [-1.63, 0.8] },
  { id: 'about', to: '/about', label: 'このサイトについて', rect: [-0.7, -0.95, 0.6, -0.3], face: [-0.05, -1.48] },
  { id: 'contact', to: '/contact', label: '連絡する', rect: [0.35, -1.4, 1.2, -0.85], face: [0.75, -1.73] },
]

export const zoneById = (id: ZoneId) => ZONES.find((z) => z.id === id)!

export function zoneAt(x: number, z: number): ZoneId | null {
  return ZONES.find(({ rect: [x0, z0, x1, z1] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1)?.id ?? null
}

export function zoneCenter(id: ZoneId): [number, number] {
  const [x0, z0, x1, z1] = zoneById(id).rect
  return [(x0 + x1) / 2, (z0 + z1) / 2]
}

export const FLOORISH = new Set(['Floor', 'Rug', 'DogBed', 'Ball', 'Bowl'])

export const THINGS: Record<string, { name: string; zone?: ZoneId }> = {
  Bookshelf: { name: '本棚', zone: 'works' },
  Desk: { name: '机', zone: 'about' },
  Laptop: { name: 'ノート PC', zone: 'about' },
  Chair: { name: '椅子', zone: 'about' },
  Mug: { name: 'マグカップ' },
  DeskLamp: { name: 'デスクライト' },
  Mailbox: { name: '郵便受け', zone: 'contact' },
  Door: { name: 'ドア' },
  Bed: { name: 'ベッド' },
  Window: { name: '窓' },
  WindowSky: { name: '窓' },
  Plant: { name: '観葉植物' },
  PhotoFrame: { name: '写真立て' },
  YogaMat: { name: 'ヨガマット' },
}
