import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { licenses } from './scripts/licenses-plugin.ts'

const modelVersions = Object.fromEntries(
  readdirSync('public/models')
    .filter((f) => f.endsWith('.glb'))
    .map((f) => [f, createHash('sha256').update(readFileSync(`public/models/${f}`)).digest('hex').slice(0, 10)]),
)

export default defineConfig({
  define: { __MODEL_VERSIONS__: JSON.stringify(modelVersions) },
  plugins: [react({ compiler: true, refreshExclude: /./ }), tailwindcss(), reactRouter(), licenses()],
  build: {
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
  },
})
