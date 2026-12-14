import { describe, it, expect, vi } from 'vitest'
import type { DividendCalendar, DividendReminder, Market, WorldItem } from '@marketverse/shared'
import { eventBook, eventFilter, marketDay, shownEvent } from './marketEvents'

// The same instant is Dec 16 in New York and Dec 17 in Shanghai / Hong Kong.
const now = Date.parse('2026-12-17T01:00:00Z')
const iso = (n: number) => new Date(n).toISOString()
const cursor = 853
const source = {
  provider: 'AlphaDojo · 分红日历',
  href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
}
function stock(symbol: string, exchange = 'NASDAQ'): WorldItem {
  const market =
    exchange === 'HKEX' ? 'HK' : exchange === 'SSE' || exchange === 'SZSE' ? 'CN' : 'US'
  const currency = market === 'HK' ? 'HKD' : market === 'CN' ? 'CNY' : 'USD'
  return {
    id: exchange + ':stock:' + symbol + ':' + currency,
    market,
    currency,
    exchange,
    symbol,
    ref:
      market === 'US'
        ? symbol
        : market === 'HK'
          ? symbol.slice(0, -3).padStart(5, '0')
          : (exchange === 'SSE' ? '1.' : '0.') + symbol.slice(0, 6),
    name: 'Example Works Inc.',
    kind: 'stock',
    category: '股票',
    sector: '工业',
    referenceShares: { date: '2026-12-16', count: 100000, source: 'AlphaDojo' },
  }
}
const a = stock('XAAA'),
  b = stock('XBBB', 'NYSE'),
  c = stock('XCCC', 'NYSEAMERICAN'),
  d = stock('XDDD')
const hk = stock('0314.HK', 'HKEX'),
  sh = stock('600314.SH', 'SSE'),
  sz = stock('300314.SZ', 'SZSE')
const directory = (...items: WorldItem[]) => new Map(items.map((item) => [item.id, item]))
const due = (exDate: string, payDate: string): DividendReminder => ({ exDate, payDate })
function row(item: WorldItem, ...reminders: DividendReminder[]): DividendCalendar {
  return {
    id: item.id,
    referenceDate: item.referenceShares!.date,
    checkedAt: iso(now),
    source,
    reminders,
  }
}
const usRow = row(a, due('2026-12-16', '2026-12-18'))
const payload = (...rows: unknown[]) => ({ cursor, rows })
const parse = (
  raw: unknown,
  market: Market = 'US',
  lookup = directory(a, b, c, d),
  signal = new AbortController().signal,
) => eventBook(raw, market, cursor, lookup, signal, now)

