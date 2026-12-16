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

const prefix = 'MarketVerse-v' + version
const windows = prefix + '-win-x64.zip'
const demo = prefix + '-demo.html'
const guide = prefix + '-START.txt'
const sums = 'SHA256SUMS-v' + version + '.txt'
const zip = Buffer.from('test-archive')
const html = '<!doctype html><title>模拟城市</title>'

function setup(t) {
  const temp = mkdtempDisposableSync(join(realpathSync(tmpdir()), 'MarketVerse RC '))
  t.after(() => temp.remove())
  const out = temp.path
  writeFileSync(join(out, windows), zip)
  writeFileSync(join(out, demo), html)
  return {
    out,
    stage: () => releaseSet(out, zip, html, false),
    check: () => releaseSet(out, zip, html, true),
  }
}

test('只交付完整包、单页、中文首次指南和可独立使用的 SHA-256 清单', (t) => {
  const { out, stage, check } = setup(t)
  writeFileSync(join(out, '.env'), 'local')
  writeFileSync(join(out, 'other.zip'), 'old')
  const folder = stage()
  assert.deepEqual(readdirSync(folder).sort(), [guide, windows, demo, sums].sort())
  const text = readFileSync(join(folder, guide), 'utf8')
  for (const part of [
    windows,
    demo,
    sums,
    '启动 MarketVerse.cmd',
    '启动轻量版.cmd',
    '模拟',
    '真实行情',
    '验证范围',
  ])
    assert(text.includes(part))
  const expected = [windows, demo, guide].map((name) => {
    const hash = createHash('sha256')
      .update(readFileSync(join(folder, name)))
      .digest('hex')
    return hash + '  ' + name + '\n'
  })
  assert.equal(readFileSync(join(folder, sums), 'utf8'), expected.join(''))
  assert.throws(stage, { code: 'EEXIST' })
  unlinkSync(join(out, windows))
  unlinkSync(join(out, demo))
  assert.equal(check(), folder)
})

test('旧版本单页、内容不符的 ZIP 和指向其他文件的硬链接不能进入候选目录', (t) => {
  const { out, stage } = setup(t)
  writeFileSync(join(out, demo), 'old')
  assert.throws(stage, /构建不一致/)
  writeFileSync(join(out, demo), html)
  writeFileSync(join(out, windows), 'old')
  assert.throws(stage, /构建不一致/)
  writeFileSync(join(out, windows), zip)
  linkSync(join(out, windows), join(out, 'other.zip'))
  assert.throws(stage, /拒绝链接/)
  assert(!readdirSync(out).includes(prefix))
})

test('离线复核拒绝新添文件、缺件、替换清单及重新计算摘要后的篡改', (t) => {
  const { stage, check } = setup(t)
  const folder = stage()
  const backup = join(folder, 'private.marketverse.json')
  writeFileSync(backup, '{}')
  assert.throws(check, /四个文件/)
  unlinkSync(backup)
  const manifest = join(folder, sums)
  const old = readFileSync(manifest, 'utf8')
  unlinkSync(manifest)
  assert.throws(check, /四个文件/)
  writeFileSync(manifest, 'changed')
  assert.throws(check, /构建不一致/)
  const replaced = 'another file'
  const hash = createHash('sha256').update(replaced).digest('hex')
  writeFileSync(join(folder, windows), replaced)
  writeFileSync(manifest, old.replace(/^[a-f0-9]{64}/, hash))
  assert.throws(check, /win-x64\.zip/)
})
