import { afterEach, expect, it, vi } from 'vitest'
import type { Portfolio } from '@marketverse/portfolio-engine'
import type { Quote } from '@marketverse/shared'
import {
  appearanceSchema,
  MAX_IMPORT_BYTES,
  parseBackup,
  parseCsv,
  readExistingPortfolio,
  serialize,
} from './index'

const quote: Quote = {
  id: 'NASDAQ:stock:NVDA:USD',
  currency: 'USD',
  kind: 'stock',
  price: 184.62,
  market: 'US',
  exchange: 'NASDAQ',
  name: '英伟达',
  symbol: 'NVDA',
  sector: '信息技术',
  change: 3.25,
  marketCap: 4e12,
  volume: 1e6,
  turnover: 1e7,
  rvol: 1,
  source: 'test',
  mode: 'demo',
  timestamp: '2026-12-11T20:00:00Z',
}
const rates = { USD: 1, HKD: 0.128, CNY: 0.14 }
const csvHeader = 'timestamp,type,assetId,currency,quantity,price,fee,fxRate'
const deposit = '2026-12-11T10:00:00Z,deposit,,USD,1,25000,0,1'
const buy = '2026-12-11T18:01:00+08:00,buy,NASDAQ:stock:NVDA:USD,USD,10.000000000001,180,0,1'
const city: Portfolio = {
  id: crypto.randomUUID(),
  name: '晨光',
  manual: true,
  transactions: parseCsv([csvHeader, deposit, buy].join('\n')),
  layout: { cash: { x: 0, z: 0 }, [quote.id]: { x: 2, z: -1 } },
  thresholds: [1000, 5000, 10000, 25000, 50000, 100000, 500000],
}
const read = (text: string) => parseBackup(text, [quote], rates)

afterEach(() => vi.unstubAllGlobals())

it('does not create a database or upgrade an existing schema to read one city', async () => {
  const abort = vi.fn()
  const open = vi.fn(() => {
    const request = { transaction: { abort }, onupgradeneeded: () => {} }
    queueMicrotask(() => request.onupgradeneeded())
    return request
  })
  vi.stubGlobal('indexedDB', { open })
  expect(await readExistingPortfolio('', [quote], rates)).toBeUndefined()
  expect(await readExistingPortfolio('unknown', [quote], rates)).toBeUndefined()
  expect(open).not.toHaveBeenCalled()
  expect(await readExistingPortfolio(city.id, [quote], rates)).toBeUndefined()
  expect(open).toHaveBeenCalledWith('MarketVerse')
  expect(abort).toHaveBeenCalledOnce()
})

it('reads only the selected key in a readonly transaction and audits the complete city', async () => {
  const row: { result: unknown } = { result: city }
  const get = vi.fn(() => row)
  const close = vi.fn()
  const transaction = vi.fn(() => {
    const tx = { objectStore: () => ({ get }), oncomplete: () => {} }
    queueMicrotask(() => tx.oncomplete())
    return tx
  })
  vi.stubGlobal('indexedDB', {
    open: () => {
      const request = { result: { transaction, close }, onsuccess: () => {} }
      queueMicrotask(() => request.onsuccess())
      return request
    },
  })
  const selected = () => readExistingPortfolio(city.id, [quote], rates)
  expect(await selected()).toEqual(city)
  expect(transaction).toHaveBeenCalledWith('portfolios', 'readonly')
  expect(get).toHaveBeenCalledExactlyOnceWith(city.id)
  expect(close).toHaveBeenCalledOnce()
  row.result = undefined
  expect(await selected()).toBeUndefined()
  row.result = { ...city, id: crypto.randomUUID() }
  await expect(selected()).rejects.toThrow('所选城市')
  row.result = { ...city, name: ' ' }
  await expect(selected()).rejects.toThrow('城市名称')
  row.result = { ...city, transactions: [city.transactions[1]] }
  await expect(selected()).rejects.toThrow('现金余额不足')
})

