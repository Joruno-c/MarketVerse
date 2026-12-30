import { test, expect } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import { matchTopic } from './dottieGuide'
import { offerDraft, sameView } from './guideDraft'
import type { ChartFocus } from './dottieMarket'

const q = quotes.find((item) => item.symbol === 'NVDA')!
const visit = { q, real: false, frozen: false, empire: false, analysis: {} }
const chart: ChartFocus = {
  id: q.id,
  source: q.source,
  mode: q.mode,
  splitFactor: q.splitFactor,
  period: 'intraday',
  cursor: 4,
  cache: Symbol(),
}
const ask = (text: string, view: Parameters<typeof offerDraft>[2] = visit) =>
  offerDraft(text, matchTopic(text), view, quotes)

test('只在当前证券明确且用户提出行情问题时给出核对入口', () => {
  for (const text of [
    '这只股票比上一期涨了多少？',
    '图上最后一根日 K 成交量多少',
    'NVDA 的收盘价相对前一根涨了多少',
    '这根 K 线和上一根放量方向一致吗',
    '图上最后一个收盘价有变化吗？',
  ]) {
    expect(ask(text), text).toMatchObject({ question: text, period: 'day' })
  }
  const sample = '末点相对首个观测点、前一个观测点各涨跌多少？'
  const session = { ...visit, analysis: { chart } }
  expect(ask(sample, session)).toMatchObject({ question: sample, period: 'intraday' })
  expect(ask('分时最后两分钟成交量变化多少', session)?.period).toBe('intraday')
  expect(ask('最后两根日线成交量变化多少', session)).toBeUndefined()
  expect(ask('这只股票的周 K 变化多少？')).toBeUndefined()
  expect(ask('这只股票的月 K 和日 K 分别涨了多少？')).toBeUndefined()
})
test('对其他证券、指路、交易、敏感内容或组合不预填当前股票', () => {
  for (const text of [
    '怎么在手机上查这只的涨跌？',
    '查港股腾讯和阿里',
    '怎么看这只股票的涨幅',
    '请核对 AAPL 最后两个收盘价',
    '当前腾讯控股的涨幅多少',
    '当前工商银行的价格多少',
    '分析这只股票和苹果的不同',
    '图上成交量在哪里调整',
    '这只股票推荐买几股',
    '当前持仓数量变化多少',
    '这只的收盘价为什么涨了',
    '当前现金有多少',
    '请分析这只股票，邮箱 a@example.invalid',
    '分析这只股票 https://example.invalid',
    '分析这只股票，电话 18800000000',
    '当前余额减少多少',
    '预测这只明天涨多少',
    '分析这只股票\u200d',
    '现在能不能买这只股票',
    '这只股票的建筑怎么放大',
  ])
    expect(ask(text), text).toBeUndefined()
  const question = '这只股票比上一期涨了多少'
  for (const update of [
    { q: undefined },
    { frozen: true },
    { real: true },
    { empire: true },
    { error: '暂停' },
    { q: { ...q, currency: 'HKD' as const } },
    { analysis: { chart: { ...chart, source: 'unverified' } } },
  ])
    expect(ask(question, { ...visit, ...update })).toBeUndefined()
})
test('提问内容只在当前证券、行情源与图表范围内暂存，不锁定价格或借用其他游标', () => {
  const view = { ...visit, analysis: { chart } }
  const question = '这只股票比上一期涨了多少'
  const draft = ask(question, view)!
  expect(sameView(draft, view)).toBe(true)
  expect(sameView(draft, { ...view, q: { ...q, price: q.price + 1 } })).toBe(true)
  expect(Object.keys(draft).sort()).toEqual(['history', 'period', 'question', 'scope'])
  expect(draft.scope).not.toContain(q.timestamp)
  for (const patch of [
    { period: 'day' as const },
    { cache: Symbol() },
    { cursor: 1 },
    { source: 'changed' },
    { splitFactor: 7 },
  ])
    expect(sameView(draft, { ...view, analysis: { chart: { ...chart, ...patch } } })).toBe(false)
  for (const patch of [
    { q: quotes.find((item) => item.symbol === 'AAPL') },
    { real: true },
    { frozen: true },
    { q: { ...q, source: 'updated' } },
  ])
    expect(sameView(draft, { ...view, ...patch })).toBe(false)
})
