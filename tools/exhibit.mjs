import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { log } from 'node:console'
import process from 'node:process'

const root = resolve(import.meta.dirname, '..')
const file = (name) => readFileSync(join(root, name), 'utf8').replaceAll('\r\n', '\n')
const out = join(root, 'dist/exhibit')
const migration = '0000_gallery.sql'

// Bundle only the anonymous viewer. The site has no gateway, account, quote or ledger API.
async function bundle(entry, extra = {}) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    platform: 'browser',
    target: 'es2022',
    charset: 'utf8',
    bundle: true,
    write: false,
    minify: true,
    metafile: true,
    legalComments: 'inline',
    plugins: [
      {
        name: 'anonymous-exhibit',
        setup(ctx) {
          // Anonymous lots have neither securities nor marks. Keep these private-app
          // assets out of the publicly downloadable viewer and Worker bundle.
          ctx.onLoad({ filter: /[\\/]topCompanies\.ts$/ }, () => ({
            contents: 'export const topCompanies = []',
          }))
          ctx.onLoad({ filter: /[\\/]stockMarks\.ts$/ }, () => ({
            contents: 'export const stockMarks = {}, sheet = ""',
          }))
        },
      },
    ],
    define: { 'process.env.NODE_ENV': '"production"' },
    ...extra,
  })
  const outputs = Object.values(result.metafile.outputs)
  if (
    outputs.length !== 1 ||
    outputs[0].imports.length ||
    Object.entries(outputs[0].inputs).some(
      ([path, stats]) =>
        stats.bytesInOutput &&
        /(?:^|\/)(?:storage|portfolio-engine|server|market-engine|\.env|feedSettings\.ts|service\.ts)(?:\/|$)/.test(
          path,
        ),
    )
  )
    throw Error('公开展馆包含非预期的依赖。')
  return result.outputFiles[0].text
}
export async function buildExhibit() {
  const files = {
    '/': ['text/html', file('apps/web/exhibit.html')],
    '/hall.js': ['text/javascript', await bundle('apps/web/src/exhibit.ts', { format: 'iife' })],
    '/hall.css': ['text/css', file('apps/web/src/exhibit.css')],
    '/mark.svg': ['image/svg+xml', file('apps/web/public/mark.svg')],
    '/credits': [
      'text/plain',
      [
        file('LICENSE'),
        file('packages/city-engine/node_modules/react/LICENSE'),
        file('apps/gateway/node_modules/zod/LICENSE'),
      ].join('\n\n'),
    ],
  }
  const js = await bundle('apps/gateway/src/exhibitWorker.ts', {
    format: 'esm',
    define: { GALLERY_FILES: JSON.stringify(files), 'process.env.NODE_ENV': '"production"' },
  })
  mkdirSync(join(out, 'drizzle'), { recursive: true })
  writeFileSync(join(out, 'drizzle', migration), file('apps/gateway/exhibit.sql'))
  writeFileSync(join(out, 'index.mjs'), js)
  log('已生成公开展馆 Worker 和数据库迁移脚本。')
}

export async function preview(port = 5188) {
  const { DatabaseSync } = await import('node:sqlite')
  const worker = (await import(pathToFileURL(join(out, 'index.mjs')))).default
  const sql = new DatabaseSync(':memory:')
  sql.exec(file('apps/gateway/exhibit.sql'))
  const DB = {
    prepare(query) {
      const stmt = sql.prepare(query)
      let values = []
      return {
        bind(...args) {
          values = args
          return this
        },
        first() {
          return stmt.get(...values) ?? null
        },
        all() {
          return { results: stmt.all(...values) }
        },
      }
    },
  }
  const app = createServer(async (req, res) => {
    try {
      const host = '127.0.0.1:' + req.socket.localPort
      if (req.headers.host !== host || !req.url.startsWith('/') || req.url.startsWith('//')) {
        res.writeHead(403)
        res.end()
        return
      }
      const request = new globalThis.Request('http://' + host + req.url, {
        method: req.method,
        headers: req.headers,
        ...(req.method === 'POST' ? { body: req, duplex: 'half' } : {}),
      })
      const response = await worker.fetch(request, { DB })
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(new Uint8Array(await response.arrayBuffer()))
    } catch {
      res.writeHead(500)
      res.end()
    }
  })
  app.on('close', () => sql.close())
  return new Promise((done, fail) =>
    app.once('error', fail).listen(port, '127.0.0.1', () => {
      log('仅供本机测试，退出后清空展品 http://127.0.0.1:' + app.address().port + '/')
      done(app)
    }),
  )
}
if (import.meta.main) {
  await buildExhibit()
  if (process.argv[2] === '--preview') await preview()
}
