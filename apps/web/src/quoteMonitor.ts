import { hkPilotIds, hkLiveSource } from '@marketverse/market-engine'
import type { Market, Quote, RealPoint } from '@marketverse/shared'

export type Limits = { high?: number; low?: number; move?: number }
export type Rules = Record<string, Limits>
export const ruleKey = (id: string, real: boolean) => (real ? 'market/' : 'demo/') + id
export const alertKey = 'marketverse.watch.1'

const validLevel = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 1e-12 && value < 1e15
export function parseLimits(draft: Record<keyof Limits, string>): Limits | string {
  const levels: Limits = {}
  for (const field of ['high', 'low', 'move'] as const) {
    const text = draft[field].trim()
    if (!text) continue
    const level = Number(text)
    if (
      !/^\d{1,15}(?:\.\d{1,12})?$/.test(text) ||
      !validLevel(level) ||
      text.replace('.', '').replace(/^0+|0+$/g, '').length > 15
    )
      return '请填写大于零的十进制数，最多 12 位小数、15 位有效数字。'
    levels[field] = level
  }
  if (!Object.keys(levels).length) return '请至少设置一个提醒条件。'
  if (levels.high && levels.low && levels.high <= levels.low) return '上限必须高于下限。'
  return levels
}

export const levelText = (n?: number) =>
  n === undefined ? '' : n < 1e-6 ? n.toFixed(12).replace(/0+$/, '') : String(n)

export function restoreRules(raw: string | null, ids: string[]): Rules {
  if (!raw) return {}
  if (raw.length > 100000) throw new Error('存储过大')
  const obj = JSON.parse(raw)
  if (!obj || Array.isArray(obj) || typeof obj !== 'object') throw new Error('格式无效')
  const rules: Rules = {}
  for (const id of ids) {
    for (const live of [false, true]) {
      const key = ruleKey(id, live)
      const value = obj[key]
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const levels: Limits = {}
      const fields = ['high', 'low', 'move'] as const
      if (fields.some((field) => value[field] !== undefined && !validLevel(value[field]))) continue
      for (const field of fields) if (value[field] !== undefined) levels[field] = value[field]
      if (!Object.keys(levels).length || (levels.high && levels.low && levels.high <= levels.low))
        continue
      const checked = parseLimits({
        high: levelText(levels.high),
        low: levelText(levels.low),
        move: levelText(levels.move),
      })
      if (typeof checked !== 'string' && fields.every((k) => checked[k] === levels[k]))
        rules[key] = checked
    }
  }
  return rules
}

type Sample = Pick<Quote, 'price' | 'change' | 'source' | 'mode' | 'splitFactor' | 'market'> & {
  at: number
}
export type Trigger = {
  symbol: string
  market: Market
  timestamp: string
  price: number
  currency: Quote['currency']
  mode: Quote['mode']
  source: string
  reasons: string[]
}
export type Monitor = {
  active: Set<string>
  baseline: Set<string>
  last: Map<string, Sample>
  observations: Map<string, RealPoint[]>
  alerts: Trigger[]
}
export function emptyMonitor(): Monitor {
  return {
    active: new Set(),
    baseline: new Set(),
    last: new Map(),
    observations: new Map(),
    alerts: [],
  }
}
const days = new Map<Market, Intl.DateTimeFormat>()
function day(market: Market, at: number) {
  let fmt = days.get(market)
  if (!fmt) {
    const timeZone = {
      US: 'America/New_York',
      HK: 'Asia/Hong_Kong',
      CN: 'Asia/Shanghai',
      CRYPTO: 'UTC',
    }[market]
    fmt = new Intl.DateTimeFormat('sv-SE', { timeZone })
    days.set(market, fmt)
  }
  return fmt.format(at)
}
function crossed(old: Sample, q: Quote, { high, low, move }: Limits) {
  const reasons: string[] = []
  if (high && old.price < high && q.price >= high) reasons.push('上穿 ' + levelText(high))
  if (low && old.price > low && q.price <= low) reasons.push('下穿 ' + levelText(low))
  if (
    move &&
    Number.isFinite(old.change) &&
    Number.isFinite(q.change) &&
    Math.abs(old.change) < move &&
    Math.abs(q.change) >= move
  )
    reasons.push('涨跌幅 ' + q.change.toFixed(2) + '% 达到 ±' + levelText(move) + '%')
  return reasons
}

// Callers pass valid quotes only. Normal cache expiry is not a failed stream.
// Compare successive delayed snapshots, never estimate the time of a crossing.
export function observe(
  prev: Monitor,
  rows: Quote[],
  rules: Rules,
  expired: Market[] = [],
): Monitor {
  const next = emptyMonitor()
  next.last = new Map(prev.last)
  next.observations = new Map(prev.observations)
  for (const id of prev.baseline) {
    const old = prev.last.get(id)
    if (old?.mode === 'delayed' && expired.includes(old.market) && rules[ruleKey(id, true)])
      next.baseline.add(id)
  }
  const added: Trigger[] = []
  for (const q of rows) {
    const at = Date.parse(q.timestamp)
    if (!Number.isFinite(at) || !Number.isFinite(q.price) || q.price <= 0) continue
    const old = prev.last.get(q.id)
    const continuous =
      old && old.source === q.source && old.mode === q.mode && old.splitFactor === q.splitFactor
    const history = prev.observations.get(q.id)
    if (continuous && at < old.at) continue
    next.active.add(q.id)
    const corrected = continuous && at === old.at
    if (!corrected || prev.baseline.has(q.id)) next.baseline.add(q.id)
    if (corrected && old.price === q.price && Object.is(old.change, q.change)) continue
    const { price, change, source, mode, splitFactor, market } = q
    next.last.set(q.id, { price, change, source, mode, splitFactor, market, at })
    const rule = rules[ruleKey(q.id, mode !== 'demo')]
    if (continuous && !corrected && prev.baseline.has(q.id) && rule) {
      const reasons = crossed(old, q, rule)
      if (reasons.length)
        added.push({
          symbol: q.symbol,
          market: q.market,
          timestamp: q.timestamp,
          price,
          currency: q.currency,
          mode,
          source,
          reasons:
            mode === 'delayed'
              ? [
                  '较 ' +
                    new Date(old.at).toISOString().slice(0, 16).replace('T', ' ') +
                    ' UTC 快照，' +
                    reasons.join('，'),
                ]
              : reasons,
        })
    }
    // Demo already has a deterministic path. For real quotes keep the last
    // observed trade per minute, in exchange-local days (UTC for crypto).
    if (mode === 'demo') {
      next.observations.delete(q.id)
      continue
    }
    const time = Math.floor(at / 1000)
    let points: RealPoint[] = []
    if (continuous && history && day(q.market, old.at) === day(q.market, at)) {
      const replace = Math.floor(at / 60000) === Math.floor(old.at / 60000)
      points = history.slice(replace ? -1440 : -1439, replace ? -1 : undefined)
    }
    points.push({ time, value: price })
    next.observations.set(q.id, points)
  }
  // If a pilot mark disappears, do not bring its chart point or alert
  // reference back when the counter next trades.
  for (const id of hkPilotIds) {
    if (next.active.has(id) || next.last.get(id)?.source !== hkLiveSource) continue
    next.last.delete(id)
    next.observations.delete(id)
  }
  next.alerts = added.length ? [...added, ...prev.alerts].slice(0, 30) : prev.alerts
  return next
}
