import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve, sep } from 'node:path'
import process from 'node:process'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { archive, sha, verifyArchive } from './archives.mjs'
import { buildOptions, layout } from './build.mjs'
import { manage } from './install.mjs'
import { launchers } from './launchers.mjs'
import { downloadRuntime, runtime as loadRuntime, targets, verifiedRuntime } from './runtime.mjs'

test('空缓存首次构建可获取运行时，显式复核保持离线', async (t) => {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), 'marketverse-cache-check-')))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('已请求官方运行时')
  })
  assert.equal(buildOptions([]).verify, false)
  for (const target of targets) {
    const verify = buildOptions(['--verify', '--target', target])
    const build = buildOptions(['--target', target])
    assert.equal(verify.verify, true)
    assert.equal(build.verify, false)
    const before = fetch.mock.callCount()
    await assert.rejects(loadRuntime(directory, target, verify.verify), /缓存|离线复核/)
    assert.equal(fetch.mock.callCount(), before)
    await assert.rejects(loadRuntime(directory, target, build.verify), /已请求官方运行时/)
    assert.equal(fetch.mock.callCount(), before + 1)
    assert.match(fetch.mock.calls[before].arguments[0], /^https:\/\/nodejs\.org\/dist\//)
  }
})

const darwinArchive = 'node-v24.24.0-darwin-x64.tar.gz'

test('Intel Mac 首次建包遇到连接超时、服务繁忙时从官方原地址重取，共用一次总时限', async (t) => {
  const delays = []
  const signals = []
  let requests = 0
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url, 'https://nodejs.org/dist/v24.24.0/' + darwinArchive)
    assert.equal(opts.redirect, 'error')
    signals.push(opts.signal)
    requests++
    if (requests === 1)
      throw new TypeError('fetch failed', { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } })
    if (requests === 2)
      return new globalThis.Response('later', { status: 503, headers: { 'Retry-After': '2' } })
    return new globalThis.Response('complete')
  })
  const bytes = await downloadRuntime(darwinArchive, async (delay, _, opts) => {
    delays.push(delay)
    signals.push(opts.signal)
  })
  assert.equal(bytes.toString(), 'complete')
  assert.equal(requests, 3)
  assert.deepEqual(delays, [600, 2000])
  assert.ok(signals[0] instanceof globalThis.AbortSignal)
  assert.equal(new Set(signals).size, 1)
})

test('Windows 下载途中断流从头重取，三次仍失败即停止，不拼接残片', async (t) => {
  const win = 'node-v24.24.0-win-x64.zip'
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'https://nodejs.org/dist/v24.24.0/' + win)
    calls++
    if (calls === 2) return new globalThis.Response('zip')
    return {
      status: 200,
      headers: new globalThis.Headers(),
      body: {
        async *[Symbol.asyncIterator]() {
          yield Buffer.from('part')
          throw Object.assign(new Error('断流'), { code: 'ECONNRESET' })
        },
      },
    }
  })
  const delays = []
  const wait = async (ms) => delays.push(ms)
  assert.equal((await downloadRuntime(win, wait)).toString(), 'zip')
  await assert.rejects(downloadRuntime(win, wait), /断流/)
  assert.equal(calls, 5)
  assert.deepEqual(delays, [600, 600, 1200])
})

