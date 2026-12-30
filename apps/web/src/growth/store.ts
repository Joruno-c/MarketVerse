import { createContext, useContext, useMemo, useLayoutEffect, useRef, useState } from 'react'
import { emptyPlotHeight, priceHeight } from './priceHeight'
import { priceIssue } from './priceIssue'
import { quotes, activityFor, activityView } from '@marketverse/market-engine'
import {
  type ActivityInfo,
  type Quote,
  type Market,
  type ConnectionStatus,
} from '@marketverse/shared'
import {
  anchorKey,
  anchorTradingDay as date,
  atlasPreferenceKey,
  readAnchor,
  writeAnchor,
  type AnchorRecord,
  type AnchorPoint,
  type AnchorScope,
  type StoredAnchor,
} from '@marketverse/storage/anchors'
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
  hasTrustedAnchor: boolean
  longTerm: boolean
  point: AnchorPoint
  info: ActivityInfo
  growthReturn: number
  grade: number
  next?: number
  since?: number
  multiplier: number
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
export function growthDate(view?: GrowthView, at: 'point' | 'last' | 'quote' = 'point') {
  if (!view?.hasTrustedAnchor) return
  const time =
    at === 'last' ? view.anchor.last.time : at === 'quote' ? view.quote.timestamp : view.point.time
  return Number.isFinite(Date.parse(time)) ? date(view.quote, time) : undefined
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

export function evolve(
  r: AnchorRecord,
  q: Quote,
  info: ActivityInfo,
  request?: Request,
  longTerm = false,
) {
  let anchor = r
  const day = Number.isFinite(Date.parse(q.timestamp)) ? date(q, q.timestamp) : undefined
  let frozen: string | undefined = priceIssue(r, q, info)
  const raw = anchor.basis === 'reviewed'
  const changedBasis =
    (raw && q.splitFactor !== undefined) ||
    (anchor.basis === 'split' && q.splitFactor === undefined)
  if (!day) frozen = '报价时间无效'
  else if (changedBasis && !frozen) frozen = '拆股口径已变，请核对来源并等待同口径报价'
  let factor = raw ? r.last.factor : (q.splitFactor ?? 1)
  const needsReview = raw && day !== undefined && day !== date(q, r.last.time)
  if (needsReview && !frozen) {
    if (
      typeof request === 'object' &&
      positive(request.ratio) &&
      positive(factor * request.ratio) &&
      r.confirmations.length < 4096 &&
      !r.confirmations.some((c) => c.day === day)
    ) {
      factor *= request.ratio
    } else frozen = '待核对拆股口径'
  }
  const comparable = q.price * factor
  if (
    !positive(q.price) ||
    !positive(factor) ||
    !positive(comparable) ||
    [r.start, r.alternate].some((p) => p && !positive((comparable / (p.price * p.factor)) * 100))
  )
    frozen = '价格口径无效'
  if (!frozen) {
    if (needsReview && typeof request === 'object')
      anchor = {
        ...anchor,
        confirmations: [...r.confirmations, { day, ratio: request.ratio, at: q.timestamp }],
      }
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
    if (request === 'gain' && !longTerm) anchor = { ...anchor, gain: anchor.gain === 1 ? 2 : 1 }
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
  const goal = target(p, point.price * point.factor, point.baseHeight, anchor.gain, longTerm)
  if (!goal) return
  const high = Math.max(point.high, p)
  const peak = target(
    high,
    point.price * point.factor,
    point.baseHeight,
    anchor.gain,
    longTerm,
  )?.height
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
    pendingBasis: changedBasis || (raw && day !== date(q, anchor.last.time)),
    needsReview: needsReview && frozen === '待核对拆股口径',
  }
}

type GrowthMode = boolean | 'atlas' | 'atlas-long'
export class GrowthBook {
  private rows = new Map<string, Row>()
  private waiting = new Set<FinishClock>()
  constructor(private readonly mode: GrowthMode = false) {}
  private get persistent() {
    return this.mode === false || this.mode === 'atlas-long'
  }
  private get namespace() {
    return this.mode === 'atlas-long' ? 'atlas' : 'private'
  }
  private getStored(s: AnchorScope): StoredAnchor {
    if (!this.persistent) return { raw: null }
    try {
      return readAnchor(s, window.localStorage, this.namespace)
    } catch {
      return { raw: null, error: '本机存储被禁用，成长记录仅本页有效。' }
    }
  }
  update(
    data: Quote[],
    feeds: Feeds,
    now: number,
    request?: { id: string; action: Request },
    longTerm = this.mode === 'atlas-long',
  ) {
    const views = new Map<string, GrowthView>()
    const waiting = new Set<FinishClock>()
    let wait = Infinity
    for (const [market, ids] of slots) {
      const rows = data.filter((q) => q.market === market)
      if (!rows.length) continue
      const feed = feeds[market]
      const plots = marketLayout(rows, 'price', market === 'CRYPTO' ? ids : (feed?.slots ?? ids))
      rows.forEach((q, i) => {
        const scope = scopeFor(q)
        const key = anchorKey(scope, this.namespace)
        let past = this.rows.get(key)
        const validTime = Number.isFinite(Date.parse(q.timestamp))
        const stored = past?.stored ?? this.getStored(scope)
        if (!validTime && !past && !stored.record) return
        const connection = feed?.connection
        const missing = connection === 'Connected' && feed?.frozen?.some((row) => row.id === q.id)
        let info = activityFor(q, { connection, now: validTime ? undefined : Date.now() })
        if (missing) {
          info = {
            ...info,
            priceQuality: 'Stale',
            volumeQuality: 'Missing',
            volumeTime: undefined,
            volume: undefined,
            daily: undefined,
            samples: 0,
            mean: undefined,
            rvol: undefined,
            activity: undefined,
            reason: '本次行情未返回该资产，保留上一笔报价',
          }
        }
        // Only a trusted new observation may replace an Atlas session basis.
        // The private book always requires explicit cross-day confirmation.
        if (
          past &&
          this.mode === 'atlas' &&
          validTime &&
          scope.basis === 'reviewed' &&
          connection === 'Connected' &&
          !priceIssue(past.view.anchor, q, info) &&
          date(q, q.timestamp) !== date(q, past.view.anchor.last.time)
        )
          past = undefined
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
          initial(q, plots[i], scope, typeof this.mode === 'string')
        const result = evolve(
          r,
          q,
          info,
          request?.id === q.id ? request.action : undefined,
          longTerm,
        )
        if (!result) return
        const { anchor, point, goal, layers, frozen, needsReview } = result
        const split = anchor.confirmations.filter((c) => c.ratio !== 1).at(-1)
        if (split && !missing && validTime)
          info = activityFor(q, { connection, afterSplit: split.day })
        if (result.pendingBasis)
          info = {
            ...info,
            rvol: undefined,
            activity: undefined,
            volumeQuality: 'Stale',
            daily: undefined,
            reason: '拆股口径待确认',
          }
        const rescaled = past && past.view.longTerm !== longTerm
        const clock = past && !rescaled ? past.clock : new FinishClock(goal.luxury)
        this.waiting.delete(clock)
        const stage = clock.observe(goal.luxury, now, !!frozen)
        if (stage.since !== undefined) {
          waiting.add(clock)
          wait = Math.min(wait, stage.since + 5001 - now)
        }
        // A missing Demo tick can pause the animation. Real streets must never
        // inherit a previous minute's surge or convert daily totals to RVOL.
        const previous =
          missing && info.mode === 'Demo' && info.marketStatus === 'Open' ? past?.view : undefined
        if (info.daily && Date.parse(q.timestamp) < Date.parse(anchor.last.time))
          info = { ...info, daily: undefined, reason: '报价早于上一笔，暂停日频展示' }
        const activity = activityView(info)
        // A first, untrusted observation is a placeholder for this frame only.
        const hasTrustedAnchor = !frozen || !!past || !!stored.record
        const view: GrowthView = {
          ...plots[i],
          quote: q,
          ...goal,
          ...stage,
          anchor,
          hasTrustedAnchor,
          longTerm,
          point,
          info,
          frozen,
          needsReview,
          pendingBasis: result.pendingBasis,
          layers: hasTrustedAnchor ? layers : {},
          change: hasTrustedAnchor ? (anchor.last.change ?? 0) : 0,
          changeMissing: !hasTrustedAnchor || anchor.last.change === null,
          x: anchor.x,
          z: anchor.z,
          width: anchor.width,
          seed: anchor.seed,
          busy: activity.busy ?? previous?.busy,
          activity: activity.rvol ?? previous?.activity ?? 1,
          grade: hasTrustedAnchor ? stage.grade : 0,
          direction: rescaled
            ? undefined
            : past && past.view.height !== goal.height
              ? goal.height - past.view.height
              : past?.view.direction,
        }
        if (!hasTrustedAnchor && typeof this.mode === 'string') {
          view.height = emptyPlotHeight
          view.luxury = 0
        }
        let saved = stored
        if (!frozen && this.persistent && !stored.error && anchor !== stored.record) {
          try {
            saved = writeAnchor(anchor, stored, window.localStorage, this.namespace)
          } catch {
            saved = { ...stored, error: '未保存成长记录' }
          }
        }
        view.error = saved.error
        if (hasTrustedAnchor) this.rows.set(key, { view, clock, stored: saved })
        views.set(q.id, view)
      })
    }
    // An entire row can disappear without a final frozen quote. Time away
    // cannot count towards a tier change. Keep its grade and price anchors.
    for (const clock of this.waiting) clock.observe(0, now, true)
    this.waiting = waiting
    return { views, wait }
  }
}
export function useGrowth(
  data: Quote[],
  feeds: Feeds,
  ephemeral: boolean | 'atlas' = false,
  longTerm = false,
  selectAtlas?: (active: false) => void,
) {
  const standard = useMemo(() => new GrowthBook(ephemeral), [ephemeral])
  const atlas = useMemo(
    () => (ephemeral === 'atlas' && longTerm ? new GrowthBook('atlas-long') : undefined),
    [ephemeral, longTerm],
  )
  // Keep the session intact, but reopen the persistent book from disk after
  // each pause. Removed observations must not resurface from a cached book.
  // In the market view both scales always read the same financial basis.
  const book = atlas ?? standard
  const [models, update] = useState<Markets>(new Map())
  const [event, send] = useState<{ id: string; action: Request }>()
  const handled = useRef<typeof event>(undefined)
  const [step, advance] = useState(0)
  useLayoutEffect(() => {
    // A storage event from a different tab may still be in the event queue.
    if (atlas && !atlasEnabled()) {
      handled.current = event
      selectAtlas?.(false)
      return
    }
    const { views, wait } = book.update(
      data,
      feeds,
      performance.now(),
      handled.current === event ? undefined : event,
      longTerm,
    )
    handled.current = event
    update(views)
    if (Number.isFinite(wait)) {
      const timeout = setTimeout(() => advance((i) => i + 1), Math.max(1, wait))
      return () => clearTimeout(timeout)
    }
  }, [data, feeds, book, atlas, event, step, longTerm, selectAtlas])
  return { models, send }
}
export type ChangeAnchor = ReturnType<typeof useGrowth>['send']

function atlasEnabled() {
  try {
    return window.localStorage.getItem(atlasPreferenceKey) === '1'
  } catch {
    return false
  }
}
export function saveAtlasPreference(next: boolean) {
  try {
    const storage = window.localStorage
    const prior = storage.getItem(atlasPreferenceKey)
    if (prior !== null && prior !== '1') return false
    if (next) storage.setItem(atlasPreferenceKey, '1')
    else storage.removeItem(atlasPreferenceKey)
    return storage.getItem(atlasPreferenceKey) === (next ? '1' : null)
  } catch {
    return false
  }
}
export function useAtlasGrowth(data: Quote[], feeds: Feeds) {
  const [longTerm, select] = useState(atlasEnabled)
  // Pausing applies across tabs. Opting in elsewhere never starts recording
  // an already-open session in the background.
  useLayoutEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === null || (event.key === atlasPreferenceKey && event.newValue !== '1'))
        select(false)
    }
    function restore() {
      if (!atlasEnabled()) select(false)
    }
    window.addEventListener('storage', sync)
    window.addEventListener('pageshow', restore)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('pageshow', restore)
    }
  }, [])
  const growth = useGrowth(data, feeds, 'atlas', longTerm, select)
  function setLongTerm(next: boolean) {
    const saved = saveAtlasPreference(next)
    select(next && saved)
    return saved
  }
  return { ...growth, longTerm, setLongTerm }
}
