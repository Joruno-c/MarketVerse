import { expect, it } from 'vitest'
import { hkRestrictedCounter, hkRestrictedId } from './hkReadOnly'

it('guards temporary counters and historic IDs of complex products without claiming a price', () => {
  for (const id of [
    'HKEX:etf:7200.HK:HKD',
    'HKEX:stock:07200.HK:HKD',
    'HKEX:stock:7799.HK:HKD',
    'HKEX:etf:6228.HK:HKD',
    'HKEX:etf:7300.HK:HKD',
    'HKEX:etf:07500.HK:HKD',
    'HKEX:etf:7799.HK:USD',
    'HKEX:stock:6228.HK:HKD',
    'HKEX:stock:08551.HK:HKD',
    'HKEX:security:82999.HK:CNY',
  ]) {
    expect(hkRestrictedId(id)).toBe(true)
    expect(hkRestrictedCounter({ id, market: 'HK', symbol: id.split(':')[2] })).toBe(true)
  }
  for (const id of [
    'HKEX:stock:7672.HK:HKD',
    'HKEX:stock:7489.HK:HKD',
    'HKEX:etf:2800.HK:HKD',
    'HKEX:etf:7800.HK:HKD',
    'HKEX:security:7300.HK:HKD',
    'HKEX:security:6228.HK:HKD',
    'NYSE:stock:6228:USD',
  ])
    expect(hkRestrictedId(id)).toBe(false)
  expect(hkRestrictedCounter({ id: 'other', symbol: '2903.HK', market: 'HK' })).toBe(true)
})
