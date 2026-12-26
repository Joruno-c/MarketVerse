import { appendSplit } from '@marketverse/portfolio-engine'
import { expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import type { FxSnapshot, Quote } from '@marketverse/shared'
import { newCity, transaction, designCity, example } from './model'
import { openPositions, valuation } from './valuation'

const live = (symbol: string, price: number): Quote => ({
  ...quotes.find((q) => q.symbol === symbol)!,
  price,
  mode: 'live',
  source: '测试行情',
  change: NaN,
  rvol: NaN,
})
const btc = live('BTC', 100)
const hongKong = live('0700.HK', 90)
const rates: FxSnapshot = {
  source: '测试汇率',
  asOf: '2026-01-01',
  rates: { USD: 1, HKD: 0.125, CNY: 0.15 },
}

it('美元持仓可独立估值，冲击只作用于报价，缺失的交易指标不影响建筑', () => {
  const p = newCity('美元', '100')
  p.transactions.push(transaction('set', '80', btc, '1.25'))
  const before = JSON.stringify(p)
  const result = valuation(p, openPositions(p), [btc], true, undefined, 20)
  expect(result.summary).toMatchObject({ total: 225, profit: 25, cash: 100 })
  expect(result.projected).toMatchObject({ total: 250, profit: 50, cash: 100 })
  expect(designCity(p, result.summary!, false)[0]).toMatchObject({
    activity: 1,
    change: 0,
    changeMissing: true,
  })
  expect(JSON.stringify(p)).toBe(before)
})

it('真实模式不使用演示行情或缺失的价格，不输出部分总额', () => {
  const p = example(quotes)
  const positions = openPositions(p)
  for (const data of [[], quotes, [live('BTC', NaN)], [live('BTC', 0)], [{ ...btc, source: '' }]]) {
    const empty = valuation(p, positions, data, true, rates)
    expect(empty.choices).toHaveLength(0)
    expect(empty.rows).toHaveLength(7)
    expect(empty.summary).toBeUndefined()
    expect(empty.projected).toBeUndefined()
  }
  const partial = valuation(p, positions, [btc], true)
  expect(partial.choices).toEqual([btc])
  expect(partial.summary).toBeUndefined()
  expect(valuation(p, positions, quotes, false).summary?.holdings).toHaveLength(7)
})

it('非美元资产需有效汇率，保留原交易汇率与延时标记', () => {
  const p = newCity('港股', '0')
  p.transactions.push(transaction('set', '80', hongKong, '2', '0.12'))
  const positions = openPositions(p)
  const failed = valuation(p, positions, [hongKong], true)
  expect(failed.rows[0].status).toBe('缺少汇率')
  expect(failed.summary).toBeUndefined()
  expect(failed.choices).toHaveLength(0)
  const result = valuation(p, positions, [{ ...hongKong, mode: 'delayed' }], true, rates)
  expect(result.summary).toMatchObject({ total: 22.5, profit: 3.3, fx: 0.8 })
  expect(result.label).toContain('延时')
  expect(result.label).toContain(rates.asOf)
  expect(p.transactions[0].fxRate).toBe('0.12')
})

it('完全清仓的历史记录无需现价或现汇，保留已实现损益', () => {
  const p = newCity('清仓', '0')
  p.transactions.push(transaction('set', '80', hongKong, '1.5', '0.12'))
  p.transactions.push(transaction('sell', '90', hongKong, '1.5', '0.13'))
  const positions = openPositions(p)
  expect(positions).toEqual([])
  const result = valuation(p, positions, [], true)
  expect(result.summary).toMatchObject({
    holdings: [],
    total: 17.55,
    profit: 3.15,
    realized: 1.95,
    fx: 1.2,
  })
  expect(p.transactions).toHaveLength(2)
})

it('拆股后拒绝同日日线，允许精确的同日后续行情和晚一交易日的日线', () => {
  const q = {
    ...live('NVDA', 50),
    source: 'AlphaDojo · 交易日参考价',
    timestamp: '2026-12-11T00:00:00Z',
  }
  const base = newCity('拆股', '0')
  base.transactions.push({
    ...transaction('set', '100', q, '1'),
    timestamp: '2026-12-01T15:00:00Z',
  })
  const run = (time: string, mark = q) => {
    const p = appendSplit(base, q, time, {
      mode: 'market',
      factor: '2',
      quantityAdjusted: false,
      id: 'example',
    })
    return valuation(p, openPositions(p), [mark], true)
  }
  const same = run('2026-12-11T14:30:00Z')
  expect(same.summary).toBeUndefined()
  expect(same.choices).toHaveLength(0)
  expect(same.rows[0].status).toBe('等待拆股后报价')
  expect(run('2026-12-11T02:00:00Z').summary?.total).toBe(100)
  expect(
    run('2026-12-11T14:30:00Z', { ...q, source: '带时刻', timestamp: '2026-12-11T14:30:01Z' })
      .summary?.total,
  ).toBe(100)
})
it('真实单楼市值排除错币种、错柜台和模拟价格，恢复后按该挂牌汇率计算', () => {
  const p = newCity('港股', '0')
  p.transactions.push(transaction('set', '80', hongKong, '2', '0.12'))
  const value = (q: Quote) => valuation(p, openPositions(p), [q], true, rates).summary
  for (const q of [
    { ...hongKong, currency: 'USD' as const },
    { ...hongKong, exchange: 'NYSE' },
    { ...hongKong, mode: 'demo' as const },
  ])
    expect(value(q)).toBeUndefined()
  expect(value(hongKong)?.total).toBe(22.5)
})
