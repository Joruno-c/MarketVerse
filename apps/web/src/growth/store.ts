import { createContext, useContext, useMemo, useLayoutEffect, useRef, useState } from 'react'
import { priceHeight } from './priceHeight'
import { quotes, activityFor } from '@marketverse/market-engine'
import {
  dateOnly,
  type ActivityInfo,
  type Quote,
  type Market,
  type ConnectionStatus,
} from '@marketverse/shared'
import {
  anchorKey,
  readAnchor,
  writeAnchor,
  type AnchorRecord,
  type AnchorPoint,
  type AnchorScope,
  type StoredAnchor,
} from '@marketverse/storage'
import {
  baseSize,
  FinishClock,
  marketLayout,
  positive,
  seedOf,
  target,
  type Tower,
  type KnowledgeLayers,
} from '@marketverse/city-engine'

export interface GrowthView extends Tower {
  quote: Quote
  anchor: AnchorRecord
  point: AnchorPoint
  info: ActivityInfo
  growthReturn: number
  grade: number
  next?: number
  luxury: number
  frozen?: string
  needsReview: boolean
  pendingBasis: boolean
  bound?: string
  error?: string
  direction?: number
  layers: KnowledgeLayers
}
type Markets = ReadonlyMap<string, GrowthView>
export const GrowthContext = createContext<Markets>(new Map())
export const useMarkets = () => useContext(GrowthContext)
type Request = 'gain' | 'start' | 'alternate' | 'observe' | { ratio: number }
type Row = { view: GrowthView; stored: StoredAnchor; clock: FinishClock }
type Feeds = Partial<
  Record<
    Market,
    {
      slots?: string[]
      frozen?: Quote[]
      rows: Quote[]
      connection?: ConnectionStatus
      error?: string
    }
  >
>
const catalog = new Map(quotes.map((q) => [q.id, q]))
const slots = new Map(
  [...new Set(quotes.map((q) => q.market))].map((m) => [
    m,
    quotes.filter((q) => q.market === m).map((q) => q.id),
  ]),
)
const calendars = new Map<Market, Intl.DateTimeFormat>()
function date(q: Quote, time: string) {
  if (dateOnly(q.source)) return time.slice(0, 10)
  let fmt = calendars.get(q.market)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('sv-SE', {
      timeZone: {
        US: 'America/New_York',
        CN: 'Asia/Shanghai',
        HK: 'Asia/Hong_Kong',
        CRYPTO: 'UTC',
      }[q.market],
    })
    calendars.set(q.market, fmt)
  }
  return fmt.format(new Date(time))
}
function scopeFor(q: Quote): AnchorScope {
  const basis =
    q.mode === 'demo'
      ? 'simulation'
      : q.kind === 'crypto'
        ? 'spot'
        : q.splitFactor === undefined
          ? 'reviewed'
          : 'split'
  return {
    id: q.id,
    source: q.source,
    currency: q.currency,
    market: q.market,
    exchange: q.exchange,
    basis,
  }
}
function capture(q: Quote, factor: number): AnchorPoint {
  const cap = positive(q.marketCap) ? q.marketCap : null
  return {
    time: q.timestamp,
    price: q.price,
    factor,
    cap,
    baseHeight: baseSize(q.market, cap),
    high: q.price * factor,
  }
}
function initial(q: Quote, t: Tower, scope: AnchorScope, atlas: boolean): AnchorRecord {
  const base = catalog.get(q.id) ?? q
  const factor = q.splitFactor ?? 1
  const relative = 1 + base.change / 100
  // The offline catalogue defines a synthetic previous close and a constant share count.
  const start =
    q.mode === 'demo' && positive(relative)
      ? capture(
          {
            ...base,
            price: base.price / relative,
            marketCap: base.marketCap / relative,
            timestamp: new Date(Date.parse(base.timestamp) - 86400000).toISOString(),
          },
          1,
        )
      : capture(q, factor)
  if (atlas && start.cap === null) start.baseHeight = priceHeight(q.market, q.price)
  return {
    ...scope,
    version: 1,
    seed: seedOf(q.id),
    x: t.x,
    z: t.z,
    width: t.width,
    scale: 'cap-log-v1',
    gain: 2,
    start,
    active: 'start',
    last: {
      price: q.price,
      time: q.timestamp,
      factor,
      change: Number.isFinite(q.change) ? q.change : null,
    },
    confirmations: [],
  }
}

