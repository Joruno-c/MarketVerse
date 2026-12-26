import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { comparableStarts, minuteSeries, quotes } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import { GrowthBook } from '../growth/store'
import { newCity, transaction } from './model'
import { reviewMarks } from './review'
import { openPositions, valuation } from './valuation'

const apple: Quote = {
  ...quotes.find((q) => q.symbol === 'AAPL')!,
  source: 'Finnhub',
  mode: 'live',
  price: 100,
  timestamp: '2026-12-11T20:59:50.000Z',
}
const close = { ...apple, price: 105, timestamp: '2026-12-11T21:00:00.000Z' }
function portfolio() {
  const p = newCity('收盘复核', '1000')
  p.transactions[0].timestamp = '2026-12-10T16:00:00.000Z'
  p.transactions.push({ ...transaction('buy', '100', apple, '10'), timestamp: apple.timestamp })
  return p
}
function observe(book: GrowthBook, q: Quote, connected = true) {
  const feeds = {
    US: { rows: [q], connection: connected ? ('Connected' as const) : ('Offline' as const) },
  }
  return book.update([q], feeds, 0).views
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(apple.timestamp))
})
afterEach(() => {
  vi.useRealTimers()
})

it('收盘价同步进入楼高和 10 股估值，街景停止沿用盘中的放量', () => {
  const p = portfolio()
  const book = new GrowthBook(true)
  const start = Date.parse('2026-12-11T20:58:00Z')
  const opening = observe(book, {
    ...apple,
    minutes: {
      ...minuteSeries(apple),
      current: { start, volume: 300 },
      history: comparableStarts('US', start).map((start) => ({ start, volume: 100 })),
    },
  }).get(apple.id)!
  expect(opening.info.rvol).toBe(3)
  vi.setSystemTime(new Date(close.timestamp))
  const views = observe(book, close)
  const view = views.get(apple.id)!
  const summary = valuation(p, openPositions(p), [close], true).summary!
  expect(summary.holdings[0].value).toBe(1050)
  expect(view.info).toMatchObject({ marketStatus: 'Closed', priceQuality: 'Fresh' })
  expect.soft(reviewMarks(p, summary, views)?.issue).toBeUndefined()
  expect.soft(view.anchor.last).toMatchObject({ price: 105, time: close.timestamp })
  expect.soft(view.anchor.start.high).toBe(105)
  expect.soft(view.height).toBeCloseTo(opening.height * 1.05 ** 2)
  expect.soft(view.busy).toBeUndefined()
  expect.soft(view.activity).toBe(1)
  expect(view.info.rvol).toBeUndefined()
  expect(view.info.activity).toBeUndefined()
  expect(view.frozen).toBeUndefined()
  expect(observe(book, close).get(apple.id)!.anchor).toBe(view.anchor)
  expect(
    reviewMarks(p, summary, new Map([[apple.id, { ...view, frozen: '动画暂停' }]])),
  ).toBeUndefined()
})

it('休市期间保留上一笔可信价格，拒绝倒序、断线、未来时间、异常倍数及停牌更新', () => {
  const book = new GrowthBook(true)
  const p = portfolio()
  const first = observe(book, apple).get(apple.id)!
  vi.setSystemTime(new Date(close.timestamp))
  for (const row of [
    { ...close, timestamp: '2026-12-11T20:58:00Z' },
    { ...close, timestamp: '2026-12-11T22:00:00Z' },
    { ...close, marketStatus: 'Halted' as const },
    { ...close, marketStatus: 'Auction' as const },
    { ...close, marketStatus: 'Break' as const },
    close,
  ]) {
    const views = observe(book, row, row !== close)
    expect(views.get(row.id)!.anchor).toEqual(first.anchor)
    const summary = valuation(p, openPositions(p), [row], true).summary!
    expect(reviewMarks(p, summary, views)?.issue).toBeTruthy()
  }
  expect(observe(book, { ...close, splitFactor: 0 }).size).toBe(0)
  expect(
    valuation(p, openPositions(p), [{ ...close, splitFactor: 0 }], true).summary,
  ).toBeUndefined()
  expect(observe(book, { ...close, price: 0 }).get(apple.id)!.anchor).toEqual(first.anchor)
  expect(observe(book, close).get(apple.id)!.anchor.last.price).toBe(105)
})

