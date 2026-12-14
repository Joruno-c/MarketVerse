import { describe, it, expect } from 'vitest'
import { calendarListing, type WorldItem } from '@marketverse/shared'
import { validateCalendar } from './dividendCalendar'

const now = Date.parse('2026-12-13T16:30:00Z')
const item: WorldItem = {
  id: 'SSE:stock:600099.SH:CNY',
  market: 'CN',
  exchange: 'SSE',
  symbol: '600099.SH',
  currency: 'CNY',
  name: '示例公司',
  kind: 'stock',
  category: '股票',
  sector: '工业',
  referenceShares: { date: '2026-12-11', count: 30000000, source: 'AlphaDojo' },
}
const source = {
  provider: 'AlphaDojo · 分红日历',
  href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
}
const reminder = {
  exDate: '2026-12-14',
  recordDate: '2026-12-11',
  perUnit: '0.123400',
  currency: 'CNY',
}
const data = {
  source,
  id: item.id,
  referenceDate: item.referenceShares!.date,
  checkedAt: new Date(now).toISOString(),
  reminders: [reminder],
}
const read = (diff: object) =>
  validateCalendar({ ...data, ...diff }, item.id, data.referenceDate, now)
describe('只读分红日历', () => {
  it('同一交易日标签，按沪港日期保留税前原字符串，不要求派发日', () => {
    expect(calendarListing(item, 'public')).toBe(true)
    for (const source of ['sample', 'east', 'file'] as const)
      expect(calendarListing(item, source)).toBe(false)
    for (const d of [
      { referenceShares: undefined },
      { market: 'HK' as const },
      { id: 'fake' },
      { exchange: 'BSE', symbol: '920001.BJ', id: 'BSE:stock:920001.BJ:CNY' },
    ])
      expect(calendarListing({ ...item, ...d }, 'public')).toBe(false)
    expect(read({})).toEqual(data)
    expect(read({ reminders: [] }).reminders).toEqual([])
    expect(
      read({
        reminders: [{ exDate: '2026-05-01', recordDate: '2026-05-04', payDate: '2026-05-06' }],
      }).reminders,
    ).toHaveLength(1)
  })
  it('拒绝其他股票、过时日历、伪造链接、重复或顺序错误、金额歧义及收款标记', () => {
    for (const d of [
      { id: 'fake' },
      { referenceDate: '2026-12-10' },
      { checkedAt: '2026-12-12T20:00:00Z' },
      { checkedAt: '2026-12-14T10:30:00Z' },
      { source: { ...source, href: source.href + '?key=ignored' } },
      { source: { ...source, provider: '发行人' } },
      { reminders: [reminder, reminder] },
      { reminders: [{ exDate: '2026-01-01' }, reminder] },
      ...[
        { perUnit: '0' },
        { perUnit: '1e-4' },
        { perUnit: 0.5 },
        { perUnit: '10.2', currency: undefined },
        { currency: 'HKD' },
        { eventId: 'can-not-post' },
        { exDate: '2026-12-15' },
        { exDate: '2026-02-30' },
        { payDate: '2026-12-13' },
        { exDate: '2026-11-01', payDate: '2026-12-01' },
      ].map((p) => ({ reminders: [{ ...reminder, ...p }] })),
    ])
      expect(() => read(d)).toThrow('日历')
  })
})

it('美股按纽约交易日期，只接收已除息且有派发日的日期对，拒绝未核实的税前金额、登记日与非普通股', () => {
  const id = 'NASDAQ:stock:STAR:USD'
  const us: WorldItem = {
    ...item,
    id,
    market: 'US',
    currency: 'USD',
    exchange: 'NASDAQ',
    ref: 'STAR',
    symbol: 'STAR',
    name: 'Example Corp.',
  }
  expect(calendarListing(us, 'public')).toBe(true)
  for (const patch of [
    { category: 'ETF' },
    { ref: 'EX' },
    { name: 'Example ADR' },
    { name: 'Example Trust Shares of Beneficial Interest' },
    { alias: '模拟债券ETF' },
    { name: 'Example Units' },
    { name: 'Test Series A Preferred Stock' },
    { exchange: 'NYSE' },
  ]) {
    expect(calendarListing({ ...us, ...patch }, 'public')).toBe(false)
  }
  const dates = { exDate: '2026-12-11', payDate: '2026-12-21' }
  const readDate = (diff: object) =>
    validateCalendar(
      { ...data, id, reminders: [{ ...dates, ...diff }] },
      id,
      data.referenceDate,
      now,
    )
  expect(readDate({}).reminders).toEqual([dates])
  for (const patch of [
    { exDate: '2026-12-14' },
    { payDate: undefined },
    { payDate: dates.exDate },
    { currency: 'USD', perUnit: '1' },
    { currency: 'CNY', perUnit: '2' },
    { recordDate: '2026-12-11' },
  ])
    expect(() => readDate(patch)).toThrow('日历')
  const hk = 'HKEX:stock:0123.HK:HKD'
  expect(() =>
    validateCalendar(
      { ...data, id: hk, reminders: [{ ...dates, currency: 'HKD', perUnit: '1' }] },
      hk,
      data.referenceDate,
      now,
    ),
  ).toThrow('日历')
})

