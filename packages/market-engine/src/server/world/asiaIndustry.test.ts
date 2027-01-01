import { describe, it, expect, vi } from 'vitest'
import { zipSync, strToU8 } from 'fflate'
import { cniFile, readCni, readHkCompanies, applyIndustries, sameCompany } from './asiaIndustry'
import { hkAlias, hkClosing, hkCloseDay, hkList, hkFile, localClose, parseHkList } from './hkex'
import { hkReferenceTable, loadHkReferences } from './asiaReference'
import { mainlandAsset } from './mainland'
import { loadHk } from './asiaHK'
import type { WorldItem } from '@marketverse/shared'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const now = Date.parse('2026-12-13T18:00:00Z')
const stock: WorldItem = {
  id: 'HKEX:stock:0123.HK:HKD',
  ref: '00123',
  market: 'HK',
  name: '示例控股',
  alias: '示例控股',
  exchange: 'HKEX',
  kind: 'stock',
  category: '股票',
  board: '主板',
  currency: 'HKD',
  symbol: '0123.HK',
  sector: '待分类',
  isin: 'HK0000000000',
}
function catalog() {
  return new Map([
    ['00123', stock],
    ['00125', { ...stock, id: 'HKEX:stock:0125.HK:HKD', symbol: '0125.HK', ref: '00125' }],
  ])
}
function cni(rows: string[][]) {
  const cells: string[] = []
  const body = [
    [
      '示例公司',
      '证券代码',
      '证券简称',
      '一级行业编码',
      '一级行业名称',
      '二级行业编码',
      '二级行业名称',
      '三级行业编码',
      '三级行业名称',
      '四级行业编码',
      '四级行业名称',
    ],
    ...rows,
  ]
    .map(
      (r, n) =>
        '<row r="' +
        (n + 1) +
        '">' +
        r
          .map(
            (c, j) =>
              '<c r="' +
              String.fromCharCode(65 + j) +
              (n + 1) +
              '" t="s"><v>' +
              (cells.push(c) - 1) +
              '</v></c>',
          )
          .join('') +
        '</row>',
    )
    .join('')
  return zipSync({
    'xl/worksheets/sheet1.xml': strToU8('<worksheet>' + body + '</worksheet>'),
    'xl/sharedStrings.xml': strToU8(cells.map((c) => '<si><t>' + c + '</t></si>').join('')),
  })
}
const csvHeader =
  'symbol,name,summary,currency,sector,industry_group,industry,exchange,mic,market,country,state,city,zipcode,website,market_cap,isin,cusip,figi,composite_figi,shareclass_figi,delisted\n'
const csvRow =
  '0123.HK,"Example, Ltd.","Text, commas and ""quotes""",HKD,Health Care,Health Care,Pharmaceuticals,HKG,XHKG,Hong Kong,,,,,,,HK0000000000,,,,,False'
