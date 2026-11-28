import type { Config } from '@react-router/dev/config'
import { readFileSync } from 'node:fs'

const works = JSON.parse(readFileSync(new URL('./app/data/works.json', import.meta.url), 'utf8')) as { slug: string }[]

export default {
  appDirectory: 'app',
  ssr: false,
  prerender: ['/', '/profile', '/works', '/about', '/about/models', '/contact', '/card', ...works.map((w) => `/works/${w.slug}`)],
} satisfies Config
