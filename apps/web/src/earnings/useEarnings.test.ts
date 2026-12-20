import { expect, it } from 'vitest'
import { arrived, parseRecord, type EarningsRecord } from './useEarnings'

const row: EarningsRecord = {
  id: 'NASDAQ:stock:NVDA:USD',
  market: 'US',
  version: 1,
  day: '2024-06-01',
  source: '本地测试',
}
it('按上市地日期提醒，不提前推送，考虑纽约的冬令时与夏令时', () => {
  expect(arrived(row, Date.parse('2024-06-01T03:59:59Z'))).toBe(false)
  expect(arrived(row, Date.parse('2024-06-01T04:00:00Z'))).toBe(true)
  expect(arrived({ ...row, day: '2024-12-01' }, Date.parse('2024-12-01T04:59:59Z'))).toBe(false)
  for (const market of ['HK', 'CN'] as const) {
    expect(arrived({ ...row, market }, Date.parse('2024-05-31T15:59:59Z'))).toBe(false)
    expect(arrived({ ...row, market }, Date.parse('2024-05-31T16:00:00Z'))).toBe(true)
  }
})
it('严格核对本地财报记录的版本、标的、日期与来源', () => {
  const read = (diff: object) => parseRecord(JSON.stringify({ ...row, ...diff }), row.id)
  expect(read({ source: '  本地测试 ' })).toEqual(row)
  for (const diff of [
    { id: 'NASDAQ:stock:AAPL:USD' },
    { market: 'CRYPTO' },
    { version: 2 },
    { day: '2024-02-31' },
    { source: '   ' },
    { source: '<script>' },
    { source: 'abc\u202edata' },
    { source: 'x'.repeat(97) },
    { extra: '1' },
  ])
    expect(read(diff)).toBeUndefined()
  expect(parseRecord('bad', row.id)).toBeUndefined()
})
