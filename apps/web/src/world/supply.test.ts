import type { WorldItem } from '@marketverse/shared'
import { expect, it } from 'vitest'
import { acceptsPrice } from './coverage'
import { quantityText, supplyRatio, supplySummary, tokenSupply } from './supply'

const asOf = '2026-11-12T09:22:00.000Z'
const data = {
  asOf,
  circulating: '1.1',
  total: '9007199254740992.000000000000000000000001',
  max: '9007199254740992.000000000000000000000002',
}
const item: WorldItem = {
  kind: 'crypto',
  market: 'CRYPTO',
  exchange: 'COINLORE',
  symbol: 'TEST',
  name: '示例',
  id: 'COINLORE:crypto:C42:USD',
  ref: '42',
  currency: 'USD',
  category: '加密资产',
  sector: '其他加密资产',
  cryptoSupply: data,
}

it('代币供应按目录时间、原币精度和供应商编号核对，不要求报价', () => {
  expect(tokenSupply(item)).toEqual(data)
  expect(quantityText(data.total)).toBe('9,007,199,254,740,992.000000000000000000000001')
  expect(acceptsPrice(item, 'missing')).toBe(true)
  expect(acceptsPrice(item, 'supplyBelow')).toBe(true)
  expect(acceptsPrice(item, 'supplyEqual')).toBe(false)
  expect(acceptsPrice(item, 'supplyComplete')).toBe(true)
  expect(supplyRatio(data.total, data.max)).toBe('>99.99%')
  expect(supplyRatio('0.000000000000000000000001', data.total)).toBe('<0.01%')
  expect(supplyRatio('0.66665', '1')).toBe('66.67%')
  expect(supplyRatio('2', '2')).toBe('100.00%')
})
it('缺上限、数量不一致、无供应和不同交易所分开统计', () => {
  for (const fields of [
    { total: data.max, max: data.total },
    { asOf: '2099-09-19T23:00:00.000Z' },
    { asOf: '2026-02-30T12:00:00.000Z' },
    { total: '1.09' },
    { max: '2e20' },
    { total: undefined, max: '1' },
    { circulating: '0' },
    { total: '2.000' },
    { total: '1'.repeat(37) },
  ]) {
    expect(tokenSupply({ ...item, cryptoSupply: { ...data, ...fields } })).toBeUndefined()
  }
  const none = { ...item, cryptoSupply: undefined }
  const partial = { ...item, cryptoSupply: { asOf, circulating: '1.1' } }
  const other = { ...item, exchange: 'KRAKEN' }
  expect(acceptsPrice(other, 'supplyNone')).toBe(false)
  expect(acceptsPrice({ ...item, ref: '41' }, 'supplyAll')).toBe(false)
  expect(acceptsPrice(none, 'supplyNoMax')).toBe(false)
  expect(acceptsPrice(partial, 'supplyNoMax')).toBe(true)
  expect(
    Object.fromEntries(supplySummary([item, partial, none, other]).map((r) => [r.key, r.n])),
  ).toEqual({
    supplyAll: 2,
    supplyComplete: 1,
    supplyCirculating: 2,
    supplyTotal: 1,
    supplyMax: 1,
    supplyBelow: 1,
    supplyNoMax: 1,
    supplyNone: 1,
  })
})
