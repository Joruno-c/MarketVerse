import test from 'node:test'
import assert from 'node:assert/strict'
import { compare, withinBudget } from './compare-city-perf.mjs'
const baseline = () =>
  [1, 2, 3].map((round) => ({
    round,
    count: 500,
    focus: true,
    renderer: 'webgl',
    adapter: 'hardware',
    browser: 'example',
    driver: 'test',
    device: 'a',
    quality: 'default',
    viewport: { width: 1280, height: 720 },
    buffers: ['1280x720'],
    trajectory: 'test',
    camera: 'a',
    origin: 'a',
    p95Ms: 10,
    frames: 2000,
    elapsedMs: 30000,
    draws: 420,
    triangles: 210000,
  }))
test('按十进制比值检查 10% 边界，不以显示精度决策', () => {
  assert.equal(withinBudget(10, 11), true)
  assert.equal(withinBudget(10, 11.01), false)
  assert.equal(withinBudget(0.1, 0.11), true)
  assert.equal(withinBudget(0.1, 0.11000000000000001), false)
  assert.equal(withinBudget(1e-8, 1.1e-8), true)
})
test('三轮取中位，忽略平均 FPS，500 栋超限必须失败', () => {
  const after = baseline()
  after[0].p95Ms = 11
  after[1].p95Ms = 999
  assert.equal(compare(baseline(), after)[0].pass, true)
  after[0].p95Ms = 11.01
  assert.equal(compare(baseline(), after)[0].pass, false)
})
test('缺轮、多轮、无效样本、软件渲染和机位等不一致须待验', () => {
  for (const change of [
    { round: 2 },
    { p95Ms: 0 },
    { frames: 0 },
    { elapsedMs: 24000 },
    { camera: 'wrong' },
    { adapter: 'SwiftShader' },
    { driver: 'unknown' },
    { browser: 'b' },
    { focus: false },
    { buffers: ['1920x720'] },
    { quality: 'low' },
    { trajectory: 'x' },
    { device: 'b' },
    { viewport: { width: 900, height: 500 } },
  ]) {
    const prev = baseline()
    Object.assign(prev[0], change)
    assert.throws(() => compare(prev, baseline()))
  }
  assert.throws(() => compare(baseline().slice(1), baseline()))
  assert.throws(() => compare([], []))
  assert.throws(() => compare(baseline(), [...baseline(), baseline()[0]]))
  const other = baseline()
  other.forEach((v) => (v.adapter = 'SwiftShader'))
  assert.throws(() => compare(other, other))
})