describe('市场日期和筛选窗口', () => {
  it.each([
    ['US', '2026-01-01T04:59:59.999Z', '2025-12-31'],
    ['US', '2026-01-01T05:00:00Z', '2026-01-01'],
    ['US', '2026-07-02T03:59:59.999Z', '2026-07-01'],
    ['US', '2026-07-02T04:00:00Z', '2026-07-02'],
    ['HK', '2028-02-29T15:59:59.999Z', '2028-02-29'],
    ['CN', '2028-02-29T16:00:00Z', '2028-03-01'],
    ['CN', '2026-12-31T15:59:59.999Z', '2026-12-31'],
    ['HK', '2026-12-31T16:00:00Z', '2027-01-01'],
  ] as const)('%s 在 %s 按当地日期计算', (market, instant, expected) => {
    expect(marketDay(market, Date.parse(instant))).toBe(expected)
  })

  it('最近 30 天含当日，未来 30 天从次日起算，按股票数汇总并找最早的待派发日', async () => {
    const latest = due('2026-12-16', '2027-01-18')
    const earliest = due('2026-12-14', '2026-12-17')
    const first = row(
      a,
      latest,
      due('2026-12-15', '2027-01-05'),
      earliest,
      due('2026-11-05', '2026-12-16'),
    )
    const edge = due('2026-11-17', '2027-01-15')
    const book = await parse(
      payload(
        first,
        row(b, edge),
        row(c, due('2026-11-16', '2026-12-16')),
        row(d, due('2026-12-11', '2027-01-16')),
      ),
    )
    expect(book).toMatchObject({
      asOf: '2026-12-16',
      since: '2026-11-17',
      until: '2027-01-15',
      total: 7,
      recent: 3,
      upcoming: 2,
      gross: 0,
    })
    expect(book.latest.size).toBe(4)
    expect(shownEvent(book, a.id, 'events')).toEqual(latest)
    expect(shownEvent(book, a.id, 'upcomingPay')).toEqual(earliest)
    expect(shownEvent(book, b.id, 'upcomingPay')).toEqual(edge)
    expect(shownEvent(book, b.id, 'recentEx')).toEqual(edge)
    expect(shownEvent(book, c.id, 'recentEx')).toBeUndefined()
    expect(shownEvent(book, c.id, 'upcomingPay')).toBeUndefined()
    expect(shownEvent(book, d.id, 'upcomingPay')).toBeUndefined()
    expect(shownEvent(book, a.id, 'grossCash')).toBeUndefined()
    expect(shownEvent(book, 'unknown', 'events')).toBeUndefined()
    expect(shownEvent(undefined, a.id, 'events')).toBeUndefined()
    expect(book.latest.get(a.id)?.calendar.reminders).toEqual(first.reminders)
    first.reminders.reverse()
    expect(book.latest.get(a.id)?.calendar.reminders[0]).toEqual(latest)
  })

  it('港股和美股以各自当地日期判定是否已除息和是否待派发', async () => {
    const entry = due('2026-12-17', '2026-12-17')
    const book = await parse(payload(row(hk, entry)), 'HK', directory(hk))
    expect(book).toMatchObject({
      asOf: '2026-12-17',
      since: '2026-11-18',
      until: '2027-01-16',
      recent: 1,
      upcoming: 0,
    })
    expect(shownEvent(book, hk.id, 'events')).toEqual(entry)
    await expect(parse(payload(row(a, due('2026-12-17', '2026-12-18'))))).rejects.toThrow('日历')
    const same = due('2026-11-17', '2026-12-17')
    expect(await parse(payload(row(a, same)))).toMatchObject({ recent: 1, upcoming: 1 })
    expect(await parse(payload(row(hk, same)), 'HK', directory(hk))).toMatchObject({
      recent: 0,
      upcoming: 0,
    })
  })

  it('两年整的除息日仍可查阅，提前一天、未来日期、逆序和同日重码均拒绝', async () => {
    const first = due('2026-12-16', '2026-12-24')
    const oldest = due('2024-12-16', '2025-01-03')
    const book = await parse(payload(row(a, first, oldest)))
    expect(book.latest.get(a.id)?.calendar.reminders).toEqual([first, oldest])
    for (const entries of [
      [oldest, first],
      [oldest, oldest],
      [due('2024-12-15', '2025-01-03')],
      [due('2026-12-17', '2026-12-22')],
      [due('2026-02-29', '2026-03-02')],
    ]) {
      await expect(parse(payload(row(a, ...entries)))).rejects.toThrow('日历')
    }
  })

  it('仅识别六种日历筛选项', () => {
    for (const filter of [
      'events',
      'recentEx',
      'upcomingPay',
      'grossCash',
      'reportedCash',
      'withShares',
    ])
      expect(eventFilter(filter)).toBe(true)
    for (const filter of ['', 'event', 'Events', 'reports', 'all', 'grossCash ', '__proto__'])
      expect(eventFilter(filter)).toBe(false)
  })
})

