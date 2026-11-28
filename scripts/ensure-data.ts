import { existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

for (const name of ['works.json']) {
  const file = fileURLToPath(new URL(`../app/data/${name}`, import.meta.url))
  if (!existsSync(file)) {
    writeFileSync(file, '[]\n')
    console.log(`[ensure-data] ${name} が無いので空で作りました（npm run fetch-works で取り込めます）`)
  }
}
