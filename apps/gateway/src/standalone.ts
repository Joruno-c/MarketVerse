import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import process from 'node:process'
import { createLocalApi, loopback } from './local'

const api = createLocalApi()
const mime: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  svg: 'image/svg+xml',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  woff2: 'font/woff2',
  webp: 'image/webp',
  png: 'image/png',
}
const server = createServer(async (req, res) => {
  if (!loopback(req)) {
    res.writeHead(403).end()
    return
  }
  if (req.url?.startsWith('/api/')) return api.handle(req, res)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end()
    return
  }
  const path = req.url?.split('?')[0] ?? ''
  const name = path === '/' ? '/index.html' : path
  if (!/^\/(?:index\.html|mark\.svg|assets\/[\w.-]+\.(?:js|css|woff2|svg|webp|png))$/.test(name)) {
    res.writeHead(404).end()
    return
  }
  try {
    const body = await readFile(new URL('./web' + name, import.meta.url))
    res.writeHead(200, {
      'Content-Type': mime[name.split('.').pop()!],
      'Content-Length': body.length,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': name.startsWith('/assets/')
        ? 'public,max-age=31536000,immutable'
        : 'no-cache',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' https://marketverse-cities.perfectcube2.chatgpt.site/api/community/; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    res.writeHead(404).end()
  }
})
let closed = false
function closeApi() {
  if (closed) return
  closed = true
  process.off('SIGINT', stop)
  process.off('SIGTERM', stop)
  api.close()
}
function stop() {
  // Cancel in-flight local analysis before waiting for open HTTP connections.
  closeApi()
  server.close()
  server.closeAllConnections()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
server.once('close', closeApi)
server.on('error', () => {
  closeApi()
  console.error('无法使用端口 5173，请检查端口占用。')
  process.exitCode = 1
})
server.listen(5173, '127.0.0.1')
