import { describe, expect, it, vi } from 'vitest'
import { datedBulletin, issuerBusiness, type WorldItem } from '@marketverse/shared'
import { extendedFields, mainlandAsset, parseMainland, shenzhenShanghai } from './mainland'
import { attachCNReferences } from './referenceListings'

const now = Date.parse('2026-12-14T09:48:45+08:00')
const fund = [
  '511001',
  '样本ETF',
  0,
  1,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  'EU',
  'EBS',
  '样本基金ETF',
  20250911,
  'P011    ',
]
const batch = (...list: unknown[][]) => ({
  list,
  begin: 0,
  end: list.length,
  total: list.length,
  date: 20261214,
  time: 94845,
})
const patch = (row: unknown[], change: Record<number, unknown>) => Object.assign([...row], change)
const stock = patch(fund, {
  0: '603001',
  1: '样本股份',
  11: 'ES',
  12: 'ASH',
  13: '样本股份',
  15: 'P010    ',
})
const sz = patch(fund, { 0: '159001', 12: '16', 15: 'H0     ' })
const generic = '当前批次没有有效价格'

describe('沪深缺价说明', () => {
  it('uses one existing request and only describes the observed exchange batch', async () => {
    const request = vi.fn<typeof fetch>(async () => Response.json(batch(fund)))
    const [item] = await shenzhenShanghai('sh', true, { now, request })
    expect(request).toHaveBeenCalledOnce()
    const url = new URL(String(request.mock.calls[0][0]))
    expect(url.pathname).toBe('/v1/sh1/list/exchange/fund')
    expect(url.searchParams.get('select')).toBe(extendedFields)
    expect(item.note).toBe('北京时间 2026-12-14 09:48:45，交易所快照显示停牌标志，本批次无成交价。')
    expect(item.quote).toBeUndefined()
    expect(item.cnPrevious).toBeUndefined()
    expect(item.note).not.toContain('复牌')
  })
  it('requires exact product and phase bits for each market and keeps B share units', () => {
    const lof = patch(sz, { 0: '161001', 12: '23', 15: 'T0     ' })
    const [etf, second] = parseMainland(batch(sz, lof), 'sz', true, now)
    expect(etf.note).toContain('停牌标志')
    expect(second.category).toBe('LOF')
    expect(second.note).toContain('连续交易阶段')
    expect(second.note).not.toContain('停牌')
    const b = patch(stock, { 0: '900901', 1: '示例B股', 12: 'BSH', 13: '示例B股', 15: 'T111    ' })
    const [equity, bShare] = parseMainland(batch(stock, b), 'sh', false, now)
    expect(equity.note).toContain('停牌标志')
    expect(bShare.note).toContain('成交量和成交额均为零')
    expect(bShare.currency).toBe('USD')
    expect(bShare.quote).toBeUndefined()
    const halted = patch(stock, { 0: '300009', 12: '3', 15: 'T1     ' })
    expect(parseMainland(batch(halted), 'sz', false, now)[0].note).toContain('停牌标志')
    expect(parseMainland(batch(patch(halted, { 12: '1' })), 'sz', false, now)[0].note).toBe(generic)
    expect(parseMainland(batch(patch(halted, { 11: 'EU' })), 'sz', false, now)[0].note).toBe(
      generic,
    )
    const nav = patch(sz, { 0: '161002', 12: '26' })
    expect(parseMainland(batch(nav), 'sz', true, now)[0].note).toContain('仅申赎')
  })
  it('does not attach prices from another feed to an unpriced exchange row', () => {
    const item = parseMainland(batch(stock), 'sh', false, now)[0]
    const items = new Map([['603001', item]])
    const { count } = attachCNReferences(
      items,
      new Map([
        [
          '603001.SS',
          {
            symbol: '603001.SS',
            name: item.name,
            kind: 'stock',
            exchange: 'SH',
            venue: 'Shanghai',
            currency: 'CNY',
            date: '2026-12-11',
            price: 1,
          },
        ],
      ]),
      now,
    )
    expect(count).toBe(0)
    expect(items.get('603001')?.quote).toBeUndefined()
    expect(items.get('603001')?.note).toBe(item.note)
  })
  it('leaves the original generic note on incomplete, stale, out-of-session or ambiguous rows', () => {
    const data = batch(fund)
    for (const v of [
      { ...data, total: 2 },
      { ...data, begin: 1 },
      { ...data, end: 0 },
      batch(fund, fund),
      batch(fund, patch(fund, { 0: '511001 ' })),
      batch(fund, patch(fund, { 0: '511002' }).slice(0, 14)),
      { ...data, time: 94846 },
      { ...data, time: 94345 },
      { ...data, time: 90600 },
    ])
      expect(parseMainland(v, 'sh', true, now)[0].note).toBe(generic)
    for (const [date, time, ms] of [
      [20261214, 90400, Date.parse('2026-12-14T09:04:00+08:00')],
      [20261214, 91500, Date.parse('2026-12-14T09:15:00+08:00')],
      [20261214, 120000, Date.parse('2026-12-14T12:00:00+08:00')],
      [20261214, 145700, Date.parse('2026-12-14T14:57:00+08:00')],
      [20261213, 94845, now - 86400000],
    ])
      expect(parseMainland({ ...data, date, time }, 'sh', true, ms)[0].note).toBe(generic)
    for (const change of [
      { 3: 0 },
      { 3: 1e9 },
      { 3: NaN },
      { 13: '' },
      { 13: '基金<示例>' },
      { 14: 20261215 },
      { 14: 20260230 },
      { 15: 'P010' },
      { 15: 'H0     ' },
      { 15: 'E111    ' },
      { 15: 'S 10    ' },
      ...[2, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ [i]: null })),
      ...[4, 5, 6, 7, 8, 9, 10].map((i) => ({ [i]: 1 })),
    ])
      expect(parseMainland(batch(patch(fund, change)), 'sh', true, now)[0].note).toBe(generic)
    expect(parseMainland(batch(fund.slice(0, 14)), 'sh', true, now)[0].note).toBe(generic)
  })
  it('requires both the batch and receipt to be inside the same continuous session', () => {
    const note = (time: number, received: string) =>
      parseMainland(
        { ...batch(stock), time },
        'sh',
        false,
        Date.parse('2026-12-14T' + received + '+08:00'),
      )[0].note
    expect(note(92959, '09:30:00')).toBe(generic)
    expect(note(93000, '09:34:59.999')).toContain('09:30:00')
    expect(note(93000, '09:35:00')).toBe(generic)
    expect(note(112959, '11:30:00')).toBe(generic)
    expect(note(125959, '13:00:00')).toBe(generic)
    expect(note(130000, '13:00:00')).toContain('13:00:00')
    expect(note(145659, '14:57:00')).toBe(generic)
    for (const [date, ms] of [
      [20261001, Date.parse('2026-10-01T01:48:45Z')], // holiday
      [20261211, now], // previous session
      [20990105, Date.parse('2099-01-05T01:48:45Z')], // unknown calendar
    ]) {
      expect(parseMainland({ ...batch(stock), date }, 'sh', false, ms)[0].note).toBe(generic)
    }
  })
  it('never joins phases across pages or uses the wrong venue for a B share', async () => {
    const b = patch(stock, { 0: '200001', 1: '示例B', 12: '4', 13: '示例B', 15: 'T0     ' })
    const [valid] = parseMainland(batch(b), 'sz', false, now)
    expect(valid).toMatchObject({ currency: 'HKD', symbol: '200001.SZ' })
    expect(valid.note).toContain('连续交易阶段')
    expect(parseMainland(batch(b), 'sh', false, now)).toEqual([])
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ ...batch(sz), total: 2 }))
      .mockResolvedValueOnce(
        Response.json({ ...batch(patch(sz, { 0: '159002' })), begin: 1, end: 2, total: 2 }),
      )
    const items = await shenzhenShanghai('sz', true, { request, now })
    expect(request).toHaveBeenCalledTimes(2)
    expect(items.map((item) => item.note)).toEqual([generic, generic])
  })
  it('收市后区分沪市停牌沿用昨收、深市停牌无价格和无成交量，旧资料不作本期报价', () => {
    const at = Date.parse('2026-12-20T04:00:00Z')
    const suspended = patch(stock, { 2: 1, 3: 1 })
    const inactive = patch(stock, { 0: '301001', 12: '3', 15: 'E1     ' })
    const idle = patch(suspended, { 0: '603002', 15: 'E110    ' })
    const closed = (...rows: unknown[][]) => ({ ...batch(...rows), date: 20261218, time: 162906 })
    const [halt, noTrade] = parseMainland(closed(suspended, idle), 'sh', false, at)
    const [szHalt] = parseMainland(closed(inactive), 'sz', false, at)
    for (const item of [halt, szHalt, noTrade]) expect(item.quote).toBeUndefined()
    expect(halt.note).toContain('停牌标志')
    expect(szHalt.note).toContain('2026-12-18')
    expect(szHalt.note).toContain('停牌标志')
    expect(noTrade.note).toContain('成交量和成交额均为零')
    expect(parseMainland(closed(suspended, suspended), 'sh', false, at)[0].note).not.toContain(
      '停牌',
    )
    const valid = patch(idle, { 6: 100, 7: 100, 8: 1, 9: 1, 10: 1 })
    expect(parseMainland(closed(valid), 'sh', false, at)[0].quote?.price).toBe(1)
    expect(
      parseMainland({ ...closed(valid), date: 20261217 }, 'sh', false, at)[0].quote,
    ).toBeUndefined()
  })
  it('retains the exact former quote, alias and classification when a price is present', () => {
    const traded = patch(fund, { 2: 1, 6: 1200, 7: 1200, 8: 1, 9: 1, 10: 1, 15: 'T111    ' })
    const [fresh] = parseMainland(batch(traded), 'sh', true, now)
    const [old] = parseMainland(batch(traded.slice(0, 14)), 'sh', true, now)
    expect(fresh).toEqual(old)
    expect(fresh.note).toBeUndefined()
  })
})

