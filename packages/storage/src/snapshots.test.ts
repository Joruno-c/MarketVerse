import { expect, it } from 'vitest'
import {
  appendSplit,
  buildHistory,
  defaultThresholds,
  snapshotMetrics,
  type CitySnapshot,
  type Portfolio,
} from '@marketverse/portfolio-engine'
import type { Quote } from '@marketverse/shared'
import {
  MAX_SNAPSHOTS,
  makeSnapshotReader,
  parseBackup,
  parseCsv,
  savePortfolio,
  serialize,
  snapshotSummary,
} from './index'
import { checkSnapshots } from './snapshots'

// Deliberately unrelated current prices, currency conversion and provider metadata.
const us: Quote = {
  id: 'NAS:stock:ABC:USD',
  market: 'US',
  exchange: 'NAS',
  symbol: 'ABC',
  name: '示例一',
  kind: 'stock',
  sector: '金融',
  currency: 'USD',
  mode: 'demo',
  source: '今日行情',
  timestamp: '2026-01-01T00:00:00Z',
  price: 9000,
  change: 12,
  absoluteChange: 150,
  volume: 1000,
  turnover: 5000,
  marketCap: 80000,
  rvol: 5,
}
const hk: Quote = {
  ...us,
  id: 'HK:stock:1234:HKD',
  market: 'HK',
  exchange: 'HK',
  symbol: '1234',
  name: '示例二',
  currency: 'HKD',
}
const catalog = [us, hk]
const rates = { USD: 1, HKD: 0.14, CNY: 0.15 }
const read = (text: string) => parseBackup(text, catalog, rates)
const stamp = (seconds: number) => new Date(Date.UTC(2025, 6, 11, 10, 0, seconds)).toISOString()
const header = 'timestamp,type,assetId,currency,quantity,price,fee,fxRate'

function ledger(): Portfolio {
  return {
    id: crypto.randomUUID(),
    name: '港湾',
    transactions: parseCsv(
      [
        header,
        '2025-07-10T02:00:00Z,deposit,,USD,1,100,0,1',
        '2025-07-10T03:00:00Z,buy,' + us.id + ',USD,2,11,1,1',
        '2025-07-11T16:00:00+08:00,set,' + hk.id + ',HKD,2,100,0,0.1',
      ].join('\n'),
    ),
    manual: false,
    layout: { cash: { x: 0, z: 0 } },
    thresholds: [...defaultThresholds],
  }
}

function snapshot(mode: CitySnapshot['mode'] = 'market'): CitySnapshot {
  const demo = mode === 'demo'
  return {
    mode,
    size: 3,
    at: stamp(1),
    // 77 cash + 2 × 15 USD + 2 × 120 HKD × 0.125
    total: 137,
    marks: [
      {
        id: us.id,
        price: 15,
        mode: demo ? 'demo' : 'live',
        source: demo ? '模拟' : '测试实时源',
        timestamp: stamp(0),
        change: 2.25,
        rvol: 0.8,
      },
      {
        id: hk.id,
        price: 120,
        mode: demo ? 'demo' : 'delayed',
        source: demo ? '模拟' : '测试延迟源',
        timestamp: '2025-07-11T17:10:00+08:00',
      },
    ],
    rates: { USD: 1, HKD: 0.125 },
    ...(demo ? {} : { fxDate: '2025-07-10', fxSource: '测试参考汇率' }),
    layout: { cash: { x: 1, z: 0 }, [us.id]: { x: 0, z: 0 }, [hk.id]: { x: -2, z: 4 } },
    thresholds: [100, 250, 500, 750, 1000, 1500, 2000],
  }
}

function restore(snapshots: CitySnapshot[], base = ledger()) {
  return read(JSON.stringify({ version: 2, portfolio: { ...base, snapshots } }))
}

it.each(['market', 'demo'] as const)(
  'restores recorded %s prices, exchange rates and plots',
  (mode) => {
    const s = snapshot(mode)
    const original = { ...ledger(), snapshots: [s] }
    const copy = read(serialize(original))
    expect(copy.id).not.toBe(original.id)
    expect(copy).toEqual({ ...original, id: copy.id })
    const saved = copy.snapshots![0]
    expect(saved.layout).not.toEqual(copy.layout)
    expect(saved.thresholds).not.toEqual(copy.thresholds)
    const result = snapshotSummary(copy, saved, catalog)
    expect(result).toMatchObject({
      total: 137,
      cash: 77,
      profit: 17,
      holdings: [
        { value: 30, cost: 22, quote: s.marks[0] },
        { value: 30, cost: 20, quote: s.marks[1] },
      ],
    })
    const price = result.holdings[1].quote
    expect(price.change).toBeNaN()
    expect(price.rvol).toBeNaN()
    expect(price.volume).toBeNaN()
    expect(price.absoluteChange).toBeUndefined()
  },
)