describe('金额、币种和批次边界', () => {
  it('保留税前金额的原始精度，最新除息和最近一笔有金额的记录可不同', async () => {
    const exact = '99999999999999.123456789012345678900000'
    const tiny = '0.' + '0'.repeat(23) + '1'
    const newest = { exDate: '2026-12-17', recordDate: '2026-12-16' }
    const gross = {
      exDate: '2026-12-15',
      recordDate: '2026-12-14',
      perUnit: exact,
      currency: 'CNY' as const,
    }
    const cent = {
      exDate: '2026-06-02',
      recordDate: '2026-06-01',
      perUnit: tiny,
      currency: 'CNY' as const,
    }
    const data = payload(row(sh, newest, gross, cent), row(sz, cent))
    const book = await parse(data, 'CN', directory(sh, sz))
    expect(book).toMatchObject({ asOf: '2026-12-17', recent: 1, gross: 2, total: 4, upcoming: 0 })
    expect(shownEvent(book, sh.id, 'events')).toEqual(newest)
    expect(shownEvent(book, sh.id, 'grossCash')).toEqual(gross)
    expect(shownEvent(book, sz.id, 'grossCash')?.perUnit).toBe(tiny)
    expect(shownEvent(book, sz.id, 'recentEx')).toBeUndefined()
    gross.perUnit = '0'
    expect(shownEvent(book, sh.id, 'grossCash')?.perUnit).toBe(exact)
  })

  it('拒绝金额精度越界、未注明币种、负数、科学计数法及跨市场金额', async () => {
    const cn = {
      exDate: '2026-12-15',
      recordDate: '2026-12-14',
      currency: 'CNY' as const,
      perUnit: '0.2',
    }
    for (const patch of [
      { perUnit: 0.2 },
      { perUnit: '0' },
      { perUnit: '-1' },
      { perUnit: '1e-8' },
      { perUnit: '0.' + '1'.repeat(25) },
      { perUnit: '123456789012345' },
      { currency: undefined },
      { currency: 'HKD' },
      { perUnit: undefined },
      { transactionId: 'receipt' },
      { eventId: 'private' },
    ]) {
      await expect(
        parse(payload({ ...row(sh, cn), reminders: [{ ...cn, ...patch }] }), 'CN', directory(sh)),
      ).rejects.toThrow('日历')
    }
    for (const item of [a, hk]) {
      for (const patch of [
        { currency: 'CNY', perUnit: '1' },
        { currency: 'HKD', perUnit: '1' },
        { recordDate: '2026-12-14' },
        { payDate: undefined },
        { payDate: '2026-12-14' },
      ]) {
        const bad = { ...due('2026-12-15', '2026-12-28'), ...patch }
        await expect(
          parse(payload({ ...row(item), reminders: [bad] }), item.market, directory(item)),
        ).rejects.toThrow('日历')
      }
    }
  })

  it('每只最多 20 条，统计事件总数时保留全部记录', async () => {
    const days = Array.from({ length: 21 }, (_, i) => {
      const t = Date.parse('2026-12-16') - i * 7 * 86400000
      return due(iso(t).slice(0, 10), iso(t + 86400000).slice(0, 10))
    })
    expect(await parse(payload(row(a, ...days.slice(0, 20))))).toMatchObject({
      total: 20,
      recent: 1,
      upcoming: 1,
    })
    await expect(parse(payload(row(a, ...days)))).rejects.toThrow('日历')
  })

  it('拒绝空批次、空日历、版本失配、超限、重复、伪造来源和异常响应结构', async () => {
    const data = payload(usRow)
    for (const raw of [
      null,
      undefined,
      {},
      [],
      payload(),
      payload(null),
      payload('id'),
      payload(row(a)),
      payload(usRow, usRow),
      payload({ id: 1 }),
      payload({ ...usRow, source: { ...source, href: source.href + '?invalid' } }),
      payload({ ...usRow, accountId: 'private' }),
      { ...data, cursor: cursor + 1 },
      { ...data, cursor: 0 },
      { ...data, cursor: '853' },
      { ...data, other: true },
      { cursor, rows: Array(20001).fill(usRow) },
    ])
      await expect(parse(raw)).rejects.toThrow('日历')
  })

  it('校验股本日期、统一的读取时点、未来容差和过期缓存', async () => {
    const other = row(b, due('2026-12-15', '2026-12-18'))
    await expect(parse(payload(usRow, { ...other, checkedAt: iso(now - 1) }))).rejects.toThrow(
      '日历',
    )
    for (const patch of [
      { referenceDate: '2026-12-15' },
      { checkedAt: iso(now - 13 * 3600000 - 1) },
      { checkedAt: iso(now + 60001) },
      { checkedAt: '2026-12-17' },
    ]) {
      await expect(parse(payload({ ...usRow, ...patch }))).rejects.toThrow('日历')
    }
    for (const checkedAt of [iso(now - 13 * 3600000), iso(now + 60000)]) {
      expect(
        (await parse(payload({ ...usRow, checkedAt }))).latest.get(a.id)?.calendar.checkedAt,
      ).toBe(checkedAt)
    }
  })
})

