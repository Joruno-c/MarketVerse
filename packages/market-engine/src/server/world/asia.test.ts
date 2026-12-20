import { it, describe, expect, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { beijingTushare, hongKongTushare, chinaCloseDay } from './asiaTushare'
import { mainlandAsset, parseMainland, cnInfo } from './mainland'
import { asiaSector, completeBeijing, eastAsiaQuote } from './asia'
import { eastPages } from './eastmoney'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const now = Date.parse('2026-12-13T19:00Z')
const at = Date.parse('2026-12-11T07:00Z')
const answer = (fields: string[], items: unknown[][]) =>
  Response.json({ code: 0, data: { fields, items } })
const listings = ['ts_code', 'symbol', 'name', 'industry', 'exchange', 'list_status', 'list_date']
const daily = ['ts_code', 'trade_date', 'close', 'pre_close', 'change', 'pct_chg']
const local = ['920000.BJ', '920000', '示例', '汽车', 'BSE', 'L', '20240614']
const close = ['920000.BJ', '20261211', 20, 19, 1, 5.2632]
const main = mainlandAsset('bj', '920000', '示例')!
describe('大陆市场证券身份和快照', () => {
  it('keeps boards independent from industry, validates stock, fund and migrated Beijing identities', async () => {
    expect(main).toMatchObject({
      board: '北交所',
      sector: '待分类',
      symbol: '920000.BJ',
      exchange: 'BSE',
    })
    expect(mainlandAsset('bj', '830001', '旧代码')).toBeUndefined()
    expect(mainlandAsset('bj', '158001', '待核实', true)).toBeUndefined()
    expect(mainlandAsset('sh', '159001', '跨市场', true)).toBeUndefined()
    expect(mainlandAsset('sz', '300001', '示例')?.board).toBe('创业板')
    expect(mainlandAsset('sh', '688001', '示例')?.board).toBe('科创板')
    expect(mainlandAsset('sh', '510001', '基金', true)?.kind).toBe('etf')
    expect(asiaSector('主板')).toBe('待分类')
    expect(asiaSector('家用电器')).toBe('可选消费')
    expect(asiaSector('电器仪表')).toBe('工业')
    expect(asiaSector('矿物制品')).toBe('原材料')
    expect(asiaSector('染料涂料')).toBe('原材料')
    expect(asiaSector('文教休闲')).toBe('可选消费')
    expect(asiaSector('元器件')).toBe('信息技术')
    const request = vi.fn<typeof fetch>(async () =>
      Response.json({
        stockList: [
          { code: '920000', category: 'A股', zwjc: '示例' },
          { code: '835001', category: 'A股', zwjc: '旧代码' },
          { code: '920002', category: 'A股', zwjc: '公司退' },
          { code: '920003', category: 'B股', zwjc: '错误板块' },
          { code: '920004', category: 'A股', zwjc: '冲突甲' },
          { code: '920004', category: 'A股', zwjc: '冲突乙' },
        ],
      }),
    )
    expect((await cnInfo({ request, now })).map((i) => i.symbol)).toEqual(['920000.BJ'])
  })
  it('uses the actual exchange timestamp and retains missing-price identities', () => {
    const data = {
      date: 20261211,
      time: 150000,
      list: [
        ['600011', '股票', 10, 9, 1, 11.11, 200],
        ['600022', '缺报', 0, 0, null, null, null],
      ],
    }
    const rows = parseMainland(data, 'sh', false, now)
    expect(rows[0].quote).toMatchObject({
      timestamp: new Date(at).toISOString(),
      volume: 200,
      price: 10,
    })
    expect(rows[1].quote).toBeUndefined()
    expect(() => parseMainland({ ...data, date: 20261215 }, 'sh', false, now)).toThrow()
    expect(() => parseMainland({ ...data, date: 20261131 }, 'sh', false, now)).toThrow()
  })
  it('rejects cross-day snapshots and never converts the rounded mainland lot field to shares', () => {
    const good = { f124: at / 1000, f297: 20261211, f5: 500, f2: 12 }
    expect(eastAsiaQuote(main, good, now)?.volume).toBeUndefined()
    expect(eastAsiaQuote(main, { ...good, f297: 20261210 }, now)).toBeUndefined()
    expect(eastAsiaQuote(main, { ...good, f2: -1 }, now)).toBeUndefined()
  })
  it('supplements only Beijing codes still missing quotes in groups of 100, never without permission', async () => {
    const records = new Map<string, WorldItem>()
    for (let n = 0; n < 102; n++) {
      const code = String(920000 + n)
      records.set(code, mainlandAsset('bj', code, '示例')!)
    }
    records.set('920101', {
      ...records.get('920101')!,
      quote: {
        id: records.get('920101')!.id,
        price: 2,
        source: '测试',
        mode: 'delayed',
        timestamp: new Date(at).toISOString(),
      },
    })
    const request = vi.fn<typeof fetch>(async (input) => {
      const codes = new URL(String(input)).searchParams.get('secids')!.split(',')
      return Response.json({
        rc: 0,
        data: {
          diff: codes.map((id) => ({
            f12: id.slice(2),
            f13: 0,
            f14: '示例',
            f2: 3,
            f124: at / 1000,
            f297: 20261211,
            f100: '半导体',
          })),
        },
      })
    })
    await expect(completeBeijing(records, { request, now }, () => now)).rejects.toThrow(
      'unconfigured',
    )
    expect(request).not.toHaveBeenCalled()
    expect(await completeBeijing(records, { request, now, eastmoney: true }, () => now)).toBe(102)
    expect(request).toHaveBeenCalledTimes(2)
    expect(records.get('920101')?.quote?.price).toBe(2)
    expect(records.get('920000')?.industry).toBe('半导体')
  })
  it('stops on an Eastmoney repeated page', async () => {
    const request = vi.fn<typeof fetch>(async () =>
      Response.json({ rc: 0, data: { total: 200, diff: [{ f12: '123', f13: 0 }] } }),
    )
    const cursor = eastPages('m:0', { now, request, eastmoney: true })
    expect((await cursor.next()).done).toBe(false)
    await expect(cursor.next()).rejects.toThrow()
  })
})

describe('Tushare 交易日和授权边界', () => {
  it('uses only closed, published A-share dates and refuses unknown calendars', () => {
    expect(chinaCloseDay(Date.parse('2026-12-11T07:50Z'))).toBe('20261210')
    expect(chinaCloseDay(Date.parse('2026-12-11T08:00Z'))).toBe('20261211')
    expect(chinaCloseDay(Date.parse('2026-10-03T08:00Z'))).toBe('20260930')
    expect(chinaCloseDay(Date.parse('2099-10-03'))).toBeUndefined()
  })
  it('uses exactly one Beijing listing query and one by-date query, rejecting mismatched symbols and inactive records', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        answer(listings, [
          local,
          ['920001.BJ', '920001', '隐藏', '汽车', 'BSE', 'D', '20200101'],
          ['920002.SH', '920002', '其他', '金融', 'SSE', 'L', '20200101'],
        ]),
      )
      .mockResolvedValueOnce(answer(daily, [close, ['920000.BJ', '20251211', 100, 90, 10, 11]]))
    const opts = { now, request, hk: 'private-token' }
    await expect(beijingTushare(opts, asiaSector)).rejects.toThrow('unconfigured')
    const result = await beijingTushare({ ...opts, tushareWorld: true }, asiaSector)
    expect(result.items.size).toBe(1)
    expect(result.items.get('920000')?.quote).toMatchObject({
      price: 20,
      timestamp: new Date(at).toISOString(),
      change: 5.2632,
    })
    expect(result.items.get('920000')?.quote?.volume).toBeUndefined()
    expect(request.mock.calls).toHaveLength(2)
    for (const [url, init] of request.mock.calls) {
      expect(String(url)).toBe('https://api.tushare.pro/')
      expect(init?.redirect).toBe('error')
      expect(init?.method).toBe('POST')
    }
    expect(JSON.parse(String(request.mock.calls[1][1]?.body)).params).toEqual({
      trade_date: '20261211',
    })
  })
  it('retains Beijing identities without quotes on daily service failure or duplicate prices', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer(listings, [local]))
      .mockRejectedValueOnce(new Error('provider response'))
      .mockResolvedValueOnce(answer(listings, [local]))
      .mockResolvedValueOnce(answer(daily, [close, close]))
    for (let i = 0; i < 2; i++) {
      const response = await beijingTushare(
        { now, request, hk: 'token', tushareWorld: true },
        asiaSector,
      )
      expect(response.partial).toBe(true)
      expect(response.items.get('920000')?.quote).toBeUndefined()
    }
  })
  it('keeps Hong Kong consent independent and matches HKD stocks only, including share-unit volume', async () => {
    const stock: WorldItem = {
      ...main,
      market: 'HK',
      currency: 'HKD',
      exchange: 'HKEX',
      id: 'HKEX:stock:0123.HK:HKD',
      ref: '00123',
      symbol: '0123.HK',
    }
    const items = new Map([
      ['00123', stock],
      ['00124', { ...stock, ref: '00124', currency: 'USD' as const }],
    ])
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(
      answer(
        [...daily, 'vol'],
        [
          ['00123.HK', '20261211', 12, 10, 2, 20, 1050],
          ['00124.HK', '20261211', 20, 18, 2, 11.11, 50],
        ],
      ),
    )
    const options = { now, request, hk: 'token', tushareWorld: true }
    await expect(hongKongTushare(items, options)).rejects.toThrow('unconfigured')
    const output = await hongKongTushare(items, { ...options, tushareHKWorld: true })
    expect(output.priced).toBe(1)
    expect(items.get('00123')?.quote?.volume).toBe(1050)
    expect(items.get('00124')?.quote).toBeUndefined()
    expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toMatchObject({
      api_name: 'hk_daily',
      params: { trade_date: '20261211' },
    })
  })
})