it('首次断线不写入基准，收到可信收盘价后以该价起步，另一来源独立建基准', () => {
  const book = new GrowthBook(true)
  expect(observe(book, apple, false).get(apple.id)!.frozen).toBe('连接中断')
  vi.setSystemTime(new Date(close.timestamp))
  const trusted = observe(book, close).get(apple.id)!
  expect(trusted.anchor.start.price).toBe(105)
  expect(trusted.growthReturn).toBe(0)
  const local = { ...close, price: 90, source: '本机文件 · 本地' }
  expect(observe(book, local).get(apple.id)!.anchor.start.price).toBe(90)
  expect(observe(book, close).get(apple.id)!.anchor).toBe(trusted.anchor)
})

it('停牌时只保留此前已经接纳的原报价，同价乱序和首次停牌占位也要复核', () => {
  const p = portfolio()
  const book = new GrowthBook(true)
  const halted = { ...apple, marketStatus: 'Halted' as const }
  const check = (q: Quote) => {
    const views = observe(book, q)
    return reviewMarks(p, valuation(p, openPositions(p), [q], true).summary!, views)?.issue
  }
  expect(check(halted)).toContain('已停牌')
  expect(check(apple)).toBeUndefined()
  expect(check(halted)).toBeUndefined()
  expect(check({ ...apple, timestamp: '2026-12-11T20:59:00Z' })).toContain('报价待更新')
  expect(check({ ...apple, price: 105, marketStatus: 'Halted' })).toContain('已停牌')
})

it('A 股跨年缺少交易日历，时点报价仍可成长，持仓不跨日跳过拆股确认', () => {
  const book = new GrowthBook(true)
  const stock = quotes.find((q) => q.market === 'CN')!
  const step = (timestamp: string, price: number, confirm = false) => {
    vi.setSystemTime(new Date(timestamp))
    const row: Quote = { ...stock, mode: 'live', source: '时点测试', price, timestamp }
    const request = confirm ? { id: row.id, action: { ratio: 1 } } : undefined
    return book.update([row], {}, 0, request).views.get(row.id)!
  }
  const first = step('2027-12-31T02:01:00Z', 100)
  const unverified = step('2028-01-05T02:00:00Z', 100)
  expect(unverified.needsReview).toBe(true)
  expect(unverified.anchor).toBe(first.anchor)
  step('2028-01-05T02:00:00Z', 100, true)
  const next = step('2028-01-05T02:01:00Z', 105)
  expect(next.info).toMatchObject({ priceQuality: 'Fresh', marketStatus: 'Unknown' })
  expect(next.anchor.last.price).toBe(105)
  expect(next.height).toBeCloseTo(first.height * 1.05 ** 2)
  expect(next.busy).toBeUndefined()
})

it('跨日收盘仍须核对原始股价的拆股口径，再独立核对账本股数', () => {
  const book = new GrowthBook(true)
  const p = portfolio()
  observe(book, apple)
  const q = { ...close, timestamp: '2026-12-14T21:00:00.000Z', price: 52.5 }
  vi.setSystemTime(new Date(q.timestamp))
  const summary = valuation(p, openPositions(p), [q], true).summary!
  const before = observe(book, q)
  expect(before.get(q.id)!.needsReview).toBe(true)
  expect(reviewMarks(p, summary, before)?.issue).toContain('待核对拆股')
  const { views } = book.update([q], {}, 0, { id: q.id, action: { ratio: 2 } })
  expect(views.get(q.id)!.growthReturn).toBeCloseTo(0.05)
  expect(reviewMarks(p, summary, views)?.ratio).toBe(2)
  expect(openPositions(p)[0].quantity).toBe('10')
})