it('keeps the old journal prefix when a backdated sale is appended', () => {
  const first = snapshot()
  const next = { ...snapshot(), at: stamp(2), size: 4, total: 134 }
  const original = { ...ledger(), snapshots: [first] }
  const sale = parseCsv(header + '\n2025-07-10T04:00:00Z,sell,' + us.id + ',USD,1,12,0,1')[0]
  const base = { ...original, transactions: [...original.transactions, sale] }
  const copy = restore([first, next], base)
  expect(() => checkSnapshots(copy, catalog, original)).not.toThrow()
  expect(buildHistory(copy, catalog).steps[3].tx?.id).toBe(sale.id)
  expect(snapshotSummary(copy, first, catalog)).toMatchObject({ cash: 77, total: 137 })
  expect(snapshotSummary(copy, next, catalog)).toMatchObject({ cash: 89, total: 134 })
  expect(snapshotMetrics([first, next], copy.transactions)).toBeUndefined()
  const altered = structuredClone(copy)
  altered.transactions[1].fee = '2'
  expect(() => checkSnapshots(altered, catalog, original)).toThrow()
})

it('reprices the same journal with fresh marks and FX, including when scrubbing in reverse', () => {
  const first = snapshot()
  const second = snapshot('demo')
  second.at = stamp(2)
  second.marks[0].price = 18
  second.rates.HKD = 0.15
  second.total = 149
  const p = restore([first, second])
  const seek = makeSnapshotReader(p, catalog)
  const previous = seek(first)
  expect(seek(second).holdings.map((h) => h.value)).toEqual([36, 36])
  expect(seek(second).holdings[0].quote.mode).toBe('demo')
  expect(seek(first)).toEqual(previous)
  expect(previous.holdings.map((h) => h.value)).toEqual([30, 30])
  expect(() => seek({ ...second, total: first.total })).toThrow()
})

it('restores empty and cash-only cities without marks or FX data', () => {
  const empty: CitySnapshot = {
    ...snapshot('demo'),
    mode: 'market',
    total: 0,
    size: 0,
    rates: { USD: 1 },
    marks: [],
    layout: {},
  }
  const cash = { ...empty, total: 100, size: 1, at: stamp(2), layout: { cash: { x: 1, z: 0 } } }
  const copy = restore([empty, cash])
  expect(snapshotSummary(copy, empty, catalog)).toMatchObject({ cash: 0, holdings: [] })
  expect(snapshotSummary(copy, cash, catalog)).toMatchObject({ cash: 100, holdings: [] })
  expect(() => restore([{ ...empty, layout: cash.layout }])).toThrow()
  expect(() => restore([{ ...cash, layout: {} }])).toThrow()
})

it('rejects inconsistent or missing marks and exchange rates, mixed modes and altered totals', () => {
  const s = snapshot()
  const [a, b] = s.marks
  const invalid: Partial<CitySnapshot>[] = [
    { total: 137.01 },
    { total: -1 },
    { marks: [a] },
    { marks: [a, b, b] },
    { marks: [a, { ...b, id: 'HK:stock:UNKNOWN:HKD' }] },
    { marks: [a, { ...b, price: 121 }] },
    { marks: [{ ...a, price: 0 }, b] },
    { marks: [{ ...a, change: -100 }, b] },
    { marks: [{ ...a, rvol: -1 }, b] },
    { marks: [{ ...a, mode: 'demo' }, b] },
    { marks: [{ ...a, timestamp: stamp(3600) }, b] },
    { marks: [{ ...a, source: ' ' }, b] },
    { mode: 'demo' },
    { rates: { USD: 1, HKD: 0.126 } },
    { rates: { USD: 1, HKD: 0 } },
    { rates: { USD: 1 } },
    { fxDate: undefined },
    { fxDate: '2025-07-12' },
    { fxSource: undefined },
    { fxSource: '测试\n来源' },
  ]
  for (const changes of invalid) expect(() => restore([{ ...s, ...changes }])).toThrow()
})

it('rejects untrusted history before any IndexedDB write', async () => {
  const initial = { ...ledger(), snapshots: [snapshot()] }
  const edited = structuredClone(initial)
  edited.snapshots[0].marks[0].price += 1
  await expect(savePortfolio(edited, catalog, rates, initial)).rejects.toThrow('快照')
})