test('证书、跳转、超长等待、异常文件和校验失败均不重试或写入缓存', async (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'mv-pinned-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  let next
  const fetch = t.mock.method(globalThis, 'fetch', async () => next())
  await assert.rejects(downloadRuntime('../' + darwinArchive), /不支持/)
  assert.equal(fetch.mock.callCount(), 0)
  const cases = [
    [
      () => {
        throw Object.assign(new Error('certificate'), { code: 'CERT_HAS_EXPIRED' })
      },
      /certificate/,
    ],
    [() => new globalThis.Response(null, { status: 301 }), /301/],
    [() => new globalThis.Response('404', { status: 404 }), /404/],
    [() => new globalThis.Response('partial', { status: 206 }), /206/],
    [
      () =>
        new globalThis.Response('large', { headers: { 'Content-Length': String((64 << 20) + 1) } }),
      /大小/,
    ],
    ...['65', '1.2', 'wrong'].map((delay) => [
      () => new globalThis.Response(null, { status: 429, headers: { 'Retry-After': delay } }),
      /429/,
    ]),
  ]
  for (const [make, pattern] of cases) {
    next = make
    const before = fetch.mock.callCount()
    await assert.rejects(
      downloadRuntime(darwinArchive, () => assert.fail('不应等待')),
      pattern,
    )
    assert.equal(fetch.mock.callCount(), before + 1)
  }
  next = () => new globalThis.Response('corrupt')
  await assert.rejects(loadRuntime(root, 'macos-x64', false), /SHA-256/)
  assert.equal(fetch.mock.callCount(), cases.length + 1)
  assert.equal(existsSync(join(root, 'node', darwinArchive)), false)
})

