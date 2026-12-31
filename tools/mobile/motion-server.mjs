// Read-only phone lab. Serve the shipped assets in memory on a fresh local
// origin. No upload, analytics, browser remote debugging or market gateway.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { Buffer } from 'node:buffer'
import { log } from 'node:console'
import { once } from 'node:events'
import { assertFile, webOutput, sha256, version } from './web.mjs'

const types = {
  js: 'text/javascript',
  css: 'text/css',
  woff2: 'font/woff2',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  txt: 'text/plain',
}

export function motionFiles(directory = webOutput) {
  const files = readFileSync(assertFile(directory, 'assets.txt'), 'utf8').trim().split(/\r?\n/)
  if (!files.length || files.length > 500 || new Set(files).size !== files.length)
    throw Error('手机资源清单异常')
  const assets = new Map()
  for (const name of files) {
    if (
      !/^(?:boot\.js|index\.html|mark\.svg|notices\.txt|assets\/[A-Za-z0-9_-]+\.(?:js|css|woff2|webp))$/.test(
        name,
      )
    )
      throw Error('不允许的手机资源名称')
    const data = readFileSync(assertFile(join(directory, 'web'), name))
    assets.set(name, data)
  }
  const signature = sha256(
    Buffer.from(files.map((name) => name + ' ' + sha256(assets.get(name))).join('\n')),
  )
  if (!assets.has('index.html') || !assets.has('boot.js')) throw Error('请先构建手机资源')
  return { assets, signature }
}

export async function motionServer(directory = webOutput) {
  const { assets, signature } = motionFiles(directory)
  const token = '/lab-' + randomBytes(10).toString('hex') + '/'
  const base = assets.get('index.html').toString('utf8')
  if (!base.includes('</body>') || !base.includes('data-phone')) throw Error('请先构建手机资源')
  const page = base.replace(
    '</body>',
    '<script type="module" src="/motion.js" data-build="' +
      signature +
      '" data-version="' +
      version +
      '"></script></body>',
  )
  assets.delete('index.html')
  assets.set('motion.js', readFileSync(assertFile(import.meta.dirname, 'motion.js')))
  assets.set('motion-stats.js', readFileSync(assertFile(import.meta.dirname, 'motion-stats.js')))
  let host
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    )
    if (
      req.method !== 'GET' ||
      !host ||
      req.headers.host !== host ||
      req.headers['sec-fetch-site'] === 'cross-site'
    )
      return res.writeHead(403).end()
    if (req.url === token)
      return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page)
    const key = req.url?.slice(1)
    if (!req.url?.startsWith('/') || !assets.has(key)) return res.writeHead(404).end()
    const type = types[key.split('.').at(-1)]
    return res.writeHead(200, { 'Content-Type': type }).end(assets.get(key))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  host = '127.0.0.1:' + port
  return {
    url: 'http://' + host + token,
    port,
    signature,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve)
        server.closeAllConnections()
      }),
  }
}
if (import.meta.main) {
  const { url, port, signature } = await motionServer()
  log('离线手机流畅度检查 · ' + signature)
  log('仅本机回环，在测试机的空白浏览器环境中打开 ' + url)
  log(
    'Android USB 转发可使用 adb reverse --no-rebind tcp:' +
      port +
      ' tcp:' +
      port +
      '。结束后移除本次成功建立的转发，再按 Ctrl+C 关闭。',
  )
  log('测试结果只显示在设备上，网页不会上传。')
}
