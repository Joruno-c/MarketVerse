import {
  materialize,
  quotes,
  hkLiveSource,
  hkPilotIds,
  hkTradeSegment,
  minuteSeries,
  sameSeries,
} from '@marketverse/market-engine'
import type {
  ConnectionStatus,
  FeedName,
  FxSnapshot,
  Market,
  Quote,
  RealRow,
} from '@marketverse/shared'
import { readDiagnostics, type Diagnostics } from './growth/latency'
import { withAdjustedDaily } from './ChartData'
import { hkVendorFor, hkVendorTag, type HkVendor } from './hkQuotes'

type Issue =
  'expired' | 'unconfigured' | 'unsupported' | 'throttled' | 'offline' | 'invalid' | 'gateway'
export type MarketState = {
  rows: Quote[]
  diagnostics?: Diagnostics
  /** Original deadlines survive gaps and legacy gateway replays. */
  deadlines?: ReadonlyMap<string, number>
  /** Rendering only. Never pass cached, missing rows to a portfolio valuation. */
  frozen?: Quote[]
  connection?: ConnectionStatus
  observedMinute?: number
  slots?: string[]
  expires?: number
  localExpiry?: boolean
  expected?: number
  error?: string
  issue?: Issue
  retryAt?: number
  stream?: boolean
  hkVendor?: HkVendor
  hkProvider?: 'futu'
  /** Last timestamps withdrawn by a full HK stream snapshot. Never store a withdrawn price. */
  withdrawn?: ReadonlyMap<string, number>
  pending?: boolean
}

const ids = new Map(quotes.map((q) => [q.id, q.market]))
const cacheMs = 900_000

// Only display local messages. Gateway errors may be HTML or include a provider URL.
export class FeedError extends Error {
  constructor(
    readonly issue: Issue,
    readonly stream?: boolean,
    readonly delay?: number,
    readonly hkVendor?: HkVendor,
    readonly hkProvider?: 'futu',
  ) {
    super(issue)
  }
}

export function gatewayFailure(
  body: {
    code?: string
    stream?: boolean
    retryAfterMs?: number
    hkVendor?: unknown
    hkProvider?: unknown
  } | null,
) {
  const issue = body?.code
  const delay = body?.retryAfterMs
  return new FeedError(
    issue === 'unconfigured' ||
      issue === 'throttled' ||
      issue === 'unsupported' ||
      issue === 'offline'
      ? issue
      : 'gateway',
    typeof body?.stream === 'boolean' ? body.stream : undefined,
    // Browsers convert timeout delays to signed 32-bit integers. Never allow
    // a malformed retry interval to overflow into an immediate request loop.
    typeof delay === 'number' && Number.isFinite(delay) && delay > 0
      ? Math.min(2_147_483_647, Math.ceil(delay))
      : undefined,
    hkVendorTag(body?.hkVendor),
    body?.hkVendor === 'live' && body.hkProvider === 'futu' ? 'futu' : undefined,
  )
}

export function failureMessage(market: FeedName, error: FeedError) {
  if (market === 'HK' && error.hkVendor === 'live') {
    if (error.hkProvider === 'futu') {
      if (error.issue === 'unconfigured')
        return '请在本机登录富途 OpenD，检查港股实时权限和剩余订阅名额'
      if (error.issue === 'offline') return '本机富途 OpenD 未连接或返回的数据无法核实'
      if (error.issue === 'unsupported') return '本机富途 OpenD 的协议或权限不适用'
    }
    if (error.issue === 'unconfigured')
      return '港股推送授权缺失或开关冲突，请检查授权或关闭试点后重启'
    if (error.issue === 'unsupported') return '港股推送协议未核实，请关闭试点后重启服务'
    if (error.issue === 'invalid') return '尚无可核实的港元成交'
  }
  switch (error.issue) {
    case 'unconfigured': {
      const key =
        market === 'CN' ||
        (market === 'US' && error.stream === false) ||
        (market === 'HK' && error.hkVendor === 'eodhd')
          ? 'EODHD_API_TOKEN'
          : market === 'HK' && error.hkVendor === 'tushare'
            ? 'TUSHARE_TOKEN'
            : market === 'US' && error.stream
              ? 'FINNHUB_API_KEY'
              : undefined
      return '请在本机检查 ' + (key ?? '数据源授权') + '，保存后重启服务'
    }
    case 'expired':
      return '股票快照已过期，请打开行情与外汇刷新'
    case 'throttled':
      return '数据源限流，请稍后重试'
    case 'unsupported':
      return '当前来源不支持此市场'
    case 'offline':
      return '暂时无法连接数据源，请检查网络'
    case 'invalid':
      return market === 'FX' ? '参考汇率缺失或无效' : '数据源未返回可核对的报价'
    default:
      return '本机行情网关不可用，请使用启动器重开服务'
  }
}

