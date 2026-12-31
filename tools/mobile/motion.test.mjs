import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempDisposableSync, writeFileSync, mkdirSync } from 'node:fs'
import { measure, sequence, stats, conclude } from './motion-stats.js'
import { motionFiles, motionServer } from './motion-server.mjs'

test('运动帧要求同一回调中镜头和画布都推进，停顿计入下一帧', () => {
  const frame = (stamp, serial, camera) => ({ stamp, serial, camera })
  const sample = measure(frame(0, 1, 'a'))
  assert(!sample.read(frame(8, 1, 'b')))
  assert(!sample.read(frame(16, 2, 'b')))
  assert(!sample.read(frame(25, 2, 'b')))
  assert(!sample.read(frame(33, 2, 'c')))
  for (let i = 1; i <= 8; i++) assert(sample.read(frame(33 + i * 8, 2 + i, 'step' + i)))
  assert.deepEqual(sample.finish(), { gaps: [41, 8, 8, 8, 8, 8, 8, 8], elapsed: 97, tail: 0 })
  assert.throws(() => sample.read(frame(98, 2, 'z')), /回退/)
  assert.throws(() => sample.read(frame(99, 11, '')), /无效/)
  assert.throws(() => sample.read(frame(4000, 13, 'b')), /停滞/)
  assert.throws(() => measure(frame(1, 1, 'a')).finish(), /帧不足/)
  const stale = measure(frame(0, 1, '0'))
  for (let i = 1; i <= 12; i++) stale.read(frame(i * 10, i + 1, String(i)))
  stale.read(frame(500, 13, '12'))
  assert.throws(() => stale.finish(), /尾帧/)
})

test('独立看每个市场，快检、缺段和局部超限均不能判定达标', () => {
  const indexes = (full) =>
    sequence(full).map((row, i) => ({
      buffers: ['400x300'],
      changing: i > 0 && i % 2 === 0,
      switched: i,
      ...row,
      elapsed: row.duration,
      gaps: Array(row.duration / 10).fill(10),
      tail: 0,
      shades: 28,
      rotate: row.duration / 10 - 24,
      pinch: 24,
    }))
  const full = indexes(true)
  assert(sequence(true).reduce((sum, x) => sum + x.duration, 0) >= 600000)
  assert.equal(full.filter((r) => r.focus).length, 32)
  for (const market of ['US', 'CN', 'HK', 'CRYPTO']) {
    const first = full.filter((v, i) => i % 2 === 0 && v.market === market)
    assert.equal(first.length, 8)
    assert.equal(first.filter((x) => x.focus).length, 4)
    for (const [i, v] of first.entries()) if (i) assert.notEqual(v.focus, first[i - 1].focus)
  }
  assert.deepEqual(conclude(full, true).switches, { count: 31, p50Ms: 32, p95Ms: 60, worstMs: 62 })
  assert.equal(conclude(full, true).withinBudget, true)
  assert.equal(conclude(indexes(false), false).withinBudget, false)
  assert.throws(() => conclude(full.slice(1), true))
  for (const [index, edit] of [
    [2, { elapsed: 100 }],
    [4, { market: 'other' }],
    [6, { pinch: 0 }],
    [10, { shades: 2 }],
    [14, { focus: !full[14].focus }],
    [16, { elapsed: NaN }],
    [24, { rotate: 12 }],
    [32, { shades: undefined }],
    [36, { tail: 201 }],
    [40, { elapsed: 12000 }],
    [54, { pinch: 3.5 }],
    [26, { changing: false }],
    [28, { switched: NaN }],
    [47, { duration: 0 }],
    [48, { buffers: [] }],
    [52, { buffers: ['0x100'] }],
  ]) {
    const a = full.slice()
    a[index] = { ...a[index], ...edit }
    assert.throws(() => conclude(a, true))
  }
  for (const r of full)
    if (r.market === 'CN' && r.focus) {
      r.gaps = [...Array(438).fill(20), ...Array(31).fill(40)]
      r.rotate = r.gaps.length - r.pinch
    }
  const scan = conclude(full, true)
  assert(scan.modes.every((r) => r.p95Ms < 33.3))
  assert(!scan.withinBudget)
  const example = [{ gaps: [...Array(19).fill(16), 100.5], elapsed: 404.5, tail: 0 }]
  assert.equal(stats(example).p95Ms, 16)
  assert.equal(stats(example).over100, 1)
  assert.throws(() => stats([{ gaps: [NaN] }]))
})

test('手机验收服务只从白名单提供静态文件，禁用上报和在线行情', async () => {
  const stage = mkdtempDisposableSync(join(tmpdir(), 'mv-motion-'))
  try {
    const files = join(stage.path, 'assets.txt')
    const web = join(stage.path, 'web')
    mkdirSync(web)
    writeFileSync(join(web, 'index.html'), '<body data-phone></body>')
    writeFileSync(join(web, 'boot.js'), 'void 0')
    for (const name of ['../secret', '.env', 'boot.js', 'a.jpg', 'assets/../names.js']) {
      writeFileSync(files, 'index.html\nboot.js\n' + name)
      assert.throws(() => motionFiles(stage.path))
    }
    writeFileSync(files, 'index.html\nboot.js\n')
    const lab = await motionServer(stage.path)
    try {
      const fetch = (path, options) => globalThis.fetch(new globalThis.URL(path, lab.url), options)
      const first = await fetch('')
      assert(first.ok)
      assert((await first.text()).includes(lab.signature))
      assert.match(first.headers.get('content-security-policy'), /connect-src 'self';/)
      for (const path of [
        '/',
        '/index.html',
        '/boot.js?a=1',
        '/__feed/ecb',
        '/.env',
        '/api/health',
        '/assets/%2e%2e/not-allowed',
      ])
        assert.equal((await fetch(path)).status, 404)
      assert.equal((await fetch('/boot.js', { method: 'POST' })).status, 403)
      assert.equal((await fetch('/motion.js')).status, 200)
      writeFileSync(join(web, 'boot.js'), 'changed')
      assert.equal(await (await fetch('/boot.js')).text(), 'void 0')
    } finally {
      await lab.close()
    }
  } finally {
    stage.remove()
  }
})
