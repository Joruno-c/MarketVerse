import { expect, it } from 'vitest'
import type { Market, MarketStatus } from '@marketverse/shared'
import { marketClock, marketSession, MINUTE } from './session'

const at = (m: Market, start: string) => marketClock(m, Date.parse(start))!
it('港股半日市没有午休或下午盘，随机收市期间不猜收盘时刻', () => {
  const noon = '2026-12-31T12:00:00+08:00'
  expect(at('HK', '2026-12-31T09:21:00+08:00')).toMatchObject({
    kind: 'short',
    phase: 'Auction',
    until: 570,
    next: { date: '2026-12-31', minute: 570 },
  })
  expect(at('HK', '2026-12-31T11:59:59+08:00')).toMatchObject({ phase: 'Open', until: 720 })
  expect(at('HK', noon)).toMatchObject({ kind: 'short', phase: 'Auction', until: 728 })
  expect(at('HK', '2026-12-31T12:08:00+08:00')).toMatchObject({
    kind: 'short',
    phase: 'Random',
    until: 730,
    next: { date: '2027-01-04', minute: 570, at: Date.parse('2027-01-04T01:30Z') },
  })
  expect(at('HK', '2026-12-31T12:10:00+08:00').phase).toBe('After')
  expect(at('HK', '2026-12-30T12:00:00+08:00')).toMatchObject({
    kind: 'full',
    phase: 'Break',
    until: 780,
    next: { date: '2026-12-30', minute: 780 },
  })
  expect(at('HK', '2026-12-30T16:09:59+08:00').phase).toBe('Random')
})

it('A 股分清开盘集合、盘前间隔、午休和收盘集合竞价', () => {
  const cn = (time: string) => at('CN', '2026-12-31T' + time + ':00+08:00')
  expect(cn('09:14')).toMatchObject({ phase: 'Before', until: 555 })
  expect(cn('09:15')).toMatchObject({ phase: 'Auction', until: 565 })
  expect(cn('09:25')).toMatchObject({ phase: 'Interval', until: 570 })
  expect(cn('09:30')).toMatchObject({ phase: 'Open', until: 690 })
  expect(cn('11:30')).toMatchObject({
    phase: 'Break',
    until: 780,
    next: { date: '2026-12-31', minute: 780 },
  })
  expect(cn('13:00')).toMatchObject({ phase: 'Open', until: 897 })
  expect(cn('14:57')).toMatchObject({ phase: 'Auction', until: 900 })
  expect(cn('15:00')).toMatchObject({ phase: 'After', next: { date: '2027-01-04', minute: 570 } })
  expect(at('CN', '2026-12-31T16:00:00Z')).toMatchObject({
    date: '2027-01-01',
    minute: 0,
    phase: 'Closed',
  })
})
it('美股使用开盘当天的纽约时差，跨周末夏令时切换与节后提前收市', () => {
  for (const [friday, monday] of [
    ['2026-03-06T21:00Z', '2026-03-09T13:30Z'],
    ['2026-10-30T20:00Z', '2026-11-02T14:30Z'],
  ]) {
    const a = at('US', friday)
    expect(a).toMatchObject({ phase: 'After', next: { minute: 570, at: Date.parse(monday) } })
    expect(at('US', monday)).toMatchObject({ phase: 'Open', minute: 570, until: 960 })
  }
  expect(at('US', '2026-11-27T17:59Z')).toMatchObject({ phase: 'Open', kind: 'short', until: 780 })
  expect(at('US', '2026-11-27T18:00Z')).toMatchObject({
    phase: 'After',
    next: { date: '2026-11-30' },
  })
  expect(at('US', '2027-01-01T00:30Z')).toMatchObject({
    date: '2026-12-31',
    minute: 1170,
    phase: 'After',
  })
})

it('未知年份不外推下次开盘，数字资产只标计划窗口，拒绝错误时间', () => {
  for (const invalid of [NaN, Infinity, -Infinity, 8.1e15])
    expect(marketClock('HK', invalid)).toBeUndefined()
  expect(at('US', '2035-02-01T16:00Z')).toMatchObject({ phase: 'Unknown', kind: 'unknown' })
  expect(at('CN', '2027-12-31T12:00Z').next).toBeUndefined()
  expect(at('HK', '2027-12-31T07:00Z').next).toBeUndefined()
  expect(at('CRYPTO', '2035-02-01T16:00Z')).toEqual({
    date: '2035-02-01',
    phase: 'Open',
    kind: 'full',
    minute: 960,
  })
})

// Independent expectations for all 1,440 minutes of five representative
// exchange-local days. Include the minute before and after each transition.
it('时钟与成交活动逐分钟一致，保持原先的五种交易日边界', () => {
  type Point = [number, MarketStatus]
  const days: [Market, string, Point[]][] = [
    [
      'HK',
      '2026-12-31T00:00+08:00',
      [
        [540, 'Auction'],
        [570, 'Open'],
        [720, 'Auction'],
        [728, 'Unknown'],
        [730, 'Closed'],
      ],
    ],
    [
      'HK',
      '2026-12-30T00:00+08:00',
      [
        [540, 'Auction'],
        [570, 'Open'],
        [720, 'Break'],
        [780, 'Open'],
        [960, 'Auction'],
        [968, 'Unknown'],
        [970, 'Closed'],
      ],
    ],
    [
      'CN',
      '2026-12-31T00:00+08:00',
      [
        [555, 'Auction'],
        [565, 'Closed'],
        [570, 'Open'],
        [690, 'Break'],
        [780, 'Open'],
        [897, 'Auction'],
        [900, 'Closed'],
      ],
    ],
    [
      'US',
      '2026-11-27T00:00-05:00',
      [
        [570, 'Open'],
        [780, 'Closed'],
      ],
    ],
    [
      'US',
      '2026-06-10T00:00-04:00',
      [
        [570, 'Open'],
        [960, 'Closed'],
      ],
    ],
  ]
  for (const [market, day, expected] of days) {
    const first = Date.parse(day)
    let value: MarketStatus = 'Closed'
    let cursor = 0
    for (let t = 0; t < 1440; t++) {
      if (t === expected[cursor]?.[0]) value = expected[cursor++][1]
      const epoch = first + t * MINUTE
      const actual = marketSession(market, epoch)
      const clock = marketClock(market, epoch)!
      const phase = clock.phase
      const status =
        phase === 'Random'
          ? 'Unknown'
          : phase === 'After' || phase === 'Before' || phase === 'Interval'
            ? 'Closed'
            : phase
      if (actual !== value || status !== value || clock.minute !== t)
        throw Error(market + ' ' + day + ' ' + t)
    }
  }
})