it('round-trips ledger source strings and coordinates, assigning each import a new city id', () => {
  const text = serialize(city)
  const copy = read('\uFEFF' + text)
  expect(copy.id).not.toBe(city.id)
  expect(copy.id).not.toBe(read(text).id)
  expect(copy).toEqual({ ...city, id: copy.id })
  expect(copy.transactions[1].quantity).toBe('10.000000000001')
})

it('rejects malformed, oversized or incompatible backups and non-city fields', () => {
  expect(() => read('{')).toThrow('JSON')
  expect(() => read('a'.repeat(MAX_IMPORT_BYTES + 1))).toThrow('8 MB')
  expect(() => read(JSON.stringify({ version: 2, portfolio: city }))).toThrow()
  for (const invalid of [
    { name: '   ' },
    { name: 'a'.repeat(33) },
    { id: 'bad' },
    { secret: 'unexpected' },
    { layout: { cash: { x: 0, z: 13 } } },
    { layout: { cash: { x: 1.2, z: 0 } } },
    { layout: { cash: { x: 1, z: 1 }, [quote.id]: { x: 1, z: 1 } } },
    { layout: { 'NASDAQ:stock:UNKNOWN:USD': { x: 0, z: 0 } } },
    { layout: JSON.parse('{"__proto__":{"x":0,"z":0}}') },
    { thresholds: [1, 2, 3, 4, 5, 6, 6] },
    { thresholds: [1, 2, 3, 4, 5, 6, 1e13] },
    { thresholds: [1] },
    { transactions: [city.transactions[0], city.transactions[0]] },
    { transactions: [{ ...city.transactions[0], price: 25000 }] },
    { transactions: [{ ...city.transactions[1], assetId: 'NASDAQ:stock:UNKNOWN:USD' }] },
    { transactions: Array(10_001).fill(null) },
  ]) {
    expect(() => read(JSON.stringify({ version: 1, portfolio: { ...city, ...invalid } }))).toThrow()
  }
})

it('checks accounting on import, including possible overdrafts and oversells', () => {
  const buyOnly = { ...city, transactions: [city.transactions[1]] }
  expect(() => read(serialize(buyOnly))).toThrow('现金余额不足')
  expect(() => read(serialize(buyOnly).replace('"buy"', '"sell"'))).toThrow('持仓不足')
})

it('parses strict UTF-8 CSV with a BOM, CRLF and an offset, rejecting the whole file on a bad row', () => {
  const rows = parseCsv(['\uFEFF' + csvHeader, deposit, buy, ''].join('\r\n'))
  expect(rows[0].id).not.toBe(rows[1].id)
  expect(rows[1].timestamp).toBe('2026-12-11T18:01:00+08:00')
  expect(() => parseCsv(csvHeader)).toThrow()
  expect(() => parseCsv(deposit)).toThrow('表头')
  for (const row of [
    buy + ',extra',
    buy.replace('180', '"180"'),
    buy.replace('180', '=180'),
    buy.replace('180', '1.8e2'),
    buy.replace('180', '0'),
    buy.replace('180', '-180'),
    buy.replace('180', '1.0000000000001'),
    buy.replace('2026-12-11', '2026-02-29'),
    buy.replace('+08:00', ''),
    buy.replace('buy', 'unknown'),
    buy.replace(',USD,', ',CNY,'),
    buy.replace(quote.id, ''),
    deposit.replace(',,', ',' + quote.id + ','),
  ]) {
    expect(() => parseCsv([csvHeader, deposit, row].join('\n'))).toThrow('第 3 行')
  }
})

it('keeps the future appearance format separate from private data', () => {
  const building = { style: 'tower', plot: { x: 0, z: 0 }, normalizedHeight: 0.5 }
  expect(appearanceSchema.safeParse({ version: 1, buildings: [building] }).success).toBe(true)
  expect(
    appearanceSchema.safeParse({ version: 1, buildings: [{ ...building, ticker: 'NVDA' }] })
      .success,
  ).toBe(false)
  expect(appearanceSchema.safeParse(JSON.parse(serialize(city))).success).toBe(false)
})
