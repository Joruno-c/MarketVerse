import { describe, expect, it } from 'vitest'
import { restrictedUSCounter, type WorldBook, type WorldItem } from '@marketverse/shared'
import { investable } from '../../instruments'
import { parseUSDirectory } from './usCatalog'
import { independentUSRows, reviewUSNewListings } from './usNewListings'
import { attachUSReferences } from './referenceListings'
import type { DojoRow } from './dojo'

const stamp = Date.parse('2026-12-14T02:32:00Z')
const empty = { source: 'AlphaDojo', date: '2026-12-11', reason: 'noRow' } as const
function directory(): WorldBook {
  const raw = parseUSDirectory(
    [
      'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares',
      'Y|AVRX|Avere Therapeutics, Inc. - Common Stock|Q|G|N|100|N|D||AVRX|N',
      'Y|FMND|Formind Group Inc. - Class A Ordinary Shares|Q|S|N|100|N|D||FMND|N',
      'File Creation Time: 1213202621:32|',
    ].join('\n'),
    stamp,
  )
  return {
    ...raw,
    source: raw.source + ' + EODHD 公开样本 + AlphaDojo',
    referenceBars: true,
    items: raw.items.map((i) => ({ ...i, usGap: empty })),
  }
}
const book = directory()
const [avrx, fmnd] = book.items
describe('纳斯达克独立新代码', () => {
  it('只增加有来源的业务，保留新 ID、自身缺价原因和独立的证券资格', () => {
    const current = reviewUSNewListings(book, stamp)
    expect(current.items.map((i) => i.usBusiness?.cik)).toEqual([1661059, 1873454])
    expect(current.items.map((i) => i.sector)).toEqual(['医疗健康', '信息技术'])
    for (const [n, item] of current.items.entries()) {
      expect(restrictedUSCounter(item)).toBe(false)
      expect(investable(item)).toBe(true)
      expect(item.usBusiness?.asOf).toBe('2026-12-13')
      expect(item.usBusiness?.href).toContain(
        'https://www.sec.gov/Archives/edgar/data/' + item.usBusiness?.cik + '/',
      )
      expect(item.ref).toBe(item.symbol)
      expect(item.id).toBe('NASDAQ:stock:' + item.symbol + ':USD')
      expect(item.industry).toBe(item.usBusiness?.detail)
      expect({ ...item, sector: '未分类', industry: undefined, usBusiness: undefined }).toEqual(
        book.items[n],
      )
      expect(item.alias).toBeUndefined()
      expect(item.referenceShares).toBeUndefined()
      expect(item.quote).toBeUndefined()
    }
    expect(book).toEqual(directory())
  })
  it('首份核实名册之前、过期、部分结果及其他来源不启用', () => {
    const end = Date.parse('2026-12-14T21:00Z')
    expect(reviewUSNewListings(book, stamp - 1)).toBe(book)
    expect(reviewUSNewListings(book, end - 1).items[0].usBusiness).toBeDefined()
    for (const t of [end, end + 86400000, NaN]) expect(reviewUSNewListings(book, t)).toBe(book)
    for (const bad of [
      { ...book, asOf: new Date(stamp - 1).toISOString() },
      { ...book, asOf: 'invalid' },
      { ...book, partial: true },
      { ...book, referenceBars: undefined },
      { ...book, source: '自备目录' },
    ])
      expect(reviewUSNewListings(bad, stamp)).toBe(bad)
  })
  it.each([avrx, fmnd])(
    '拒绝同名不同层级、证券条款、旧代码并列、SEC 冲突和已分类行 $symbol',
    (item) => {
      function apply(patch: Partial<WorldItem>, extra: WorldItem[] = []) {
        return reviewUSNewListings({ ...book, items: [{ ...item, ...patch }, ...extra] }, stamp)
          .items[0]
      }
      for (const patch of [
        { ref: 'X' },
        { name: item.name + ' B' },
        { id: item.id + 'x' },
        { currency: 'HKD' },
        { kind: 'etf' },
        { market: 'HK' },
        { category: '权证' },
        { board: '纳斯达克全球精选' },
        { exchange: 'NYSE' },
        { isin: 'US0378331005' },
        { usGap: undefined },
        { usGap: { ...empty, reason: 'terms' } },
        { usGap: { ...empty, date: '2026-12-10' } },
        { alias: '测试' },
        { sector: '医疗健康' },
        { industry: 'SIC 0000' },
        { nasdaqStatus: undefined },
        { nasdaqStatus: { asOf: '2026-12-12', code: 'D' } },
        { nasdaqStatus: { asOf: '2026-12-13', code: 'E' } },
        { referenceShares: { count: 123, source: 'AlphaDojo', date: empty.date } },
        { quote: { id: item.id, timestamp: book.asOf, price: 1, mode: 'delayed', source: '测试' } },
      ] as Partial<WorldItem>[])
        expect(apply(patch).usBusiness).toBeUndefined()
      expect(apply({}, [item]).usBusiness).toBeUndefined()
      expect(
        apply({}, [{ ...item, symbol: item === avrx ? 'NXTC' : 'RYET' }]).usBusiness,
      ).toBeUndefined()
      const issuer = {
        name: item.name.split(' - ')[0],
        exchange: 'NASDAQ',
        cik: item === avrx ? 1661059 : 1873454,
      }
      for (const conflict of [{ cik: 123 }, { name: 'Other, Inc.' }, { exchange: 'NYSE' }]) {
        const sec = new Map([[item.symbol, { ...issuer, ...conflict }]])
        const single = { ...book, items: [item] }
        expect(reviewUSNewListings(single, stamp, sec)).toBe(single)
      }
    },
  )
  it('拒绝被回填到交易生效前的报价和股本，不跨界计算涨跌或篡改原主档', () => {
    const row: DojoRow = {
      name: 'Avere Therapeutics, Inc.',
      company: 'Avere Therapeutics, Inc.',
      date: '2026-12-11',
      currency: 'USD',
      kind: 'stock',
      symbol: 'AVRX',
      exchange: 'OQ',
      venue: 'NasdaqGM',
      price: 10,
      previous: 8,
      change: 25,
      totalShares: 1000,
      marketCap: 10000,
      priorShares: [{ date: '2026-12-11', count: 1000 }],
    }
    const raw = new Map([
      ['AVRX', row],
      ['OTHER', { ...row, symbol: 'OTHER' }],
    ])
    const filtered = independentUSRows(book, raw)
    expect(filtered.has('AVRX')).toBe(false)
    expect(filtered.get('OTHER')).toBe(raw.get('OTHER'))
    expect(attachUSReferences(book, filtered, stamp).items[0].quote).toBeUndefined()
    expect(raw.get('AVRX')).toEqual(row)
    const first = independentUSRows(book, new Map([['AVRX', { ...row, date: '2026-12-14' }]])).get(
      'AVRX',
    )
    expect(first?.price).toBe(10)
    expect(first?.previous).toBeUndefined()
    expect(first?.change).toBeUndefined()
    expect(first?.priorShares).toEqual([])
    const other = { ...book, items: [{ ...avrx, name: 'Other, Inc. - Common Stock' }] }
    expect(independentUSRows(other, raw)).toBe(raw)
  })
})