export function evolve(r: AnchorRecord, q: Quote, info: ActivityInfo, request?: Request) {
  let anchor = r
  const day = date(q, q.timestamp)
  const demo = q.mode === 'demo'
  const stale = !demo && Date.parse(q.timestamp) < Date.parse(r.last.time)
  const reason =
    info.connection !== 'Connected'
      ? '连接中断'
      : info.marketStatus === 'Halted'
        ? '已停牌'
        : info.marketStatus === 'Break'
          ? '午间休市'
          : info.marketStatus === 'Closed'
            ? '已休市'
            : info.marketStatus === 'Auction'
              ? '集合竞价'
              : undefined
  let frozen = reason ?? (info.priceQuality !== 'Fresh' || stale ? '报价待更新' : undefined)
  const raw = anchor.basis === 'reviewed'
  let factor = raw ? r.last.factor : (q.splitFactor ?? 1)
  const needsReview = raw && !stale && day !== date(q, r.last.time)
  if (needsReview && !frozen) {
    if (
      typeof request === 'object' &&
      positive(request.ratio) &&
      positive(factor * request.ratio) &&
      !r.confirmations.some((c) => c.day === day)
    ) {
      factor *= request.ratio
      anchor = {
        ...anchor,
        confirmations: [...r.confirmations, { day, ratio: request.ratio, at: q.timestamp }],
      }
    } else frozen = '待核对拆股口径'
  }
  if (!positive(q.price) || !positive(factor) || !positive(q.price * factor))
    frozen = '价格口径无效'
  if (!frozen) {
    const last = {
      time: q.timestamp,
      price: q.price,
      factor,
      change: Number.isFinite(q.change) ? q.change : null,
    }
    if (request === 'observe' && !anchor.alternate)
      anchor = { ...anchor, alternate: capture(q, factor), active: 'alternate' }
    if (request === 'start' || (request === 'alternate' && anchor.alternate))
      anchor = { ...anchor, active: request }
    if (request === 'gain') anchor = { ...anchor, gain: anchor.gain === 1 ? 2 : 1 }
    if (
      r.start.high < last.price * last.factor ||
      last.time !== r.last.time ||
      last.price !== r.last.price ||
      last.factor !== r.last.factor ||
      last.change !== r.last.change ||
      request
    ) {
      const high = last.price * last.factor
      const seen = (p: AnchorPoint) => (p.high < high ? { ...p, high } : p)
      anchor = {
        ...anchor,
        last,
        start: seen(anchor.start),
        alternate: anchor.alternate && seen(anchor.alternate),
      }
    }
  }
  const point = anchor[anchor.active]!
  const p = anchor.last.price * anchor.last.factor
  const goal = target(p, point.price * point.factor, point.baseHeight, anchor.gain)
  if (!goal) return
  const high = Math.max(point.high, p)
  const peak = target(high, point.price * point.factor, point.baseHeight, anchor.gain)?.height
  const layers: KnowledgeLayers = {
    direction:
      anchor.last.change === null
        ? undefined
        : { period: q.market === 'CRYPTO' ? '24 小时' : '当日', change: anchor.last.change },
    drawdown: peak
      ? { from: point.time, to: anchor.last.time, peakHeight: peak, fromPeak: p / high - 1 }
      : undefined,
  }
  return {
    anchor,
    point,
    goal,
    layers,
    frozen,
    pendingBasis: raw && day !== date(q, anchor.last.time),
    needsReview: needsReview && frozen === '待核对拆股口径',
  }
}