describe('亚洲行业核对', () => {
  it('港股目录接受已核对的 CIK 和 LEI 新列，仍以最后一列认定退市', () => {
    const latest = csvHeader.replace(',delisted', ',cik,lei,delisted')
    const withCodes = (row: string) => row.replace(',False', ',0000123456,TEST,False')
    const live = withCodes(csvRow)
    const other = (code: string) => live.replace('0123.HK', code + '.HK')
    const valid = readHkCompanies(
      latest +
        [
          live,
          other('0124').replace('0000123456,TEST,False', ',,False'),
          other('0125').replace('0000123456,TEST,False', 'False,,True'),
          other('0126').replace('0000123456,TEST,False', 'False'),
          other('0127').replace('0000123456,TEST,False', 'False,,'),
          other('0128').replace('XHKG', 'XNYS'),
        ].join('\n'),
    )
    expect([...valid.keys()]).toEqual(['00123', '00124'])
    expect(valid.get('00123')).toStrictEqual(readHkCompanies(csvHeader + csvRow).get('00123'))
    for (const invalid of [
      'lei,cik,delisted',
      'cik,delisted,delisted',
      'cik,unknown,delisted',
      'cik,lei,flag',
      'delisted,cik,lei',
      'cik,lei,delisted,other',
    ]) {
      expect(() => readHkCompanies(latest.replace('cik,lei,delisted', invalid) + live)).toThrow()
    }
    expect(() => readHkCompanies(latest + csvRow)).toThrow()
    expect(() => readHkCompanies(latest + live, true)).toThrow()
  })
  it('accepts only the newest supported public CNI workbook, never a foreign link or a future issue', () => {
    const link = (name: string, label: string) =>
      "dataInfoRequestUrl('" +
      name +
      '\')" > <i></i><span>国证行业上市公司分类结果（' +
      label +
      '）</span>'
    const file = './202605/P020260529689355943295.xlsx'
    const result = cniFile(
      link('https://example.net/no.xlsx', '2026-10') + link(file, '2026-6') + link(file, '2027-1'),
      now,
    )
    expect(result.url.origin).toBe('https://www.cnindex.com.cn')
    expect(result.date).toBe('2026-06')
    expect(() => cniFile(link(file, '2024-1'), now)).toThrow()
  })
  it('parses shared cells, validates the hierarchy and only uses unambiguous code/name matches', () => {
    const company = [
      '样例股份',
      '920012',
      '样例股份',
      'C05',
      '主要消费',
      'C0503',
      '食品饮料与烟草',
      'C050302',
      '饮料',
      'C05030201',
      '白酒',
    ]
    const tags = readCni(
      cni([
        company,
        [...company.slice(0, -2), 'C01030201', '错误项'].map((c, i) => (i === 1 ? '920034' : c)),
      ]),
    )
    expect(tags.size).toBe(1)
    const records = new Map([['920012', mainlandAsset('bj', '920012', '样例股份')!]])
    expect(applyIndustries(records, { date: '2026-06', tags }).cniCount).toBe(1)
    expect(records.get('920012')).toMatchObject({
      sector: '必选消费',
      industry: '饮料 · 白酒',
      board: '北交所',
    })
    expect(sameCompany('Ａ Ｂ Ｃ－Ｗ', 'ABC')).toBe(true)
    expect(sameCompany('新公司', '原公司')).toBe(false)
    expect(() => readCni(cni([company, company]))).toThrow()
  })
  it('requires the exchange, ISIN, currency, active flag and exact symbol for secondary metadata', () => {
    const companies = readHkCompanies(
      csvHeader + csvRow + '\n' + csvRow.replace('0123', '0124').replace('False', 'True'),
    )
    expect(companies.size).toBe(1)
    expect(companies.get('00123')?.name).toBe('Example, Ltd.')
    const records = catalog()
    expect(applyIndustries(records, undefined, companies).hkCount).toBe(1)
    expect(records.get('00123')?.sector).toBe('医疗健康')
    expect(records.get('00123')?.industry).toBe('制药')
    for (const overrides of [
      { isin: 'HK0000001111' },
      { currency: 'USD' as const },
      { symbol: '0456.HK' },
    ]) {
      records.set('00123', { ...stock, ...overrides })
      expect(applyIndustries(records, undefined, companies).hkCount).toBe(0)
    }
    expect(() => readHkCompanies(csvHeader + csvRow.replace('XHKG', 'XNYS'))).toThrow()
  })
  it('retains ETF counters separately, with explicit trading currencies', () => {
    const csv =
      'symbol,name,currency,summary,category_group,category,family,exchange,mic,isin,delisted\n3000.HK,Example ETF,CNY,,,,,HKG,XHKG,HK0000000000,False'
    expect(readHkCompanies(csv, true).get('03000')).toMatchObject({
      kind: 'etf',
      currency: 'CNY',
      symbol: '3000.HK',
    })
  })
})

