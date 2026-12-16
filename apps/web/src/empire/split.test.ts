import { expect, it } from 'vitest'
import { activityFor, fx, quotes } from '@marketverse/market-engine'
import {
  appendSplit,
  buildHistory,
  summarize,
  type SplitRecord,
} from '@marketverse/portfolio-engine'
import { serialize, parseBackup, snapshotSummary, savePortfolio } from '@marketverse/storage'
import { newCity, transaction, designCity } from './model'
import { captureSnapshot } from './recordings'
import { openPositions, valuation } from './valuation'
import { reviewMarks } from './review'
import type { GrowthView } from '../growth/store'

const q = {
  ...quotes.find((item) => item.symbol === 'NVDA')!,
  price: 100,
  timestamp: '2026-03-06T18:00:00.000Z',
}
const effective = '2026-03-09T14:00:00.000Z'
const action: SplitRecord = { id: 'xyz', mode: 'demo', factor: '2', quantityAdjusted: false }
const initial = () => {
  const p = newCity('拆股验收', '2000')
  p.transactions[0].timestamp = '2026-03-05T18:00:00.000Z'
  p.transactions.push({ ...transaction('buy', '100', q, '10'), timestamp: q.timestamp })
  return p
}

it('本机保存不得覆盖历史流水或删除已确认的拆股', async () => {
  const before = initial()
  const next = appendSplit(before, q, effective, action)
  await expect(savePortfolio(before, quotes, fx, next)).rejects.toThrow('原始流水')
  const edited = structuredClone(next)
  edited.transactions[1].quantity = '8'
  await expect(savePortfolio(edited, quotes, fx, next)).rejects.toThrow('原始流水')
})

it('买入等价资产减少现金，一拆二只改变数量与均价，不产生任何资金流，卖出按调整后单位成本结转', () => {
  const p = initial()
  const before = summarize(p, [q], fx)
  expect(before).toMatchObject({ cash: 1000, total: 2000, profit: 0, contributions: 2000 })
  const next = appendSplit(p, q, effective, action)
  expect(next.transactions.slice(0, 2)).toEqual(p.transactions)
  expect(appendSplit(next, q, effective, action)).toBe(next)
  // Different UTC dates, same US trading day.
  expect(() => appendSplit(next, q, '2026-03-10T01:00:00Z', { ...action, id: 'alias' })).toThrow()
  expect(() => appendSplit(next, q, effective, { ...action, factor: '3' })).toThrow()
  const after = valuation(next, openPositions(next), [q], false).summary!
  expect(after).toMatchObject({
    cash: 1000,
    total: 2000,
    profit: 0,
    contributions: 2000,
    holdings: [{ quantity: '20', avgPrice: '50', value: 1000 }],
  })
  expect(designCity(next, after, false)).toEqual(designCity(p, before, false))
  const history = buildHistory(next, [q])
  expect(history.steps.at(-1)).toMatchObject({ cash: 1000, flow: 0, total: 2000, profit: 0 })
  expect(history.at(2).holdings[0].quantity).toBe('10')
  expect(history.at(3).holdings[0].quantity).toBe('20')
  history.steps[3].tx!.split!.factor = '4'
  expect(history.at(3).holdings[0].quantity).toBe('20')
  expect(next.transactions[2].split!.factor).toBe('2')
  next.transactions.push({
    ...transaction('sell', '60', q, '8'),
    timestamp: '2026-03-10T18:00:00Z',
  })
  expect(valuation(next, openPositions(next), [q], false).summary).toMatchObject({
    cash: 1480,
    total: 2080,
    realized: 80,
    profit: 80,
    holdings: [{ quantity: '12', avgPrice: '50', cost: 600 }],
  })
})

it('拆股前后的快照按原始账本前缀和当时价格回放，重复编号及不兼容备份拒绝恢复', () => {
  const p = initial()
  const old = captureSnapshot(p, summarize(p, [q], fx), fx, false, undefined, q.timestamp)
  const next = appendSplit(p, q, effective, action)
  const summary = valuation(next, openPositions(next), [q], false).summary!
  const snapshot = captureSnapshot(next, summary, fx, false, undefined, effective)
  const json = serialize({ ...next, snapshots: [old, snapshot] })
  expect(JSON.parse(json).version).toBe(3)
  const restored = parseBackup(json, quotes, fx)
  expect(snapshotSummary(restored, old, quotes).holdings[0]).toMatchObject({
    quantity: '10',
    quote: { price: 100 },
  })
  expect(snapshotSummary(restored, snapshot, quotes).holdings[0]).toMatchObject({
    quantity: '20',
    quote: { price: 50 },
  })
  expect(appendSplit(restored, q, effective, action)).toBe(restored)
  const bad = JSON.parse(json)
  bad.version = 2
  expect(() => parseBackup(JSON.stringify(bad), quotes, fx)).toThrow()
  bad.version = 3
  bad.portfolio.transactions.push({ ...next.transactions[2], id: crypto.randomUUID() })
  expect(() => parseBackup(JSON.stringify(bad), quotes, fx)).toThrow()
  bad.portfolio.transactions.pop()
  bad.portfolio.snapshots[1].mode = 'market'
  bad.portfolio.snapshots[1].marks[0].mode = 'live'
  expect(() => parseBackup(JSON.stringify(bad), quotes, fx)).toThrow()
})