const bundle = {
  'MarketVerse/test.cmd': Buffer.from('skip'),
  'MarketVerse/dist/MarketVerse.mjs': Buffer.from('app'),
  'MarketVerse/dist/Feeds.mjs': Buffer.from('feeds'),
  'MarketVerse/dist/Community.mjs': Buffer.from('community'),
  'MarketVerse/dist/web/index.html': Buffer.from('<b>test</b>'),
  'MarketVerse/tools/launcher.mjs': Buffer.from('launcher'),
  'MarketVerse/tools/dottie.mjs': Buffer.from('dottie'),
  'MarketVerse/tools/dottie-reader.mjs': Buffer.from('reader'),
}
const runtime = { node: Buffer.from('synthetic node'), license: Buffer.from('license') }
const version = '2.0.0-rc.1'
for (const target of targets)
  test(target + ' 只带发行清单，文件内容、图标和执行位可逐项复核', () => {
    const mac = target.startsWith('macos-')
    const prefix = 'MarketVerse/' + (mac ? 'MarketVerse.app/Contents/Resources/' : '')
    const files = layout(bundle, runtime, target, version)
    const bytes = archive(files, mac)
    if (!mac) assert.equal(bytes[9], 3, 'Linux gzip 标记不随构建主机变化')
    verifyArchive(bytes, files, mac)
    assert.equal(sha(archive(files, mac)), sha(bytes))
    assert(!files.has(prefix + 'test.cmd'))
    assert.equal(files.get(prefix + 'runtime/node').mode, 0o755)
    assert.equal(files.get(prefix + 'runtime/LICENSE').mode, 0o644)
    assert.equal(files.get(prefix + 'dist/Community.mjs').data.toString(), 'community')
    assert.equal(files.get(prefix + 'dist/Feeds.mjs').data.toString(), 'feeds')
    assert.equal(files.get(prefix + 'tools/dottie.mjs').data.toString(), 'dottie')
    assert.equal(files.get(prefix + 'tools/dottie-reader.mjs').data.toString(), 'reader')
    assert.equal(files.get(prefix + 'dist/web/index.html').mode, 0o644)
    for (const name of ['MarketVerse', 'Light', 'Feeds', 'Dottie', 'Install', 'Uninstall']) {
      const script = files.get('MarketVerse/' + name + (mac ? '.command' : '.sh'))
      assert.equal(script.mode, 0o755)
      assert.match(script.data.toString(), /^#!\/bin\/sh\n/)
      assert(!script.data.includes('\r'))
      assert.equal(script.data.includes('--fast'), name === 'Dottie')
      if (name === 'Light') assert.match(script.data.toString(), /--light/)
      if (name === 'Dottie') {
        assert.match(script.data.toString(), /--check/)
        assert.match(script.data.toString(), /exec \.\/runtime\/node \.\/tools\/dottie\.mjs/)
      }
      if (name === 'Feeds') {
        assert.match(script.data.toString(), /--setup/)
        assert.match(script.data.toString(), /--status/)
        assert.match(script.data.toString(), /exec \.\/runtime\/node \.\/dist\/Feeds\.mjs/)
      }
    }
    if (mac) {
      const app = 'MarketVerse/MarketVerse.app/Contents/'
      assert.equal(files.get(app + 'MacOS/MarketVerse').mode, 0o755)
      assert.match(files.get(app + 'Info.plist').data.toString(), /2\.0\.0-rc\.1/)
      const icon = files.get(prefix + 'MarketVerse.icns').data
      assert.equal(icon.toString('ascii', 0, 4), 'icns')
      assert.equal(icon.readUInt32BE(4), icon.length)
      const altered = Buffer.from(bytes)
      const first = altered.readUInt32LE(altered.length - 6)
      altered[first + 40] ^= 1
      assert.throws(() => verifyArchive(altered, files, mac), /ZIP/)
    } else assert.equal(files.get(prefix + 'runtime/MarketVerse.png').data.readUInt32BE(16), 256)
    const expected = new Map(files)
    expected.set(prefix + 'runtime/node', { data: runtime.node, mode: 0o644 })
    assert.throws(() => verifyArchive(bytes, expected, mac))
    assert.throws(() => verifyArchive(bytes.subarray(0, -9), files, mac))
    assert.throws(() => verifiedRuntime(Buffer.from('not a runtime'), target), /SHA-256/)
  })

test('拒绝隐藏配置与越界路径', () => {
  for (const name of [
    '.env',
    '.env.local',
    'dist/.env',
    '../escape',
    'dist/.private',
    'C:\\config',
    'dist/..',
    'dist//a',
  ]) {
    assert.throws(() =>
      layout(
        { ...bundle, ['MarketVerse/' + name]: Buffer.from('private') },
        runtime,
        'linux-x64',
        version,
      ),
    )
  }
  const missingReader = { ...bundle }
  delete missingReader['MarketVerse/tools/dottie-reader.mjs']
  assert.throws(() => layout(missingReader, runtime, 'linux-x64', version), /dottie-reader\.mjs/)
  assert.throws(() => layout({}, runtime, 'linux-x64', version), /Feeds\.mjs/)
  assert.throws(
    () =>
      layout({ 'MarketVerse/dist/Feeds.mjs': Buffer.from('feeds') }, runtime, 'linux-x64', version),
    /dottie\.mjs/,
  )
})

function fixture(t, mac = false) {
  const base = resolve(import.meta.dirname, '../../.cache')
  mkdirSync(base, { recursive: true })
  const prefix = realpathSync(base) + sep + 'unix-test-'
  const root = mkdtempSync(prefix)
  t.after(() => {
    assert(realpathSync(root).startsWith(prefix))
    rmSync(root, { recursive: true })
  })
  const home = join(root, '测试 用户'),
    source = join(root, '解压 目录')
  mkdirSync(home)
  mkdirSync(source)
  mkdirSync(join(source, 'docs'))
  const files = []
  for (const name of ['docs/example', 'run']) {
    const data = Buffer.from('demo-' + name)
    writeFileSync(join(source, name), data)
    files.push([name, sha(data), data.length, name === 'run' ? 0o755 : 0o644])
  }
  writeFileSync(join(source, '.env'), 'test-only')
  return { source, home, mac, files, version, target: mac ? 'macos-arm64' : 'linux-x64' }
}

test('Linux 安装保留空格，拒绝重装和跨版本卸载，保留新增或修改的文件', (t) => {
  const input = fixture(t)
  const { dest } = manage(input, false)
  const menu = join(input.home, '.local/share/applications/marketverse.desktop')
  assert(!existsSync(join(dest, '.env')))
  assert(readFileSync(menu, 'utf8').includes('Exec="' + join(dest, 'MarketVerse.sh') + '"'))
  assert.throws(() => manage(input, false), /已经存在/)
  assert.throws(() => manage({ ...input, version: '2.0.0' }, false), /已经存在/)
  assert.throws(() => manage({ ...input, version: '0.1.0' }, true), /安装记录/)
  writeFileSync(menu, 'custom')
  writeFileSync(join(dest, '.env'), 'local')
  writeFileSync(join(dest, 'docs/example'), 'user change')
  const { remaining, kept } = manage(input, true)
  assert(remaining)
  assert.equal(kept.length, 2)
  assert.equal(readFileSync(menu, 'utf8'), 'custom')
  assert.equal(readFileSync(join(dest, '.env'), 'utf8'), 'local')
  assert.equal(readFileSync(join(dest, 'docs/example'), 'utf8'), 'user change')
  assert(!existsSync(join(dest, 'run')))
})

test('macOS 安装拒绝损坏的源包，完整卸载仅移除本次安装目录', (t) => {
  const input = fixture(t, true)
  assert.throws(() => manage({ ...input, files: [['../secret']] }, false), /非法/)
  const { dest } = manage(input, false)
  assert.equal(dest, join(input.home, 'Applications', 'MarketVerse'))
  assert.throws(() => manage({ ...input, version: '2.0.0' }, false), /已经存在/)
  assert.throws(() => manage({ ...input, version: '2.0.0' }, true), /安装记录/)
  assert.equal(manage(input, true).remaining, false)
  assert(!existsSync(dest))
  assert(existsSync(join(input.home, 'Applications')))
  writeFileSync(join(input.source, 'run'), 'bad')
  assert.throws(() => manage(input, false), /不匹配/)
  assert(!existsSync(dest))
})

test('安装路径存在符号链接时停止，不跟随到外部目录', (t) => {
  const input = fixture(t)
  symlinkSync(
    input.source,
    join(input.home, '.local'),
    process.platform === 'win32' ? 'junction' : 'dir',
  )
  assert.throws(() => manage(input, false), /链接/)
  assert(!existsSync(join(input.source, 'share')))
})

for (const mac of [false, true]) {
  test(
    (mac ? 'macOS' : 'Linux') + ' 安装行情入口，跳过解压目录中的配置，卸载保留安装后新增的个人配置',
    (t) => {
      const { source, home, target } = fixture(t, mac)
      const payload = mac ? 'MarketVerse.app/Contents/Resources' : ''
      const extension = mac ? '.command' : '.sh'
      for (const [name, { data }] of layout(bundle, runtime, target, version)) {
        const file = join(source, name)
        if (name.endsWith('/')) mkdirSync(file)
        else writeFileSync(file, data)
      }
      const launch = (root, action) =>
        execFileSync(
          process.execPath,
          [join(root, payload, 'tools/unix/install.mjs'), action, '--yes'],
          { env: { HOME: home, SystemRoot: process.env.SystemRoot }, windowsHide: true },
        )
      const original = join(source, 'MarketVerse')
      const installed = join(home, mac ? 'Applications' : '.local/share', 'MarketVerse')
      const originalConfig = join(original, payload, '.env')
      const installedConfig = join(installed, payload, '.env')
      writeFileSync(originalConfig, 'portable-only')
      launch(original, 'install')
      assert(!existsSync(installedConfig))
      assert(existsSync(join(installed, 'Light' + extension)))
      assert(existsSync(join(installed, 'Feeds' + extension)))
      assert(existsSync(join(installed, 'Dottie' + extension)))
      assert(existsSync(join(installed, payload, 'tools/dottie.mjs')))
      assert(existsSync(join(installed, payload, 'tools/dottie-reader.mjs')))
      assert(existsSync(join(installed, payload, 'dist/Feeds.mjs')))
      if (mac) assert(existsSync(join(installed, 'MarketVerse.app/Contents/MacOS/MarketVerse')))
      launch(installed, 'uninstall')
      assert(!existsSync(installed))
      launch(original, 'install')
      writeFileSync(installedConfig, 'installed-only')
      launch(installed, 'uninstall')
      assert(!existsSync(join(installed, 'Feeds' + extension)))
      assert(!existsSync(join(installed, 'Dottie' + extension)))
      assert(!existsSync(join(installed, payload, 'tools/dottie.mjs')))
      assert(!existsSync(join(installed, payload, 'tools/dottie-reader.mjs')))
      assert(!existsSync(join(installed, payload, 'dist/Feeds.mjs')))
      assert.equal(readFileSync(installedConfig, 'utf8'), 'installed-only')
      assert.equal(readFileSync(originalConfig, 'utf8'), 'portable-only')
    },
  )
}

// Also exercise POSIX quoting under Git for Windows when its shell is present.
function testShell() {
  if (process.platform !== 'win32') return '/bin/sh'
  const git = spawnSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true })
  if (git.status !== 0) return
  const candidate = resolve(git.stdout.trim(), '../../../usr/bin/sh.exe')
  if (existsSync(candidate)) return candidate
}
const sh = testShell()
for (const mac of [false, true]) {
  for (const tool of ['Feeds', 'Dottie']) {
    const name = tool + (mac ? '.command' : '.sh')
    const model = tool === 'Dottie'
    const folder = model ? 'tools' : 'dist'
    const entry = model ? 'tools/dottie.mjs' : 'dist/Feeds.mjs'
    const status = model ? '--check' : '--status'
    test(name + ' 在包内运行，拒绝额外参数和目录链接', { skip: !sh }, (t) => {
      const { home, source } = fixture(t, mac)
      const base = mac ? join(source, 'MarketVerse.app/Contents/Resources') : source
      mkdirSync(join(base, 'runtime'), { recursive: true })
      mkdirSync(join(base, folder))
      writeFileSync(join(base, '.env'), 'local-only')
      writeFileSync(join(source, name), launchers(mac, version)[name], { mode: 0o755 })
      writeFileSync(join(base, entry), 'fixture')
      writeFileSync(
        join(base, 'runtime/node'),
        `#!/bin/sh
set -eu
[ "$#" -eq 2 ] || [ "$#" -eq ${model ? 1 : 2} ]
[ "$1" = ./${entry} ]
[ -f "$1" ]
[ -z "\${NODE_OPTIONS-}\${NODE_PATH-}\${NODE_COMPILE_CACHE-}\${CDPATH-}" ]
echo "\${2-}"
`,
        { mode: 0o755 },
      )
      const run = (...args) =>
        spawnSync(sh, ['../解压 目录/' + name, ...args], {
          cwd: home,
          env: {
            HOME: home,
            SystemRoot: process.env.SystemRoot,
            NODE_OPTIONS: 'unset-me',
            NODE_PATH: 'unset-me',
            NODE_COMPILE_CACHE: 'unset-me',
            CDPATH: 'unset-me',
          },
          windowsHide: true,
          encoding: 'utf8',
          timeout: 10000,
        })
      for (const mode of [model ? '' : '--setup', status]) {
        const result = mode === status ? run(mode) : run()
        assert.equal(result.status, 0, result.stderr)
        assert.equal(result.stdout.trim(), mode)
      }
      const fast = run('--fast')
      assert.equal(fast.status, model ? 0 : 2, fast.stderr)
      assert.equal(fast.stdout.trim(), model ? '--fast' : '')
      assert.equal(readFileSync(join(base, '.env'), 'utf8'), 'local-only')
      for (const args of [
        ['--personal'],
        ['--only=finnhub'],
        [status, 'not-a-key'],
        ['--fast', status],
        [status, '--fast'],
        ['--fast', '--fast'],
        ['--fast=not-a-key'],
        ['--fast not-a-key'],
        [model ? '--status' : '--check'],
        [''],
      ]) {
        const result = run(...args)
        assert.equal(result.status, 2)
        assert.equal(result.stdout, '')
        assert(!result.stderr.includes('not-a-key'))
      }
      renameSync(join(base, folder), join(base, 'moved'))
      assert.equal(run(status).status, 1)
      symlinkSync(
        join(base, 'moved'),
        join(base, folder),
        process.platform === 'win32' ? 'junction' : 'dir',
      )
      assert.equal(run(status).status, 1)
      if (model) assert.equal(run('--fast').status, 1)
    })
  }
}
