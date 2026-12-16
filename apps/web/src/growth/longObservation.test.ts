import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { indicatorsFor, quotes } from '@marketverse/market-engine'
import { anchorKey, readAnchor } from '@marketverse/storage'
import type { Quote } from '@marketverse/shared'
import { priceBasis, referenceHeight } from '../insights/derive'
import { GrowthBook, growthDate, type GrowthView } from './store'
import { LongObservation } from './LongObservation'
import { priceHeight } from './priceHeight'
import { adjust, initialSim, labPoint, priceForMultiple, splitDemo, starting } from './labModel'

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

const data = new Map<string, string>()
const storage = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => {
    data.set(key, value)
  },
}
const open = { US: { connection: 'Connected' as const, rows: [] } }
const offline = { US: { connection: 'Offline' as const, rows: [] } }
const row: Quote = {
  ...quotes[0],
  mode: 'delayed',
  source: '本机文件 · 示例',
  price: 100,
  marketStatus: 'Open',
  marketCap: NaN,
  splitFactor: undefined,
  timestamp: '2026-12-10T15:01:00Z',
}
const next = { ...row, timestamp: '2026-12-11T15:03:00Z', price: 50 }
function observe(book: GrowthBook, q = row, ratio?: number) {
  vi.setSystemTime(Date.parse(q.timestamp) + 1000)
  const event = ratio === undefined ? undefined : { id: q.id, action: { ratio } }
  return book.update([q], open, Date.now(), event).views.get(q.id)!
}
function panel(v?: GrowthView) {
  return renderToStaticMarkup(
    createElement(LongObservation, {
      longTerm: v?.longTerm ?? true,
      setLongTerm: () => true,
      send: () => {},
      v,
    }),
  )
}
beforeEach(() => {
  data.clear()
  vi.stubGlobal('window', { localStorage: storage })
  vi.useFakeTimers()
  vi.setSystemTime(Date.parse(row.timestamp) + 1000)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('版图会话默认不落盘，长期观察刷新后沿用同一基准，市场和其他来源相互隔离', () => {
  const session = new GrowthBook('atlas')
  expect(panel(observe(session))).toContain('本次会话的价格成长')
  expect(data.size).toBe(0)
  const market = observe(new GrowthBook(), { ...row, price: 80 })
  const privateRecord = storage.getItem(anchorKey(market.anchor))
  const initial = observe(new GrowthBook('atlas-long'))
  expect(initial.point.price).toBe(100)
  expect(initial.point.baseHeight).toEqual(priceHeight('US', 100))
  expect(panel(initial)).toContain('长期观察 · 自 2026-12-10 起')
  const resumed = new GrowthBook('atlas-long')
  const double = observe(resumed, { ...row, price: 200 })
  expect(double.height / initial.height).toBeCloseTo(1.266667)
  expect(double.growthReturn).toBe(1)
  const elsewhere = observe(resumed, { ...row, price: 70, source: '另一份报价' })
  expect(elsewhere.growthReturn).toBe(0)
  expect(elsewhere.point.price).toBe(70)
  expect(data.size).toBe(3)
  expect(observe(session, next).point.price).toBe(50)
  expect(readAnchor(initial.anchor, storage, 'atlas').record).toEqual(double.anchor)
  expect(observe(resumed).point.high).toBe(200)
  expect(storage.getItem(anchorKey(market.anchor))).toEqual(privateRecord)
  expect(observe(new GrowthBook(), row).point.price).toBe(80)
})

it('临时占位不写入历史，重新连接后从首笔可信报价起算', () => {
  const book = new GrowthBook('atlas-long')
  const placeholder = book.update([row], offline, 0).views.get(row.id)!
  expect(placeholder.hasTrustedAnchor).toBe(false)
  expect(placeholder.layers.drawdown).toBeUndefined()
  expect(placeholder.height).toBe(2.15)
  expect(growthDate(placeholder)).toBeUndefined()
  expect(priceBasis(placeholder)).toBeUndefined()
  expect(panel(placeholder)).not.toContain('相对基准')
  expect(panel()).toContain('不参与价格成长')
  for (const q of [
    { ...row, price: NaN },
    { ...row, timestamp: '' },
  ])
    expect(book.update([q], open, 0).views.size).toBe(0)
  expect(data.size).toBe(0)
  const valid = observe(book, next)
  expect(valid.frozen).toBeUndefined()
  expect(valid.point.price).toBe(50)
  expect(growthDate(valid)).toBe('2026-12-11')
  expect(data.size).toBe(1)
})

it('跨日原始价保留上次可信状态，手动核对仅生效一次并可在重载后复用', () => {
  const first = observe(new GrowthBook('atlas-long'))
  const book = new GrowthBook('atlas-long')
  const hold = observe(book, next)
  expect(hold.needsReview).toBe(true)
  expect(hold.height).toEqual(first.height)
  expect(panel(hold)).toContain('待核对拆股口径')
  expect(priceBasis(hold)).toBeUndefined()
  for (const ratio of [0, NaN, -2, Infinity, Number.MAX_VALUE])
    expect(observe(book, next, ratio).anchor).toEqual(first.anchor)
  expect(readAnchor(first.anchor, storage, 'atlas').record).toEqual(first.anchor)
  const confirmed = observe(book, next, 2)
  expect(confirmed.frozen).toBeUndefined()
  expect(confirmed.anchor.last.factor).toBe(2)
  expect(confirmed.growthReturn).toBe(0)
  expect(confirmed.height).toBe(first.height)
  expect(observe(new GrowthBook('atlas-long'), next, 2).anchor).toEqual(confirmed.anchor)
  expect(confirmed.anchor.confirmations).toEqual([
    { day: '2026-12-11', ratio: 2, at: next.timestamp },
  ])
})

it('同源口径变化、倒序、损坏和断线期间不重建长期基准，不产生错误的价格变化', () => {
  const good = { ...row, splitFactor: 1 }
  const first = observe(new GrowthBook('atlas-long'), good)
  const book = new GrowthBook('atlas-long')
  expect(observe(book, next).frozen).toContain('拆股口径已变')
  const split = observe(book, { ...next, splitFactor: 2 })
  expect(split.height).toEqual(first.height)
  expect(split.frozen).toBeUndefined()
  const trusted = new Map(data)
  for (const q of [
    good,
    { ...next, splitFactor: 2, timestamp: 'invalid' },
    { ...next, splitFactor: 2, price: NaN },
    { ...next, splitFactor: 2, price: Number.MAX_VALUE },
    { ...next, splitFactor: 0 },
    { ...next, splitFactor: 2, marketStatus: 'Halted' as const },
  ]) {
    const held = book.update([q], open, Date.now()).views.get(q.id)!
    expect(held.frozen).toBeTruthy()
    expect(held.anchor).toEqual(split.anchor)
    expect(held.height).toBe(first.height)
  }
  expect(book.update([good], offline, Date.now()).views.get(good.id)?.height).toBe(first.height)
  expect(data).toEqual(trusted)
})

it('交易日按当地市场或来源提供的日期判断，跨 UTC 零点不误报拆股', () => {
  const book = new GrowthBook('atlas-long')
  observe(book, { ...row, timestamp: '2026-12-10T23:59:00Z' })
  const same = observe(book, { ...row, timestamp: '2026-12-11T00:01:00Z' })
  expect(same.needsReview).toBe(false)
  expect(growthDate(same, 'last')).toBe('2026-12-10')
  const daily = observe(book, { ...same.quote, source: 'EODHD · 交易日收盘' })
  expect(growthDate(daily)).toBe('2026-12-11')
})

it('存储损坏或另一页面已更新时保留原文，提示当前结果未写入', () => {
  const stale = new GrowthBook('atlas-long')
  const first = observe(stale)
  const key = anchorKey(first.anchor, 'atlas')
  const latest = observe(new GrowthBook('atlas-long'), { ...row, price: 123 })
  expect(observe(stale, { ...row, price: 125 }).error).toContain('其他页面')
  expect(readAnchor(latest.anchor, storage, 'atlas').record).toEqual(latest.anchor)
  storage.setItem(key, 'corrupted')
  expect(panel(observe(new GrowthBook('atlas-long')))).toContain('已保留原数据')
  expect(storage.getItem(key)).toBe('corrupted')
})

it('市场切换长期尺度保留金融基准、观测高点和增益，VWAP 参考线跟随同一尺度', () => {
  const book = new GrowthBook()
  const first = book.update([row], open, 0, { id: row.id, action: 'gain' }).views.get(row.id)!
  const high = observe(book, { ...row, price: 500 })
  const current = { ...row, price: 200 }
  const short = observe(book, current)
  expect(high.height).toEqual(short.height)
  const term = book.update([current], open, 1, undefined, true).views.get(row.id)!
  expect(term.anchor).toBe(short.anchor)
  expect(term.direction).toBeUndefined()
  expect(term.growthReturn).toBe(1)
  expect(term.height).toBeCloseTo(first.height * (1 + 0.8 / 3))
  expect(term.layers.drawdown?.peakHeight).toBeCloseTo(first.height * (1 + 1.6 / 3))
  expect(term.layers.drawdown?.fromPeak).toBeCloseTo(-0.6)
  const info = indicatorsFor(quotes[0], { vwapDeviationPct: 0 })
  const atCurrent = { ...info, vwap: { ...info.vwap!, price: current.price } }
  expect(referenceHeight(atCurrent, priceBasis(term))?.height).toEqual(term.height)
  expect(referenceHeight(atCurrent, priceBasis(short))?.height).toEqual(short.height)
  const restored = observe(book, current)
  expect(restored.height).toEqual(short.height)
  expect(restored.anchor.gain).toBe(1)
  expect(restored.point).toEqual({ ...first.point, high: 500 })
})

it('成长实验室的长期倍数按拆股后的可比价设置，持仓价值和原有增益不受影响', () => {
  const original = starting(0)
  const split = splitDemo(original)
  for (const percent of [135, 200, 500]) {
    const price = priceForMultiple(original, percent)!
    expect(price).toBe(percent)
    const before = adjust(original, { price })
    const after = adjust(split, { price: priceForMultiple(split, percent)! })
    const demo = labPoint(0, before, initialSim, false, 2, true)
    const post = labPoint(0, after, initialSim, false, 1, true)
    expect(post.goal).toEqual(demo.goal)
    expect(post.goal.growthReturn).toBeCloseTo(percent / 100 - 1)
    expect(post.peak).toEqual(demo.tower.height)
    expect(labPoint(0, before, initialSim, true, 2, true)).toEqual(
      labPoint(0, before, initialSim, true),
    )
  }
  expect(priceForMultiple(adjust(original, { base: 101 }), 500)).toBeUndefined()
  expect(priceForMultiple(adjust(split, { base: 200 }), 500)).toBe(500)
})
