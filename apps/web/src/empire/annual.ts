import { quotes } from '@marketverse/market-engine'
import {
  compareTimestamps,
  leadingDistrict,
  positionHeight,
  snapshotPath,
  type CitySnapshot,
  type Portfolio,
  type Summary,
  type Holding,
  type History,
} from '@marketverse/portfolio-engine'
import { makeSnapshotReader } from '@marketverse/storage'
import { assetLabel } from './model'
import { localDay } from './Timeline'

export type Source = CitySnapshot['mode']
export type RecordPoint = {
  at: string
  size: number
  total: number
  summary: Summary
  thresholds: number[]
  layout?: CitySnapshot['layout']
  live?: boolean
  saved?: { city: string; mode: Source }
}
export type Destination = { mode: 'book'; eventId: string } | { mode: Source; at: string }
export type Moment = { label: string; detail: string; at: string; target: Destination }
export type Current = { mode: Source; at: string; summary: Summary }

// Build only on demand. Each saved point keeps its original journal prefix, FX and prices.
// A present-time observation lives only while the report is open.
export function records(p: Portfolio, mode: Source, now?: Current) {
  const reader = makeSnapshotReader(p, quotes)
  const points: RecordPoint[] = (p.snapshots ?? [])
    .filter((s) => s.mode === mode)
    .map((s) => ({
      saved: { city: p.id, mode: s.mode },
      at: s.at,
      size: s.size,
      total: s.total,
      thresholds: s.thresholds,
      layout: s.layout,
      summary: reader(s),
    }))
  const prior = points.at(-1)
  if (now?.mode === mode && (!prior || compareTimestamps(now.at, prior.at) > 0)) {
    points.push({
      at: now.at,
      size: p.transactions.length,
      total: now.summary.total,
      thresholds: p.thresholds,
      summary: now.summary,
      live: true,
    })
  }
  return points
}

export function milestones(
  p: Portfolio,
  mode: Source,
  points: RecordPoint[],
  steps: History['steps'],
): Moment[] {
  const buy = steps.find((s) => s.tx?.type === 'buy')?.tx
  const opened = steps.find((s) => s.count > 0)?.tx
  const profit = steps.find((s) => s.profit > 0)?.tx
  const values = points.filter((x) => !x.live)
  const positive = values.find((x) => x.summary.profit > 0)
  const result: Moment[] = []
  const book = (tx: NonNullable<typeof buy>, label: string, detail: string) =>
    result.push({
      at: tx.timestamp,
      label,
      detail,
      target: { mode: 'book', eventId: tx.id },
    })
  const saved = (point: RecordPoint, label: string, detail: string) =>
    result.push({
      at: point.at,
      label,
      detail,
      target: { mode, at: point.at },
    })
  if (opened && opened !== buy) book(opened, '首次持仓', '首次登记持仓')
  if (buy) book(buy, '第一次买入', '建造流水')
  if (profit) book(profit, '首次账面盈利', '按成本回放，不含浮盈')
  if (positive) saved(positive, '首次估值盈利', '累计投资损益首次为正')
  if (values.length > 1) {
    const peak = values.reduce((a, b) => (b.total > a.total ? b : a))
    if (peak.total > 0) saved(peak, '总资产高点', '含现金及外部资金流')
    const low = snapshotPath(values, p.transactions)?.trough
    if (low)
      saved(
        values[low.index],
        '最大回撤',
        localDay(values[low.peak].at) +
          ' 起 · ' +
          (low.pct === 0 ? '不足 0.01%' : low.pct.toFixed(2) + '%'),
      )
  }
  return result.sort((a, b) => compareTimestamps(a.at, b.at))
}

function lastBy(points: RecordPoint[], day: string) {
  for (let i = points.length - 1; i >= 0; i--) if (localDay(points[i].at) <= day) return i
  return -1
}
export function annualSpan(points: RecordPoint[], year: number) {
  const first = points.findIndex((x) => localDay(x.at).startsWith(year + '-'))
  if (first < 0) return
  const start =
    first > 0 && localDay(points[first - 1].at) === year - 1 + '-12-31' ? first - 1 : first
  const end = lastBy(points, year + '-12-31')
  return { start, end }
}

