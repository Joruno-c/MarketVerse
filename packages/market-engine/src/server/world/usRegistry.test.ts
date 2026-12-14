import { describe, expect, it, vi } from 'vitest'
import {
  activeReviewRecords,
  activeUSIssuers,
  annualFunds,
  nameChanges,
  registeredFunds,
  registeredIssuers,
  usRegistry,
  withinFundReports,
} from './usRegistry'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
const now = Date.parse('2026-12-13T12:00:00Z')
const fields = ['cik', 'name', 'ticker', 'exchange']
const issuer = [23, 'Examples & Partners, Inc.', 'XYZ', 'Nasdaq']
const company = (...data: unknown[]) => JSON.stringify({ fields, data })
const current = [23, 'S000000345', 'C000000013', 'FUND']
const funds = (...data: unknown[]) =>
  JSON.stringify({ fields: ['cik', 'seriesId', 'classId', 'symbol'], data })
const header =
  'Reporting File Number,CIK Number,Entity Name,Entity Org Type,Series ID,Series Name,Class ID,Class Name,Class Ticker,Address_1,Address_2,City,State,Zip Code'
const line = (name: string, title = name) =>
  '811-1256,0000000023,"Example, LLC",30,S000000345,' +
  name +
  ',C000000013,' +
  title +
  ',FUND,"discarded, value",,,,'
const csv = (...rows: string[]) => [header, ...rows].join('\r\n')
const before = 'Example Select ETF',
  after = 'Example Value ETF'
const older = csv(line(before)),
  newer = csv(line(after))

describe('SEC 全量登记身份', () => {
  it('交易所名、代码和 CIK 要完整，重复行甚至互相冲突的非法行均否决', () => {
    expect(registeredIssuers(company(issuer)).get('XYZ')).toEqual({
      cik: 23,
      exchange: 'NASDAQ',
      name: 'Examples & Partners, Inc.',
    })
    for (const other of [
      issuer,
      [24, 'Other', 'XYZ', 'NYSE'],
      [23, 'Other', ' xyz ', 'Nasdaq'],
      [0, 'Test', 'XYZ', 'Nasdaq'],
    ])
      expect(registeredIssuers(company(issuer, other)).size).toBe(0)
    expect(
      registeredIssuers(company([23, 'Test', 'XYZ', 'OTC'], [0, 'Test', 'TEST', 'NYSE'])).size,
    ).toBe(0)
    expect(() => registeredIssuers(company(issuer).replace('"name"', '"alias"'))).toThrow()
    expect(() => registeredIssuers(company(issuer.slice(1)))).toThrow()
  })
  it('两个年度及当前登记必须连续，按四个标识复核，不保留地址', () => {
    const ids = registeredFunds(funds(current))
    const a = annualFunds(older),
      b = annualFunds(newer)
    expect(nameChanges(ids, a, b).get('FUND')).toEqual({ before, after })
    expect(JSON.stringify([...a])).not.toContain('discarded')
    for (const bad of [
      newer.replace('0000000023', '0000000024'),
      newer.replace('S000000345', 'S000000346'),
      newer.replace('C000000013', 'C000000022'),
      newer.replace('FUND', 'OTHER'),
      newer.replace('Example, LLC', 'Example, LP'),
      newer.replace(',30,', ',55,'),
      csv(line(after, 'Class A')),
      csv(line(after, 'ETF Shares')),
      csv(line(after), line(after).replace('FUND', 'DIFF')),
      csv(line(after), line(before).replace('C000000013', 'C000000014')),
      csv(line(after), line(before).replace(',30,', ',55,')),
      older,
    ])
      expect(nameChanges(ids, a, annualFunds(bad)).size).toBe(0)
    for (const bad of [
      [22, ...current.slice(1)],
      [23, 'S000000355', ...current.slice(2)],
      [...current.slice(0, 3), 'OTHR'],
      current,
    ]) {
      expect(nameChanges(registeredFunds(funds(current, bad)), a, b).size).toBe(0)
    }
    expect(() => annualFunds(older.replace('Class ID', 'Investor'))).toThrow()
    expect(() => annualFunds(older + '\npartial')).toThrow()
    expect(() => registeredFunds(funds(current).replace('seriesId', 'name'))).toThrow()
    expect(withinFundReports('2025-06-02', '2026-06-01')).toBe(true)
    expect(withinFundReports('2025-06-03', '2026-06-01')).toBe(false)
    expect(withinFundReports('2025-01-01', '2027-06-01')).toBe(false)
  })
})