export class GrowthBook {
  private rows = new Map<string, Row>()
  constructor(private readonly ephemeral: boolean | 'atlas' = false) {}
  private getStored(s: AnchorScope): StoredAnchor {
    if (this.ephemeral) return { raw: null }
    try {
      return readAnchor(s, window.localStorage)
    } catch {
      return { raw: null, error: '本机存储被禁用，成长记录仅本页有效。' }
    }
  }
  update(data: Quote[], feeds: Feeds, now: number, request?: { id: string; action: Request }) {
    const views = new Map<string, GrowthView>()
    let wait = Infinity
    for (const [market, ids] of slots) {
      const rows = data.filter((q) => q.market === market)
      if (!rows.length) continue
      const feed = feeds[market]
      const plots = marketLayout(rows, 'price', market === 'CRYPTO' ? ids : (feed?.slots ?? ids))
      rows.forEach((q, i) => {
        if (!Number.isFinite(Date.parse(q.timestamp))) return
        const scope = scopeFor(q)
        const key = anchorKey(scope)
        let past = this.rows.get(key)
        // The map is a session preview. A new daily observation without a
        // comparable split basis starts a new reference rather than applying
        // an unverified overnight ratio. Never reset the private growth book.
        if (
          past &&
          this.ephemeral === 'atlas' &&
          scope.basis === 'reviewed' &&
          feed?.connection === 'Connected' &&
          positive(q.price) &&
          Date.parse(q.timestamp) > Date.parse(past.view.anchor.last.time) &&
          date(q, q.timestamp) !== date(q, past.view.anchor.last.time)
        )
          past = undefined
        const stored = past?.stored ?? this.getStored(scope)
        const connection = feed?.connection
        const missing = connection === 'Connected' && feed?.frozen?.some((row) => row.id === q.id)
        let info = activityFor(q, { connection })
        if (missing) {
          info = {
            ...info,
            priceQuality: 'Stale',
            volumeQuality: 'Missing',
            volumeTime: undefined,
            volume: undefined,
            samples: 0,
            mean: undefined,
            rvol: undefined,
            activity: undefined,
            reason: '本次行情未返回该资产，保留上一笔报价',
          }
        }
        if (
          !stored.record &&
          !past &&
          (!positive(q.price) ||
            !positive(q.splitFactor ?? 1) ||
            !positive(q.price * (q.splitFactor ?? 1)))
        )
          return
        const r =
          past?.view.anchor ??
          stored.record ??
          initial(q, plots[i], scope, this.ephemeral === 'atlas')
        const result = evolve(r, q, info, request?.id === q.id ? request.action : undefined)
        if (!result) return
        const { anchor, point, goal, layers, frozen, needsReview } = result
        const split = anchor.confirmations.filter((c) => c.ratio !== 1).at(-1)
        if (split && !missing) info = activityFor(q, { connection, afterSplit: split.day })
        if (needsReview)
          info = {
            ...info,
            rvol: undefined,
            activity: undefined,
            volumeQuality: 'Stale',
            reason: '拆股口径待确认',
          }
        const clock = past?.clock ?? new FinishClock(goal.luxury)
        const stage = clock.observe(goal.luxury, now, !!frozen)
        if (stage.since !== undefined) wait = Math.min(wait, stage.since + 5001 - now)
        const activityOK =
          info.connection === 'Connected' &&
          info.volumeQuality === 'Fresh' &&
          !['Closed', 'Break', 'Halted', 'Auction'].includes(info.marketStatus)
        const busy = activityOK && info.activity !== undefined ? info.activity : past?.view.busy
        const view: GrowthView = {
          ...plots[i],
          quote: q,
          ...goal,
          ...stage,
          anchor,
          point,
          info,
          frozen,
          needsReview,
          pendingBasis: result.pendingBasis,
          layers,
          change: anchor.last.change ?? 0,
          changeMissing: anchor.last.change === null,
          x: anchor.x,
          z: anchor.z,
          width: anchor.width,
          seed: anchor.seed,
          busy,
          activity: activityOK ? (info.rvol ?? 1) : (past?.view.activity ?? 1),
          grade: stage.grade,
          direction:
            past && past.view.height !== goal.height
              ? goal.height - past.view.height
              : past?.view.direction,
        }
        let saved = stored
        if (!this.ephemeral && !stored.error && anchor !== stored.record) {
          try {
            saved = writeAnchor(anchor, stored, window.localStorage)
          } catch {
            saved = { ...stored, error: '未保存成长记录' }
          }
        }
        view.error = saved.error
        this.rows.set(key, { view, clock, stored: saved })
        views.set(q.id, view)
      })
    }
    return { views, wait }
  }
}
export function useGrowth(data: Quote[], feeds: Feeds, ephemeral: boolean | 'atlas' = false) {
  const book = useMemo(() => new GrowthBook(ephemeral), [ephemeral])
  const [models, update] = useState<Markets>(new Map())
  const [event, send] = useState<{ id: string; action: Request }>()
  const handled = useRef<typeof event>(undefined)
  const [step, advance] = useState(0)
  useLayoutEffect(() => {
    if (!data.length) {
      update(new Map())
      return
    }
    const { views, wait } = book.update(
      data,
      feeds,
      performance.now(),
      handled.current === event ? undefined : event,
    )
    handled.current = event
    update(views)
    if (Number.isFinite(wait)) {
      const timeout = setTimeout(() => advance((i) => i + 1), Math.max(1, wait))
      return () => clearTimeout(timeout)
    }
  }, [data, feeds, book, event, step])
  return { models, send }
}
export type ChangeAnchor = ReturnType<typeof useGrowth>['send']
