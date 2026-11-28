import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

export function licenses(): Plugin {
  return {
    name: 'site-licenses',
    apply: 'build',
    generateBundle(_, bundle) {
      if (this.environment?.name === 'ssr') return
      const found = new Map<string, { name: string; version: string; license: string; url: string | null }>()
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        for (const id of Object.keys(chunk.modules)) {
          const m = id.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//g)
          if (!m) continue
          const last = m[m.length - 1]
          const dir = id.slice(0, id.lastIndexOf(last) + last.length)
          if (found.has(dir)) continue
          const pkgPath = join(dir, 'package.json')
          if (!existsSync(pkgPath)) continue
          const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
          const repo = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url
          const url = pkg.homepage ?? (repo ? String(repo).replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:\/\//, 'https://') : null)
          found.set(dir, { name: pkg.name, version: pkg.version, license: pkg.license ?? 'UNKNOWN', url })
        }
      }
      const list = [...new Map([...found.values()].map((p) => [p.name, p])).values()].sort((a, b) => a.name.localeCompare(b.name))
      this.emitFile({ type: 'asset', fileName: 'licenses.json', source: JSON.stringify(list) })
    },
  }
}
