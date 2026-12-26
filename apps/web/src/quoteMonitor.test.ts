import { test, expect } from 'vitest'
import type { Quote } from '@marketverse/shared'
import { quotes } from '@marketverse/market-engine'
import {
  emptyMonitor,
  observe,
  parseLimits,
  restoreRules,
  ruleKey,
  levelText,
} from './quoteMonitor'

const stock = quotes[0]
const key = ruleKey(stock.id, true)
const demo = ruleKey(stock.id, false)
const rules = { [key]: { high: 105, low: 95, move: 3 } }
const q = (price: number, seconds = 0, patch: Partial<Quote> = {}): Quote => ({
  ...stock,
  mode: 'live',
  source: 'test',
  price,
  change: 0,
  timestamp: new Date(Date.parse('2026-12-10T14:30:00Z') + seconds * 1000).toISOString(),
  ...patch,
})
const start = observe(emptyMonitor(), [q(100)], rules)

test('只接受明确正数，按原币精度读写，拒绝空值、指数、倒置和无穷数', () => {
  for (const bad of [
    '',
    '0',
    '-1',
    'NaN',
    'Infinity',
    '0x10',
    '1e2',
    '1,000',
    '1..1',
    '0.0000000000001',
    '123456789123456.1',
  ]) {
    expect(typeof parseLimits({ high: bad, low: '', move: '' })).toBe('string')
  }
  expect(typeof parseLimits({ high: '10', low: '10', move: '1' })).toBe('string')
  expect(levelText(1e-12)).toBe('0.000000000001')
  expect(parseLimits({ high: ' 1.203 ', low: levelText(1e-12), move: '2.02' })).toEqual({
    high: 1.203,
    low: 1e-12,
    move: 2.02,
  })
})

