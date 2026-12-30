import { describe, expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import type { Quote, WorldItem } from '@marketverse/shared'
import { catalogue, mergeStocks } from './world/stockBook'
import { filterWatch, watchRows, watchTarget, watchTiming } from './watchEntries'

const id = 'NASDAQ:stock:EXA:USD'
const hk = 'HKEX:stock:0234.HK:HKD'
const t = '2026-12-18T00:00:00.000Z'
const q: Quote = {
  ...quotes[0],
  ...watchTarget(id)!,
  name: '测试一',
  mode: 'delayed',
  source: 'AShareAPI · 交易日日线（仅日期）',
  timestamp: t,
  price: 17.3,
}
describe('跨市场自选', () => {
  it('保留交易所、股类和币种，不能仅按代码猜', () => {
    const expected = [
      [id, 'US', 'EXA'],
      ['NYSE:stock:BRK.B:USD', 'US', 'BRK.B'],
      ['NYSE:stock:TEST_A:USD', 'US', 'TEST$A'],
      [hk, 'HK', '0234.HK'],
      ['HKEX:stock:80700.HK:CNY', 'HK', '80700.HK'],
      ['SZSE:stock:000001.SZ:CNY', 'CN', '000001.SZ'],
      ['SSE:stock:600000.SH:CNY', 'CN', '600000.SH'],
      ['BSE:stock:920001.BJ:CNY', 'CN', '920001.BJ'],
    ]
    for (const [key, market, symbol] of expected)
      expect(watchTarget(key)).toMatchObject({ market, symbol, id: key })
    for (const key of [
      id + ':',
      id + '\n',
      '',
      hk.replace('0234', '234'),
      hk.replace('HKEX', 'NYSE'),
      id.replace('stock', 'etf'),
      'SSE:stock:000001.SZ:CNY',
      'NASDAQ:stock:QQQ:HKD',
      'NYSE:stock:TEST$A:USD',
      'NYSE:stock:../:USD',
      '__proto__',
      'NASDAQ:stock:ＡＡ:USD',
      'HKEX:stock:0009.HK:EUR',
      'NASDAQ:stock:' + 'Q'.repeat(48) + ':USD',
    ])
      expect(watchTarget(key)).toBeUndefined()
  })
  it('不从模拟价格、错误的挂牌、其它模式、已失效的自选记录借价', () => {
    const demo = quotes.find((item) => item.symbol === 'AAPL')!
    const invalid = [
      { ...q, symbol: 'EXB' },
      { ...q, exchange: 'NYSE' },
      { ...q, mode: 'demo' as const },
      { ...q, price: NaN },
      { ...q, price: 0 },
      { ...q, currency: 'CNY' as const },
    ]
    for (const issue of invalid) {
      const result = watchRows([id, hk, id, demo.id, 'unknown'], [issue, demo], true)
      expect(result.priced).toBe(0)
      expect(result.rows).toHaveLength(3)
      expect(result.other).toBe(1)
      expect(result.rows.every((r) => !r.q)).toBe(true)
      expect(result.rows[0].item).not.toHaveProperty('price')
      expect(result.rows[2].item).not.toHaveProperty('price')
      expect(result.rows[0].search).toEqual({ market: 'US', symbol: 'EXA', id })
    }
    expect(watchRows([id], [q], false).priced).toBe(0)
    const known = watchRows([id, hk], [q], true)
    expect(known.priced).toBe(1)
    expect(known.rows[0].q).toBe(q)
    expect(known.rows[0].search).toBeUndefined()
    expect(filterWatch(known.rows, ' Ｅｘａ ', 'all')).toEqual([known.rows[0]])
    expect(filterWatch(known.rows, '测试', 'US')).toEqual([known.rows[0]])
    expect(filterWatch(known.rows, '234', 'HK')).toEqual([known.rows[1]])
    expect(filterWatch(known.rows, 'NASDAQ', 'HK')).toEqual([])
  })
  it('缺价原因沿用当前挂牌目录，离开该市场后不推测缺价原因', () => {
    const item: WorldItem = {
      ...watchTarget(hk)!,
      ref: '00234',
      name: '示例科技',
      sector: '信息技术',
      category: '股票',
      hkIndication: { source: 'AlphaDojo', basis: 'noVolume', price: 19.35, date: '2026-12-18' },
    }
    const book = mergeStocks(catalogue('HK', [item]))
    const row = watchRows([hk], [], true, book).rows[0]
    expect(row.item.name).toBe(item.name)
    expect(row.q).toBeUndefined()
    expect(row.gap).toBe('当日无成交')
    expect(watchRows([hk], [], true).rows[0].gap).toBeUndefined()
  })
  it('交易日只显示日期，盘中参考不能当实时成交，时点价保留年份和 UTC', () => {
    expect(watchTiming(q)).toEqual({ label: '交易日参考', time: '2026-12-18' })
    expect(watchTiming({ ...q, source: 'AShareAPI · 盘中日线（仅日期）' })).toEqual({
      label: '盘中参考',
      time: '2026-12-18',
    })
    expect(watchTiming({ ...q, source: 'Tushare · 港股日终' })).toEqual({
      label: '日终',
      time: '2026-12-18',
    })
    expect(watchTiming({ ...q, source: 'EODHD · 延迟' })).toEqual({
      label: '延迟',
      time: '2026-12-18 00:00:00 UTC',
    })
    expect(watchTiming({ ...q, source: 'Finnhub', mode: 'live' })).toEqual({
      label: '实时',
      time: '2026-12-18 00:00:00 UTC',
    })
    expect(watchTiming({ ...q, mode: 'demo' }).label).toBe('模拟')
  })
})
