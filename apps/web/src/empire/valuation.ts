import { fx, quotes } from '@marketverse/market-engine'
import {
  activePositions,
  portfolioAssets,
  compareTimestamps,
  postSplitPrice,
  demoSplitQuotes,
  summarize,
  type Portfolio,
  type Summary,
} from '@marketverse/portfolio-engine'
import type { FxRates, FxSnapshot, Instrument, Quote } from '@marketverse/shared'

const available = (n: number) => Number.isFinite(n) && n > 0
const idsOnly = quotes.map((q) => ({ ...q, price: NaN }))

export function openPositions(p: Portfolio) {
  return activePositions(p, idsOnly)
}

export function valuation(
  p: Portfolio,
  positions: ReturnType<typeof openPositions>,
  data: Quote[],
  real: boolean,
  snapshot?: FxSnapshot,
  shock = 0,
  stage?: Instrument,
) {
  const allowed = portfolioAssets(p, idsOnly)
  const catalog = new Map<string, Quote | Instrument>(allowed.map((q) => [q.id, q]))
  if (stage && !catalog.has(stage.id)) catalog.set(stage.id, stage)
  const rates: FxRates = real
    ? {
        USD: 1,
        CNY: snapshot?.rates.CNY ?? NaN,
        HKD: snapshot?.rates.HKD ?? NaN,
      }
    : fx
  const priced = real
    ? data.filter((q) => {
        const origin = catalog.get(q.id)
        return (
          (q.mode === 'live' || q.mode === 'delayed') &&
          available(q.price) &&
          (q.splitFactor === undefined ||
            (available(q.splitFactor) && available(q.price * q.splitFactor))) &&
          origin?.currency === q.currency &&
          origin.symbol === q.symbol &&
          origin.kind === q.kind &&
          (origin.exchange === q.exchange ||
            (q.market === 'CRYPTO' && origin.exchange === 'DEMO' && q.exchange === 'KRAKEN')) &&
          origin.market === q.market &&
          !/MarketParquet/i.test(q.source) &&
          !!q.source &&
          Number.isFinite(Date.parse(q.timestamp))
        )
      })
    : demoSplitQuotes(
        p,
        data.filter((q) => q.mode === 'demo' && quotes.some((v) => v.id === q.id)),
      )
  const incompatible = p.transactions.some(
    (tx) => tx.split && tx.split.mode !== (real ? 'market' : 'demo'),
  )
  const splitAt = new Map<string, string>()
  if (real)
    for (const tx of p.transactions) {
      if (!tx.assetId || !tx.split) continue
      const latest = splitAt.get(tx.assetId)
      if (!latest || compareTimestamps(tx.timestamp, latest) > 0)
        splitAt.set(tx.assetId, tx.timestamp)
    }
  const isCurrent = (q: Quote) => {
    const effective = splitAt.get(q.id)
    return !effective || postSplitPrice(q, q.currency, effective)
  }
  const choices = priced.filter((q) => available(rates[q.currency]) && isCurrent(q))
  const byId = new Map(priced.map((q) => [q.id, q]))
  const rows = positions.map((position) => ({
    ...position,
    status: incompatible
      ? '拆股口径不同'
      : !byId.has(position.id)
        ? '缺少报价'
        : !isCurrent(byId.get(position.id)!)
          ? '等待拆股后报价'
          : !available(rates[position.currency])
            ? '缺少汇率'
            : '已就绪',
  }))
  const missing = rows.filter((row) => row.status !== '已就绪')
  const warning = incompatible
    ? real
      ? '本城含模拟拆股，仅支持模拟估值'
      : '本城含真实拆股，仅支持真实行情估值'
    : missing.some((row) => row.status === '等待拆股后报价')
      ? '请获取拆股生效后的带时间报价，或之后交易日的价格'
      : missing.length
        ? `${missing.length} 项持仓缺少报价或汇率`
        : ''
  let summary: Summary | undefined
  let projected: Summary | undefined
  let issue = warning
  if (!issue) {
    // A closed lot still needs its identifier and currency during historical
    // replay. NaN ensures no missing mark can ever enter the valuation.
    const book = real ? allowed.map((q) => byId.get(q.id) ?? q) : priced
    try {
      summary = summarize(p, book, rates)
      projected = shock ? summarize(p, book, rates, shock) : summary
    } catch (error) {
      issue = error instanceof Error ? error.message : '金额暂时无法计算。'
      summary = undefined
    }
  }
  const foreign = positions.some((row) => row.currency !== 'USD')
  const delay = summary?.holdings.some((h) => h.quote.mode === 'delayed')
  const label = real
    ? (delay ? '真实行情（含延时）' : '真实行情') +
      (snapshot && foreign ? ' · 汇率 ' + snapshot.asOf : '')
    : '模拟估值'
  return { rates, choices, rows, issue, summary, projected, label, incompatible }
}
