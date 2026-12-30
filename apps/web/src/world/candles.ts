import type { WorldBar, WorldHistory } from '@marketverse/shared'
import type { ChartBar } from '../ChartData'

export function checkedBars(history: WorldHistory): WorldBar[] | undefined {
  const { bars, points } = history
  const coin =
    history.source === 'CoinLore · UTC 已完成日线' || history.source === 'Kraken · UTC 已完成日线'
  if (
    !history.daily ||
    !Array.isArray(bars) ||
    bars.length < 2 ||
    bars.length > 367 ||
    bars.length > points.length ||
    (!coin &&
      !/^(?:AlphaDojo · 独立日线|EODHD · 未复权日线|MoneyTree · (?:北交所|沪市)未复权日线$)/.test(
        history.source,
      ))
  )
    return
  let last = 0
  for (let i = 0; i < bars.length; i++) {
    const row = bars[i],
      point = points[points.length - bars.length + i]
    if (
      !row ||
      !point ||
      !Number.isSafeInteger(row.time) ||
      row.time <= last ||
      row.time % 86400 !== 0 ||
      row.time > 253402214400 ||
      row.time !== point.time ||
      row.close !== point.value ||
      ![row.open, row.high, row.low, row.close].every(
        (v) => Number.isFinite(v) && v > 0 && v < 1e9,
      ) ||
      row.low > Math.min(row.open, row.close) ||
      row.high < Math.max(row.open, row.close) ||
      !Number.isFinite(row.volume) ||
      (coin ? row.volume < 0 || (last > 0 && row.time - last !== 86400) : row.volume <= 0) ||
      row.volume > Number.MAX_SAFE_INTEGER
    )
      return
    last = row.time
  }
  return bars
}

export const dayOf = (b: ChartBar) => new Date(b.time * 1000).toISOString().slice(0, 10)
const currency = new Intl.NumberFormat('zh-CN', {
  useGrouping: true,
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
})
export const barPrice = (v: number) => (v < 1e-8 ? v.toPrecision(5) : currency.format(v))

export function chartModel(
  series: readonly ChartBar[],
  index: number,
  count: number,
  windowEnd = index + 1,
) {
  const end = Math.min(
    series.length,
    Math.max(count, index + 1, Math.min(windowEnd, index + count)),
  )
  const start = Math.max(0, end - count)
  const data = series.slice(start, end)
  const high = Math.max(...data.map((b) => b.high))
  const low = Math.min(...data.map((b) => b.low))
  const max = Math.max(...data.map((b) => b.volume ?? 0))
  const y = (v: number) => (high === low ? 70 : 12 + 116 * ((high - v) / (high - low)))
  const step = 300 / data.length
  const body = Math.min(22, step * 0.6)
  const frames = data.map((bar, k) => {
    const x = (k + 0.5) * step
    const top = y(Math.max(bar.open, bar.close)),
      bottom = y(Math.min(bar.open, bar.close))
    const size = Math.max(1.5, bottom - top)
    return {
      bar,
      selected: k + start === index,
      x,
      body,
      top: (top + bottom - size) / 2,
      size,
      wick: [y(bar.high), y(bar.low)],
      volume:
        bar.volume === undefined
          ? undefined
          : bar.volume === 0
            ? 0
            : Math.max(1, (bar.volume / max) * 36),
      color:
        bar.close === bar.open ? '#b9cbe3' : bar.close > bar.open ? 'var(--green)' : 'var(--red)',
    }
  })
  return { start, high, low, step, frames }
}
