import { describe, expect, it } from 'vitest'
import type { ActivityInfo, Quote } from '@marketverse/shared'
import { activityFor } from './activity'
import { quotes } from './demo'
import { indicatorsFor } from './indicators'
import { materialize } from './listings'
import { turnoverSource, applyShareCount, type ShareCountEntry } from './turnover'

const pub = 'EODHD · 公开样本'
const priv = 'EODHD · 延迟'
const hk = 'Tushare · 港股日终'
const now = Date.parse('2026-12-11T16:00:00Z')
const weekend = Date.parse('2026-12-13T16:00:00Z')
function quote(symbol = 'AAPL', source = pub, time = now, volume = 10_000) {
  const listing = quotes.find((q) => q.symbol === symbol)!
  return materialize(listing.market, [
    {
      id: listing.id,
      mode: 'delayed',
      price: 125,
      volume,
      source,
      timestamp: new Date(time).toISOString(),
    },
  ])[0]
}
function context(q: Quote, clock = now) {
  const info = activityFor(q, { now: clock })
  const source = turnoverSource(q, info, clock)!
  return { info, source }
}
function confirmed(q: Quote, clock = now) {
  const { info, source } = context(q, clock)
  const { key, date, unit } = source
  const entry: ShareCountEntry = {
    key,
    date,
    unit,
    basis: 'total',
    confirmed: true,
    shares: 200_000,
  }
  return { info, source, entry }
}

