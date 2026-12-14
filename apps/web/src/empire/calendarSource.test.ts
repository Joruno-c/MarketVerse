import { it, expect } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { eventBook } from '../world/marketEvents'
import { joinCalendar, stockLabels, type Holding } from './calendarSource'

const now = Date.parse('2026-12-14T03:00:00Z')
const ref = '2026-12-11'
const stock: WorldItem = {
  name: '示例',
  sector: '工业',
  id: 'NASDAQ:stock:SAMP:USD',
  category: '股票',
  symbol: 'SAMP',
  ref: 'SAMP',
  exchange: 'NASDAQ',
  currency: 'USD',
  market: 'US',
  kind: 'stock',
  isin: 'US0000000001',
  referenceShares: { date: ref, count: 500, source: 'AlphaDojo' },
}
const label: Holding = { ...stock, kind: 'stock', currency: 'USD', saved: true }
async function snapshots() {
  const directory = new Map([[stock.id, stock]])
  const payload = {
    cursor: 2,
    rows: [
      {
        id: stock.id,
        referenceDate: ref,
        checkedAt: new Date(now).toISOString(),
        source: {
          provider: 'AlphaDojo · 分红日历',
          href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
        },
        reminders: [
          { exDate: '2026-12-10', payDate: '2027-01-12' },
          { exDate: '2026-12-09', payDate: '2027-01-13' },
          { exDate: '2026-11-15', payDate: '2026-12-13' },
          { exDate: '2026-11-13', payDate: '2026-12-12' },
        ],
      },
    ],
  }
  const events = await eventBook(payload, 'US', 2, directory, new AbortController().signal, now)
  return {
    US: { status: 'ready', data: { market: 'US', directory, events, partial: false } },
  } as const
}
it('派发含纽约当地今天和第 30 日，近 30 日除息不漏首日，保留同一持仓的多次记录', async () => {
  const rows = joinCalendar([label], await snapshots())
  expect(rows.upcoming.map((v) => v.event.payDate)).toEqual(['2026-12-13', '2027-01-12'])
  expect(rows.recent.map((v) => v.event.exDate)).toEqual(['2026-12-10', '2026-12-09', '2026-11-15'])
  expect(rows.all).toHaveLength(4)
  expect(rows.matched).toBe(1)
})
it('证券被重新分配、缺身份或报价币种不符时不显示其他公司的公告', async () => {
  const snap = await snapshots()
  for (const changed of [
    { isin: 'US0000000002' },
    { name: '其他发行人', isin: undefined },
    { symbol: 'DROP' },
    { exchange: 'NYSE' },
    { currency: 'CNY' as const },
  ]) {
    const rows = joinCalendar([{ ...label, ...changed }], snap)
    expect(rows.matched).toBe(0)
    expect(rows.all).toEqual([])
    expect(rows.missing[0].reason).toBe('证券身份未核实')
  }
  snap.US.data.directory.set(stock.id, { ...stock, isin: undefined })
  expect(joinCalendar([label], snap).matched).toBe(0)
})
it('只取当前在册股票，现金、清仓、ETF 或加密资产不参与日历匹配', () => {
  const mock = { ...stock, kind: 'stock' as const, currency: 'USD' as const }
  expect(stockLabels([], [mock])).toHaveLength(0)
  expect(stockLabels([{ id: mock.id }], [mock])[0].id).toBe(mock.id)
  expect(stockLabels([{ id: mock.id }], [{ ...mock, kind: 'etf' }])).toHaveLength(0)
})

it('个人日历把预计除息与已除息待派发分隔，不按当前股数推算收款', async () => {
  const data = await snapshots()
  const base = data.US.data
  const source = base.events.latest.get(label.id)!.calendar
  const scheduled = [
    { exDate: '2026-12-14', payDate: '2026-12-21', reported: { amount: '0.45', currency: 'USD' } },
    { exDate: '2026-12-28', payDate: '2027-01-05', reported: { amount: '0.45', currency: 'USD' } },
  ]
  const events = await eventBook(
    { cursor: 2, rows: [{ ...source, reminders: [], scheduled }] },
    'US',
    2,
    base.directory,
    new AbortController().signal,
    now,
  )
  const ready = { US: { status: 'ready', data: { ...base, events } } } as const
  const rows = joinCalendar([label], ready)
  expect(rows).toMatchObject({ matched: 1, missing: [], recent: [], upcoming: [], all: [] })
  expect(rows.scheduled.map((x) => x.event)).toEqual(scheduled)
  expect(joinCalendar([{ ...label, isin: 'US0000000002' }], ready).scheduled).toHaveLength(0)
})