it('已调整的数量不再增加，每种报价源使用一致口径，不能把拆股前的报价乘拆股后的数量', () => {
  const p = initial()
  const adjusted = appendSplit(p, q, effective, { ...action, quantityAdjusted: true })
  expect(valuation(adjusted, openPositions(adjusted), [q], false).summary).toMatchObject({
    total: 2000,
    holdings: [{ quantity: '10', avgPrice: '100' }],
  })
  const market = { ...q, price: 50, mode: 'live' as const, source: '测试源' }
  const next = appendSplit(p, q, effective, { ...action, mode: 'market' })
  expect(valuation(next, openPositions(next), [q], false).summary).toBeUndefined()
  expect(valuation(adjusted, openPositions(adjusted), [market], true).summary).toBeUndefined()
  expect(valuation(next, openPositions(next), [market], true).summary).toBeUndefined()
  const fresh = { ...market, timestamp: effective }
  expect(valuation(next, openPositions(next), [fresh], true).summary).toMatchObject({
    total: 2000,
    holdings: [{ quantity: '20', avgPrice: '50' }],
  })
})

it('全球市场确认拆股价格口径只提示持有人检查，不主动修改数量', () => {
  const p = initial()
  const market = { ...q, price: 50, mode: 'live' as const, source: '测试源', timestamp: effective }
  const anchor = {
    source: market.source,
    last: { time: effective, price: market.price, factor: 2 },
    confirmations: [{ at: effective, day: '2026-03-09', ratio: 2 }],
  }
  const info = activityFor(market, { now: Date.parse(effective) })
  const views = new Map([[q.id, { anchor, quote: market, info } as GrowthView]])
  expect(reviewMarks(p, summarize(p, [market], fx), views)).toMatchObject({
    ratio: 2,
    holding: { quantity: '10' },
  })
  const next = appendSplit(p, q, effective, { ...action, mode: 'market' })
  expect(reviewMarks(next, summarize(next, [market], fx), views)).toBeUndefined()
  anchor.confirmations[0].ratio = 3
  expect(reviewMarks(next, summarize(next, [market], fx), views)?.issue).toContain('不符')
  expect(openPositions(p)[0].quantity).toBe('10')
})

it('同一证券换源后保留已确认的拆股核对，原源的冻结与待确认状态不能套到新源', () => {
  const p = initial()
  const original = {
    ...q,
    price: 50,
    mode: 'live' as const,
    source: '精选源',
    timestamp: effective,
  }
  const fresh = {
    ...original,
    mode: 'delayed' as const,
    source: 'AlphaDojo · 交易日参考价',
    timestamp: '2026-03-09T00:00:00.000Z',
  }
  const event = { at: effective, day: '2026-03-09', ratio: 2 }
  const view = {
    quote: original,
    frozen: '连接中断',
    needsReview: true,
    anchor: { source: original.source, confirmations: [event] },
  } as GrowthView
  const views = new Map([[q.id, view]])
  const test = (price = fresh) => reviewMarks(p, summarize(p, [price], fx), views)
  expect(test()).toMatchObject({ ratio: 2, day: event.day, holding: { quantity: '10' } })
  expect(test()!.at).toBeUndefined()
  expect(test({ ...fresh, source: '本机文件 · 示例', timestamp: '2026-03-09T17:00:00Z' })?.at).toBe(
    effective,
  )
  expect(test({ ...fresh, timestamp: '2026-03-10T00:00:00Z' })).toMatchObject({ ratio: 2 })
  expect(test({ ...fresh, timestamp: '2026-03-06T00:00:00Z' })).toBeUndefined()
  expect(
    test({ ...fresh, source: '本机文件 · 示例', timestamp: '2026-03-09T01:00:00Z' }),
  ).toBeUndefined()
  const next = appendSplit(p, q, effective, { ...action, mode: 'market' })
  const actual = summarize(next, [fresh], fx)
  expect(reviewMarks(next, actual, views)).toBeUndefined()
  event.ratio = 3
  expect(reviewMarks(next, actual, views)?.issue).toContain('不符')
  event.ratio = 1
  expect(test()).toBeUndefined()
  expect(reviewMarks(next, actual, views)).toBeUndefined()
  event.ratio = 0.5
  expect(test()?.issue).toContain('并股')
  view.quote = { ...original, exchange: '错误交易所' }
  expect(test()).toBeUndefined()
})

it('日线确认不把 UTC 零点写入拆股登记，同交易日前的持仓按交易所日期检查', () => {
  const p = initial()
  // Sunday evening in New York. It is already Monday UTC.
  p.transactions[1].timestamp = '2026-03-09T01:00:00.000Z'
  const source = 'AlphaDojo · 交易日参考价'
  const key = '2026-03-09T00:00:00.000Z'
  const prior = { ...q, price: 50, mode: 'delayed' as const, source, timestamp: key }
  const view = {
    quote: prior,
    anchor: { source, confirmations: [{ day: '2026-03-09', ratio: 2, at: key }] },
  } as GrowthView
  const mark = { ...prior, timestamp: '2026-03-10T16:00:00Z', source: '本机文件 · 新源' }
  const check = () => reviewMarks(p, summarize(p, [mark], fx), new Map([[q.id, view]]))
  expect(check()).toMatchObject({ ratio: 2, day: '2026-03-09' })
  expect(check()!.at).toBeUndefined()
  p.transactions[1].timestamp = '2026-03-09T15:00:00.000Z'
  expect(check()).toBeUndefined()
})