function localSheet(day = '14/12/2026') {
  const row = [
    '00123',
    '示例控股',
    '股本',
    '股本證券(主板)',
    '100',
    'HK0000000000',
    ...Array(10).fill(''),
    'HKD',
  ]
    .map((v, i) => '<x:c r="' + String.fromCharCode(65 + i) + '4"><x:v>' + v + '</x:v></x:c>')
    .join('')
  return zipSync({
    'xl/worksheets/sheet1.xml': strToU8(
      '<sheet>截 至 ' + day + ' 股份代號 交易貨幣<x:row>' + row + '</x:row></sheet>',
    ),
  })
}
const localReport =
  'DATE: 11 DEC 2026\n<a name = "quotations">\n* 123 DEMO HKD 20 20 21 1,500\n                         21 20 19 30,000\n 125 EXAMPLE HKD TRADING SUSPENDED\n<a name = "sales_all">'
describe('HKEX access and local files', () => {
  it('never contacts HKEX when unauthorised and never treats a supplied file as network permission', async () => {
    const request = vi.fn<typeof fetch>()
    const opts = { request, now }
    await expect(hkList(opts)).rejects.toThrow('unconfigured')
    await expect(hkFile('2026-12-11', false, catalog(), opts)).rejects.toThrow('unconfigured')
    const list = await hkList({ ...opts, hkLocal: { listing: localSheet() } })
    expect(list.get('00123')).toMatchObject({ id: stock.id, alias: '示例控股' })
    expect(hkAlias('騰訊控股')).toBe('腾讯控股')
    expect(request).not.toHaveBeenCalled()
  })
  it('rejects malformed, stale and future files, checks session dates and skips mismatched currencies', () => {
    expect(() => parseHkList(localSheet('30/02/2026'), now)).toThrow()
    expect(() => parseHkList(localSheet('01/09/2026'), now)).toThrow()
    expect(() => parseHkList(localSheet('15/12/2026'), now)).toThrow()
    expect(() => localClose(strToU8(localReport), true, catalog(), now)).toThrow()
    expect(() =>
      localClose(strToU8(localReport.replace('11 DEC', '12 DEC')), false, catalog(), now),
    ).toThrow()
    expect(() =>
      localClose(strToU8(localReport.replace('11 DEC', '01 NOV')), false, catalog(), now),
    ).toThrow()
    expect(() => hkClosing(localReport.replaceAll('HKD', 'CNY'), '2026-12-11', catalog())).toThrow()
    expect(hkCloseDay(Date.parse('2026-12-24T05:05Z'))).toBe('2026-12-24')
    expect(hkCloseDay(Date.parse('2099-11-01'))).toBeUndefined()
  })
  it('extracts official prev/close and share volume, never treats suspension as a zero return', async () => {
    const stopped = new Set<string>()
    const data = localClose(strToU8(localReport), false, catalog(), now, stopped)
    expect(stopped.has('00125')).toBe(true)
    expect(data.quotes).toHaveLength(1)
    expect(data.quotes[0]).toMatchObject({
      price: 21,
      volume: 1500,
      timestamp: '2026-12-11T08:00:00.000Z',
    })
    const records = new Map<string, WorldItem>(),
      request = vi.fn<typeof fetch>()
    await loadHk(
      { request, now, hkLocal: { listing: localSheet(), main: strToU8(localReport) } },
      records,
      new Set(),
      [],
      () => {},
      (i) => i,
    )
    expect(records.get('00123')?.quote?.source).toContain('本机文件')
    expect(request).not.toHaveBeenCalled()
  })
})

const holding = (symbol: string, market = 'Hong Kong', price = '5.25', value = '525.00') =>
  '<tr>' +
  ['DEMO', symbol, market, price, '100', value, '1.00'].map((v) => '<td>' + v + '</td>').join('') +
  '</tr>'
