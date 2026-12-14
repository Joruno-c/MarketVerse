import { it, expect } from 'vitest'
import { readVenueReport } from './venueReport'

const now = Date.parse('2026-12-14T04:12:30Z')
const item = { id: 'COINLORE:crypto:C123:USD', symbol: 'SYN', ref: '123' }
const checkedAt = new Date(now).toISOString()
const sample = {
  name: '合成市场',
  quote: 'USDT',
  usd: 0.015,
  price: 0.014,
  volumeUsd: 0,
  time: checkedAt,
}
const quality = {
  status: 'warning',
  level: 'low',
  exchanges: 1,
  pairs: 2,
  asOf: checkedAt,
  stale: false,
}
const data = { id: item.id, checkedAt, markets: [sample], quality }
const read = (x: unknown) => readVenueReport(x, item, now)
it('允许来源分开到达，严格区分无明细、零成交额和陈旧数据', () => {
  expect(read(data)).toEqual(data)
  expect(read({ id: item.id, checkedAt, markets: [] }).quality).toBeUndefined()
  expect(
    read({
      id: item.id,
      checkedAt,
      quality: { status: 'stale', stale: true, asOf: '2026-10-01T00:00:00Z' },
    }).markets,
  ).toBeUndefined()
})
it('拒绝来源串用、错误时间、超范围的金额和过期评级', () => {
  const old = new Date(now - 86400001).toISOString()
  for (const bad of [
    { id: 'COINLORE:crypto:C124:USD' },
    { checkedAt: new Date(now - 601000).toISOString() },
    { quality: { ...quality, asOf: old } },
    { quality: { ...quality, stale: true } },
    { quality: { ...quality, status: 'stale' } },
    { markets: Array(51).fill(sample) },
    { markets: undefined, quality: undefined },
    { holdings: [] },
  ])
    expect(() => read({ ...data, ...bad })).toThrow()
  for (const bad of [
    { price: NaN },
    { usd: 0 },
    { usd: Infinity },
    { quote: 'Ｓｙｎ' },
    { name: 'bad\nname' },
    { time: old },
    { volumeUsd: -1 },
    { time: '2026-12-14T04:14:30Z' },
  ])
    expect(() => read({ ...data, markets: [{ ...sample, ...bad }] })).toThrow()
})
