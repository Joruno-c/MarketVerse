import { expect, it } from 'vitest'
import { validateFiling, secIndex, filingIndex } from './filingReport'
const id = 'NASDAQ:stock:XAAA:USD'
const report = {
  ...{
    periodMonth: '2026-06',
    filed: '2026-07-30',
    form: '10-Q' as const,
    cik: '9876543',
    accession: '0009876543-26-000045',
    issued: 13124567,
    outstanding: 12124567,
    issuer: 'Example Sample Inc.',
    quarter: '2026q3',
  },
  id,
}
const now = Date.parse('2026-12-14T00:00:00Z')
it('季度、证券编号、申报原文及股数均受约束，找不到同档记录时允许空值', () => {
  expect(validateFiling(null, id, now)).toBeNull()
  expect(validateFiling(report, id, now)).toEqual(report)
  expect(secIndex(report)).toBe(
    'https://www.sec.gov/Archives/edgar/data/9876543/000987654326000045/0009876543-26-000045-index.htm',
  )
  for (const changes of [
    { id: 'XAAA' },
    { quarter: '2026q4' },
    { issuer: 'bad\u200bname' },
    { accession: '0009876543-25-000045' },
    { accession: '../../user' },
    { cik: '123/456' },
    { issued: 10000 },
    { issued: 1.2 },
    { issued: 1e18 },
    { outstanding: 0 },
    { periodMonth: '2026-08' },
    { periodMonth: '2026-00' },
    { filed: '2026-09-31' },
    { issuer: '' },
    { form: '10-Q/A' },
    { href: 'https://invalid.example' },
  ])
    expect(() => validateFiling({ ...report, ...changes }, id, now)).toThrow('校验失败')
  expect(() => validateFiling(report, id, Date.parse('2026-07-30T01:00Z'))).toThrow('校验失败')
})

it('整批复核股本必须同一版本、同一季度、普通股且无重码', () => {
  const asset = {
    id,
    name: 'Example One',
    symbol: 'XAAA',
    ref: 'XAAA',
    market: 'US',
    exchange: 'NASDAQ',
    kind: 'stock',
    category: '股票',
    currency: 'USD',
    sector: '工业',
  } as const
  const other = { ...asset, id: 'NASDAQ:stock:XBBB:USD', symbol: 'XBBB', ref: 'XBBB' }
  const lookup = new Map<string, import('@marketverse/shared').WorldItem>([
    [id, asset],
    [other.id, other],
  ])
  const row = { ...report, id: other.id, cik: '2468', accession: '0000002468-26-000789' }
  const rows = [report, row]
  expect(filingIndex({ cursor: 2, rows }, 2, lookup, now).size).toBe(2)
  expect(() => filingIndex({ cursor: 3, rows }, 2, lookup, now)).toThrow()
  for (const bad of [
    { cik: report.cik },
    { accession: report.accession },
    { id },
    { id: 'wrong' },
    { filed: '2026-10-12', quarter: '2026q4' },
  ]) {
    expect(() =>
      filingIndex({ cursor: 2, rows: [report, { ...row, ...bad }] }, 2, lookup, now),
    ).toThrow()
  }
  lookup.set(id, { ...asset, alias: 'USD ETF' })
  expect(() => filingIndex({ cursor: 2, rows }, 2, lookup, now)).toThrow()
})
