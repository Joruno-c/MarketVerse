import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { comparableStarts, fx, minuteSeries, quotes } from '@marketverse/market-engine'
import { summarize } from '@marketverse/portfolio-engine'
import type { Quote } from '@marketverse/shared'
import { GrowthBook, GrowthContext } from '../growth/store'
import { newCity, transaction } from './model'
import { PositionView } from './PositionView'

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

const apple = quotes.find((q) => q.symbol === 'AAPL')!
const mark: Quote = {
  ...apple,
  source: 'Finnhub',
  mode: 'live',
  timestamp: '2026-12-14T15:01:00.000Z',
  price: 110,
}
const start = Date.parse(mark.timestamp) - 60_000
const observed: Quote = {
  ...mark,
  minutes: {
    ...minuteSeries(mark),
    current: { start, volume: 300 },
    history: comparableStarts('US', start)
      .slice(0, 5)
      .map((start) => ({ start, volume: 100 })),
  },
}

beforeAll(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse(mark.timestamp))
})
afterAll(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function render(q: Quote, stored: Quote[] = [observed]) {
  const book = new GrowthBook(true)
  book.update([{ ...mark, price: 100, timestamp: new Date(start).toISOString() }], {}, 0)
  const { views } = book.update(stored, {}, 1000)
  const p = newCity('测试城', '0')
  p.transactions.push(transaction('set', '100', q, '10'))
  const h = summarize(p, [q], fx).holdings[0]
  return renderToStaticMarkup(
    createElement(
      GrowthContext.Provider,
      { value: views },
      createElement(PositionView, {
        h,
        rate: 1,
        stress: false,
        onSplit: () => {},
        onDividend: () => {},
      }),
    ),
  )
}

it('持仓与市场使用同一笔报价时，显示匹配的成长、装饰、分钟相对量和质量', () => {
  const html = render({ ...mark, timestamp: '2026-12-14T15:01:00Z' })
  expect(html).toContain('相对成长基准 10.00%')
  expect(html).toContain('装饰 ')
  expect(html).toContain('分钟相对量 3.00 倍 · 5 个样本')
  expect(html).toContain('查看行情来源与数据质量')
  expect(html).toContain('data-testid="insights"')
})

it('本机文件报价保留自身的市值和损益，不借用旧 Finnhub 观察', () => {
  const html = render({ ...mark, source: '本机文件 · 示例', price: 90 })
  expect(html).toContain('现价 90 USD')
  expect(html).toContain('10 × 90 × 1 = $900.00')
  expect(html).toContain('−$100.00')
  expect(html).toContain('本机文件 · 示例')
  expect(html).not.toMatch(/Finnhub|10\.00%|3\.00 倍/)
  expect(html).toContain('该来源暂不提供此指标')
})

it.each([
  { source: '其他来源' },
  { timestamp: '2026-12-14T15:01:01Z' },
  { price: 109 },
  { splitFactor: 2 },
])('仅有一项报价字段不符也不显示其他观察的指标 %o', (patch) => {
  const html = render({ ...mark, ...patch })
  expect(html).not.toMatch(
    /相对成长基准|装饰 \d 档|3\.00 倍|查看行情来源与数据质量|data-testid="insights"/,
  )
  if (!('source' in patch)) expect(html).toContain('当前报价与指标记录不一致')
})

it('没有成长视图时保留持仓并提示指标缺失', () => {
  const html = render(mark, [])
  expect(html).toContain('10 × 110 × 1 = $1,100.00')
  expect(html).toContain('该来源暂不提供此指标')
})

it('模拟拆股的副本解释单价调整并隐藏原始模拟行情指标', () => {
  const html = render({ ...apple, source: '本地拆股演示', price: apple.price / 2 }, [apple])
  expect(html).toContain('本城已按模拟拆股调整单价')
  expect(html).not.toMatch(/相对成长基准|查看行情来源与数据质量|data-testid="insights"/)
})
