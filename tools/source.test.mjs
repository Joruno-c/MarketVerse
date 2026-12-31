import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import {
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { URL } from 'node:url'
import {
  approved,
  checkedPath,
  inspectSource,
  verifyManualLinks,
  verifyToolSources,
} from './source.mjs'

test('建筑资料表与交付文档通过发布时的原文检查，链接不豁免', () => {
  for (const file of ['BUILDINGS', 'MOBILE', 'DOTTIE', 'HK_LIVE_PILOT', 'US_COUNTERS']) {
    const path = 'docs/' + file + '.md'
    inspectSource(path, readFileSync(new URL('../' + path, import.meta.url)))
  }
})

test('源码包在打包前核对脚本入口、静态和动态引用，缺少文件时不得依赖工作区补齐', () => {
  const fixture = (name, body = '') => ['MarketVerse/' + name, { data: Buffer.from(body) }]
  const zip = new Map([
    fixture(
      'package.json',
      JSON.stringify({
        scripts: { verify: 'node --test tools/mobile/exercise.test.mjs && node tools/check.mjs' },
      }),
    ),
    fixture('tools/mobile/exercise.test.mjs', "import { read } from './device.mjs'"),
    fixture('tools/mobile/device.mjs'),
    fixture(
      'tools/check.mjs',
      "await tsImport('../tests/fixture.ts',import.meta.url)\nawait import('./safe.mjs?trial')\nconst text = \"import('./example.js')\"",
    ),
    fixture('tools/safe.mjs'),
    fixture('tests/fixture.ts'),
  ])
  assert.doesNotThrow(() => verifyToolSources(zip))
  for (const name of [...zip.keys()].slice(1)) {
    const broken = new Map(zip)
    broken.delete(name)
    assert.throws(() => verifyToolSources(broken), /源码包缺少/)
    assert(!broken.has(name))
  }
})
test('源码包从压缩清单核对文档链接、目录、图片和相对路径，缺页不能自动放行', () => {
  const item = (name, text = '') => ['MarketVerse/' + name, { data: Buffer.from(text) }]
  const fixture = [
    item(
      'README.md',
      '[说明](docs/) [挂牌](docs/US_COUNTERS.md#details)\n[分组]: <docs/US_COUNTERS.md>',
    ),
    item(
      'docs/MOBILE.md',
      [
        '[回首页](../README.md) [挂牌](./US_COUNTERS.md?view=1#details)',
        '[`代码`](../docs/) [上一层](../) [当前](./) [链接]: <../README.md>',
        '[目录](#目录) ![工具图](screenshots/hand%2Dbook.png "图示")',
        '[网站](https://example.org/no-file) [外部](//example.org/path)',
        '```md',
        '[范例](example.md)',
        '```',
        '`[仅示例](example.md)`',
      ].join('\n'),
    ),
    item('docs/US_COUNTERS.md', '[`代码`]: <../README.md>'),
    item('docs/screenshots/hand-book.png'),
  ]
  const good = new Map(fixture)
  assert.doesNotThrow(() => verifyManualLinks(good))
  for (const [name] of fixture) {
    const copy = new Map(good)
    copy.delete(name)
    if (name.endsWith('MOBILE.md')) continue
    assert.throws(() => verifyManualLinks(copy), /源码包文档链接无效/)
    assert(!copy.has(name))
  }
  for (const ref of [
    'us_counters.md',
    'US_COUNTERS.md/',
    '../outside.md',
    '../%2e%2e/README.md',
    '%zz',
    '/README.md',
    'C%3A%5Cdocs',
  ]) {
    const broken = new Map([
      ...fixture,
      item('docs/TEST.md', '一\n[链接]: ' + ref + '?demo=sample'),
    ])
    assert.throws(() => verifyManualLinks(broken), {
      message: '源码包文档链接无效，请检查 docs/TEST.md 第 2 行',
    })
  }
})

test('源码只纳入明确目录下的程序、配置、示例和已引用截图', () => {
  const picture = 'docs/screenshots/example.png'
  const pictures = new Set([picture])
  for (const name of [
    '.github/workflows/ci.yml',
    'apps/README.md',
    'docs/README.md',
    'examples/README.md',
    'packages/README.md',
    'tests/README.md',
    'tools/README.md',
    '.env.example',
    'pnpm-lock.yaml',
    '启动 MarketVerse.cmd',
    '配置与检查行情.cmd',
    'apps/web/src/community/Service.tsx',
    'apps/gateway/src/community/relay.test.ts',
    'packages/market-engine/src/server/world/source.ts',
    'packages/storage/src/storage.test.ts',
    'tools/windows/Shared.cs',
    'tools/windows/application.manifest',
    'tools/unix/build.test.mjs',
    'tools/ci-smoke.mjs',
    'tools/exhibit.mjs',
    'apps/web/exhibit.html',
    'apps/gateway/exhibit.sql',
    'tools/preview.mjs',
    'tools/release.mjs',
    'tools/release.test.mjs',
    'tools/source.mjs',
    'playwright.public.ts',
    'tests/kraken.public.ts',
    'tests/dottieNative.ts',
    'tests/dottieStandby.ts',
    'tools/mobile/simulator.mjs',
    'tools/mobile/simulator.test.mjs',
    'tools/mobile/motion.js',
    'tools/mobile/motion-stats.js',
    'tools/mobile/motion-server.mjs',
    'tools/mobile/motion.test.mjs',
    'tools/mobile/test-motion.mjs',
    'tools/mobile/test-gallery.mjs',
    'tests/landmark-gallery.spec.ts',
    'tests/helpers/frameSample.ts',
    'tools/compare-city-perf.mjs',
    'tools/compare-city-perf.test.mjs',
    'docs/HK_LIVE_PILOT.md',
    'docs/LANDMARK_STUDY.md',
    'docs/SNAPSHOT_STUDY.md',
    'docs/US_COUNTERS.md',
    'tools/source.test.mjs',
    'docs/COMMUNITY.md',
    'docs/RELEASE.md',
    'tests/community.spec.ts',
    'tests/access.test.ts',
    picture,
  ])
    assert.ok(approved(name, pictures), name)
  for (const name of [
    '.env',
    'tests/helpers/private.ts',
    '.cache/mv-next/RESULTS.md',
    '.env.local',
    '.git/config',
    '.cache/record.mjs',
    'artifacts/source.zip',
    'dist/MarketVerse.mjs',
    'node_modules/lib/index.ts',
    'docs/user.md',
    'examples/README.local.md',
    'packages/private/README.md',
    'docs/screenshots/user.png',
    'tools/windows/local.mjs',
    'tools/unix/keys.mjs',
    'tools/fixture.mjs',
    'tools/secret.pem',
    'apps/web/src/local.marketverse.json',
    'apps/web/src/private.ts',
    'apps/web/src/.env.test.ts',
    'apps/web/src/node_modules/a.ts',
    'apps/web/src/../x.ts',
    'apps/web/src/assets.png',
    'apps/private/src/data.ts',
    'tests/secret.spec.ts',
    'examples/portfolio.csv',
    '/README.md',
    'apps\\web\\src\\app.ts',
    '../README.md',
    'README.md:secret',
  ])
    assert.equal(approved(name, pictures), false, name)
  assert.equal(approved(picture), false)
})

test('检测路径和令牌时，异常只说明类型和文件，不带私密值', () => {
  const inspect = (text, name = 'apps/web/src/app.ts') => inspectSource(name, Buffer.from(text))
  const marker = 'SAMPLE' + 'ONLY12345'
  const cases = [
    ['C:', 'Users', marker, 'file'].join('\\'),
    ['', 'home', marker, 'data'].join('/'),
    ['', 'Users', marker, 'docs'].join('/'),
    'FINNHUB_API_KEY' + '=' + marker,
    'const apiKey' + ' = "' + marker + '"',
    'const config = { "access_token"' + ': "' + marker + '" }',
    'https://docs.invalid/query?api_key' + '=' + marker,
    ['-----BEGIN', 'PRIVATE KEY-----'].join(' ') + marker,
    'ghp_' + marker.repeat(2),
  ]
  for (const value of cases)
    assert.throws(
      () => inspect(value),
      (e) => e.message.includes('app.ts') && !e.message.includes(marker),
    )
  assert.throws(() => inspect('COMMUNITY_SERVER=' + 'https://example.invalid', '.env.example'))
  assert.throws(() => inspect('data', 'examples/quotes.example.csv'))
  assert.throws(() => inspect('not an image', 'docs/screenshots/example.png'))
  inspect('https://example.invalid/home/legal')
  inspect('COMMUNITY_SERVER=\nTUSHARE_CN_WORLD=false\n', '.env.example')
})

test('源码拒绝被重定向到另一个目录的同名文件夹', () => {
  const cache = resolve(import.meta.dirname, '../.cache')
  mkdirSync(cache, { recursive: true })
  assert.equal(realpathSync(cache), cache)
  const temp = mkdtempDisposableSync(join(cache, 'source-qa-'))
  const link = join(temp.path, 'apps')
  try {
    const target = join(temp.path, 'other')
    mkdirSync(target)
    symlinkSync(target, link, 'junction')
    try {
      assert.throws(() => checkedPath(temp.path, 'apps', true), /拒绝链接/)
    } finally {
      unlinkSync(link)
    }
  } finally {
    temp.remove()
  }
})
