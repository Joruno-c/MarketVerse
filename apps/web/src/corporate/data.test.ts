import { describe, it, expect } from 'vitest'
import type { CorporateData } from '@marketverse/shared'
import type { Transaction } from '@marketverse/portfolio-engine'
import {
  normalizeDisclosures,
  creditPossible,
  receiptId,
  disclosureKey,
  isFileQuote,
  upcomingPreview,
} from './data'
import { verifyCredit } from './Receipt'

const fixture: CorporateData = {
  id: 'NASDAQ:stock:AAPL:USD',
  exchange: 'NASDAQ',
  symbol: 'AAPL',
  market: 'US',
  kind: 'stock',
  currency: 'USD',
  checkedAt: '2026-11-10T09:00:00Z',
  dividendSource: {
    provider: 'EODHD · 公开样本',
    href: 'https://eodhd.com/financial-summary/AAPL.US',
  },
  dividends: [{ currency: 'USD', perUnit: '0.25', exDate: '2025-11-10', payDate: '2025-11-13' }],
  notes: [],
}

describe('公告与实际到账分开', () => {
  it('待核对日历无金额、无收款编号、不可选作实际到账', async () => {
    const dividendPreview = { exDate: '2026-11-13', payDate: '2026-11-25' }
    const dividendSource = {
      provider: 'SmarterDividends',
      asOf: '2026-11-10',
      href: 'https://smarterdividends.com/stocks/AAPL',
    }
    const raw = { ...fixture, dividendSource, dividendPreview }
    const data = await normalizeDisclosures(fixture, raw)
    expect(data.dividendPreview).toEqual(dividendPreview)
    expect(upcomingPreview(data, new Date('2026-11-13T04:59Z'))).toEqual(dividendPreview)
    expect(upcomingPreview(data, new Date('2026-11-13T05:00Z'))).toBeUndefined()
    expect(data.dividends.map((d) => d.exDate)).toEqual(['2025-11-10'])
    for (const patch of [
      { dividendPreview: { ...dividendPreview, perUnit: '1' } },
      { dividendPreview: { ...dividendPreview, payDate: '2026-11-01' } },
      { dividendSource: fixture.dividendSource },
      { dividends: [{ ...dividendPreview, perUnit: '2.40' }] },
    ])
      await expect(normalizeDisclosures(fixture, { ...raw, ...patch })).rejects.toThrow()
  })
  it('登记日可以在除息日前或后。派发日未定时不能在登记日前入账', async () => {
    const d = { exDate: '2025-11-10', recordDate: '2025-11-11', perUnit: '1.5' }
    const {
      dividends: [offer],
    } = await normalizeDisclosures(fixture, { ...fixture, dividends: [d] })
    expect(creditPossible(offer, new Date('2025-11-11T04:59Z'))).toBe(false)
    expect(creditPossible(offer, new Date('2025-11-11T05:00Z'))).toBe(true)
    for (const patch of [
      { payDate: '2025-11-10' },
      { announced: '2025-11-07', recordDate: '2025-11-06' },
    ])
      await expect(
        normalizeDisclosures(fixture, { ...fixture, dividends: [{ ...d, ...patch }] }),
      ).rejects.toThrow()
  })
  it('本机与公开市场即使资产编号相同也不共用公司资料缓存', () => {
    const key = (s: string) => disclosureKey(fixture.id, isFileQuote(s))
    expect(key('本机文件 · 交易所')).not.toBe(key('交易所'))
    expect(key('本机文件 · 交易所')).toBe(key('本机文件 · 发行人'))
    expect(isFileQuote('公开目录 · 本机文件')).toBe(false)
  })
  it('本机来源只接受纯文字，不接受可点击链接，切换来源不影响防重', async () => {
    const source = { local: true, provider: '本机 · 测试发行人', href: '' }
    const raw = { ...fixture, localFile: 'matched', dividendSource: source }
    const local = await normalizeDisclosures(fixture, raw)
    const online = await normalizeDisclosures(fixture, fixture)
    expect(local.dividends[0].entry).toBe(online.dividends[0].entry)
    for (const patch of [
      { dividendSource: { ...source, href: 'https://www.szse.cn' } },
      { dividendSource: { ...source, provider: '本机 · <a href=bad>' } },
      { localFile: 'invalid' },
      { localFile: undefined },
    ])
      await expect(normalizeDisclosures(fixture, { ...raw, ...patch })).rejects.toThrow()
  })
  it('来源、金额、派发日修订不影响同资产同除息日的防重键', async () => {
    const [notice] = (await normalizeDisclosures(fixture, fixture)).dividends
    const edited = {
      ...fixture,
      dividends: [{ ...fixture.dividends[0], payDate: '2025-11-14', perUnit: '0.29' }],
    }
    const [revision] = (await normalizeDisclosures(fixture, edited)).dividends
    expect(notice.entry).toBe(revision.entry)
    expect(notice.entry).toMatch(
      /^[a-f0-9]{8}-[a-f0-9]{4}-8[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    )
    expect(await receiptId('another', notice.exDate)).not.toBe(notice.entry)
    expect(await receiptId(notice.asset, '2025-11-11')).not.toBe(notice.entry)
    const row = {
      type: 'dividend',
      assetId: notice.asset,
      timestamp: '2025-11-17T19:00Z',
      price: '8.5',
    } as Transaction
    expect(() => verifyCredit(notice, row, [], false)).toThrow('核对来源')
    expect(() => verifyCredit(notice, { ...row, assetId: 'other' }, [], true)).toThrow('核对来源')
    expect(verifyCredit(notice, row, [], true)).toBe(notice.entry)
    expect(() => verifyCredit(revision, row, [{ ...row, id: notice.entry }], true)).toThrow('重复')
    expect(row.price).toBe('8.5')
    expect(creditPossible(notice, new Date('2025-11-13T04:59Z'))).toBe(false)
    expect(creditPossible(notice, new Date('2025-11-13T05:00Z'))).toBe(true)
  })
  it('隔离错误资产、异常链接、重复和缺失日期', async () => {
    for (const patch of [
      { symbol: 'NVDA' },
      { id: 'unknown' },
      { dividendSource: { provider: '假链接', href: 'https://eodhd.com.example.org' } },
      { dividends: [...fixture.dividends, ...fixture.dividends] },
      { dividends: [{ ...fixture.dividends[0], exDate: '2025-02-29' }] },
      { dividends: [{ ...fixture.dividends[0], payDate: '2025-11-09' }] },
    ]) {
      await expect(normalizeDisclosures(fixture, { ...fixture, ...patch })).rejects.toThrow()
    }
  })
})
