import { expect, it } from 'vitest'
import { fx, quotes } from '@marketverse/market-engine'
import {
  appendSplit,
  summarize,
  type CitySnapshot,
  type Portfolio,
} from '@marketverse/portfolio-engine'
import { annualReport, records } from './annual'
import { newCity, transaction } from './model'
import { captureSnapshot } from './recordings'
import { snapshotPair } from './snapshotPair'

const a = quotes.find((q) => q.symbol === 'AAPL')!
const hk = quotes.find((q) => q.symbol === '0700.HK')!
const when = (day: number) => new Date(Date.UTC(2024, 1, day, 18)).toISOString()

function city(q = a) {
  const p = newCity('两端核对', '5000')
  p.transactions[0].timestamp = when(1)
  const set = (quantity: string, day: number) => {
    p.transactions.push({
      ...transaction('set', '92', q, quantity, String(fx[q.currency])),
      timestamp: when(day),
    })
  }
  set('10', 2)
  const save = (day: number, price: number, rate = 1, source = q.source, real = false) => {
    const at = when(day)
    const rates = { ...fx, [q.currency]: rate }
    const summary = summarize(
      p,
      [{ ...q, price, timestamp: at, source, mode: real ? 'live' : 'demo' }],
      rates,
    )
    const snap = captureSnapshot(p, summary, rates, real, undefined, at)
    if (real && q.currency !== 'USD') {
      snap.fxSource = '模拟核对汇率'
      snap.fxDate = at.slice(0, 10)
    }
    ;(p.snapshots ??= []).push(snap)
    return snap
  }
  return { p, set, save }
}

const pair = (p: Portfolio, mode: CitySnapshot['mode'] = 'demo', id = a.id) => {
  const [first, last] = records(p, mode)
  return snapshotPair(p, first, last, id)
}

it('只读已存前缀和快照量价，后录流水及临时估值不改变过去，市值解释不恢复区间收益', () => {
  const { p, set, save } = city()
  save(3, 100)
  set('12', 4)
  save(5, 105)
  const before = structuredClone(p)
  const initial = pair(p)
  expect(initial).toMatchObject({
    ok: true,
    start: { quantity: '10', price: 100 },
    end: { quantity: '12', price: 105 },
    change: { price: 50, fx: 0, quantity: 210, total: 260 },
  })
  expect(p).toEqual(before)
  set('4', 6)
  expect(pair(p)).toEqual(initial)
  const points = records(p, 'demo', {
    mode: 'demo',
    at: when(7),
    summary: summarize(p, [{ ...a, price: 600 }], fx),
  })
  expect(annualReport(p, 'demo', points, 0, 1).returnPct).toBeUndefined()
  expect(snapshotPair(p, points[0], points[2], a.id)).toMatchObject({
    ok: false,
    reason: expect.stringContaining('已保存'),
  })
  expect(snapshotPair(p, points[0], points[0], a.id).ok).toBe(false)
  expect(snapshotPair(p, points[1], points[0], a.id).ok).toBe(false)
  expect(snapshotPair({ ...p, id: '其他城市' }, points[0], points[1], a.id).ok).toBe(false)
  expect(snapshotPair(p, points[0], points[1], 'cash').ok).toBe(false)
  expect(snapshotPair(p, points[0], points[1], hk.id).ok).toBe(false)
  p.snapshots?.pop()
  expect(snapshotPair(p, points[0], points[1], a.id).ok).toBe(false)
})

it('区分开仓与清仓，股息、费用与入金不进入持仓变动', () => {
  const { p, set, save } = city()
  set('0', 3)
  save(4, 100)
  set('8', 5)
  save(6, 100)
  set('0', 7)
  save(8, 100)
  const [first, held, last] = records(p, 'demo')
  expect(snapshotPair(p, first, held, a.id)).toMatchObject({
    ok: false,
    reason: expect.stringContaining('建仓'),
  })
  expect(snapshotPair(p, held, last, a.id)).toMatchObject({
    ok: false,
    reason: expect.stringContaining('清仓'),
  })
  const other = city()
  other.save(3, 100)
  for (const type of ['deposit', 'dividend', 'fee'] as const)
    other.p.transactions.push({
      ...transaction(type, '10', type === 'dividend' ? a : undefined),
      timestamp: when(4),
    })
  other.save(5, 100)
  expect(pair(other.p)).toMatchObject({
    ok: true,
    events: [],
    change: { price: 0, fx: 0, quantity: 0, total: 0 },
  })
})

it.each(['建仓', '清仓'])('起点之前的补录不能解释为区间内%s，仍能定位原流水', (action) => {
  const { p, set, save } = city()
  if (action === '建仓') set('0', 3)
  save(5, 100)
  set(action === '建仓' ? '8' : '0', 4)
  save(6, 100)
  const result = pair(p)
  expect(result).toMatchObject({
    ok: false,
    reason: expect.stringContaining('跨期补录'),
    events: [{ id: p.transactions.at(-1)!.id }],
  })
  expect(result).not.toHaveProperty('change')
})

it('缺价、总额矛盾、错序、损坏与切换来源不给出旧数值', () => {
  const { p, save } = city()
  save(3, 100)
  const end = save(5, 105)
  const [first, last] = records(p, 'demo')
  const check = () => expect(snapshotPair(p, first, last, a.id)).toMatchObject({ ok: false })
  end.marks[0].source = '另一个行情源'
  check()
  end.marks[0].source = a.source
  end.size = 1
  check()
  end.size = first.size
  end.total++
  check()
  end.total--
  end.marks[0].price = NaN
  check()
  end.marks = []
  check()
})

