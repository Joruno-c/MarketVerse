import { expect, it, vi } from 'vitest'
import {
  anchorKey,
  atlasAnchorPrefix,
  atlasObservations,
  atlasPreferenceKey,
  readAnchor,
  removeAtlasObservation,
  writeAnchor,
  type AnchorRecord,
} from './anchors'

const timestamp = '2026-12-11T00:10:00Z'
const sample: AnchorRecord = {
  version: 1,
  market: 'US',
  id: 'NASDAQ:stock:TESTX:USD',
  exchange: 'NASDAQ',
  currency: 'USD',
  source: '本机文件 · 目录',
  basis: 'reviewed',
  x: 1,
  z: 2,
  seed: 0,
  width: 1.2,
  scale: 'cap-log-v1',
  gain: 2,
  start: {
    price: 100,
    time: '2026-12-10T18:00:00Z',
    factor: 1,
    cap: null,
    baseHeight: 3,
    high: 130,
  },
  last: { price: 120, time: timestamp, factor: 1, change: null },
  active: 'start',
  confirmations: [],
}
function memory() {
  const data = new Map<string, string>()
  const storage = {
    get length() {
      return data.size
    },
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
    removeItem: vi.fn((key: string) => {
      data.delete(key)
    }),
  }
  return { data, storage }
}

it('管理只读取指定版图命名空间，保留精选、未知版本和账本数据', () => {
  const { storage, data } = memory()
  const unrelated = [
    anchorKey(sample),
    'marketverse.atlas.2.future',
    'marketverse.atlas.11.future',
    'ledger',
  ]
  for (const key of unrelated) data.set(key, '不应读取')
  const another = {
    ...sample,
    source: '另一来源',
    last: { ...sample.last, time: '2026-12-11T01:00:00Z' },
  }
  for (const value of [sample, another]) data.set(anchorKey(value, 'atlas'), JSON.stringify(value))
  data.set(atlasAnchorPrefix + 'bad', '{')
  data.set(atlasAnchorPrefix + 'mismatch', JSON.stringify(sample))
  const list = atlasObservations(storage)
  expect(list.rows.map((row) => row.record)).toEqual([another, sample])
  expect(list.invalid).toBe(2)
  for (const key of unrelated) expect(storage.getItem).not.toHaveBeenCalledWith(key)
  const before = new Map(data)
  before.delete(anchorKey(sample, 'atlas'))
  expect(removeAtlasObservation(list.rows[1], storage)).toBe('removed')
  expect(storage.removeItem).toHaveBeenCalledTimes(1)
  expect(data).toEqual(before)
  expect(removeAtlasObservation(list.rows[1], storage)).toBe('changed')
  expect(data).toEqual(before)
})

it('移除前重新核对模式和完整原文，拒绝过期或被改写的确认', () => {
  const { storage, data } = memory()
  const first = writeAnchor(sample, { raw: null }, storage, 'atlas')
  expect(first.error).toBeUndefined()
  const [snapshot] = atlasObservations(storage).rows
  for (const value of ['1', 'future']) {
    data.set(atlasPreferenceKey, value)
    expect(atlasObservations(storage).unknownPreference).toBe(value !== '1')
    expect(removeAtlasObservation(snapshot, storage)).toBe('active')
  }
  data.delete(atlasPreferenceKey)
  const changed = { ...sample, last: { ...sample.last, price: 111 } }
  expect(removeAtlasObservation({ ...snapshot, record: changed }, storage)).toBe('invalid')
  expect(writeAnchor(changed, first, storage, 'atlas').error).toBeUndefined()
  expect(removeAtlasObservation(snapshot, storage)).toBe('changed')
  expect(storage.removeItem).not.toHaveBeenCalled()
  expect(readAnchor(sample, storage, 'atlas').record).toEqual(changed)
})

it('损坏、未知结构和无法信任的版图记录不展示、不覆盖、不移除', () => {
  const { storage, data } = memory()
  const fixtures = [
    { ...sample, version: 2 },
    { ...sample, foreign: true },
    { ...sample, alternate: sample.start },
    { ...sample, basis: 'simulation' },
    { ...sample, basis: 'spot' },
    { ...sample, id: 'UNKNOWN:stock:TESTX:USD', exchange: 'UNKNOWN' },
    { ...sample, market: 'HK' },
    { ...sample, id: 'NASDAQ:security:TESTX:USD' },
    { ...sample, source: '伪装\u202e来源' },
    { ...sample, source: '  ' },
    { ...sample, last: { ...sample.last, price: 131 } },
    { ...sample, last: { ...sample.last, factor: 0.5 } },
    { ...sample, last: { ...sample.last, time: '2026-12-09T20:30:00Z' } },
    { ...sample, confirmations: [{ day: '2026-12-11', at: timestamp, ratio: 1 }] },
    { ...sample, source: 'EODHD · 交易日收盘' },
  ]
  for (const value of fixtures) {
    const record = value as AnchorRecord
    const raw = JSON.stringify(value)
    const key = anchorKey(record, 'atlas')
    data.clear()
    data.set(key, raw)
    expect(atlasObservations(storage)).toMatchObject({ rows: [], invalid: 1 })
    const prior = readAnchor(record, storage, 'atlas')
    expect(prior.error).toBeTruthy()
    expect(writeAnchor(sample, prior, storage, 'atlas').error).toBeTruthy()
    expect(removeAtlasObservation({ record, raw }, storage)).toBe('invalid')
    expect(data.get(key)).toBe(raw)
  }
})

it('接受交易所股票、ETF、可核对的拆股和受支持的加密现货身份', () => {
  const { storage } = memory()
  const examples: AnchorRecord[] = [
    {
      ...sample,
      source: 'EODHD · 交易日收盘',
      last: { ...sample.last, price: 60, factor: 2 },
      confirmations: [{ day: '2026-12-11', ratio: 2, at: timestamp }],
    },
    { ...sample, market: 'HK', id: 'HKEX:stock:0700.HK:HKD', currency: 'HKD', exchange: 'HKEX' },
    { ...sample, market: 'CN', id: 'SSE:etf:510300.SH:CNY', currency: 'CNY', exchange: 'SSE' },
    {
      ...sample,
      market: 'CRYPTO',
      id: 'COINLORE:crypto:C90:USD',
      exchange: 'COINLORE',
      basis: 'spot',
    },
    { ...sample, market: 'CRYPTO', id: 'KRAKEN:crypto:BTC:USD', exchange: 'KRAKEN', basis: 'spot' },
  ]
  for (const value of examples) {
    expect(writeAnchor(value, { raw: null }, storage, 'atlas').error).toBeUndefined()
    expect(readAnchor(value, storage, 'atlas').record).toEqual(value)
  }
  expect(atlasObservations(storage).rows).toHaveLength(examples.length)
})
