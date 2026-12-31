import { dateOnly, type Quote } from '@marketverse/shared'
import { activityView } from '@marketverse/market-engine'
import { matchingView } from '../insights/matching'
import type { GrowthView } from './store'

export function observation(source: string, timestamp: string) {
  if (!Number.isFinite(Date.parse(timestamp))) return '时间待核'
  if (dateOnly(source) || source === 'Tushare · 港股日终') return timestamp.slice(0, 10) + ' 交易日'
  return new Date(timestamp).toISOString().slice(0, 19).replace('T', ' ') + ' UTC'
}

// Missing absolute moves stay missing. A rounded percentage is never enough
// to reconstruct a previous price. Rolling crypto moves have no daily close.
export function quoteMovement(q: Quote) {
  const delta = q.absoluteChange
  const prior = delta !== undefined && Number.isFinite(delta) ? q.price - delta : NaN
  const valid = Number.isFinite(prior) && prior > 0
  const previous = valid && q.market !== 'CRYPTO' ? prior : undefined
  const pct = previous !== undefined ? (q.price / previous - 1) * 100 : q.change
  return {
    absolute: valid ? delta : undefined,
    previous,
    daily: Number.isFinite(pct) ? pct : undefined,
  }
}

export function explainGrowth(
  q: Quote,
  model: GrowthView | undefined,
  cap: boolean,
  frozen: boolean,
) {
  const v = matchingView(q, model)
  const stop = (reason: string, last?: string, activity = activityView()) => ({
    ok: false as const,
    reason,
    last,
    activity,
  })
  if (
    !v ||
    v.id !== q.id ||
    v.anchor.id !== q.id ||
    v.anchor.currency !== q.currency ||
    v.anchor.source !== q.source ||
    v.anchor.market !== q.market ||
    v.anchor.exchange !== q.exchange ||
    v.info.provider !== q.source
  )
    return stop('挂牌或行情来源已变，等待同一笔报价。')
  if (!v.hasTrustedAnchor) return stop('等待可信报价建立成长基准。')
  const last = v.anchor.last
  if (v.needsReview || v.pendingBasis) return stop('拆股口径待核对，暂不比较。', last.time)
  if (frozen || v.frozen) return stop(v.frozen || '当前缺少报价，楼高暂停更新。', last.time)
  if (
    last.price !== q.price ||
    Date.parse(last.time) !== Date.parse(q.timestamp) ||
    !Number.isFinite(v.multiplier)
  )
    return stop('报价与楼高时点不一致。', last.time)
  const activity = activityView(v.info)
  if (cap) return stop('当前按市值查看体量，切换到价格成长可查看基准楼高。', undefined, activity)
  const { previous, daily } = quoteMovement(q)
  const growth = v.growthReturn
  const period = q.market === 'CRYPTO' ? '近 24 小时' : q.mode === 'demo' ? '今天' : '该交易日'
  const movement =
    daily === undefined ? '' : period + (daily > 0 ? '上涨' : daily < 0 ? '下跌' : '持平') + '，'
  const contrast = daily !== undefined && daily * growth < 0 ? '仍' : ''
  const reason =
    movement + '楼' + contrast + (growth > 0 ? '高于基准' : growth < 0 ? '低于基准' : '与基准等高')
  return {
    ok: true as const,
    reason,
    view: v,
    previous,
    daily,
    growth,
    multiplier: v.multiplier,
    activity,
  }
}