export function readFx(data: FxSnapshot, now: number) {
  const day = Date.parse(data?.asOf)
  if (
    !data ||
    typeof data.source !== 'string' ||
    !data.source.trim() ||
    !Number.isFinite(day) ||
    day > now ||
    new Date(day).toISOString().slice(0, 10) !== data.asOf ||
    data.rates?.USD !== 1 ||
    ![data.rates.CNY, data.rates.HKD].every(
      (rate) => Number.isFinite(rate) && rate > 0 && Number.isFinite(1 / rate),
    )
  ) {
    throw new FeedError('invalid')
  }
  return data
}

interface Snapshot {
  rows: RealRow[]
  diagnostics?: unknown
  hkVendor?: unknown
  hkProvider?: unknown
  stream?: unknown
  expected?: number
  slots?: string[]
  expires?: number
}

export function readMarket(market: Market, data: Snapshot, now: number): MarketState {
  const pilot = market === 'HK' && data?.hkVendor === 'live'
  const futu = pilot && data.hkProvider === 'futu'
  const invalid = () =>
    new FeedError('invalid', pilot ? true : undefined, undefined, pilot ? 'live' : undefined)
  if (
    !Array.isArray(data?.rows) ||
    (data.hkProvider !== undefined && !futu) ||
    (futu && (!Array.isArray(data.slots) || data.slots.length !== hkPilotIds.length)) ||
    (!data.rows.length && !pilot) ||
    data.rows.some(
      (row) =>
        !row ||
        (futu && (row.minutes !== undefined || row.recent !== undefined)) ||
        typeof row.source !== 'string' ||
        !row.source.trim() ||
        typeof row.timestamp !== 'string' ||
        row.source !== data.rows[0].source ||
        row.mode !== data.rows[0].mode,
    )
  )
    throw invalid()
  const rows = materialize(market, data.rows)
  const { expected = data.slots?.length, slots } = data
  const stream = pilot || rows[0]?.mode === 'live'
  const hkVendor = market === 'HK' ? hkVendorTag(data.hkVendor) : undefined
  if (
    rows.length !== data.rows.length ||
    (market === 'HK' &&
      (!hkVendor ||
        rows.some((q) => hkVendorFor(q) !== hkVendor) ||
        (data.stream !== undefined && data.stream !== stream))) ||
    (!pilot && rows[0]?.source === hkLiveSource) ||
    (pilot &&
      (data.stream !== true ||
        (expected !== undefined && expected > hkPilotIds.length) ||
        (Array.isArray(slots) && slots.some((id) => !hkPilotIds.includes(id))) ||
        data.rows.some(
          (r) =>
            ('currency' in r && r.currency !== 'HKD') ||
            ('market' in r && r.market !== 'HK') ||
            ('kind' in r && r.kind !== 'stock'),
        ) ||
        rows.some((q) => {
          const time = Date.parse(q.timestamp)
          const key = minuteSeries(q)
          const segment = hkTradeSegment(time)
          return (
            time > now ||
            segment === undefined ||
            segment !== hkTradeSegment(now) ||
            !/T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(q.timestamp) ||
            (q.marketStatus !== undefined && q.marketStatus !== 'Open') ||
            (q.minutes && !sameSeries(q.minutes, key)) ||
            (q.recent && !sameSeries(q.recent, key))
          )
        }))) ||
    (market === 'CRYPTO' && !stream) ||
    (stream && market !== 'US' && market !== 'CRYPTO' && !pilot) ||
    (expected !== undefined &&
      (!Number.isSafeInteger(expected) ||
        expected < rows.length ||
        expected > quotes.filter((q) => q.market === market).length)) ||
    (slots !== undefined &&
      (!Array.isArray(slots) ||
        slots.length !== expected ||
        new Set(slots).size !== slots.length ||
        slots.some((id) => ids.get(id) !== market) ||
        rows.some((q) => !slots.includes(q.id))))
  )
    throw invalid()

  // Older gateways do not send expires. A supplied absolute expiry must never be
  // extended by refreshing the same cached snapshot.
  let expires
  if (!stream) {
    expires = data.expires === undefined ? now + cacheMs : data.expires
    if (!Number.isSafeInteger(expires)) throw new FeedError('invalid')
    if (expires <= now) throw new FeedError('expired', false)
    expires = Math.min(expires, now + cacheMs)
  }
  const localExpiry = !stream && data.expires !== expires
  const diagnostics = stream ? readDiagnostics(data.diagnostics, rows) : undefined
  return {
    rows,
    expected,
    slots,
    expires,
    localExpiry,
    stream,
    hkVendor,
    ...(futu ? { hkProvider: 'futu' as const } : {}),
    connection: 'Connected',
    diagnostics,
  }
}