function table(rows: string, date = '10 Dec 2026') {
  const header = [
    'Name of Securities',
    'Exchange Ticker',
    'Exchange',
    'Market Price (in HKD)',
    'Number of Shares Held',
    'Market Value (in HKD)',
    'Net Assets (%)',
  ]
    .map((v) => '<th>' + v + '</th>')
    .join('')
  return (
    "<small data-zrcheck='holdings-daily-asofdate'>As of " +
    date +
    '</small><table id="holdingsList"><tr>' +
    header +
    '</tr>' +
    rows +
    '</table>'
  )
}
describe('Global X 港元参考市价', () => {
  it('accepts only dated HKD prices with a matching venue and value, no inferred volume or capitalization', async () => {
    const html = table(
      holding('123 HK') +
        holding('999 HK', 'Hong Kong', '12', '10') +
        holding('125 HK', 'Shanghai') +
        holding('600001 CH'),
    )
    const data = hkReferenceTable(html, now)
    expect([...data.prices.entries()]).toEqual([['00123', 5.25]])
    const request = vi.fn<typeof fetch>(async () => new Response(html))
    const items = catalog()
    const result = await loadHkReferences(items, { request, now })
    expect(result.priced).toBe(1)
    expect(request.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
      '/funds/ftse-greater-china-etf/',
      '/funds/hang-seng-tech-etf/',
    ])
    const q = items.get('00123')?.quote
    expect(q).toMatchObject({ timestamp: '2026-12-10T08:00:00.000Z', price: 5.25, mode: 'delayed' })
    expect(q?.change).toBeUndefined()
    expect(q?.volume).toBeUndefined()
    expect(q?.marketCap).toBeUndefined()
    expect(
      request.mock.calls.every(([u]) => String(u).startsWith('https://www.globalxetfs.com.hk/')),
    ).toBe(true)
  })
  it('drops stale, currency-mismatched, duplicate, future and holiday rows', () => {
    const row = holding('123 HK')
    for (const date of ['23 Nov 2026', '12 Dec 2026', '14 Dec 2026', '32 Nov 2026'])
      expect(() => hkReferenceTable(table(row, date), now)).toThrow()
    expect(() => hkReferenceTable(table(row).replaceAll('HKD', 'USD'), now)).toThrow()
    expect(() => hkReferenceTable(table(row + row), now)).toThrow()
  })
  it('rejects conflicting same-day observations and does not quote a USD counter', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(table(holding('123 HK'))))
      .mockResolvedValueOnce(
        new Response(table(holding('123 HK', 'Hong Kong', '6', '600') + holding('125 HK'))),
      )
    const records = catalog()
    records.set('00125', { ...stock, ref: '00125', currency: 'USD' })
    const result = await loadHkReferences(records, { request, now })
    expect(result.priced).toBe(0)
  })
  it('reads the narrower reports only when the primary table is unavailable and the site is reachable', async () => {
    const request = vi
      .fn<typeof fetch>(async () => new Response(table(holding('123 HK'), '11 Dec 2026')))
      .mockResolvedValueOnce(new Response('missing', { status: 404 }))
      .mockResolvedValueOnce(new Response(table(holding('125 HK'))))
    const records = catalog()
    const result = await loadHkReferences(records, { request, now })
    expect(result.partial).toBe(true)
    expect(records.get('00123')?.quote?.timestamp).toBe('2026-12-11T08:00:00.000Z')
    expect(request).toHaveBeenCalledTimes(5)
    const blocked = vi.fn<typeof fetch>(async () => new Response('forbidden', { status: 403 }))
    expect((await loadHkReferences(catalog(), { request: blocked, now })).priced).toBe(0)
    expect(blocked).toHaveBeenCalledTimes(1)
    const offline = vi.fn<typeof fetch>(async () => {
      throw new Error('offline')
    })
    expect((await loadHkReferences(catalog(), { request: offline, now })).priced).toBe(0)
    expect(offline).toHaveBeenCalledTimes(2)
  })
})
