import { investable, stockQueryCode, stockGroupCodes } from '@marketverse/market-engine'
import {
  matchesInstrument,
  zeroTurnoverOn,
  type Instrument,
  type RealRow,
  type StockGroup,
  type StockSnapshot,
  type WorldItem,
} from '@marketverse/shared'
import { rememberStockDays, stockDaySource } from '../ChartData'
import { sameInstrument } from './assets'
import { later, readStockGroup, useAtlasCache } from './data'

export const gapReasons = {
  empty: '来源未返回这只股票',
  day: '报价交易日不符，未能核实最近交易日',
  range: '开盘价或最新价超出当日高低价范围',
  zero: '当日暂无成交',
  unverified: '数据未通过核对',
  kept: '保留较新或更精确的报价',
  changed: '股票身份已变，请重新选择',
} satisfies Record<StockGroup['gaps'][number]['reason'] | 'kept' | 'changed', string>
export type GroupOutcome = { item: WorldItem } & (
  { quote: RealRow; ignoredUnopened?: true } | { reason: keyof typeof gapReasons }
)

export function groupEligible(item: WorldItem): item is WorldItem & Instrument {
  return !item.usNonCommon && investable(item) && matchesInstrument(item) && !!stockQueryCode(item)
}

export function sameListing(item: WorldItem, latest?: WorldItem) {
  return (
    !!latest &&
    groupEligible(item) &&
    groupEligible(latest) &&
    sameInstrument(item, latest) &&
    item.ref === latest.ref &&
    item.isin === latest.isin
  )
}

function checkResponse(packet: StockGroup, expected: Set<string>) {
  const invalid = () => new Error('多股报价与所选代码或交易日不符，已保留原数据')
  const quotes = new Map<string, StockSnapshot>()
  const gaps = new Map<string, StockGroup['gaps'][number]['reason']>()
  if (
    !Array.isArray(packet?.results) ||
    !Array.isArray(packet.gaps) ||
    packet.results.length + packet.gaps.length !== expected.size
  )
    throw invalid()
  const initial = packet.results[0]
  for (const row of packet.results) {
    const q = row?.quote
    if (
      !q ||
      !expected.delete(q.id) ||
      q.mode !== 'delayed' ||
      !stockDaySource(q.source) ||
      (row.ignoredUnopened !== undefined &&
        (row.ignoredUnopened !== true || q.source.includes('盘中') || !q.id.endsWith(':USD'))) ||
      row.day !== initial.day ||
      q.source !== initial.quote.source ||
      !/^\d{4}-\d\d-\d\d$/.test(row.day) ||
      q.timestamp !== row.day + 'T00:00:00.000Z' ||
      !Number.isFinite(Date.parse(q.timestamp)) ||
      new Date(q.timestamp).toISOString() !== q.timestamp ||
      !Number.isFinite(q.price) ||
      q.price <= 0 ||
      q.price >= 1e9 ||
      (q.volume !== undefined && (!Number.isSafeInteger(q.volume) || q.volume <= 0)) ||
      row.history?.daily !== true ||
      row.history.source !== 'AShareAPI · 日线（复权口径未列）' ||
      !Array.isArray(row.history.points) ||
      row.history.points.length > 30
    )
      throw invalid()
    quotes.set(q.id, row)
  }
  for (const gap of packet.gaps) {
    if (
      !gap ||
      !expected.delete(gap.id) ||
      !['empty', 'range', 'day', 'zero', 'unverified'].includes(gap.reason)
    )
      throw invalid()
    gaps.set(gap.id, gap.reason)
  }
  return { quotes, gaps }
}

/** Only a manual query may call this. Identity is checked before sending IDs,
 * before caching history, and again when the UI displays a result. */
export async function stockGroupSnapshot(
  items: WorldItem[],
  signal: AbortSignal,
): Promise<GroupOutcome[]> {
  signal.throwIfAborted()
  if (items.length < 2 || items.length > 5 || !items.every(groupEligible))
    throw new Error('请选择同一市场的 2 至 5 只不同股票')
  const market = items[0].market
  const directory = () => useAtlasCache.getState().markets[market + '/public']
  const initial = directory()
  if (
    !initial?.status ||
    initial.error ||
    initial.pending ||
    initial.status.loading ||
    !items.every((item) => sameListing(item, initial.lookup.get(item.id)))
  )
    throw new Error('目录更新中，请重新核对所选股票')
  try {
    stockGroupCodes(items)
  } catch {
    throw new Error('请选择同一市场的 2 至 5 个不同代码')
  }
  const ids = items.map((i) => i.id)
  const packet = await readStockGroup(market, ids, signal)
  signal.throwIfAborted()
  const { quotes, gaps } = checkResponse(packet, new Set(ids))
  const current = directory()
  if (!current?.status || current.error || current.pending || current.status.loading)
    throw new Error('目录已变更，请重新核对所选股票')
  const accepted: RealRow[] = []
  const outcomes = items.map((item): GroupOutcome => {
    const latest = current.lookup.get(item.id)
    if (!latest || !sameListing(item, latest)) return { item, reason: 'changed' }
    const result = quotes.get(item.id)
    if (!result) return { item, reason: gaps.get(item.id)! }
    if (zeroTurnoverOn(latest, result.day) || zeroTurnoverOn(item, result.day))
      return { item, reason: 'zero' }
    if (!later(latest, result.quote) || !later(item, result.quote)) return { item, reason: 'kept' }
    rememberStockDays(latest, result)
    accepted.push(result.quote)
    return { item, quote: result.quote, ignoredUnopened: result.ignoredUnopened }
  })
  if (accepted.length) useAtlasCache.getState().patch(market + '/public', accepted)
  return outcomes
}
