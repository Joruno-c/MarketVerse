import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import {
  linkSync,
  readFileSync,
  mkdirSync,
  mkdtempDisposableSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { unzipSync, zipSync } from 'fflate'
import { ensureServer, launchAddress, version } from './launcher.mjs'

test('工作区与桌面启动器使用相同版本', () => {
  for (const path of [
    '',
    'apps/gateway',
    'apps/web',
    'packages/city-engine',
    'packages/market-engine',
    'packages/portfolio-engine',
    'packages/shared',
    'packages/storage',
  ]) {
    const manifest = join(import.meta.dirname, '..', path, 'package.json')
    assert.equal(JSON.parse(readFileSync(manifest, 'utf8')).version, version, manifest)
  }
})

if (process.platform === 'win32')
  test('Windows 备用模型入口只运行本包工具，检查模式不转发额外参数', (t) => {
    const temp = mkdtempDisposableSync(join(tmpdir(), 'MarketVerse 入口 '))
    t.after(() => temp.remove())
    const root = temp.path
    mkdirSync(join(root, 'tools'))
    writeFileSync(
      join(root, 'Dottie.cmd'),
      readFileSync('安装 Dottie.cmd', 'utf8').replace(/\r?\n/g, '\r\n'),
    )
    // This inert substitute cannot download or launch a model.
    writeFileSync(
      join(root, 'tools/dottie.mjs'),
      `
if(process.env.NODE_OPTIONS || process.env.NODE_PATH || process.env.NODE_COMPILE_CACHE)process.exit(3)
console.log('Dottie:' + JSON.stringify(process.argv.slice(2)))
`,
    )
    const run = (...args) =>
      spawnSync(
        join(process.env.SystemRoot, 'System32', 'cmd.exe'),
        ['/d', '/c', 'Dottie.cmd', ...args],
        {
          cwd: root,
          input: '\r\n',
          encoding: 'utf8',
          windowsHide: true,
          timeout: 10000,
          env: {
            SystemRoot: process.env.SystemRoot,
            PATH: dirname(process.execPath) + ';' + join(process.env.SystemRoot, 'System32'),
            USERPROFILE: root,
            HOME: root,
            NODE_OPTIONS: '--invalid',
            NODE_PATH: 'unset',
            NODE_COMPILE_CACHE: 'unset',
          },
        },
      )
    for (const args of [[], ['--check']]) {
      const result = run(...args)
      assert.equal(result.status, 0, result.stderr)
      assert(result.stdout.includes('Dottie:' + JSON.stringify(args)))
    }
    for (const args of [['--status'], ['--check', 'extra']]) {
      const result = run(...args)
      assert.equal(result.status, 2, result.stderr)
      assert(!result.stdout.includes('Dottie:'))
    }
  })

test('轻量入口仅设置本机渲染选项，保持端口与浏览器存储一致', () => {
  assert.equal(launchAddress([]), 'http://127.0.0.1:5173/')
  assert.equal(launchAddress(['--light', '--no-open']), 'http://127.0.0.1:5173/?renderer=cpu')
  assert.equal(launchAddress(['--light=https://example.org']), 'http://127.0.0.1:5173/')
})
import { currentBundle, releaseFiles, verifiedRuntime } from './pack.mjs'

async function listen(server, port = 0) {
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  return server.address().port
}

test('首次运行后通过健康检查重新打开，不再重复启动', async (t) => {
  const server = createServer((req, res) => {
    assert.equal(req.url, '/api/health')
    res.end(JSON.stringify({ app: 'MarketVerse', version }))
  })
  t.after(() => server.close())
  const port = await listen(server)
  server.close()
  await once(server, 'close')
  assert.equal(await ensureServer(port, () => listen(server, port)), 'started')
  assert.equal(await ensureServer(port, assert.fail), 'reused')
})

test('刚启动时首次自检响应超时可恢复，不会重复启动应用或接受错误版本', async (t) => {
  let requests = 0
  let starts = 0
  const server = createServer((req, res) => {
    assert.equal(req.url, '/api/health')
    // The first connection is accepted, but never returns a body.
    if (++requests === 1) return
    res.end(JSON.stringify({ app: 'MarketVerse', version }))
  })
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  const port = await listen(server)
  server.close()
  await once(server, 'close')
  assert.equal(
    await ensureServer(port, () => {
      starts++
      return listen(server, port)
    }),
    'started',
  )
  assert.equal(starts, 1)
  assert.equal(requests, 2)
})

test('启动后收到其他版本的完整响应立即停止，不重试', async (t) => {
  let requests = 0
  const server = createServer((_req, res) => {
    requests++
    res.end(JSON.stringify({ app: 'MarketVerse', version: '0.0.1' }))
  })
  t.after(() => server.close())
  const port = await listen(server)
  server.close()
  await once(server, 'close')
  await assert.rejects(
    ensureServer(port, () => listen(server, port)),
    /unavailable/,
  )
  assert.equal(requests, 1)
})

test('拒绝其他服务、旧版本、重定向和异常响应', async (t) => {
  let reply
  const server = createServer((req, res) => reply(res))
  t.after(() => server.close())
  const port = await listen(server)
  for (reply of [
    (res) => res.end('<!doctype html>'),
    (res) => res.end(JSON.stringify({ app: 'other', version })),
    (res) => res.end(JSON.stringify({ app: 'MarketVerse', version: '0.2.0' })),
    (res) => res.writeHead(302, { Location: '/' }).end(),
    (res) => res.end(JSON.stringify({ app: 'MarketVerse', version, junk: 'a'.repeat(4096) })),
  ]) {
    await assert.rejects(ensureServer(port, assert.fail), /occupied/)
  }
})

test('仅打包指定文件和页面实际引用的资源，保留中文文件名', (t) => {
  const base = resolve(import.meta.dirname, '../.cache')
  mkdirSync(base, { recursive: true })
  const prefix = base + sep + 'launcher-test-'
  const root = mkdtempSync(prefix)
  t.after(() => {
    assert.ok(resolve(root).startsWith(prefix))
    rmSync(root, { recursive: true })
  })
  const entries = {
    '启动 MarketVerse.cmd': 'echo',
    '配置与检查行情.cmd': 'echo',
    '安装 Dottie.cmd': readFileSync('安装 Dottie.cmd', 'utf8'),
    '启动轻量版.cmd': '\uFEFF@echo off\nchcp 65001 >nul\n',
    'tools/launcher.mjs': '',
    'tools/dottie.mjs': '/* 本机模型配置工具 */',
    'tools/dottie-reader.mjs': '/* 模型校验线程 */',
    'docs/START.md': '说明',
    'docs/CHARTS.md': '专业图表',
    'docs/COMPARE.md': '多股对比',
    'docs/FLOWS.md': '资金流向',
    'docs/WATCH.md': '自选提醒',
    'docs/DOTTIE.md': '本机向导',
    'docs/UNIX.md': '',
    'docs/WINDOWS.md': '',
    'docs/COMMUNITY.md': '',
    'docs/COMMUNITY_SERVER.md': '',
    'docs/WORLD.md': '',
    'docs/WORLD_ASIA.md': '',
    'docs/WORLD_US.md': '',
    'docs/CRYPTO_LABELS.md': '',
    'docs/CRYPTO_REVIEW.md': '',
    'docs/screenshots/kraken-domain.png': '',
    'docs/screenshots/cloud-campus.png': '',
    'docs/CORPORATE.md': '',
    'docs/PORTFOLIO_WORLD.md': '',
    'docs/screenshots/atlas.png': '',
    'docs/screenshots/atlas-city.png': '',
    'docs/screenshots/atlas-sectors.png': '',
    'docs/screenshots/light.png': '',
    'docs/screenshots/book-0810.png': '',
    'docs/screenshots/book-0810-narrow.png': '',
    'docs/screenshots/studies-0810.png': '',
    'examples/quotes.example.csv': readFileSync('examples/quotes.example.csv'),
    'examples/corporate.example.csv': readFileSync('examples/corporate.example.csv'),
    'docs/DATA_PROVIDERS.md': '',
    'docs/EQUITIES.md': '',
    'docs/FX.md': '',
    'docs/BUILDINGS.md': '',
    'docs/TOP500.md': '',
    'docs/MARKS.md': '',
    'docs/ACCOUNTING.md': '',
    'docs/screenshots/holding-value.png': '',
    'docs/screenshots/split.png': '',
    'docs/HISTORY.md': '',
    'docs/screenshots/dividend.png': '',
    'docs/screenshots/dividend-mobile.png': '',
    'docs/STREETS.md': '',
    'docs/GROWTH.md': '',
    'docs/HK_LIVE_PILOT.md': '港股成交推送试点',
    'docs/LANDMARK_STUDY.md': '地标盲测',
    'docs/SNAPSHOT_STUDY.md': '快照对照',
    'docs/PERFORMANCE.md': '',
    'docs/INDICATORS.md': '',
    'docs/ACTIVITY.md': '',
    'docs/EXPLORATION.md': '',
    'docs/WEATHER.md': '',
    'docs/BACKUPS.md': '',
    LICENSE: '',
    '.env.example': readFileSync('.env.example', 'utf8').replace(/\r?\n/g, '\r\n'),
    'dist/THIRD_PARTY_NOTICES.txt': '',
    'dist/MarketVerse.mjs': 'app: "MarketVerse", version: "' + version + '"',
    'dist/Feeds.mjs': '',
    'dist/Community.mjs': '',
    'dist/web/mark.svg': '',
    'dist/web/index.html': '<script src="/assets/index-12345678.js"></script>',
    'dist/web/assets/index-12345678.js': 'import("./lazy-A_bc1234.js")',
    'dist/web/assets/lazy-A_bc1234.js': '',
  }
  for (const [path, content] of Object.entries({
    ...entries,
    'package.json': JSON.stringify({ version }),
    '.env': 'API_KEY=test',
    'dist/web/assets/stale-12345678.js': '',
    'dist/web/assets/backup.marketverse.json': '',
    'dist/web/.env': '',
  })) {
    const file = join(root, path)
    mkdirSync(dirname(file), { recursive: true })
    if (path !== 'tools/dottie-reader.mjs')
      writeFileSync(file, path.endsWith('.png') ? readFileSync(path) : content)
  }
  assert.throws(() => currentBundle(root), /dottie-reader\.mjs/)
  writeFileSync(join(root, 'tools/dottie-reader.mjs'), entries['tools/dottie-reader.mjs'])
  const zip = unzipSync(zipSync(currentBundle(root)))
  assert.equal(
    Buffer.from(zip['MarketVerse/tools/dottie-reader.mjs']).toString('utf8'),
    entries['tools/dottie-reader.mjs'],
  )
  assert.equal(
    Buffer.from(zip['MarketVerse/启动轻量版.cmd']).toString('utf8'),
    '@echo off\r\nchcp 65001 >nul\r\n',
  )
  assert.deepEqual(
    Object.keys(zip).sort(),
    Object.keys(entries)
      .map((path) => 'MarketVerse/' + path)
      .sort(),
  )
  writeFileSync(
    join(root, 'dist/MarketVerse.mjs'),
    'app: "MarketVerse", version: "2.0.0"\napp: "other", version: "' + version + '"',
  )
  assert.throws(() => currentBundle(root), /pnpm build/)
  writeFileSync(join(root, 'dist/MarketVerse.mjs'), entries['dist/MarketVerse.mjs'])
  writeFileSync(join(root, '.env.example'), 'API_KEY=test')
  assert.throws(() => releaseFiles(root), /凭据/)
  writeFileSync(join(root, '.env.example'), 'WORLD_QUOTES_FILE=C:/demo.csv')
  assert.throws(() => releaseFiles(root), /文件路径/)
  writeFileSync(join(root, '.env.example'), entries['.env.example'] + '# edited locally')
  assert.throws(() => releaseFiles(root), /原始 .env.example/)
  writeFileSync(join(root, '.env.example'), entries['.env.example'])
  writeFileSync(join(root, 'examples/quotes.example.csv'), '个人报价')
  assert.throws(() => releaseFiles(root), /示例文件/)
  writeFileSync(join(root, 'examples/quotes.example.csv'), entries['examples/quotes.example.csv'])
  linkSync(join(root, 'docs/START.md'), join(root, 'private.txt'))
  assert.throws(() => releaseFiles(root), /链接/)
  assert.throws(() => verifiedRuntime(Buffer.from('wrong zip')), /SHA-256/)
})