describe('本页确认同期股本，不读取账本、不修改行情', () => {
  it('同日同源用最新累计量，保留零量和超过 100% 的有效换手', () => {
    const q = quote()
    const { info, source, entry } = confirmed(q)
    expect(info.volumeQuality).toBe('Missing') // no minute bar is needed for a daily quantity
    expect(source).toMatchObject({
      volume: 10_000,
      date: '2026-12-11',
      unit: '股',
      unitConfirmed: false,
    })
    expect(indicatorsFor(q, { info, now }).turnover).toBeUndefined()
    expect(applyShareCount(q, info, entry, now)).toEqual({
      basis: 'total',
      volume: 10_000,
      rate: 0.05,
      shares: 200_000,
      period: source.period,
    })
    expect(applyShareCount(q, info, { ...entry, basis: 'float' }, now)?.basis).toBe('float')
    for (const volume of [0, 5000, 1_000_000]) {
      const later = now + 16 * 60_000
      const next = quote('AAPL', pub, later, volume)
      expect(applyShareCount(next, activityFor(next, { now: later }), entry, later)?.rate).toBe(
        volume / entry.shares,
      )
    }
    expect(q.price).toBe(125)
    expect(q.volume).toBe(10_000)
    expect(indicatorsFor(q, { info, now }).turnover).toBeUndefined()
  })
  it('基金只接受总份额；分母、单位、日期、确认标志必须有效', () => {
    const q = quote('VTI')
    const { info, source, entry } = confirmed(q)
    expect(source.unit).toBe('份')
    expect(applyShareCount(q, info, entry, now)?.rate).toBe(0.05)
    const invalid: Partial<ShareCountEntry>[] = [
      { confirmed: false },
      { key: 'wrong' },
      { unit: '股' },
      { basis: 'float' },
      { date: '2026-12-10' },
      ...[0, -1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1].map((shares) => ({ shares })),
    ]
    for (const patch of invalid)
      expect(applyShareCount(q, info, { ...entry, ...patch }, now)).toBeUndefined()
    expect(applyShareCount(q, info, undefined, now)).toBeUndefined()
  })
  it('换源、换资产、跨交易日或改变拆股系数后以前的分母不再适用', () => {
    const q = quote()
    const { entry } = confirmed(q)
    const next = Date.parse('2026-12-14T15:00:00Z')
    for (const [other, clock] of [
      [quote('AMZN'), now],
      [quote('AAPL', priv), now],
      [{ ...q, splitFactor: 2 }, now],
      [quote('AAPL', pub, next), next],
    ] as const) {
      const { info, source } = context(other, clock)
      expect(source.key).not.toBe(entry.key)
      expect(applyShareCount(other, info, entry, clock)).toBeUndefined()
    }
  })
  it('拒绝模拟、分钟成交、假来源、缺量、非法交易日期和目录身份冲突', () => {
    const q = quote()
    const invalid: Partial<Quote>[] = [
      { mode: 'demo' },
      { mode: 'live', source: 'Finnhub' },
      { source: hk },
      { source: 'Kraken' },
      { exchange: 'other' },
      { currency: 'HKD' },
      { symbol: 'VTI' },
      { timestamp: '2026-11-31T16:00:00.000Z' },
      { timestamp: '2026-12-11T16:00:10.000Z' },
      { price: 0 },
      { splitFactor: 0 },
      ...[NaN, Infinity, -1, 0.3, Number.MAX_SAFE_INTEGER + 1].map((volume) => ({ volume })),
    ]
    for (const patch of invalid) expect(context({ ...q, ...patch }).source).toBeUndefined()
    expect(context(quote('NVDA', pub)).source).toBeUndefined()
    expect(context(quote('BTC', priv)).source).toBeUndefined()
  })
  it('无效行情、断线、停牌和拆股确认中暂停计算', () => {
    const q = quote()
    const { info, entry } = confirmed(q)
    const blocked: Partial<ActivityInfo>[] = [
      { priceQuality: 'Stale' },
      { priceTime: undefined },
      { provider: 'other' },
      { mode: 'Demo' },
      { marketStatus: 'Halted' },
      { connection: 'Reconnecting' },
      { connection: 'Offline' },
      { volumeQuality: 'Stale', reason: '拆股口径待确认' },
      { volumeQuality: 'Invalid' },
      { unit: '手' },
    ]
    for (const patch of blocked)
      expect(applyShareCount(q, { ...info, ...patch }, entry, now)).toBeUndefined()
    expect(applyShareCount(q, info, entry, now + 3600_001)).toBeUndefined()
  })
})
describe('按交易所日历核对快照日期', () => {
  it('周末沿用最近交易日快照，开市后过期，不能将盘中旧量冒充收盘量', () => {
    const friday = Date.parse('2026-12-11T21:00:00Z')
    const q = quote('AAPL', pub, friday)
    expect(context(q, weekend).source.date).toBe('2026-12-11')
    expect(context(quote(), weekend).source).toBeUndefined()
    expect(context(q, Date.parse('2026-12-14T14:31:00Z')).source).toBeUndefined()
    expect(
      context(quote('AAPL', pub, Date.parse('2026-12-12T21:00:00Z')), weekend).source,
    ).toBeUndefined()
  })
  it('美股按夏令时及半日市判定收市，纽约晚间不跨到次日', () => {
    for (const [closed, checked] of [
      ['2026-06-15T20:00:00Z', '2026-06-16T01:00:00Z'],
      ['2026-11-27T18:00:00Z', '2026-11-28T17:00:00Z'],
    ]) {
      const q = quote('TSLA', pub, Date.parse(closed))
      expect(context(q, Date.parse(checked)).source.date).toBe(closed.slice(0, 10))
    }
  })
  it('港股日线按交易日期编码且必须已收盘，官方明确股数', () => {
    const q = quote('0700.HK', hk, Date.parse('2026-12-11'))
    const { source, entry, info } = confirmed(q, weekend)
    expect(source).toMatchObject({
      unit: '股',
      unitConfirmed: true,
      date: '2026-12-11',
      period: '2026-12-11 日终',
    })
    expect(applyShareCount(q, info, entry, weekend)?.rate).toBe(0.05)
    expect(context(q, Date.parse('2026-12-11T06:00:00Z')).source).toBeUndefined()
    expect(
      context(quote('0700.HK', hk, Date.parse('2026-12-11T08:00:00Z')), weekend).source,
    ).toBeUndefined()
  })
  it('沪深快照必须在合法交易日，不能把午间休市时间当成成交', () => {
    const clock = Date.parse('2026-12-11T02:30:00Z')
    const q = quote('600519.SH', priv, clock)
    expect(context(q, clock).source).toMatchObject({
      unit: '股',
      unitConfirmed: false,
      date: '2026-12-11',
    })
    expect(context({ ...q, source: pub }, clock).source).toBeUndefined()
    const lunch = Date.parse('2026-12-11T04:00:00Z')
    expect(context(quote('600519.SH', priv, lunch), lunch).source).toBeUndefined()
  })
})
