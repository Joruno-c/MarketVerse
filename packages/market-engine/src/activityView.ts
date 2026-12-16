import type { ActivityInfo, Quote } from '@marketverse/shared'
import { dateOnly } from '@marketverse/shared'
import { MINUTE, tradingHours } from './session'

const day = 1440 * MINUTE

// Keep this list explicit. In other feeds 'volume' may refer to rolling 24h
// and 'turnover' may denote a historical average, a percentage or an estimate.
export function dailyPeriod(q: Quote) {
  switch (q.source) {
    case 'Alpaca · IEX 单场所':
      return q.market === 'US' && q.mode === 'live' && 'snapshot'
    case 'EODHD · 公开样本':
      return q.market === 'US' && 'snapshot'
    case 'EODHD · 延迟':
      return (q.market === 'US' || q.market === 'CN' || q.market === 'HK') && 'snapshot'
    case '上交所 · 沪深快照':
      return q.market === 'CN' && 'snapshot'
    case '东方财富 · 延迟快照':
      return q.market === 'HK' && 'snapshot'
    case 'AShareAPI · 盘中日线（仅日期）':
      return q.market === 'CN' && 'partial'
    case 'AShareAPI · 交易日日线（仅日期）':
    case 'MoneyTree · 交易日参考价':
      return q.market === 'CN' && 'close'
    case '港交所 · 每日报价表':
    case '本机文件 · 港交所每日报价表':
    case 'Tushare · 港股日终':
    case 'Tushare · 港股未复权收盘':
      return q.market === 'HK' && 'close'
    case 'MarketParquet · 拆股复权收盘样本':
      return q.market === 'US' && 'close'
    case 'AlphaDojo · 交易日参考价':
    case 'EODHD · 交易日收盘':
      return 'close'
  }
}

/** A dated total can be read even when its close is too old for valuation.
 * Never rename a previous trading day to today, or use an unverified unit. */
export function dailyActivity(q: Quote, info: ActivityInfo, now: number): ActivityInfo['daily'] {
  if (
    q.market === 'CRYPTO' ||
    !['stock', 'etf'].includes(q.kind) ||
    (q.mode !== 'delayed' && q.source !== 'Alpaca · IEX 单场所') ||
    info.connection !== 'Connected' ||
    !['Open', 'Closed', 'Break'].includes(info.marketStatus) ||
    info.volumeQuality !== 'Missing' ||
    info.priceQuality === 'Invalid' ||
    info.priceQuality === 'Missing' ||
    q.minutes ||
    q.invalidMinute !== undefined ||
    (!Number.isFinite(q.volume) && !Number.isFinite(q.turnover))
  )
    return
  const basis = dailyPeriod(q)
  if (!basis) return
  const at = Date.parse(q.timestamp)
  if (
    !Number.isFinite(at) ||
    !Number.isFinite(now) ||
    at > now ||
    now - at > 14 * day ||
    !q.timestamp.endsWith('Z') ||
    new Date(at).toISOString().slice(0, 10) !== q.timestamp.slice(0, 10)
  )
    return
  const start = Math.floor(at / day) * day
  const session = tradingHours(q.market, start)
  if (typeof session !== 'object' || now < session.open) return
  const onlyDate = dateOnly(q.source) || q.source === 'Tushare · 港股日终'
  if (onlyDate ? at !== start : at < session.open || at > session.close + 120 * MINUTE) return
  if (basis === 'close' && (now < session.close || (!onlyDate && at < session.close))) return
  if (basis !== 'close' && info.priceQuality !== 'Fresh' && !onlyDate) return
  const period =
    q.timestamp.slice(0, 10) +
    (basis === 'close'
      ? ' 日终'
      : basis === 'partial'
        ? ' 盘中累计，时点未提供'
        : ' 截至 ' + q.timestamp.slice(11, 16) + ' UTC 累计')
  if (Number.isSafeInteger(q.volume) && q.volume >= 0) {
    const unit = q.source.startsWith('Tushare · 港股') ? info.unit : '（来源单位）'
    return { measure: 'volume', period, value: q.volume, unit }
  }
  if (
    ['AlphaDojo · 交易日参考价', 'MoneyTree · 交易日参考价', '上交所 · 沪深快照'].includes(
      q.source,
    ) &&
    Number.isFinite(q.turnover) &&
    q.turnover >= 0 &&
    q.turnover <= Number.MAX_SAFE_INTEGER
  )
    return { measure: 'turnover', period, value: q.turnover, unit: q.currency }
}

/** One decision for the city and the selected asset. Only relative activity
 * has a ratio. A raw count uses a separate fixed visual scale, never price. */
export function activityView(info?: ActivityInfo) {
  if (info?.connection === 'Connected') {
    if (
      info.marketStatus === 'Open' &&
      info.volumeQuality === 'Fresh' &&
      info.volumeTime &&
      info.volume !== undefined &&
      Number.isFinite(info.volume) &&
      info.volume >= 0
    ) {
      if (info.rvol !== undefined && info.activity !== undefined && info.samples >= 5)
        return { kind: 'relative' as const, busy: info.activity, rvol: info.rvol }
      const scale = info.unit === '股' || info.unit === '份' ? 1 : 1000
      const busy = Math.min(1, Math.log1p(info.volume * scale) / Math.log1p(1e6 * scale))
      return { kind: 'minute' as const, busy }
    }
    if (info.daily && info.volumeQuality === 'Missing')
      return { kind: 'daily' as const, daily: info.daily }
  }
  return { kind: 'neutral' as const }
}
