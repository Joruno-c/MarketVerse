import {
  activePositions,
  compareTimestamps,
  splitDay,
  type Holding,
  type Portfolio,
  type Summary,
} from '@marketverse/portfolio-engine'
import { quotes } from '@marketverse/market-engine'
import { dateOnly } from '@marketverse/shared'
import type { GrowthView } from '../growth/store'
import { sameListing } from '../insights/matching'

type Check = { issue: string; holding: Holding; ratio?: number; at?: string; day?: string }

/** A confirmed price adjustment is not proof that the owner's quantity changed.
 * Never silently edit the owner's ledger from a market-wide confirmation. */
export function reviewMarks(
  p: Portfolio,
  summary: Summary,
  views: ReadonlyMap<string, GrowthView>,
): Check | undefined {
  const registered = new Map<string, number>()
  for (const tx of p.transactions)
    if (tx.assetId && tx.split)
      registered.set(
        tx.assetId + '/' + splitDay(tx.currency, tx.timestamp),
        Number(tx.split.factor),
      )
  for (const holding of summary.holdings) {
    const q = holding.quote
    if (q.mode === 'demo') continue
    const market = views.get(q.id)
    if (!market || market.quote.mode === 'demo' || !sameListing(q, market.quote)) continue
    const sameSource = market.anchor.source === q.source
    if (sameSource && market.needsReview)
      return {
        holding,
        issue:
          q.symbol + ' 待核对拆股。请到全球市场选择该资产，打开「成长基准与行情状态」确认价格口径',
      }
    if (
      sameSource &&
      market.frozen &&
      (market.anchor.last.price !== q.price || market.info.connection !== 'Connected')
    )
      return { holding, issue: q.symbol + ' ' + market.frozen + '，等待可信报价' }
    // A provider freeze or pending basis is source-specific. Confirmed actions
    // also matter when a newer mark comes from another feed for this listing.
    if (!market.anchor.confirmations.length) continue
    const markDay = dateOnly(q.source)
      ? q.timestamp.slice(0, 10)
      : splitDay(q.currency, q.timestamp)
    const confirmedByDate = dateOnly(market.anchor.source)
    for (const { day, ratio, at } of market.anchor.confirmations) {
      if (!sameSource && (ratio === 1 || day > markDay)) continue
      const recorded = registered.get(q.id + '/' + day)
      if (recorded !== undefined) {
        if (recorded !== ratio)
          return {
            holding,
            issue: q.symbol + ' 在 ' + day + ' 的账本拆股倍数与已确认行情不符，请核对流水与备份',
          }
        continue
      }
      if (ratio === 1) continue
      const before = p.transactions.filter((tx) =>
        confirmedByDate
          ? splitDay(q.currency, tx.timestamp) < day
          : compareTimestamps(tx.timestamp, at) < 0,
      )
      if (!before.length) continue
      const open = activePositions({ ...p, transactions: before }, quotes)
      if (!open.some((item) => item.id === q.id)) continue
      if (ratio < 1)
        return { holding, issue: q.symbol + ' 有待核对的并股记录，暂不支持并股后的数量调整' }
      return {
        holding,
        ratio,
        day,
        at: confirmedByDate || dateOnly(q.source) ? undefined : at,
        issue: q.symbol + ' 已核对价格拆股倍数 ' + ratio + '，请确认本地持仓数量',
      }
    }
  }
}