it('compares sub-millisecond transactions and observations before millisecond truncation', () => {
  const at = (fraction: string) => '2025-07-11T10:00:00.' + fraction + 'Z'
  const first = { ...snapshot(), at: at('00021') }
  const next = { ...first, at: at('0003') }
  const p = ledger()
  p.transactions[2].timestamp = '2025-07-11T18:00:00.00021+08:00'
  expect(restore([first, next], p).snapshots).toHaveLength(2)
  expect(() => restore([next, first], p)).toThrow()
  expect(() => restore([{ ...first, at: at('00020') }], p)).toThrow()
})

it('rejects invalid plots, thresholds, observation order and journal boundaries', () => {
  const s = snapshot()
  for (const changes of [
    { thresholds: [1, 2, 3, 4, 5, 6, 6] },
    { layout: {} },
    { layout: { ...s.layout, cash: s.layout[us.id] } },
    { layout: { ...s.layout, cash: { x: -13, z: 0 } } },
    { layout: { ...s.layout, 'HK:stock:OTHER:HKD': { x: 12, z: 0 } } },
    { size: 4 },
    { size: 2.5 },
    { at: new Date(Date.now() + 24 * 3600 * 1000).toISOString() },
  ])
    expect(() => restore([{ ...s, ...changes }])).toThrow()
  expect(() => restore([s, s])).toThrow()
  expect(() => restore([s, { ...s, at: stamp(0) }])).toThrow()
  const cash = { ...s, size: 1, marks: [], total: 100, layout: { cash: { x: 0, z: 0 } } }
  expect(() => restore([s, { ...cash, at: stamp(2) }])).toThrow()
})

it('accepts the exact limit and rejects excess snapshots or marks', () => {
  const samples = Array.from({ length: MAX_SNAPSHOTS }, (_, i) => ({
    ...snapshot(),
    at: stamp(i + 1),
  }))
  expect(restore(samples).snapshots).toHaveLength(MAX_SNAPSHOTS)
  const over = [...samples, { ...snapshot(), at: stamp(MAX_SNAPSHOTS + 1) }]
  expect(() => restore(over)).toThrow()
  expect(() => serialize({ ...ledger(), snapshots: over })).toThrow('快照')
  const s = snapshot()
  expect(() =>
    serialize({ ...ledger(), snapshots: [{ ...s, marks: Array(193).fill(s.marks[0]) }] }),
  ).toThrow()
})

it('upgrades legacy v1 backups to v2 and enforces the version boundary', () => {
  const p = ledger()
  const legacy = read(JSON.stringify({ version: 1, portfolio: p }))
  expect(legacy).toEqual({ ...p, id: legacy.id })
  expect(legacy.snapshots).toBeUndefined()
  const upgraded = serialize(legacy)
  expect(JSON.parse(upgraded)).toEqual({ version: 2, portfolio: { ...legacy, snapshots: [] } })
  expect(read(upgraded)).toMatchObject({ transactions: legacy.transactions })
  for (const data of [
    { version: 1, portfolio: { ...p, snapshots: [snapshot()] } },
    { version: 2, portfolio: p },
    { version: 2, portfolio: { ...p, snapshots: [{ ...snapshot(), secret: 'unexpected' }] } },
    { version: 3, portfolio: { ...p, snapshots: [] } },
  ])
    expect(() => read(JSON.stringify(data))).toThrow()
})

it('日线标签按交易所日期核对拆股，保留既有的早期来源快照', () => {
  const action = { id: 'split-test', factor: '2', quantityAdjusted: true, mode: 'market' as const }
  // New York Jul 10, after the midnight UTC label of the Jul 11 reference.
  const base = appendSplit(ledger(), us, '2025-07-11T02:00:00Z', action)
  const s = { ...snapshot(), size: 4 }
  const p = { ...base, snapshots: [s] }
  Object.assign(s.marks[0], {
    source: 'AlphaDojo · 交易日参考价',
    timestamp: '2025-07-11T00:00:00Z',
  })
  expect(() => checkSnapshots(p, catalog)).not.toThrow()
  p.transactions[3] = { ...p.transactions[3], timestamp: '2025-07-11T08:00:00Z' }
  expect(() => checkSnapshots(p, catalog)).toThrow('快照')
  const older = appendSplit(ledger(), hk, '2025-07-10T23:00:00Z', action)
  older.transactions[2].timestamp = '2025-07-10T08:00:00Z'
  s.marks[0] = snapshot().marks[0]
  Object.assign(s.marks[1], {
    source: 'Global X · 基金持仓表参考市价',
    timestamp: '2025-07-11T00:00:00Z',
  })
  expect(() => checkSnapshots({ ...older, snapshots: [s] }, catalog)).not.toThrow()
  s.marks[1].source = 'AlphaDojo · 交易日参考价'
  expect(() => checkSnapshots({ ...older, snapshots: [s] }, catalog)).toThrow('快照')
})