function response(path: string) {
  const [text, date] = path.endsWith('2025.csv')
    ? [older, '2025-06-02']
    : path.endsWith('2026.csv')
      ? [newer, '2026-06-01']
      : [path.endsWith('mf.json') ? funds(current) : company(issuer), '2026-12-08']
  return new Response(text, { headers: { 'Last-Modified': new Date(date).toUTCString() } })
}
describe('SEC 只按需读取固定目录', () => {
  it('无候选时零请求，同域合并并发，动态和年度文件各自复用，拒绝泄露用户配置', async () => {
    const request = vi.fn<typeof fetch>(async (url) => response(String(url)))
    const o = { now, request, eod: 'secret', secAgent: 'private@example.invalid' }
    expect(await usRegistry(o, false, false)).toEqual({})
    expect(await activeUSIssuers(o)).toBeUndefined()
    expect((await activeReviewRecords(o)).fund('FUND')).toBeUndefined()
    expect(request).not.toHaveBeenCalled()
    const [first, second] = await Promise.all([
      usRegistry(o, true, true),
      usRegistry(o, true, true),
    ])
    expect(first.exchange?.size).toBe(1)
    expect((await activeUSIssuers(o))?.get('XYZ')?.cik).toBe(23)
    expect((await activeReviewRecords(o)).fund('FUND')).toMatchObject({
      key: '23/S000000345/C000000013',
      older: { name: before, title: before },
      newer: { name: after, title: after },
    })
    expect(first.funds?.size).toBe(1)
    expect(second).toEqual(first)
    expect(await usRegistry(o, true, true)).toEqual(first)
    expect(request).toHaveBeenCalledTimes(4)
    for (const [url, init] of request.mock.calls) {
      const uri = new URL(String(url))
      expect(uri.origin).toBe('https://www.sec.gov')
      expect(uri.pathname).toMatch(
        /^\/files\/(?:company_tickers_(?:exchange|mf)\.json|investment\/data\/other\/investment-company-series-class-information\/investment-company-series-class-202[56]\.csv)$/,
      )
      expect(uri.search).toBe('')
      expect(init?.credentials).toBe('omit')
      expect(init?.redirect).toBe('error')
      expect(init?.body).toBeUndefined()
      expect(init?.headers).toEqual({
        'User-Agent': 'MarketVerse (automated public listing registry check)',
      })
      expect(init?.signal).toBeInstanceOf(AbortSignal)
    }
    await usRegistry({ ...o, now: now + 6 * 3600_000 }, true, true)
    expect(request).toHaveBeenCalledTimes(6)
  })
  it('单份损坏仅停对应身份复核，缺日期、过期、未来、重定向或过大一律弃用', async () => {
    for (const value of [
      () => new Response(company(issuer)),
      () => new Response(company(issuer), { headers: { 'Last-Modified': '2026-11-01' } }),
      () => new Response(company(issuer), { headers: { 'Last-Modified': '2026-12-14' } }),
      () =>
        new Response(company(issuer), { status: 206, headers: { 'Last-Modified': '2026-12-12' } }),
      () =>
        new Response(company(issuer), {
          headers: { 'Last-Modified': '2026-12-12', 'content-length': '3000000' },
        }),
      () => new Response('', { status: 302, headers: { location: 'https://example.invalid/' } }),
    ]) {
      const request = vi.fn<typeof fetch>(async () => value())
      await expect(usRegistry({ now, request }, true, false)).resolves.toEqual({})
      await expect(usRegistry({ now, request }, true, false)).resolves.toEqual({})
      expect(request).toHaveBeenCalledTimes(1)
    }
    const request = vi.fn<typeof fetch>(async (url) =>
      String(url).endsWith('mf.json') ? new Response('bad') : response(String(url)),
    )
    const result = await usRegistry({ now, request }, true, true)
    expect(result.exchange?.has('XYZ')).toBe(true)
    expect(result.funds).toBeUndefined()
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('取消不会自动跟进，限流停止本批并遵守重试等待时间', async () => {
    const request = vi.fn<typeof fetch>(
      async () => new Response('limit', { status: 429, headers: { 'retry-after': '720' } }),
    )
    await expect(
      usRegistry({ now, request, signal: AbortSignal.abort() }, true, true),
    ).rejects.toThrow()
    expect(request).not.toHaveBeenCalled()
    await expect(usRegistry({ now, request }, true, true)).resolves.toEqual({})
    await expect(usRegistry({ now, request }, false, true)).resolves.toEqual({})
    expect(request).toHaveBeenCalledTimes(1)
  })
})