describe('发行人披露身份与有效期', () => {
  const bond: WorldItem = {
    id: 'SZSE:security:123267.SZ:CNY',
    name: '珂玛转债',
    symbol: '123267.SZ',
    market: 'CN',
    exchange: 'SZSE',
    currency: 'CNY',
    category: '可转债',
    kind: 'security',
    sector: '可转债',
  }
  it('only shows the two one-day disclosures on the stated Beijing date', () => {
    for (const item of [
      mainlandAsset('sh', '688130', '晶华微')!,
      mainlandAsset('sz', '002305', '*ST南置')!,
    ]) {
      const intro = Date.parse('2026-12-13T16:00Z')
      expect(datedBulletin(item, intro - 1)).toBeUndefined()
      expect(datedBulletin(item, intro)?.description).toContain('12 月 14 日停牌一天')
      expect(datedBulletin(item, intro + 86400000 - 1)?.published).toBe('2026-12-12')
      expect(datedBulletin(item, intro + 86400000)).toBeUndefined()
    }
  })
  it('keeps separate instruments even when two are named in the same announcement', () => {
    const stock = mainlandAsset('sz', '301611', '珂玛科技')!
    const target = mainlandAsset('sh', '603213', '镇洋发展')!
    expect(datedBulletin(target, now)?.description).toContain('12 月 3 日')
    expect(datedBulletin(bond, now)?.description).toContain('珂玛转债')
    expect(datedBulletin(stock, now)?.href).toBe(datedBulletin(bond, now)?.href)
    expect(issuerBusiness(bond)).toBeUndefined()
    for (const item of [
      stock,
      target,
      bond,
      mainlandAsset('sh', '688130', '晶华微')!,
      mainlandAsset('sz', '002305', '*ST南置')!,
    ]) {
      expect(datedBulletin(item, now)?.href).toMatch(
        /^https:\/\/static\.cninfo\.com\.cn\/finalpage\/2026-12-\d\d\/\d+\.PDF#page=1$/,
      )
      for (const mutation of [
        { name: item.name + '新' },
        { id: item.id + 'x' },
        { market: 'HK' },
        { currency: 'HKD' },
        { symbol: stock.symbol + 'X' },
        { exchange: 'BSE' },
        { category: 'ETF' },
        { kind: 'etf' },
        {
          quote: {
            id: item.id,
            price: 1,
            mode: 'delayed',
            timestamp: new Date(now).toISOString(),
            source: '模拟',
          },
        },
      ] as Partial<WorldItem>[])
        expect(datedBulletin({ ...item, ...mutation }, now)).toBeUndefined()
      expect(datedBulletin(item, now + 30 * 86400000)).toBeUndefined()
    }
  })
})
