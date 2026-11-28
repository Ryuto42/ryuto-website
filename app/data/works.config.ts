export type WorkConfig = {
  repo: string
  slug?: string
  title?: string
  description?: string
  order?: number
  color?: string
  height?: number
  tags?: string[]
  featured?: boolean
  media?: { src: string; type?: 'image' | 'video'; alt?: string }[]
}

export const exclude: string[] = []

export const works: WorkConfig[] = [
]