export function updateMarket(
  prev: MarketState | undefined,
  next: MarketState,
  now: number,
): MarketState {
  const row = next.rows[0]
  // An adapter switch invalidates even same-symbol prices and withdrawn marks.
  if (prev?.hkProvider !== next.hkProvider) prev = undefined
  const prior = new Map([...(prev?.frozen ?? []), ...(prev?.rows ?? [])].map((q) => [q.id, q]))
  const deadlines = new Map<string, number>()
  // The gateway returns all current HK marks. An omitted counter is no
  // longer valid, even when it was the last mark in the entire snapshot.
  const pilot = next.stream && next.hkVendor === 'live'
  const authoritative = pilot && (next.connection === 'Connected' || next.issue === 'invalid')
  const withdrawn = pilot ? new Map(prev?.withdrawn) : undefined
  const rows = next.rows.filter((q) => {
    const cutoff = withdrawn?.get(q.id)
    if (cutoff !== undefined && Date.parse(q.timestamp) <= cutoff) return false
    const old = prior.get(q.id)
    const related = old?.source === q.source && old.mode === q.mode
    // Two trades can share a timestamp. Never use their arrival order as a price key.
    if (related && Date.parse(q.timestamp) < Date.parse(old.timestamp)) return false
    if (next.expires !== undefined) {
      const replay = related && q.timestamp === old.timestamp && q.price === old.price
      const previous = prev?.deadlines?.get(q.id) ?? prev?.expires
      const deadline =
        replay && next.localExpiry && previous !== undefined
          ? Math.min(previous, next.expires)
          : next.expires
      if (deadline <= now) return false
      deadlines.set(q.id, deadline)
    }
    return true
  })
  const active = new Set(rows.map((q) => q.id))
  if (authoritative && withdrawn) {
    for (const q of prior.values())
      if (!active.has(q.id) && hkVendorFor(q) === 'live')
        withdrawn.set(q.id, Math.max(withdrawn.get(q.id) ?? 0, Date.parse(q.timestamp)))
    for (const id of active) withdrawn.delete(id)
  }
  const frozen =
    prev && !authoritative
      ? [...prev.rows, ...(prev.frozen ?? [])].filter(
          (q) =>
            !active.has(q.id) &&
            (!next.hkVendor || hkVendorFor(q) === next.hkVendor) &&
            (next.stream === undefined || (q.mode === 'live') === next.stream) &&
            (!row || q.source === row.source) &&
            (!next.slots || next.slots.includes(q.id)),
        )
      : []
  const expires = deadlines.size ? Math.min(...deadlines.values()) : undefined
  for (const q of frozen) {
    const deadline = prev?.deadlines?.get(q.id) ?? prev?.expires
    if (deadline !== undefined) deadlines.set(q.id, deadline)
  }
  const stale = row && !rows.length && !authoritative
  return {
    ...next,
    ...(stale
      ? {
          issue: 'expired' as const,
          error: '收到过期或乱序报价，等待新数据',
          connection: 'Offline' as const,
        }
      : {}),
    deadlines: deadlines.size ? deadlines : undefined,
    expires,
    withdrawn: withdrawn?.size ? withdrawn : undefined,
    slots: row || authoritative ? next.slots : frozen.length ? prev?.slots : undefined,
    expected: row || authoritative ? next.expected : frozen.length ? prev?.expected : undefined,
    rows: row?.mode === 'delayed' ? rows.map(withAdjustedDaily) : rows,
    observedMinute: Math.floor(now / 60_000),
    frozen: frozen.length ? frozen : undefined,
  }
}

export function expireMarket(state: MarketState | undefined, now: number) {
  if (!state?.expires || state.expires > now) return state
  const remaining = state.rows.filter((q) => (state.deadlines?.get(q.id) ?? state.expires!) > now)
  if (remaining.length) {
    const ids = new Set(remaining.map((q) => q.id))
    return {
      ...state,
      rows: remaining,
      frozen: [...(state.frozen ?? []), ...state.rows.filter((q) => !ids.has(q.id))],
      expires: Math.min(...remaining.map((q) => state.deadlines!.get(q.id)!)),
    }
  }
  return updateMarket(
    state,
    {
      rows: [],
      pending: state.pending,
      issue: 'expired',
      error: failureMessage(state.rows[0].market, new FeedError('expired')),
      connection: 'Offline',
    },
    now,
  )
}
