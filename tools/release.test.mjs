import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import {
  linkSync,
  mkdtempDisposableSync,
  readdirSync,
  readFileSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { version } from './launcher.mjs'
import { releaseSet } from './release.mjs'
import { installerRecord } from './windows/build.mjs'

const prefix = 'MarketVerse-v' + version
const setupName = prefix + '-setup-win-x64.exe'
const windows = prefix + '-win-x64.zip'
const demo = prefix + '-demo.html'
const guide = prefix + '-START.txt'
const sums = 'SHA256SUMS-v' + version + '.txt'
const zip = Buffer.from('test-archive')
const html = '<!doctype html><title>模拟城市</title>'
const unixFiles = ['linux-x64.tar.gz', 'macos-arm64.zip', 'macos-x64.zip'].map(
  (name) => prefix + '-' + name,
)
const attachments = [setupName, windows, ...unixFiles, demo, guide]
const calc = (data) => createHash('sha256').update(data).digest('hex')
const checksums = (folder) =>
  attachments.map((name) => calc(readFileSync(join(folder, name))) + '  ' + name + '\n').join('')

function setup(t) {
  const temp = mkdtempDisposableSync(join(realpathSync(tmpdir()), 'MarketVerse release '))
  t.after(() => temp.remove())
  const out = temp.path
  const installer = { setup: Buffer.concat([Buffer.from('MZ-fixture'), zip]) }
  installer.record = installerRecord(version, zip, installer.setup)
  const unix = new Map(unixFiles.map((name) => [name, Buffer.from('archive-' + name)]))
  writeFileSync(join(out, setupName), installer.setup)
  writeFileSync(join(out, windows), zip)
  writeFileSync(join(out, demo), html)
  for (const [name, bytes] of unix) writeFileSync(join(out, name), bytes)
  return {
    out,
    unix,
    stage: () => releaseSet(out, { zip, html, unix, installer }, false),
    check: () => releaseSet(out, { zip, html, unix }, true),
  }
}

test('README 的正式版下载链接与启动器版本和八个交付文件一致', () => {
  const readme = readFileSync(join(import.meta.dirname, '..', 'README.md'), 'utf8')
  const releases = 'https://github.com/Joruno-c/MarketVerse/releases'
  assert(readme.includes('](' + releases + '/tag/v' + version + ')'))
  for (const filename of [...attachments, sums]) {
    const url = releases + '/download/v' + version + '/' + filename
    assert(readme.includes('](' + url + ')'), url)
  }
})

test('只交付五个桌面包、单页、中文指南与独立的七项 SHA-256 清单', (t) => {
  const { out, stage, check } = setup(t)
  writeFileSync(join(out, '.env'), 'local')
  writeFileSync(join(out, 'other.zip'), 'old')
  const folder = stage()
  assert.deepEqual(readdirSync(folder).sort(), [...attachments, sums].sort())
  const text = readFileSync(join(folder, guide), 'utf8')
  for (const part of [
    ...attachments.filter((name) => name !== guide),
    sums,
    '启动 MarketVerse.cmd',
    '启动轻量版.cmd',
    'MarketVerse.app',
    'Uninstall.command',
    './Uninstall.sh',
    '免费',
    '未签名',
    '模拟行情',
    '真实行情',
    '全部股票',
    '日线参考',
    '缺价',
    '查报价',
    '按 Esc',
    '全市场版图',
    '市值 500',
    'Dottie → AI 解读 → 一键安装',
    '安装 Dottie.cmd',
    'Dottie.command',
    './Dottie.sh',
    '默认不读取组合',
    '公网展馆',
    '验证范围',
  ])
    assert(text.includes(part), part)
  assert(text.indexOf('真实行情') < text.indexOf('公网展馆'))
  assert.equal(readFileSync(join(folder, sums), 'utf8'), checksums(folder))
  assert.throws(stage, { code: 'EEXIST' })
  for (const name of [windows, demo, ...unixFiles]) unlinkSync(join(out, name))
  assert.equal(check(), folder)
})

test('旧版单页、不同内容的桌面包和硬链接不能进入交付目录', (t) => {
  const { out, stage, unix } = setup(t)
  for (const name of [setupName, windows, ...unixFiles, demo]) {
    const file = join(out, name)
    const original = readFileSync(file)
    writeFileSync(file, 'old')
    assert.throws(stage, /构建不一致/)
    writeFileSync(file, original)
  }
  linkSync(join(out, windows), join(out, 'other.zip'))
  assert.throws(stage, /拒绝链接/)
  unix.delete(unixFiles[0])
  assert.throws(stage, /完整的 macOS 和 Linux/)
  assert(!readdirSync(out).includes(prefix))
})

test('离线复核拒绝新添文件、缺件、替换清单及逐个重新计算摘要后的篡改', (t) => {
  const { stage, check } = setup(t)
  const folder = stage()
  const backup = join(folder, 'private.marketverse.json')
  writeFileSync(backup, '{}')
  assert.throws(check, /八个文件/)
  unlinkSync(backup)
  const manifest = join(folder, sums)
  unlinkSync(manifest)
  assert.throws(check, /八个文件/)
  writeFileSync(manifest, 'changed')
  assert.throws(check, /构建不一致/)
  for (const name of attachments) {
    const file = join(folder, name)
    const original = readFileSync(file)
    writeFileSync(file, 'another file')
    writeFileSync(manifest, checksums(folder))
    assert.throws(check, (e) => e.message.includes(name))
    writeFileSync(file, original)
  }
})

test('安装器需包含同一份 ZIP，原始 EXE 和交付副本被同时替换时由编译记录拦截', (t) => {
  const { out, stage, check } = setup(t)
  const folder = stage()
  assert.throws(() => installerRecord(version, zip, Buffer.from('MZ-other')), /Windows ZIP/)
  const altered = Buffer.concat([Buffer.from('MZ-modified'), zip])
  for (const dir of [out, folder]) writeFileSync(join(dir, setupName), altered)
  writeFileSync(join(folder, sums), checksums(folder))
  assert.throws(check, /build\.json/)
})