describe('目录身份和取消', () => {
  it('一项不属于同一版目录或普通股，就拒绝完整结果', async () => {
    const raw = payload(usRow)
    await expect(parse(raw, 'CRYPTO')).rejects.toThrow('日历')
    await expect(parse(raw, 'HK')).rejects.toThrow('日历')
    await expect(parse(raw, 'US', directory(b))).rejects.toThrow('日历')
    await expect(parse(raw, 'US', new Map([[a.id, b]]))).rejects.toThrow('日历')
    const changes: Partial<WorldItem>[] = [
      { kind: 'etf' },
      { ref: 'OTHER' },
      { name: 'Example ADR' },
      { category: '基金' },
      { usNonCommon: 'preferred' },
      { usNonCommon: 'structured' },
      { usNonCommon: 'trust' },
      { referenceShares: undefined },
      { referenceShares: { ...a.referenceShares!, count: 0 } },
    ]
    for (const patch of changes) {
      await expect(parse(raw, 'US', directory({ ...a, ...patch }))).rejects.toThrow('日历')
    }
  })
  it('交易所不同的同名美股代码也必须排除，不能按代码互借日历', async () => {
    const other = stock(a.symbol, 'NYSE')
    const lookup = directory(a, other)
    const conflict = row(other, due('2026-12-10', '2026-12-24'))
    for (const raw of [payload(usRow), payload(conflict, usRow)]) {
      await expect(parse(raw, 'US', lookup)).rejects.toThrow('日历')
    }
  })
  it('请求已终止时直接传播取消原因，不解析错误响应', async () => {
    const reason = new Error('已经切换市场')
    const signal = AbortSignal.abort(reason)
    await expect(parse(null, 'US', directory(a), signal)).rejects.toBe(reason)
    await expect(parse(payload(usRow), 'US', directory(a), signal)).rejects.toBe(reason)
  })
  it('释放浏览器线程后重新检查取消，不交付旧目录的部分结果', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const lookup = directory(a, b)
    const reads = vi.spyOn(lookup, 'get')
    // Simulate one expensive row. Do not depend on actual CPU speed or timer jitter.
    const mock = vi.spyOn(performance, 'now').mockImplementation(() => reads.mock.calls.length * 15)
    try {
      const controller = new AbortController()
      const data = payload(usRow, row(b, due('2026-12-15', '2026-12-21')))
      const work = parse(data, 'US', lookup, controller.signal)
      const aborted = expect(work).rejects.toMatchObject({ name: 'AbortError' })
      const timers = vi.getTimerCount()
      controller.abort()
      await vi.runAllTimersAsync()
      await aborted
      expect(timers).toBeGreaterThan(0)
      expect(reads.mock.calls).toEqual([[a.id]])
      const retry = parse(data, 'US', lookup)
      await vi.runAllTimersAsync()
      expect((await retry).latest.size).toBe(2)
    } finally {
      reads.mockRestore()
      mock.mockRestore()
      vi.useRealTimers()
    }
  })
})

it('选中派现送转对应的历史记录，保留纯现金日期和税前金额筛选', async () => {
  const mixed = {
    exDate: '2026-07-02',
    recordDate: '2026-07-01',
    perUnit: '3.974',
    currency: 'CNY' as const,
    sharesPerTen: { bonus: '8', transfer: '12' },
  }
  const newest = {
    exDate: '2026-11-10',
    recordDate: '2026-11-09',
    perUnit: '0.01',
    currency: 'CNY' as const,
  }
  const book = await parse(payload(row(sh, newest, mixed)), 'CN', directory(sh))
  expect(book).toMatchObject({ gross: 1, distribution: 1, reported: 0, total: 2 })
  expect(shownEvent(book, sh.id, 'withShares')).toEqual(mixed)
  expect(shownEvent(book, sh.id, 'grossCash')).toEqual(newest)
  expect(shownEvent(book, sh.id, 'reportedCash')).toBeUndefined()
})

