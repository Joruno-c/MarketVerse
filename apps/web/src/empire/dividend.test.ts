import { expect, it } from 'vitest'
import { fx, quotes } from '@marketverse/market-engine'
import { appendSplit, buildHistory, summarize } from '@marketverse/portfolio-engine'
import { serialize, parseBackup, parseCsv, snapshotSummary } from '@marketverse/storage'
import { dividendExample, newCity, transaction, designCity } from './model'
import { captureSnapshot } from './recordings'

const stock = quotes.find((q) => q.symbol === 'NVDA')!
const other = quotes.find((q) => q.symbol === 'TSLA')!
const coin = quotes.find((q) => q.symbol === 'BTC')!
const at = '2025-05-12T15:00:00.000Z'

it('到账股息只增加现金、收入和损益，反复回放或跳转不会生成新流水或改变股票成本', () => {
  const p = dividendExample(quotes)
  const original = JSON.stringify(p)
  const history = buildHistory(p, quotes)
  expect(history.steps[5]).toMatchObject({
    tx: { type: 'dividend', price: '42.50', assetId: stock.id },
    total: 40042.5,
    cash: 10312.5,
    profit: 42.5,
    flow: 0,
    netInvested: 40000,
  })
  const before = history.at(4)
  expect(before).toMatchObject({ total: 40000, cash: 10270, dividends: 0 })
  const towers = designCity(p, before, false)
  for (let i = 0; i < 5; i++) {
    const after = history.at(5)
    expect(after).toMatchObject({
      cash: 10312.5,
      dividends: 42.5,
      contributions: 40000,
      profit: 42.5,
    })
    const next = designCity(p, after, false)
    expect(next.slice(0, -1)).toEqual(towers.slice(0, -1))
    expect(next.at(-1)!.height).toBeGreaterThan(towers.at(-1)!.height)
    expect(history.at(4)).toEqual(before)
  }
  expect(JSON.stringify(p)).toEqual(original)
})

it('现金股息按实际收款币种与历史汇率运算，可在卖出后收款，历史记录保留来源', () => {
  const p = newCity('卖出后到账', '0')
  p.transactions = [
    { ...transaction('set', '100', stock), timestamp: '2024-01-01T12:00:00Z' },
    { ...transaction('sell', '100', stock), timestamp: '2024-01-02T12:00:00Z' },
    ...Array.from({ length: 63 }, () => ({
      ...transaction('deposit', '1'),
      timestamp: '2024-01-03T12:00:00Z',
    })),
    { ...transaction('dividend', '10.05', stock), currency: 'HKD', fxRate: '0.1', timestamp: at },
  ]
  const result = summarize(p, quotes, fx)
  expect(result).toMatchObject({
    holdings: [],
    cash: 164.01,
    profit: 1.01,
    dividends: 1.01,
    contributions: 163,
  })
  const shot = captureSnapshot(p, result, fx, false, undefined, at)
  const restored = parseBackup(serialize({ ...p, snapshots: [shot] }), quotes, fx)
  expect(snapshotSummary(restored, shot, quotes)).toEqual(result)
  const history = buildHistory(restored, quotes)
  expect(history.at(66)).toEqual(result)
  expect(history.at(65).dividends).toBe(0)
  expect(designCity(p, result, false).map((t) => t.id)).toEqual(['cash'])
})

it('拒绝来源不存在、金额无效、时间早于首次持仓及错误资产类别的分红', () => {
  const p = dividendExample(quotes)
  const tx = p.transactions.at(-1)!
  for (const bad of [
    { assetId: other.id },
    { assetId: coin.id },
    { assetId: 'cash' },
    { assetId: '' },
    { price: '0' },
    { quantity: '2' },
    { fee: '1' },
    { type: 'deposit' as const },
    { timestamp: '2025-01-12T15:00:00Z' },
  ]) {
    const transactions = [...p.transactions.slice(0, -1), { ...tx, ...bad }]
    expect(() => summarize({ ...p, transactions }, quotes, fx)).toThrow()
  }
  const duplicate = { ...p, transactions: [...p.transactions, tx] }
  expect(() => summarize(duplicate, quotes, fx)).toThrow('重复')
})

it('第 4 版保留拆股、分红及分红前后的快照，旧版无来源股息不被猜测补写', () => {
  const p = dividendExample(quotes)
  const old = { ...p, transactions: p.transactions.slice(0, -1) }
  const before = captureSnapshot(
    old,
    summarize(old, quotes, fx),
    fx,
    false,
    undefined,
    '2025-04-14T15:00:00Z',
  )
  const after = captureSnapshot(p, summarize(p, quotes, fx), fx, false, undefined, at)
  const split = appendSplit({ ...p, snapshots: [before, after] }, stock, '2025-06-12T15:00:00Z', {
    id: 'split-1',
    mode: 'demo',
    factor: '2',
    quantityAdjusted: false,
  })
  const text = serialize(split)
  expect(JSON.parse(text).version).toBe(4)
  const restored = parseBackup(text, quotes, fx)
  expect(restored.transactions).toEqual(split.transactions)
  expect(snapshotSummary(restored, before, quotes).dividends).toBe(0)
  expect(snapshotSummary(restored, after, quotes).dividends).toBe(42.5)
  for (const version of [1, 2, 3]) {
    expect(() =>
      parseBackup(JSON.stringify({ ...JSON.parse(text), version }), quotes, fx),
    ).toThrow()
  }
  const unlinked = structuredClone(p)
  delete unlinked.transactions.at(-1)!.assetId
  const prior = serialize(unlinked)
  expect(JSON.parse(prior).version).toBe(2)
  const imported = parseBackup(prior, quotes, fx)
  expect(imported.transactions.at(-1)!.assetId).toBeUndefined()
  expect(summarize(imported, quotes, fx).dividends).toBe(42.5)
})

it('CSV 可显式提供分红来源，现金账户其他类型仍然拒绝来源编号', () => {
  const header = 'timestamp,type,assetId,currency,quantity,price,fee,fxRate\n'
  const linked = [at, 'dividend', stock.id, 'USD', 1, '42.50', 0, 1].join(',')
  const row = parseCsv(header + linked)[0]
  expect(row).toMatchObject({ type: 'dividend', price: '42.50', assetId: stock.id })
  expect(parseCsv(header + linked.replace(stock.id, ''))[0].assetId).toBeUndefined()
  for (const type of ['deposit', 'fee', 'withdrawal'])
    expect(() => parseCsv(header + linked.replace('dividend', type))).toThrow()
  expect(() => parseCsv(header + linked.replace(stock.id, coin.id))).toThrow()
})
