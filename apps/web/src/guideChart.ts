import { dateOnly, type Quote } from '@marketverse/shared'
import { singleDayReference, stockDaySource, worldHistoryNotice } from './ChartData'
import { hkVendorFor } from './hkQuotes'

// Both the first tour and follow-up questions use the same capability check.
// A valid price need not have either a candle history or a trade timestamp.
export function guideChart(q: Quote | undefined, real: boolean) {
  if (!real || !q) return 'standard'
  if (singleDayReference(q)) return 'reference'
  if (hkVendorFor(q) === 'live' || q.source.startsWith('Finnhub') || worldHistoryNotice(q))
    return 'session'
  if (stockDaySource(q.source)) return 'public'
  if (dateOnly(q.source) || q.source.startsWith('Tushare')) return 'daily'
  return 'standard'
}

export function dailyGuide(q: Quote) {
  if (!stockDaySource(q.source))
    return '这份报价只有交易日期，不能还原分时。先看来源支持的日线，只有收盘价时就读收盘线。'
  const kind =
    '开高低收齐全就能看蜡烛，只有收盘价时看收盘线。' +
    (q.market === 'CN'
      ? '成交量单位能核实时才画量柱。'
      : '成交量单位未核实，不能据此判断放量或缩量。')
  return (
    '这份报价只有交易日期，无法还原分时。' +
    (q.source.includes('盘中') ? '盘中参考价不计入已结束的日线。' : '') +
    kind +
    '选日期比较收盘价。来源未说明复权口径。'
  )
}