// A nearest earlier observation can be shown, with its actual date, never interpolated.
function anniversary(at: string) {
  const d = new Date(at)
  const day = Math.min(d.getDate(), new Date(d.getFullYear() - 1, d.getMonth() + 1, 0).getDate())
  d.setFullYear(d.getFullYear() - 1, d.getMonth(), day)
  return localDay(d.toISOString())
}
export function yearAgo(points: RecordPoint[], end: number) {
  return lastBy(points, anniversary(points[end].at))
}

export function bookYear(p: Portfolio, journal: History, today: string) {
  const cutoff = anniversary(today)
  const end = journal.steps.length - 1
  let start = end
  while (start > 0 && localDay(journal.steps[start].tx!.timestamp) > cutoff) start--
  if (!start) return
  function point(index: number, at: string): RecordPoint {
    return {
      at,
      summary: journal.at(index),
      size: index,
      total: journal.steps[index].total,
      thresholds: p.thresholds,
    }
  }
  return [point(start, cutoff + 'T12:00:00'), point(end, today)] as const
}

function leaders(rows: Holding[], score: (h: Holding) => number) {
  let best = 0
  const items: Holding[] = []
  for (const h of rows) {
    const value = score(h)
    if (value <= 0 || value < best) continue
    if (value > best) items.length = 0
    items.push(h)
    best = value
  }
  return items
}

export function annualReport(
  p: Portfolio,
  mode: Source,
  points: RecordPoint[],
  start: number,
  end: number,
) {
  const last = points[end],
    first = start < end ? points[start] : undefined
  const span = points.slice(start, end + 1)
  const perf = snapshotPath(span, p.transactions)?.current
  const comparable = perf?.start === 0
  const year = Number(localDay(last.at).slice(0, 4))
  const whole =
    !!first &&
    localDay(last.at) === year + '-12-31' &&
    [year + '-01-01', year - 1 + '-12-31'].includes(localDay(first.at))
  let firstAt: string | undefined
  for (let i = 0; i < last.size; i++) {
    const at = p.transactions[i].timestamp
    if (!firstAt || compareTimestamps(at, firstAt) < 0) firstAt = at
  }
  const before = new Map(first?.summary.holdings.map((h) => [h.quote.id, h.value]))
  const holdings = last.summary.holdings
  // Use the same final thresholds on both ends so a settings change cannot
  // manufacture growth. A larger position is construction, not portfolio return.
  const fastest = leaders(holdings, (h) => {
    const value = before.get(h.quote.id)
    if (value === undefined) return 0
    return positionHeight(h.value, last.thresholds) - positionHeight(value, last.thresholds)
  })
  return {
    mode,
    year,
    first,
    last,
    whole,
    city: p.name,
    founded: firstAt ? localDay(firstAt) : undefined,
    highest: leaders(holdings, (h) => h.value),
    fastest,
    district: leadingDistrict(last.summary),
    returnPct: comparable ? perf.returnPct : undefined,
    reason: !first
      ? '至少需要两个同源时点'
      : !first.total
        ? '起点总资产为零'
        : !comparable
          ? '期间有资金流、持仓调整或补录'
          : !whole
            ? '未覆盖完整年度'
            : '',
  }
}

export type Annual = ReturnType<typeof annualReport>
export const privatePoster = {
  city: false,
  names: false,
  money: false,
  weights: false,
  returns: false,
}
export type Privacy = typeof privatePoster

export function ranking(rows: Holding[], names: boolean) {
  if (rows.length === 0) return '暂无'
  if (!names) return '已隐藏'
  const { id, symbol, name } = rows[0].quote
  return rows.length > 1 ? rows.length + ' 项并列' : name || assetLabel(id, symbol)
}

export function percentage(value: number) {
  return (
    (value > 0 ? '+' : '') +
    value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) +
    '%'
  )
}