it('真实外币报价必须使用两次快照自带的汇率、来源和日期，拒绝过期索引', () => {
  const { p, save } = city(hk)
  save(3, 10, 0.12, '测试价', true)
  const end = save(5, 10, 0.13, '测试价', true)
  const [first, last] = records(p, 'market')
  const read = () => snapshotPair(p, first, last, hk.id)
  expect(read()).toMatchObject({
    ok: true,
    start: { fxToBase: 0.12 },
    end: { fxToBase: 0.13 },
    change: { fx: 1 },
  })
  for (const patch of [
    { fxSource: '' },
    { fxSource: '另一汇率源' },
    { fxDate: '2024-02-31' },
    { fxDate: undefined },
    { rates: { USD: 1 as const } },
    { rates: { USD: 1 as const, HKD: -1 } },
  ]) {
    p.snapshots![1] = { ...end, ...patch }
    expect(read().ok).toBe(false)
  }
  p.snapshots![1] = end
  end.marks[0].mode = 'delayed'
  expect(read().ok).toBe(false)
})

it('模拟拆股只接受有事件的同一条模拟链，存储的价格和数量不被覆写', () => {
  const { p, save } = city()
  save(3, 100)
  const change = appendSplit(p, a, when(4), {
    id: 'demo.1',
    factor: '2',
    quantityAdjusted: false,
    mode: 'demo',
  })
  p.transactions = change.transactions
  save(5, 50, 1, '本地拆股演示')
  const original = structuredClone(p)
  expect(pair(p)).toMatchObject({
    ok: true,
    basis: { quantity: '20', price: '50' },
    change: { quantity: 0, price: 0, fx: 0, total: 0 },
  })
  expect(p).toEqual(original)
  p.snapshots![0].marks[0].source = '未知模拟序列'
  expect(pair(p).ok).toBe(false)
  const other = city()
  other.save(3, 100)
  other.save(5, 50, 1, '本地拆股演示')
  expect(pair(other.p).ok).toBe(false)
})

it('补录只由新增前缀确定，后续跨期录入不重写旧快照，前缀内跨期补录暂停分解', () => {
  const { p, set, save } = city()
  save(3, 100)
  set('12', 5)
  save(6, 105)
  const before = pair(p)
  set('80', 4)
  expect(pair(p)).toEqual(before)
  save(7, 105)
  const [first, , c] = records(p, 'demo')
  expect(snapshotPair(p, first, c, a.id)).toMatchObject({
    ok: true,
    events: [{ quantity: '80' }, { quantity: '12' }],
  })
  const other = city()
  other.save(3, 100)
  other.set('12', 2)
  other.save(6, 105)
  expect(pair(other.p)).toMatchObject({ ok: false, reason: expect.stringContaining('跨期补录') })
})

it('模拟、真实、成本和相同市值的另一资产都不能拼成证据', () => {
  const { p, save } = city()
  save(3, 100)
  save(4, 100, 1, '测试价', true)
  const x = records(p, 'demo')[0],
    y = records(p, 'market')[0]
  expect(snapshotPair(p, x, y, a.id).ok).toBe(false)
  expect(snapshotPair(p, x, { ...y, saved: undefined }, a.id).ok).toBe(false)
  expect(snapshotPair(p, undefined, y, a.id).ok).toBe(false)
  const { p: other, save: save2 } = city()
  save2(3, 100)
  const end = save2(4, 100)
  const [s, t] = records(other, 'demo')
  end.marks[0].id = hk.id
  expect(snapshotPair(other, s, t, a.id).ok).toBe(false)
})

it('行情拆股只读已有量价，允许生效后的明确报价，拒绝同日收盘和已调数量', () => {
  const real = (adjusted: boolean) => {
    const { p, save } = city()
    const src = 'EODHD · 交易日收盘'
    save(3, 100, 1, src, true)
    p.transactions = appendSplit(p, a, when(4), {
      id: 'real.1',
      factor: '2',
      quantityAdjusted: adjusted,
      mode: 'market',
    }).transactions
    const last = save(5, 50, 1, src, true)
    return { p, last }
  }
  const { p, last } = real(false)
  expect(pair(p, 'market')).toMatchObject({
    ok: true,
    change: { price: 0, quantity: 0, fx: 0, total: 0 },
  })
  last.marks[0].timestamp = when(4)
  expect(pair(p, 'market')).toMatchObject({
    ok: false,
    reason: expect.stringContaining('拆股口径待核'),
  })
  expect(pair(real(true).p, 'market')).toMatchObject({
    ok: false,
    reason: expect.stringContaining('拆股口径待核'),
  })
})

it('拒绝倒退的真实报价、汇率日及不为一的美元换算率', () => {
  const { p, save } = city(hk)
  save(3, 10, 0.12, '测试价', true)
  const end = save(5, 10, 0.13, '测试价', true)
  const read = () => pair(p, 'market', hk.id)
  end.marks[0].timestamp = when(2)
  expect(read().ok).toBe(false)
  end.marks[0].timestamp = when(5)
  end.fxDate = when(2).slice(0, 10)
  expect(read().ok).toBe(false)
  end.fxDate = when(5).slice(0, 10)
  Object.assign(end.rates, { USD: 2 })
  expect(read().ok).toBe(false)
})