test('本机存储仅恢复自选资产的生效字段并区分模拟与真实阈值', () => {
  const raw = JSON.stringify({ ...rules, [demo]: { low: 2, unknown: 1 }, surprise: { high: 1 } })
  expect(restoreRules(raw, [])).toEqual({})
  expect(restoreRules(raw, [stock.id])).toEqual({ ...rules, [demo]: { low: 2 } })
  expect(() => restoreRules('!', [stock.id])).toThrow()
  for (const bad of [{ high: '100' }, null, [], { move: -3 }, { high: 1, low: 2 }, { high: 1e-23 }])
    expect(restoreRules(JSON.stringify({ [key]: bad }), [stock.id])).toEqual({})
})
test('首次建立基线，下一次触及上限与涨幅只生成一条，低于门槛后可再次触发', () => {
  let book = observe(emptyMonitor(), [q(110, 0, { change: 4 })], rules)
  book = observe(book, [q(112, 10, { change: 5 })], rules)
  expect(book.alerts).toHaveLength(0)
  book = observe(book, [q(99, 15)], rules)
  book = observe(book, [q(105, 20, { change: 3 })], rules)
  expect(book.alerts[0].reasons).toHaveLength(2)
  book = observe(book, [q(120, 21, { change: 4 })], rules)
  expect(book.alerts).toHaveLength(1)
  book = observe(book, [q(95, 23)], rules)
  expect(book.alerts[0].reasons[0]).toBe('下穿 95')
  book = observe(book, [q(97, 25, { change: -3 })], rules)
  expect(book.alerts).toHaveLength(3)
  expect(book.alerts[0].reasons[0]).toContain('-3.00%')
  expect(book.observations.get(stock.id)).toEqual([
    { time: Date.parse(q(97, 25).timestamp) / 1000, value: 97 },
  ])
})
test('重复报文、回退、缺失涨幅以及不可用价格都不会触发提醒', () => {
  for (const row of [
    q(110),
    q(110, -1),
    q(0, 3),
    q(Infinity, 5),
    q(100, 8, { change: NaN }),
    q(110, 9, { timestamp: 'bad' }),
  ])
    expect(observe(start, [row], rules).alerts).toEqual([])
  const before = observe(emptyMonitor(), [q(100, 5, { change: NaN })], rules)
  expect(observe(before, [q(100, 10, { change: 5 })], rules).alerts).toEqual([])
})
test('推送中断后保留同日旧采样，恢复时重新建立提醒基准', () => {
  const gap = observe(start, [], rules)
  const next = observe(gap, [q(106, 900)], rules)
  expect(next.alerts).toHaveLength(0)
  expect(next.observations.get(stock.id)?.map((o) => o.value)).toEqual([100, 106])
  expect(observe(next, [q(93, 1800)], rules).alerts).toHaveLength(1)
  expect(start.observations.get(stock.id)).toHaveLength(1)
})
test('正常到期的延迟快照比较前后两次有效刷新，失败和断流时阻断', () => {
  const a = observe(emptyMonitor(), [q(100, 0, { mode: 'delayed' })], rules)
  const b = observe(a, [], rules, ['US'])
  expect(b.active.size).toBe(0)
  const row = q(105, 1000, { mode: 'delayed' })
  const c = observe(b, [row], rules)
  expect(c.alerts[0].reasons[0]).toContain('快照')
  expect(c.observations.get(stock.id)).toHaveLength(2)
  expect(observe(observe(b, [], rules), [row], rules).alerts).toHaveLength(0)
})
test('同一时刻的修正只替换采样，不伪造穿越，重连重发旧包不恢复旧基准', () => {
  const corrected = observe(start, [q(105, 0)], rules)
  expect(corrected.alerts).toHaveLength(0)
  expect(corrected.observations.get(stock.id)?.[0].value).toBe(105)
  expect(observe(corrected, [q(110, 5)], rules).alerts).toHaveLength(0)
  const again = observe(observe(start, [], rules), [q(100, 0)], rules)
  expect(observe(again, [q(110, 5)], rules).alerts).toHaveLength(0)
})
test('成交来源、行情类型和拆股基准发生变化，图线与告警均不跨口径拼接', () => {
  for (const patch of [
    { source: 'other' },
    { splitFactor: 2 },
    { mode: 'delayed' as const },
    { mode: 'demo' as const },
  ]) {
    const next = observe(start, [q(110, 1800, patch)], rules)
    expect(next.alerts).toHaveLength(0)
    expect(next.observations.get(stock.id)?.length ?? 0).toBe(patch.mode === 'demo' ? 0 : 1)
  }
})
test('市场本地日换日重建分时，纽约冬夏令时、北京时间、香港与 UTC 分别处理', () => {
  for (const [market, date] of [
    ['US', '2026-12-11T05:00:00Z'],
    ['US', '2026-07-11T04:00:00Z'],
    ['CN', '2026-12-11T16:00:00Z'],
    ['HK', '2026-12-11T16:00:00Z'],
    ['CRYPTO', '2026-12-11T00:00:00Z'],
  ] as const) {
    const before = observe(
      emptyMonitor(),
      [q(100, 0, { market, timestamp: new Date(Date.parse(date) - 60000).toISOString() })],
      rules,
    )
    const after = observe(before, [q(101, 0, { market, timestamp: date })], rules)
    expect(after.observations.get(stock.id)?.map((o) => o.value)).toEqual([101])
  }
})
test('模拟规则独立，最多保留最近 30 条事件', () => {
  let prev = emptyMonitor()
  for (let i = 0; i < 70; i++)
    prev = observe(prev, [q(i % 2 ? 250 : 100, i, { mode: 'demo' })], {
      ...rules,
      [demo]: { high: 200 },
    })
  expect(prev.alerts).toHaveLength(30)
  expect(prev.alerts[0].reasons[0]).toBe('上穿 200')
  expect(prev.alerts[0].timestamp).toBe(q(250, 69).timestamp)
  expect(prev.observations.size).toBe(0)
})
test('港股推送撤价后移除分时观察和阈值基准，下一笔不与作废价比较', () => {
  const hk = quotes.find((item) => item.symbol === '0700.HK')!
  const mark: Quote = {
    ...hk,
    mode: 'live',
    source: 'HK · 授权成交',
    price: 500,
    timestamp: '2026-12-14T02:04:00Z',
  }
  const trigger = { [ruleKey(hk.id, true)]: { high: 510 } }
  const before = observe(emptyMonitor(), [mark], trigger)
  const empty = observe(before, [], trigger)
  expect(before.observations.get(hk.id)?.map((p) => p.value)).toEqual([500])
  expect(empty.last.has(hk.id)).toBe(false)
  expect(empty.observations.has(hk.id)).toBe(false)
  const next = observe(empty, [{ ...mark, price: 515, timestamp: '2026-12-14T02:05:00Z' }], trigger)
  expect(next.observations.get(hk.id)?.map((p) => p.value)).toEqual([515])
  expect(next.alerts).toHaveLength(0)
})
