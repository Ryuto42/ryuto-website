import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const ROOT = join(import.meta.dirname, '..', 'build', 'client')
const args = process.argv.slice(2)
const port = Number(args[args.indexOf('--port') + 1]) || 5176
const host = args.includes('--host') ? args[args.indexOf('--host') + 1] : '127.0.0.1'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
}

const headerRules: { prefix: string; exact: boolean; headers: [string, string][] }[] = []
if (existsSync(join(ROOT, '_headers'))) {
  for (const line of readFileSync(join(ROOT, '_headers'), 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    if (!/^\s/.test(line)) headerRules.push({ prefix: line.trim().replace(/\*$/, ''), exact: !line.trim().endsWith('*'), headers: [] })
    else {
      const i = line.indexOf(':')
      headerRules.at(-1)?.headers.push([line.slice(0, i).trim().toLowerCase(), line.slice(i + 1).trim()])
    }
  }
}

function resolve(pathname: string) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '')
  const file = join(ROOT, safe)
  if (!file.startsWith(ROOT)) return null
  if (existsSync(file) && statSync(file).isFile()) return file
  const index = join(file, 'index.html')
  if (existsSync(index)) return index
  return null
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x')
  if (!url.pathname.endsWith('/') && existsSync(join(ROOT, url.pathname, 'index.html'))) {
    res.writeHead(308, { location: url.pathname + '/' + url.search })
    return res.end()
  }
  const hit = resolve(url.pathname)
  const notFound = existsSync(join(ROOT, '404.html')) ? '404.html' : '__spa-fallback.html'
  const file = hit ?? join(ROOT, notFound)
  const st = statSync(file)
  const etag = `"${st.size.toString(36)}-${st.mtimeMs.toString(36)}"`
  const extra = Object.fromEntries(headerRules.filter((r) => (r.exact ? url.pathname === r.prefix : url.pathname.startsWith(r.prefix))).flatMap((r) => r.headers))
  const headers = { 'cache-control': 'public, max-age=0, must-revalidate', ...extra, etag }
  if (hit && req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers)
    return res.end()
  }
  res.writeHead(hit ? 200 : 404, { ...headers, 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': st.size })
  if (req.method === 'HEAD') return res.end()
  createReadStream(file).pipe(res)
}).listen(port, host, () => console.log(`本番ビルドを配信中: http://${host}:${port}`))
