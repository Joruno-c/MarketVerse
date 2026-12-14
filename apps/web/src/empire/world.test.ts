import { afterEach, describe, it, expect } from 'vitest'
import { quoteFor, quotes, fx, instrumentOf } from '@marketverse/market-engine'
import {
  buildHistory,
  bookAtCost,
  appendSplit,
  activePositions,
} from '@marketverse/portfolio-engine'
import { serialize, parseBackup, parseCsv, snapshotSummary } from '@marketverse/storage'
import type { Instrument, WorldItem } from '@marketverse/shared'
import {
  stageInstrument,
  stagedInstrument,
  clearStagedInstrument,
  metadataFor,
  mergePublicPrices,
  nextPriceExpiry,
  setPublicPrices,
  publicPrices,
  type PublicPrices,
} from '../world/assets'
import { assetLabel, newCity, transaction, designCity } from './model'
import { openPositions, valuation } from './valuation'
import { captureSnapshot } from './recordings'

const stamp = '2026-03-02T12:00:00.000Z'
const now = Date.parse(stamp)
const us: Instrument = {
  id: 'NASDAQ:stock:TESTX:USD',
  market: 'US',
  exchange: 'NASDAQ',
  currency: 'USD',
  kind: 'stock',
  symbol: 'TESTX',
  name: '动态测试股票',
  category: '股票',
  sector: '信息技术',
  industry: '半导体',
}
const hk: Instrument = {
  id: 'HKEX:etf:3456.HK:HKD',
  market: 'HK',
  exchange: 'HKEX',
  currency: 'HKD',
  kind: 'etf',
  symbol: '3456.HK',
  name: '测试基金',
  category: 'ETF',
  sector: '指数基金',
  isin: 'HK0000000001',
}
const coin: Instrument = {
  id: 'COINLORE:crypto:C54768:USD',
  market: 'CRYPTO',
  exchange: 'COINLORE',
  currency: 'USD',
  kind: 'crypto',
  symbol: 'TEST',
  name: '同名甲',
  category: '加密资产',
  sector: '其他',
}
const cn: Instrument = {
  id: 'BSE:stock:920999.BJ:CNY',
  market: 'CN',
  exchange: 'BSE',
  currency: 'CNY',
  kind: 'stock',
  symbol: '920999.BJ',
  name: '测试公司',
  category: '股票',
  sector: '待分类',
}
function priced(q: Instrument, price = 22) {
  return {
    ...q,
    ref: 'source-only',
    quote: { id: q.id, price, source: '公开行情', mode: 'delayed' as const, timestamp: stamp },
  }
}
it('过渡名册不与旧持仓互借价格，保留交易和按原名称恢复的历史记录', () => {
  const old = {
    ...us,
    id: 'NASDAQ:stock:RYET:USD',
    symbol: 'RYET',
    name: 'Ruanyun Edai Technology Inc. - Class A Ordinary Shares',
  }
  const mixed = { ...old, name: 'Formind Group Inc. - Class A Ordinary Shares' }
  const p = portfolio(old)
  const saved = JSON.stringify(p)
  expect(stageInstrument(priced(mixed))).toBe(false)
  expect(stagedInstrument()).toBeUndefined()
  expect(mergePublicPrices(p, [], prices(priced(mixed)), undefined, now)).toEqual([])
  expect(mergePublicPrices(p, [quoteFor(priced(mixed))], prices(), undefined, now)).toEqual([])
  expect(
    mergePublicPrices(
      portfolio(mixed),
      [quoteFor(priced(old))],
      prices(priced(old)),
      undefined,
      now,
    ),
  ).toEqual([])
  expect(mergePublicPrices(p, [], prices(priced(old)), undefined, now)[0]?.price).toBe(22)
  expect(JSON.stringify(p)).toBe(saved)
})
function portfolio(...instruments: Instrument[]) {
  const p = newCity('全市场组合', '0')
  for (const i of instruments) {
    const row = transaction('set', '10', quoteFor(i), '2', i.currency === 'USD' ? '1' : '0.125')
    row.timestamp = stamp
    p.transactions.push(row)
  }
  return { ...p, instruments }
}
function prices(...items: (WorldItem & Instrument)[]): PublicPrices {
  const groups = new Map<Instrument['market'], Map<string, WorldItem & Instrument>>()
  for (const i of items) {
    const entries = groups.get(i.market) ?? new Map()
    entries.set(i.id, i)
    groups.set(i.market, entries)
  }
  return groups
}

