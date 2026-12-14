import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve, sep } from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { archive, sha, verifyArchive } from './archives.mjs'
import { layout } from './build.mjs'
import { manage } from './install.mjs'
import { targets, verifiedRuntime } from './runtime.mjs'

const bundle = {
  'MarketVerse/test.cmd': Buffer.from('skip'),
  'MarketVerse/dist/MarketVerse.mjs': Buffer.from('app'),
  'MarketVerse/dist/Community.mjs': Buffer.from('community'),
  'MarketVerse/dist/web/index.html': Buffer.from('<b>test</b>'),
  'MarketVerse/tools/launcher.mjs': Buffer.from('launcher'),
}
const runtime = { node: Buffer.from('synthetic node'), license: Buffer.from('license') }
const version = '2.0.0-rc.1'
for (const target of targets)
  test(target + ' 只带发行清单，文件内容、图标和执行位可逐项复核', () => {
    const mac = target.startsWith('macos-')
    const prefix = 'MarketVerse/' + (mac ? 'MarketVerse.app/Contents/Resources/' : '')
    const files = layout(bundle, runtime, target, version)
    const bytes = archive(files, mac)
    verifyArchive(bytes, files, mac)
    assert.equal(sha(archive(files, mac)), sha(bytes))
    assert(!files.has(prefix + 'test.cmd'))
    assert.equal(files.get(prefix + 'runtime/node').mode, 0o755)
    assert.equal(files.get(prefix + 'runtime/LICENSE').mode, 0o644)
    assert.equal(files.get(prefix + 'dist/Community.mjs').data.toString(), 'community')
    assert.equal(files.get(prefix + 'dist/web/index.html').mode, 0o644)
    for (const name of ['MarketVerse', 'Light', 'Install', 'Uninstall']) {
      const script = files.get('MarketVerse/' + name + (mac ? '.command' : '.sh'))
      assert.equal(script.mode, 0o755)
      assert.match(script.data.toString(), /^#!\/bin\/sh\n/)
      assert(!script.data.includes('\r'))
      if (name === 'Light') assert.match(script.data.toString(), /--light/)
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
  for (const name of ['.env', '../escape', 'dist/.private', 'C:\\config', 'dist/..', 'dist//a']) {
    assert.throws(() =>
      layout({ ['MarketVerse/' + name]: Buffer.from('private') }, runtime, 'linux-x64', version),
    )
  }
})

function fixture(t, mac = false) {
  const base = resolve(import.meta.dirname, '../../artifacts')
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

test('用本机 Node 复核生成的 macOS 安装清单和多层应用目录，不执行包内程序', (t) => {
  const { source, home, target } = fixture(t, true)
  for (const [name, { data }] of layout(bundle, runtime, target, version)) {
    const file = join(source, name)
    if (name.endsWith('/')) mkdirSync(file)
    else writeFileSync(file, data)
  }
  const launch = (root, action) =>
    execFileSync(
      process.execPath,
      [join(root, 'MarketVerse.app/Contents/Resources/tools/unix/install.mjs'), action, '--yes'],
      { env: { HOME: home, SystemRoot: process.env.SystemRoot }, windowsHide: true },
    )
  const original = join(source, 'MarketVerse')
  const installed = join(home, 'Applications', 'MarketVerse')
  writeFileSync(join(original, '.env'), 'local')
  launch(original, 'install')
  assert(!existsSync(join(installed, '.env')))
  assert(existsSync(join(installed, 'Light.command')))
  assert(existsSync(join(installed, 'MarketVerse.app/Contents/MacOS/MarketVerse')))
  launch(installed, 'uninstall')
  assert(!existsSync(installed))
  assert(existsSync(join(original, '.env')))
})
