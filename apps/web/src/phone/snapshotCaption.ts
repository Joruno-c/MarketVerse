import { dateOnly, type Quote } from '@marketverse/shared'
import { hkVendorFor } from '../hkQuotes'
import { stockDaySource } from '../ChartData'

// A date-only closing row uses midnight as a storage key. That value is
// never an observed transaction time, even when the snapshot is stale.
export function snapshotCaption(q: Quote, frozen = false) {
  const day = stockDaySource(q.source)
  const onlyDay = day || dateOnly(q.source) || hkVendorFor(q) === 'tushare'
  const date = q.timestamp.slice(0, 10)
  const stamp = onlyDay ? date : date.slice(5) + ' ' + q.timestamp.slice(11, 16) + ' UTC'
  const vendor = day ? 'AShareAPI' : q.mode === 'demo' ? 'MarketVerse' : q.source
  const tag = frozen
    ? '旧报价'
    : day
      ? q.source.includes('盘中')
        ? '盘中参考'
        : '日线参考'
      : onlyDay
        ? ''
        : q.mode === 'demo'
          ? '模拟'
          : q.mode === 'live'
            ? '实时'
            : '延迟'
  const source = !tag || vendor.endsWith(' · ' + tag) ? vendor : vendor + ' · ' + tag
  return { date, stamp, at: onlyDay ? date : q.timestamp, source }
}