it('港股有人民币现金及折港币备注时只显示原币，日期仍用香港当地日期', async () => {
  const remote = {
    exDate: '2026-07-02',
    payDate: '2026-08-21',
    reported: { amount: '0.202900', currency: 'CNY' as const, equivalentOmitted: true as const },
  }
  const book = await parse(
    payload(row(hk, due('2026-11-19', '2026-12-11'), remote)),
    'HK',
    directory(hk),
  )
  expect(book).toMatchObject({ reported: 1, distribution: 0, gross: 0, total: 2 })
  expect(shownEvent(book, hk.id, 'reportedCash')).toEqual(remote)
  expect(shownEvent(book, hk.id, 'grossCash')).toBeUndefined()
  expect(shownEvent(book, hk.id, 'events')?.exDate).toBe('2026-11-19')
})

describe('未来除息清单与历史记录分离', () => {
  const planned = (exDate: string) => ({
    exDate,
    payDate: '2027-01-21',
    reported: { amount: '0.123456789012345678', currency: 'USD' as const },
  })
  const tomorrow = planned('2026-12-17')
  const end = planned('2027-01-15')
  it('单独匹配只有预计日期的股票，不计入历史、近期、已除息待派发及金额笔数', async () => {
    const book = await parse(
      payload(
        { ...row(a), scheduled: [tomorrow, end] },
        { ...row(b, due('2026-12-16', '2027-01-12')), scheduled: [end] },
      ),
    )
    expect(eventFilter('upcomingEx')).toBe(true)
    expect(book.scheduled.size).toBe(2)
    expect(book.latest.size).toBe(1)
    expect(book).toMatchObject({ total: 1, recent: 1, reported: 0, upcoming: 1 })
    expect(shownEvent(book, a.id, 'upcomingEx')).toEqual(tomorrow)
    expect(shownEvent(book, b.id, 'upcomingEx')).toEqual(end)
    expect(shownEvent(book, a.id, 'events')).toBeUndefined()
    expect(shownEvent(book, a.id, 'upcomingPay')).toBeUndefined()
    expect(shownEvent(book, b.id, 'events')?.exDate).toBe('2026-12-16')
  })
  it('拒绝错误的日界、空清单、缺金额、逆序、重复和假造收款字段', async () => {
    for (const scheduled of [
      [],
      [planned('2026-12-16')],
      [planned('2027-01-16')],
      [end, tomorrow],
      [end, end],
      [{ ...tomorrow, receipt: 'forged' }],
      [due('2026-12-17', '2026-12-22')],
      [{ ...end, reported: { amount: '0', currency: 'USD' } }],
    ]) {
      await expect(parse(payload({ ...usRow, scheduled }))).rejects.toThrow()
    }
    await expect(parse(payload({ ...row(a), scheduled: [end] }, usRow))).rejects.toThrow()
  })
  it('沪深登记日须可核实且不晚于市场当地今天，保留原始税前精度', async () => {
    const event = {
      exDate: '2026-12-18',
      recordDate: '2026-12-17',
      currency: 'CNY',
      perUnit: '0.0000901',
    }
    const check = (value: unknown) =>
      parse(payload({ ...row(sh), scheduled: [value] }), 'CN', directory(sh))
    expect(shownEvent(await check(event), sh.id, 'upcomingEx')).toEqual(event)
    for (const patch of [
      { recordDate: undefined },
      { recordDate: '2026-12-18', exDate: '2026-12-21' },
      { currency: 'USD' },
      { payDate: '2026-12-22' },
    ])
      await expect(check({ ...event, ...patch })).rejects.toThrow()
  })
})
