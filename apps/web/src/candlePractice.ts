import type { Quote } from '@marketverse/shared'
import type { ChartBar } from './ChartData'
import type { Context } from './dottieGuide'
import { demoDaily } from './proChartData'

export const prices = [
  ['open', '开盘'],
  ['high', '最高'],
  ['close', '收盘'],
  ['low', '最低'],
] as const
export type CandlePrice = (typeof prices)[number][0]

export function practiceDay(ctx: Context, rows: readonly Quote[]) {
  const { q } = ctx
  if (
    !q ||
    ctx.market !== q.market ||
    ctx.real ||
    ctx.frozen ||
    ctx.empire ||
    ctx.error ||
    q.mode !== 'demo' ||
    q.source !== 'MarketVerse Demo' ||
    q.worldQuote ||
    q.id !== [q.exchange, q.kind, q.symbol, q.currency].join(':') ||
    !Number.isFinite(Date.parse(q.timestamp)) ||
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    !Number.isFinite(q.change) ||
    q.change <= -100 ||
    !Number.isFinite(q.volume) ||
    q.volume < 0
  )
    return
  const same = rows.filter((row) => row.id === q.id)
  // The current selection must still be the exact quote in the demo data.
  if (same.length !== 1 || same[0] !== q) return
  // The same unaggregated sample used by the professional chart, including
  // its trading date. A partial, live or stale quote never gets a fake wick.
  const bar = demoDaily(q).at(-1)?.bar
  if (
    !bar ||
    bar.close !== q.price ||
    !Number.isFinite(bar.time) ||
    !prices.every(
      ([k]) => Number.isFinite(bar[k]) && bar[k] > 0 && bar[k] >= bar.low && bar[k] <= bar.high,
    )
  )
    return
  return bar
}

export function candleGeometry(bar: ChartBar) {
  const y = (price: number) =>
    bar.high === bar.low ? 50 : 9 + 82 * ((bar.high - price) / (bar.high - bar.low))
  const high = y(bar.high),
    low = y(bar.low),
    open = y(bar.open),
    close = y(bar.close)
  return { high, low, open, close, top: Math.min(open, close), height: Math.abs(close - open) }
}

export function locatePrice(bar: ChartBar, key: CandlePrice) {
  if (bar.high === bar.low) return '四个价格重合，横线标出这一天的价格。'
  const top = Math.max(bar.open, bar.close),
    bottom = Math.min(bar.open, bar.close)
  switch (key) {
    case 'high':
      return top === bar.high ? '最高价与实体上沿重合。' : '最高价在上影线顶端。'
    case 'low':
      return bottom === bar.low ? '最低价与实体下沿重合。' : '最低价在下影线底端。'
    default:
      if (top === bottom) return '开盘和收盘同价，实体是一条横线。'
      return (
        (key === 'open' ? '开盘价' : '收盘价') +
        (bar[key] === top ? '在实体上沿。' : '在实体下沿。')
      )
  }
}