afterEach(clearStagedInstrument)
describe('全市场账户', () => {
  it('同市场多来源互不擦除，合并后仅选择时效内的最新有效报价', () => {
    const book = portfolio(us)
    const live = priced(us, 33),
      file = priced(us, 19)
    file.quote.source = '本机文件 · 示例'
    file.quote.timestamp = new Date(now - 60000).toISOString()
    const shown = (time = now) => mergePublicPrices(book, [], publicPrices(), undefined, time)
    try {
      setPublicPrices('US', [live])
      setPublicPrices('US', [file], 'file')
      expect(shown()[0].price).toBe(33)
      expect(nextPriceExpiry(shown())).toBe(now + 14 * 86400000 + 1)
      setPublicPrices('US', [], 'file')
      expect(shown()[0].price).toBe(33)
      setPublicPrices('US', [file], 'file')
      setPublicPrices('US', [us])
      expect(shown()[0].price).toBe(19)
      setPublicPrices('US', [priced(us, 400)], 'sample')
      expect(shown()[0].price).toBe(19)
      setPublicPrices('US', [us], 'file')
      expect(shown()).toEqual([])
      setPublicPrices('US', [file], 'file')
      setPublicPrices('US', [live], 'east')
      expect(shown()[0].price).toBe(33)
      expect(shown(now + 14 * 86400000 + 1)).toEqual([])
      setPublicPrices('US', [], 'east')
      expect(shown()[0].price).toBe(19)
      setPublicPrices('US', [], 'file')
      expect(shown()).toEqual([])
    } finally {
      for (const source of ['file', 'east', 'public'] as const) setPublicPrices('US', [], source)
    }
  })
  it('跨源 ISIN 冲突或代币编号与符号错配，不得以新身份覆盖旧交易', () => {
    const book = portfolio(hk),
      old = priced(hk, 12)
    const reissued = { ...hk, isin: 'HK0000000002' }
    const other = priced(reissued, 55)
    other.quote.source = '本机文件 · 示例'
    const relabeled = { ...coin, symbol: 'OTHER' }
    try {
      setPublicPrices('HK', [old])
      setPublicPrices('HK', [other], 'file')
      expect(mergePublicPrices(book, [], publicPrices(), undefined, now)[0].price).toBe(12)
      expect(
        mergePublicPrices(portfolio(reissued), [], publicPrices(), undefined, now)[0].price,
      ).toBe(55)
      expect(() => metadataFor(book, publicPrices(), other)).toThrow('身份不符')
      expect(() => metadataFor({ ...book, instruments: undefined }, publicPrices())).toThrow(
        '身份冲突',
      )
      expect(
        mergePublicPrices(
          portfolio({ ...hk, isin: undefined }),
          [],
          publicPrices(),
          undefined,
          now,
        ),
      ).toEqual([])
      setPublicPrices('HK', [])
      expect(mergePublicPrices(book, [], publicPrices(), undefined, now)).toEqual([])
      setPublicPrices('CRYPTO', [priced(relabeled, 9)], 'file')
      const coins = portfolio(coin)
      expect(mergePublicPrices(coins, [], publicPrices(), undefined, now)).toEqual([])
      expect(() => metadataFor(coins, publicPrices(), relabeled)).toThrow('身份不符')
    } finally {
      setPublicPrices('HK', [])
      setPublicPrices('HK', [], 'file')
      setPublicPrices('CRYPTO', [], 'file')
    }
  })
  it('同名代币在账户和历史视图标签保留编号，股票代码保持原样', () => {
    expect(assetLabel(coin.id, coin.symbol)).toBe('TEST · C54768')
    expect(assetLabel('COINLORE:crypto:C331:USD', coin.symbol)).toBe('TEST · C331')
    expect(assetLabel(us.id, us.symbol)).toBe(us.symbol)
  })
  it('本机报价只在有效期内参与估值，过期和试用文件不覆盖公开行情', () => {
    const day = 86400000
    for (const item of [us, coin]) {
      const book = portfolio(item)
      const price = priced(item)
      const file = { ...price, quote: { ...price.quote, source: '本机文件 · 授权报价' } }
      const ttl = (item.market === 'CRYPTO' ? 1 : 14) * day
      const chosen = mergePublicPrices(book, [], prices(file), undefined, now + ttl)
      expect(nextPriceExpiry(chosen)).toBe(now + ttl + 1)
      expect(valuation(book, openPositions(book), chosen, true).summary?.total).toBe(44)
      expect(mergePublicPrices(book, chosen, prices(file), undefined, now + ttl + 1)).toEqual([])
      expect(
        mergePublicPrices(
          book,
          [],
          prices({ ...file, quote: { ...file.quote, source: '本机文件 · MarketParquet' } }),
          undefined,
          now,
        ),
      ).toEqual([])
      const live = quoteFor({
        ...price,
        quote: { ...price.quote, price: 31, timestamp: new Date(now + 60000).toISOString() },
      })
      expect(mergePublicPrices(book, [live], prices(file), undefined, now + ttl + 1)[0].price).toBe(
        31,
      )
      expect(mergePublicPrices(book, [live], prices(file), undefined, now + 60000)[0].price).toBe(
        31,
      )
      expect(mergePublicPrices(book, [], prices(file), undefined, now - 61000)).toEqual([])
    }
  })
  it('从目录加入，保留本地身份和历史成本，拒绝证券类别、试用估值与过期报价', () => {
    expect(stageInstrument({ ...us, kind: 'security' })).toBe(false)
    expect(stageInstrument({ ...hk, currency: 'EUR' })).toBe(false)
    const item = priced(us)
    expect(stageInstrument(item)).toBe(true)
    expect(stagedInstrument()?.id).toBe(item.id)
    const ledger = portfolio(us)
    const p = metadataFor({ ...ledger, instruments: undefined }, prices(), item)
    expect(p.instruments).toEqual([us])
    const data = mergePublicPrices(p, [], prices(item), undefined, now)
    expect(valuation(p, openPositions(p), data, true).summary?.total).toBe(44)
    const trial = { ...item, quote: { ...item.quote, source: 'MarketParquet · 试用' } }
    for (const row of [
      trial,
      { ...item, symbol: 'other' },
      { ...item, quote: { ...item.quote, price: 0 } },
      { ...item, quote: { ...item.quote, id: 'other' } },
      { ...item, quote: { ...item.quote, timestamp: '2025-01-03T00:00Z' } },
    ]) {
      expect(mergePublicPrices(p, [], prices(row), undefined, now)).toEqual([])
    }
    expect(valuation(p, openPositions(p), [quoteFor(trial)], true).summary).toBeUndefined()
    expect(valuation(p, openPositions(p), quotes, false).summary).toBeUndefined()
    expect(bookAtCost(p, quotes).total).toBe(20)
  })
  it('双重同名币、港股 ETF、A 股使用独立 ID，备份无行情时可恢复账本与快照', () => {
    const other = { ...coin, name: '同名乙', id: 'COINLORE:crypto:C99886:USD' }
    const p = portfolio(us, coin, other, cn, hk)
    const values = prices(...p.instruments.map((i, n) => priced(i, 20 + n)))
    const data = mergePublicPrices(p, [], values, undefined, now)
    const positions = openPositions(p)
    expect(valuation(p, positions, data, true).summary).toBeUndefined()
    const fxSource = {
      asOf: '2026-03-02',
      source: '测试',
      rates: { USD: 1, HKD: 0.125, CNY: 0.14 },
    }
    const result = valuation(p, positions, data, true, fxSource)
    expect(result.summary?.total).toEqual(138.44)
    expect(designCity(p, result.summary!, false)).toHaveLength(5)
    const shot = captureSnapshot(p, result.summary!, result.rates, true, fxSource, stamp)
    const text = serialize({ ...p, snapshots: [shot] })
    expect(JSON.parse(text).version).toBe(5)
    const copy = parseBackup(text, quotes, fx)
    expect(copy.id).not.toBe(p.id)
    expect(copy.transactions).toEqual(p.transactions)
    expect(buildHistory(copy, quotes).at(5).total).toBe(65)
    expect(snapshotSummary(copy, shot, quotes).total).toBe(138.44)
    expect(snapshotSummary(copy, shot, quotes).holdings[0].quote.industry).toBe('半导体')
    expect(activePositions(copy, quotes).map((i) => i.id)).toEqual(p.instruments.map((i) => i.id))
    expect(
      mergePublicPrices(p, [], prices({ ...priced(hk), isin: 'HK0000001111' }), undefined, now),
    ).toEqual([])
  })
  it('验证档案、结构和快照，拒绝伪造报价、动态覆盖内置目录及无来源资产', () => {
    const p = portfolio(us)
    const data = JSON.parse(serialize(p))
    for (const list of [
      [us, us],
      [],
      [us, hk],
      [priced(us)],
      [{ ...us, ref: 'private' }],
      [{ ...us, symbol: 'WRONG' }],
      [{ ...us, exchange: 'HKEX' }],
      [{ ...us, currency: 'CNY' }],
      [{ ...us, market: 'CN' }],
    ]) {
      const bad = { ...data, portfolio: { ...data.portfolio, instruments: list } }
      expect(() => parseBackup(JSON.stringify(bad), quotes, fx)).toThrow()
    }
    expect(() => parseBackup(JSON.stringify({ ...data, version: 4 }), quotes, fx)).toThrow()
    const builtIn = instrumentOf({ ...quotes[0], kind: 'stock', category: '股票' })
    expect(() => parseBackup(serialize(portfolio(builtIn)), quotes, fx)).toThrow('覆盖')
    expect(() => metadataFor({ ...p, instruments: undefined }, prices(), hk)).toThrow('加载')
  })
  it('CSV 可对已加载的目录代码记账，清仓与拆股期间始终保留资产身份', () => {
    const p = newCity('测试城市', '0')
    p.transactions = parseCsv(
      'timestamp,type,assetId,currency,quantity,price,fee,fxRate\n' +
        stamp +
        ',set,' +
        us.id +
        ',USD,3,10,0,1',
    )
    const imported = metadataFor(p, prices(us))
    const split = appendSplit(imported, quoteFor(us), '2026-03-03T12:00:00Z', {
      id: 'split-test',
      mode: 'market',
      quantityAdjusted: false,
      factor: '2',
    })
    expect(openPositions(split)[0].quantity).toBe('6')
    const sale = transaction('sell', '6', quoteFor(us), '6')
    sale.timestamp = '2026-03-04T12:00:00Z'
    const copy = parseBackup(
      serialize({ ...split, transactions: [...split.transactions, sale] }),
      quotes,
      fx,
    )
    expect(valuation(copy, openPositions(copy), [], true).summary?.total).toBe(36)
    expect(buildHistory(copy, quotes).at(2).holdings[0].quote.symbol).toBe(us.symbol)
  })
})
