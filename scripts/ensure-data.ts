import { existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const works = fileURLToPath(new URL('../app/data/works.json', import.meta.url))
if (!existsSync(works)) {
  writeFileSync(works, '[]\n')
  console.log('[ensure-data] works.json が無いので空で作りました（npm run fetch-works で取り込めます）')
}

const overrides = fileURLToPath(new URL('../works.overrides.json', import.meta.url))
const fromEnv = process.env.WORKS_OVERRIDES?.trim()
if (fromEnv) {
  JSON.parse(fromEnv)
  writeFileSync(overrides, fromEnv + '\n')
  console.log('[ensure-data] works.overrides.json を WORKS_OVERRIDES から作りました')
} else if (!existsSync(overrides)) {
  writeFileSync(overrides, '{}\n')
}