it('原币分红与税前分红互斥，严格核验币种、折算标签和送转口径', () => {
  const us = 'NASDAQ:stock:ABCD:USD',
    hk = 'HKEX:stock:0700.HK:HKD'
  const dates = { exDate: '2026-10-07', payDate: '2026-11-09' }
  const check = (id: string, reported: object, extra = {}) =>
    validateCalendar(
      { ...data, id, reminders: [{ ...dates, reported, ...extra }] },
      id,
      data.referenceDate,
      now,
    ).reminders[0]
  const source = { amount: '0.20290000000001', currency: 'CNY', equivalentOmitted: true }
  expect(check(hk, source).reported).toEqual(source)
  expect(check(hk, { ...source, scripOptional: true }).reported?.scripOptional).toBe(true)
  expect(check(hk, { ...source, additionalSpecial: '0.0001' }).reported?.additionalSpecial).toBe(
    '0.0001',
  )
  expect(() => check(hk, { ...source, additionalSpecial: '1' }, { specialOnly: true })).toThrow(
    '日历',
  )
  expect(() => check(hk, { ...source, additionalSpecial: '1', scripOptional: true })).toThrow(
    '日历',
  )
  expect(() => check(us, { amount: '0.9', currency: 'USD', scripOptional: true })).toThrow('日历')
  expect(() =>
    read({ reminders: [{ ...reminder, specialOnly: true, sharesPerTen: { bonus: '2' } }] }),
  ).toThrow('日历')
  expect(() =>
    read({ reminders: [{ ...reminder, specialOnly: true, recordDate: undefined }] }),
  ).toThrow('日历')
  for (const additionalSpecial of [
    '0',
    '0.0',
    '-1',
    1,
    '1e6',
    '000.3',
    '1 USD',
    '1.0000000000000000000000001',
  ]) {
    expect(() => check(hk, { ...source, additionalSpecial })).toThrow('日历')
  }
  expect(check(us, { amount: '0.9800', currency: 'USD' }).reported?.amount).toBe('0.9800')
  for (const bad of [
    { amount: 2 },
    { amount: '0' },
    { amount: '-5' },
    { amount: '0001' },
    { amount: '1e2' },
    { amount: '1.00 HKD' },
    { currency: 'EUR' },
    { currency: 'HKD' },
    { equivalentOmitted: false },
    { fx: 8 },
    { account: 'unexpected' },
  ]) {
    expect(() => check(hk, { ...source, ...bad })).toThrow('日历')
  }
  expect(() => check(us, source)).toThrow('日历')
  expect(() => check(us, { ...source, currency: 'USD' })).toThrow('日历')
  expect(() => check(item.id, source)).toThrow('日历')
  expect(() => check(hk, source, { sharesPerTen: { bonus: '1' } })).toThrow('日历')
  expect(() => check(hk, source, { perUnit: '2', currency: 'CNY' })).toThrow('日历')
  for (const sharesPerTen of [
    {},
    { bonus: '0' },
    { bonus: '0.0000000' },
    { transfer: '100' },
    { transfer: '1e2' },
    { bonus: 5 },
    { bonus: '3', cash: 2 },
  ]) {
    expect(() => read({ reminders: [{ ...reminder, sharesPerTen }] })).toThrow('日历')
  }
  expect(() =>
    read({ reminders: [{ ...reminder, recordDate: undefined, sharesPerTen: { bonus: '1' } }] }),
  ).toThrow('日历')
})
