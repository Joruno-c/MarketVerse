import { expect, it, describe, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { sameListedName, enrichFinanceUS, parseFinanceUS } from './usFinance'
import { csvRows, financeIndustry, financeTheme } from './usFinanceTaxonomy'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const etf =
  'symbol,name,currency,summary,category_group,category,family,exchange,mic,isin,delisted\r\n'
const line =
  'XYZ,Example High Yield ETF,USD,"example ""fund""\ndescription, with comma",Fixed Income,High Yield Bonds,Family,PCX,ARCX,,False'
const source = { kind: 'etf' as const, venue: 'ARCA', file: 'PCX', mic: 'ARCX' }
describe('美国挂牌证券第二行业来源', () => {
  it('美股新旧股票文件保持相同的标识和行业，不把额外列当作退市状态或基金资料', () => {
    const columns =
      'symbol,name,summary,currency,sector,industry_group,industry,exchange,mic,market,country,state,city,zipcode,website,market_cap,isin,cusip,figi,composite_figi,shareclass_figi,cik,lei,delisted'
    const venue = { kind: 'stock' as const, venue: 'NASDAQ', file: 'NMS', mic: 'XNAS' }
    const data = [
      'ZTEST',
      'Example Computer Inc.',
      'Multi\nline',
      'USD',
      'Information Technology',
      'Technology',
      'Semiconductors & Chip Equipment',
      'NMS',
      'XNAS',
      'Nasdaq',
      'United States',
      '',
      '',
      '',
      '',
      '',
      'US0378331005',
      '',
      '',
      '',
      '',
      '00012345',
      'EXAMPLE',
      'False',
    ]
    const variation = (symbol: string, fields: Record<number, string>) =>
      data.map((cell, i) => (i === 0 ? symbol : (fields[i] ?? cell)))
    const encode = (cells: string[]) =>
      cells.map((s) => '"' + s.replaceAll('"', '""') + '"').join(',')
    const raw = [
      columns,
      encode(data),
      encode(variation('ZDEL', { 21: 'False', 23: 'True' })),
      encode(variation('ZSHORT', { 21: 'False' }).slice(0, 22)),
      encode(variation('ZOLD', { 21: 'False', 23: '' })),
      encode(variation('ZBAD', { 8: 'XNYS' })),
    ].join('\r\n')
    const latest = parseFinanceUS(raw, venue)
    const prior = columns.replace(',cik,lei,', ',') + '\n' + encode([...data.slice(0, 21), 'False'])
    expect([...latest.keys()]).toEqual(['ZTEST'])
    expect(latest).toEqual(parseFinanceUS(prior, venue))
    expect(latest.get('ZTEST')?.capitalIsin).toBe('US0378331005')
    const unknown = columns + '\n' + encode(variation('ZUNKNOWN', { 6: 'Missing Taxonomy' }))
    expect(parseFinanceUS(unknown, venue).size).toBe(0)
    for (const invalid of [
      'lei,cik,delisted',
      'cik,lei,unknown',
      'delisted,lei,delisted',
      'cik,lei,delisted,extra',
    ])
      expect(() => parseFinanceUS(raw.replace('cik,lei,delisted', invalid), venue)).toThrow()
    expect(() => parseFinanceUS(raw, source)).toThrow()
    expect(() =>
      parseFinanceUS(etf.replace('isin,delisted', 'isin,cik,lei,delisted') + line, source),
    ).toThrow()
  })
  it('does not attach labels by first words or sponsor, and validates share classes', () => {
    expect(sameListedName('Example Health Inc. - Common Stock', 'Example Holdings Inc.')).toBe(
      false,
    )
    expect(sameListedName('Other Large Cap ETF', 'Other Large Cap Growth ETF', true)).toBe(false)
    expect(sameListedName('Fictional Class A Common Stock', 'Fictional Class B')).toBe(false)
    expect(
      sameListedName('Example Trust - Example Small Cap ETF', 'Example Small Cap ETF', true),
    ).toBe(true)
    expect(sameListedName('Example plc - American Depositary Shares', 'Example PLC')).toBe(true)
    expect(sameListedName('Example S.A. ADR', 'Example SA')).toBe(true)
    expect(sameListedName('Example S.A. American Depositary Shares', 'Example S.A.')).toBe(true)
    expect(
      sameListedName('Example Holding N.V. - New York Registry Shares', 'Example Holding N.V.'),
    ).toBe(true)
  })
  it('parses quoted newlines and doubled quotes without corrupting adjacent records', () => {
    expect([...csvRows(etf + line)][1][3]).toBe('example "fund"\ndescription, with comma')
    expect(() => [...csvRows('field,"broken')]).toThrow()
    const rows = parseFinanceUS(etf + line, source)
    expect(rows.get('XYZ')?.industry).toBe('固定收益 · 高收益债')
    for (const invalid of [
      line.replace('USD', 'CAD'),
      line.replace('False', 'True'),
      line.replace('ARCX', 'XNAS'),
      line + '\n' + line,
    ]) {
      expect(parseFinanceUS(etf + invalid, source).size).toBe(0)
    }
  })
  it('never changes quote, venue or stable identity and reuses the parsed table in memory', async () => {
    const item: WorldItem = {
      id: 'ARCA:etf:XYZ:USD',
      symbol: 'XYZ',
      ref: 'XYZ',
      name: 'Example High Yield ETF',
      category: '交易所交易基金',
      market: 'US',
      exchange: 'ARCA',
      currency: 'USD',
      kind: 'etf',
      sector: '指数基金',
    }
    const request = vi.fn<typeof fetch>(async () => new Response(etf + line))
    const now = Date.parse('2026-12-13T12:00Z')
    const book = {
      market: 'US' as const,
      source: 'Example',
      asOf: new Date(now).toISOString(),
      notes: [],
      items: [item],
    }
    const first = await enrichFinanceUS(book, { request, now })
    expect(first.items[0]).toEqual({ ...item, industry: '固定收益 · 高收益债' })
    const collision = await enrichFinanceUS(
      { ...book, items: [{ ...item, name: 'Another ETF' }] },
      { request, now },
    )
    expect(collision.items[0].industry).toBeUndefined()
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('gives simple Chinese names to source taxonomy and leaves unknown categories unassigned', () => {
    expect(financeIndustry('Semiconductors & Chip Equipment')).toBe('半导体与芯片设备')
    expect(financeTheme('Equities', 'Large Cap')).toBe('权益 · 大盘')
    expect(financeTheme('Unknown', 'Unknown')).toBeUndefined()
  })
  it('保留未知分类的有效基金身份作报价冲突检查，不强行补分类或把票据改成 ETF', async () => {
    const row =
      'XYZ,Example High Yield ETF,USD,,Unknown,Unknown,Example,PCX,ARCX,US0378331005,False'
    expect(parseFinanceUS(etf + row, source).get('XYZ')?.industry).toBeUndefined()
    expect(parseFinanceUS(etf + row.replace('1005', '1006'), source).size).toBe(0)
    const item: WorldItem = {
      id: 'ARCA:etf:XYZ:USD',
      symbol: 'XYZ',
      ref: 'XYZ',
      name: 'Example New Name ETF',
      category: '交易所交易基金',
      market: 'US',
      exchange: 'ARCA',
      currency: 'USD',
      kind: 'etf',
      sector: '指数基金',
    }
    const note: WorldItem = {
      ...item,
      id: 'ARCA:security:ABC:USD',
      symbol: 'ABC',
      ref: 'ABC',
      name: 'Example High Yield ETN',
      kind: 'security',
      category: '交易所交易票据',
      sector: '其他证券',
    }
    const request = vi.fn<typeof fetch>(
      async () =>
        new Response(
          etf +
            row +
            '\n' +
            row.replace('XYZ', 'ABC').replace('ETF', 'ETN').replace('US0378331005', 'US5949181045'),
        ),
    )
    const now = Date.parse('2026-12-13T12:00Z')
    const identities = new Map()
    const enriched = await enrichFinanceUS(
      {
        market: 'US',
        asOf: new Date(now).toISOString(),
        source: '测试',
        notes: [],
        items: [item, note],
      },
      { request, now },
      identities,
    )
    expect(identities.get(item.id)).toEqual({
      name: 'Example High Yield ETF',
      isin: 'US0378331005',
    })
    expect(identities.get(note.id)).toEqual({ name: note.name, isin: 'US5949181045' })
    expect(enriched.items).toEqual([item, note])
    expect(request).toHaveBeenCalledTimes(1)
  })
})
