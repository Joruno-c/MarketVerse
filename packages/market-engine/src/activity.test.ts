import { describe, expect, it } from 'vitest'
import type { Market, MinuteWindow, Quote } from '@marketverse/shared'
import { activityFor, activityScale, minuteSeries, relativeMinuteVolume } from './activity'
import { comparableStarts, marketSession, MINUTE } from './session'
import { quotes, tick } from './demo'

const at = Date.parse('2026-12-11T15:00:10Z')
const start = Date.parse('2026-12-11T14:59:00Z')
const stock = quotes.find((q) => q.market === 'US')!
const live: Quote = {
  ...stock,
  mode: 'live',
  timestamp: new Date(at).toISOString(),
  source: 'Finnhub',
}
function sample(n = 20, volume = 180): MinuteWindow {
  return {
    ...minuteSeries(live),
    current: { start, volume },
    history: comparableStarts('US', start)
      .slice(0, n)
      .map((minute) => ({ start: minute, volume: 100 })),
  }
}
describe('交易所本地时钟', () => {
  it.each([
    ['US', '2026-12-11T14:29:00Z', 'Closed'],
    ['US', '2026-12-11T14:30:00Z', 'Open'],
    ['US', '2026-11-27T18:00:00Z', 'Closed'],
    ['US', '2026-12-25T15:30:00Z', 'Closed'],
    ['US', '2026-06-15T20:00:00Z', 'Closed'],
    ['US', '2026-06-15T13:30:00Z', 'Open'],
    ['HK', '2026-12-11T01:17:00Z', 'Auction'],
    ['HK', '2026-12-11T04:30:00Z', 'Break'],
    ['HK', '2026-12-24T04:03:00Z', 'Auction'],
    ['HK', '2026-12-24T05:30:00Z', 'Closed'],
    ['HK', '2026-12-11T08:09:00Z', 'Unknown'],
    ['HK', '2027-02-05T05:30:00Z', 'Closed'],
    ['HK', '2027-02-09T02:30:00Z', 'Closed'],
    ['HK', '2027-02-10T02:30:00Z', 'Open'],
    ['CN', '2026-12-11T03:45:00Z', 'Break'],
    ['CN', '2026-12-11T05:00:00Z', 'Open'],
    ['CN', '2026-12-11T06:57:00Z', 'Auction'],
    ['CN', '2026-02-23T02:30:00Z', 'Closed'],
    ['CRYPTO', '2026-12-12T04:30:00Z', 'Open'],
    ['HK', '2099-10-05T01:30:00Z', 'Unknown'],
  ] as const)('%s %s 处于 %s', (m, time, status) => {
    expect(marketSession(m, Date.parse(time))).toBe(status)
  })
  it('跨纽约夏令时按当地相同分钟匹配，不固定减 24 小时', () => {
    expect(comparableStarts('US', Date.parse('2026-03-09T14:15:00Z'))[0]).toBe(
      Date.parse('2026-03-06T15:15:00Z'),
    )
    expect(comparableStarts('US', Date.parse('2026-11-02T15:15:00Z'))[0]).toBe(
      Date.parse('2026-10-30T14:15:00Z'),
    )
  })
  it('不采入半天市、非完整分钟、非交易时段和超出最近 20 个可比日的样本', () => {
    expect(comparableStarts('US', Date.parse('2026-11-27T15:00:00Z'))).toHaveLength(0)
    expect(comparableStarts('US', Date.parse('2026-11-30T15:00:00Z'))[0]).toBe(
      Date.parse('2026-11-25T15:00:00Z'),
    )
    const w = sample()
    w.history.push(
      { start: Date.parse('2026-11-27T14:59:00Z'), volume: 2e6 },
      { start: Date.parse('2026-09-28T14:59:00Z'), volume: 2e6 },
      { start: start - 60_001, volume: 1e6 },
    )
    expect(relativeMinuteVolume(w, at)).toMatchObject({ samples: 20, rvol: 1.8 })
  })
  it('上午刚开盘、午休后第一分钟均不借用之前时段的量', () => {
    for (const [market, time] of [
      ['US', '2026-12-11T14:30:08Z'],
      ['CN', '2026-12-11T05:00:08Z'],
      ['HK', '2026-12-11T05:00:08Z'],
    ] as const) {
      const now = Date.parse(time)
      const w = sample()
      w.market = market
      w.current.start = now - 68000
      expect(relativeMinuteVolume(w, now)).toMatchObject({ samples: 0, volumeQuality: 'Missing' })
    }
  })
})
describe('按完整分钟计算相对成交活动', () => {
  it('四城默认演示用各自可比时段，价格和累计量不影响活动', () => {
    for (const q of quotes) {
      const info = activityFor(q)
      expect(info).toMatchObject({
        mode: 'Demo',
        marketStatus: 'Open',
        priceQuality: 'Fresh',
        volumeQuality: 'Fresh',
        samples: 20,
      })
      expect(info.rvol).toBeCloseTo(q.rvol)
      expect(activityFor({ ...q, price: q.price * 5, volume: q.volume * 100 })).toEqual(info)
      expect(activityFor(tick(q, 59)).activity).toEqual(info.activity)
    }
    expect(activityFor(tick(stock, 60)).volumeTime).not.toBe(activityFor(stock).volumeTime)
  })
  it.each([0, 0.3, 1, 4.6, 5, 10])('演示值 %s 按真实公式计算，临界值正确', (rvol) => {
    const all = activityFor(stock, { rvol, samples: 7 })
    expect(all.rvol).toBeCloseTo(rvol)
    expect(all.activity).toBeCloseTo(Math.min(1, Math.log1p(rvol) / Math.log(6)))
  })
  it('无效值、负值与缺量均不钳制为零，零成交量确实有效', () => {
    for (const value of [-1, Infinity, NaN]) expect(activityScale(value)).toBeUndefined()
    expect(relativeMinuteVolume(sample(5, 0), at)).toMatchObject({
      activity: 0,
      rvol: 0,
      volumeQuality: 'Fresh',
    })
    expect(activityFor(stock, { rvol: null })).toMatchObject({ volumeQuality: 'Missing' })
    for (const invalid of [-1, NaN, Infinity])
      expect(relativeMinuteVolume(sample(20, invalid), at)).toMatchObject({
        volumeQuality: 'Invalid',
      })
  })
  it('低于五个样本、均量为零或口径未知时没有 RVOL', () => {
    const w = sample(4)
    expect(relativeMinuteVolume(w, at).reason).toContain('数据不足')
    expect(relativeMinuteVolume(w, at).rvol).toBeUndefined()
    const zeros = sample(6)
    zeros.history.forEach((p) => (p.volume = 0))
    expect(relativeMinuteVolume(zeros, at).rvol).toBeUndefined()
    expect(relativeMinuteVolume({ ...zeros, unit: 'base' }, at).volumeQuality).toBe('Invalid')
  })
  it('一日只计一个同分钟样本，修订取最高版本，冲突忽略当天', () => {
    const w = sample(5)
    const point = w.history[1]
    w.history.push({ ...point })
    expect(relativeMinuteVolume(w, at).samples).toBe(5)
    w.history.push({ ...point, volume: 110 })
    expect(relativeMinuteVolume(w, at).samples).toBe(4)
    w.history.push({ ...point, volume: 95, revision: 2 }, { ...point, volume: 99, revision: 1 })
    expect(relativeMinuteVolume(w, at)).toMatchObject({ samples: 5, mean: 99 })
    w.history.push({ ...point, volume: -5, revision: 3 })
    expect(relativeMinuteVolume(w, at)).toMatchObject({ samples: 4 })
  })
  it('负量修订淘汰当前分钟，价格质量不受影响', () => {
    const q = { ...live, minutes: sample(), invalidMinute: start }
    expect(activityFor(q, { now: at })).toMatchObject({
      priceQuality: 'Fresh',
      volumeQuality: 'Invalid',
      samples: 0,
    })
    expect(activityFor(q, { now: at + MINUTE })).toMatchObject({
      priceQuality: 'Fresh',
      volumeQuality: 'Stale',
    })
    expect(activityFor({ ...live, marketStatus: 'Unknown' }, { now: at }).priceQuality).toEqual(
      'Stale',
    )
  })
  it('价格时间和完整分钟独立过期，连接状态独立于成交状态', () => {
    const q = { ...live, minutes: sample() }
    expect(activityFor(q, { now: at })).toMatchObject({
      mode: 'Live',
      rvol: 1.8,
      volumeQuality: 'Fresh',
      priceQuality: 'Fresh',
    })
    expect(
      activityFor({ ...q, timestamp: new Date(at - 600_000).toISOString() }, { now: at }),
    ).toMatchObject({
      priceQuality: 'Stale',
      volumeQuality: 'Fresh',
      rvol: 1.8,
      connection: 'Connected',
    })
    expect(activityFor(q, { now: at + MINUTE })).toMatchObject({
      priceQuality: 'Fresh',
      volumeQuality: 'Stale',
    })
    const partial = {
      ...q,
      minutes: { ...sample(), current: { start: start + MINUTE, volume: 900 } },
    }
    expect(activityFor(partial, { now: at }).rvol).toBeUndefined()
    expect(activityFor(q, { now: at, connection: 'Offline' })).toMatchObject({
      priceQuality: 'Stale',
      volumeQuality: 'Stale',
      connection: 'Offline',
    })
    expect(activityFor({ ...q, marketStatus: 'Halted' }, { now: at }).rvol).toBeUndefined()
    expect(activityFor(stock, { missingPrice: true }).activity).toEqual(activityFor(stock).activity)
  })
  it('真实行情忽略模拟开关和累计量，缺少完整分钟时不生成活动值', () => {
    const overrides = {
      now: at,
      rvol: 100,
      samples: 20,
      missingPrice: true,
      marketStatus: 'Halted' as const,
    }
    expect(activityFor(live, overrides).activity).toBeUndefined()
    expect(activityFor({ ...live, minutes: sample(5), volume: 1e12 }, overrides)).toMatchObject({
      samples: 5,
      rvol: 1.8,
      volume: 180,
      priceQuality: 'Fresh',
      marketStatus: 'Open',
    })
    const btc = {
      ...quotes.find((q) => q.market === 'CRYPTO')!,
      source: 'Kraken',
      exchange: 'KRAKEN',
      mode: 'live' as const,
    }
    expect(activityFor(btc).coverage).toBe('KRAKEN BTC/USD')
    expect(activityFor(btc).unit).toBe('BTC')
  })
  it('不同资产、交易市场、单位、来源、覆盖范围及拆股处理不能混用', () => {
    for (const change of [
      { id: 'other' },
      { market: 'CN' as Market },
      { source: 'another' },
      { coverage: 'unknown' },
      { unit: 'base' as const },
      { basis: 'split:2' },
    ]) {
      const info = activityFor({ ...live, minutes: { ...sample(), ...change } }, { now: at })
      expect(info.volumeQuality).toBe('Invalid')
      expect(info.activity).toBeUndefined()
    }
    expect(
      activityFor({ ...live, minutes: sample() }, { now: at, afterSplit: '2026-12-09' }).samples,
    ).toBe(2)
    expect(
      activityFor({ ...live, minutes: sample() }, { now: at, afterSplit: '2026-02-30' })
        .volumeQuality,
    ).toBe('Invalid')
  })
})
