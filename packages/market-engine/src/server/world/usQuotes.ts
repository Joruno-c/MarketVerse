import { createHash } from 'node:crypto'
import {
  matchesInstrument,
  restrictedUSCounter,
  type WorldItem,
  type RealRow,
  type WorldBar,
} from '@marketverse/shared'
import { marketSession } from '../../session'
import { usCloseTime } from './usSession'
import { hkCloseDay } from './hkex'
import type { WorldOptions } from './types'
import { ProviderError } from '../../provider'
import {
  ascHistory,
  numberOf,
  positive,
  unsigned,
  parseDay,
  record,
  worldJson,
} from './usTransport'

export const publicUS = new Set(['AAPL', 'AMZN', 'TSLA', 'VTI'])
const DAY = 86400_000
const maxAge = 14 * DAY
const eodConfig = { pace: 1100, maxBytes: 512 * 1024 }
export function personalEod(o: WorldOptions) {
  return !!o.eod?.trim() && o.eod.trim().toLowerCase() !== 'demo'
}
export function isUS(item: WorldItem) {
  return (
    item.market === 'US' &&
    item.currency === 'USD' &&
    item.kind !== 'crypto' &&
    /^[A-Z0-9][A-Z0-9.$-]{0,30}$/.test(item.symbol) &&
    item.ref === item.symbol
  )
}
export function plain(item: WorldItem) {
  return (
    isUS(item) &&
    !restrictedUSCounter(item) &&
    /^[A-Z0-9]{1,10}(?:\.[A-Z])?$/.test(item.symbol) &&
    item.kind !== 'security'
  )
}
export function tradeTime(at: number, now: number) {
  if (Number.isSafeInteger(at) && at > 0 && at <= now + 60_000 && at >= now - maxAge)
    return new Date(at).toISOString()
}
function eodCode(symbol: string) {
  return symbol.replace('.', '-')
}
function daily(o: WorldOptions) {
  const from = new Date(o.now - 365 * DAY).toISOString().slice(0, 10)
  const to = new Date(o.now).toISOString().slice(0, 10)
  return { from, to }
}
function eodUrl(path: string, token: string, query: Record<string, string> = {}) {
  const url = new URL('https://eodhd.com/api/' + path)
  url.search = new URLSearchParams({ fmt: 'json', api_token: token, ...query }).toString()
  return url
}
export function eodPayload(raw: unknown) {
  if (!Array.isArray(raw)) throw new ProviderError('offline')
  return raw
}
export async function eodQuotes(items: WorldItem[], o: WorldOptions) {
  const personal = personalEod(o) && o.full === true
  const available = items.filter((item) => plain(item) && (personal || publicUS.has(item.symbol)))
  const key = personal ? o.eod!.trim() : 'demo'
  const rows: RealRow[] = []
  for (let i = 0; i < available.length; i += 15) {
    const group = available.slice(i, i + 15)
    const ids = new Map(group.map((item) => [eodCode(item.symbol) + '.US', item.id]))
    const [head, ...tail] = ids.keys()
    const url = eodUrl('real-time/' + head, key, tail.length ? { s: tail.join(',') } : {})
    const json = await worldJson(o, url, eodConfig)
    const batch = Array.isArray(json) ? json : [json]
    if (batch.length > group.length) throw new ProviderError('offline')
    for (const r of batch) {
      if (
        !record(r) ||
        typeof r.code !== 'string' ||
        (r.currency !== undefined && r.currency !== 'USD')
      )
        continue
      const id = ids.get(r.code),
        price = positive(r.close),
        seconds = positive(r.timestamp)
      const time =
        seconds && Number.isSafeInteger(seconds) ? tradeTime(seconds * 1000, o.now) : undefined
      if (!id || !price || !time) continue
      ids.delete(r.code)
      const change = numberOf(r.change_p)
      const volume = unsigned(r.volume)
      rows.push({
        id,
        source: personal ? 'EODHD · 延迟' : 'EODHD · 公开样本',
        mode: 'delayed',
        price,
        timestamp: time,
        change: change !== undefined && change > -100 ? change : undefined,
        volume: Number.isSafeInteger(volume) ? volume : undefined,
      })
    }
  }
  return rows
}

type BulkMarket = 'US' | 'HK'
type BulkData = Map<string, { price: number; volume?: number }>
type BulkEntry = { owner: string; date: string; result: Promise<BulkData> }
const bulkCache = new WeakMap<typeof fetch, Partial<Record<BulkMarket, BulkEntry>>>()

/** The publisher quotes a 2–3 hour delay for most markets. Allow three hours
 * after each local regular close before advancing the paid request date. */
export function bulkDay(market: BulkMarket, now: number) {
  if (marketSession(market, now) === 'Unknown') return
  // hkCloseDay already allows one hour after the HK close.
  if (market === 'HK') return hkCloseDay(now - 2 * 3600_000)
  const today = Math.floor(now / DAY) * DAY
  for (let i = 0; i < 14; i++) {
    const day = today - i * DAY,
      end = usCloseTime(day)
    if (end && end + 3 * 3600_000 <= now) return new Date(day).toISOString().slice(0, 10)
  }
}
function bulkCode(item: WorldItem, market: BulkMarket) {
  const currency = market === 'US' ? 'USD' : 'HKD'
  if (
    item.market !== market ||
    item.currency !== currency ||
    item.kind === 'security' ||
    item.kind === 'crypto' ||
    !matchesInstrument({ ...item, kind: item.kind, currency })
  )
    return
  if (market === 'US') return plain(item) ? eodCode(item.symbol) : undefined
  const code = item.symbol.slice(0, -3).padStart(5, '0')
  if (item.currency === 'HKD' && item.ref === code && Number(code) > 0) return code
}
function bulkData(batch: unknown[], market: BulkMarket, date: string) {
  const result: BulkData = new Map(),
    seen = new Set<string>()
  const currency = market === 'US' ? 'USD' : 'HKD'
  if (batch.length > 150000) throw new ProviderError('offline')
  for (const r of batch) {
    if (
      !record(r) ||
      r.exchange_short_name !== market ||
      r.date !== date ||
      typeof r.code !== 'string'
    )
      continue
    if (market === 'HK' ? !/^\d{4,5}$/.test(r.code) : !/^[A-Z0-9]{1,10}(?:-[A-Z])?$/.test(r.code))
      continue
    const code = market === 'HK' ? r.code.padStart(5, '0') : r.code
    if (seen.has(code)) {
      result.delete(code)
      continue
    }
    seen.add(code)
    if (r.currency !== undefined && r.currency !== currency) continue
    const price = positive(r.close),
      volume = unsigned(r.volume)
    if (
      !price ||
      price >= 1e9 ||
      (r.volume !== undefined && (!volume || !Number.isSafeInteger(volume)))
    )
      continue
    if (r.low !== undefined || r.high !== undefined) {
      const low = positive(r.low),
        high = positive(r.high)
      if (!low || !high || low > price || price > high) continue
    }
    result.set(code, { price, volume })
  }
  if (!result.size) throw new ProviderError('offline')
  return result
}

/** The same request cannot be reissued by a second tab, 15-minute map refresh
 * or reconnect. Even a failed or canceled dispatch may consume 100 credits.
 * Keep only checked prices in memory and a non-reversible key fingerprint. */
async function bulkOnce(market: BulkMarket, date: string, o: WorldOptions) {
  const token = o.eod!.trim()
  const owner = createHash('sha256').update(token).digest('hex')
  const cache = bulkCache.get(o.request) ?? {}
  const prev = cache[market]
  if (prev?.owner === owner) {
    if (prev.date === date) return prev.result
    if (prev.date > date) throw new ProviderError('unsupported')
  }
  let dispatched = false
  const url = eodUrl('eod-bulk-last-day/' + market, token, { date })
  const result: Promise<BulkData> = worldJson(o, url, {
    ...eodConfig,
    maxBytes: 24 * 1024 * 1024,
    onDispatch: () => {
      dispatched = true
    },
  })
    .then((raw) => bulkData(eodPayload(raw), market, date))
    .catch((reason: unknown) => {
      if (!dispatched && cache[market]?.result === result) delete cache[market]
      if (reason instanceof ProviderError) throw reason
      throw new ProviderError('offline')
    })
  cache[market] = { owner, date, result }
  bulkCache.set(o.request, cache)
  return result
}
export async function eodBulk(items: WorldItem[], o: WorldOptions, market: BulkMarket = 'US') {
  const authorized =
    market === 'US'
      ? o.eodBulk && !o.tencent && !hasAlpaca(o)
      : o.hkEodBulk && !o.hkex && !o.hkLocal && !o.tushareHKWorld
  if (
    !authorized ||
    o.parquetSample ||
    o.marketHistory ||
    o.eastmoney ||
    !o.full ||
    !personalEod(o)
  )
    throw new ProviderError('unconfigured')
  o.signal?.throwIfAborted()
  const date = bulkDay(market, o.now)
  const ids = new Map<string, string>(),
    seen = new Set<string>()
  for (const item of items) {
    const code = bulkCode(item, market)
    if (!code) continue
    if (seen.has(code)) {
      ids.delete(code)
      continue
    }
    seen.add(code)
    ids.set(code, item.id)
  }
  if (!date || !ids.size) throw new ProviderError('unsupported')
  const values = await bulkOnce(market, date, o)
  o.signal?.throwIfAborted()
  const rows: RealRow[] = []
  for (const [code, id] of ids) {
    const quote = values.get(code)
    if (quote)
      rows.push({
        id,
        ...quote,
        mode: 'delayed',
        source: 'EODHD · 交易日收盘',
        timestamp: date + 'T00:00:00.000Z',
      })
  }
  if (!rows.length) throw new ProviderError('offline')
  return rows
}

export async function eodHistory(item: WorldItem, o: WorldOptions) {
  const personal = personalEod(o) && o.full === true
  if (!plain(item) || (!personal && !publicUS.has(item.symbol)))
    throw new ProviderError('unconfigured')
  const url = eodUrl('eod/' + eodCode(item.symbol) + '.US', personal ? o.eod!.trim() : 'demo', {
    ...daily(o),
    period: 'd',
    order: 'a',
  })
  const rows = eodPayload(await worldJson(o, url, eodConfig))
  if (rows.length > 367) throw new ProviderError('offline')
  const values = new Map<number, number>()
  const candles = new Map<number, WorldBar>()
  const invalid = new Set<number>()
  for (const r of rows) {
    if (!record(r)) continue
    const time = parseDay(r.date, o.now),
      price = positive(r.close)
    if (!time || time * 1000 < o.now - 366 * DAY) continue
    if (!price) {
      invalid.add(time)
      continue
    }
    if (values.has(time)) throw new ProviderError('offline')
    values.set(time, price)
    const open = positive(r.open),
      high = positive(r.high),
      low = positive(r.low),
      volume = positive(r.volume)
    if (
      !open ||
      !high ||
      !low ||
      !volume ||
      !Number.isSafeInteger(volume) ||
      high >= 1e9 ||
      low > Math.min(open, price) ||
      high < Math.max(open, price)
    )
      continue
    candles.set(time, { time, open, high, low, close: price, volume })
  }
  const points = ascHistory(values)
  // EODHD returns raw OHLC and split-adjusted volume. Never multiply them.
  // Keep the previous close-only series even when a complete bar is absent.
  const bars: WorldBar[] = []
  for (let i = points.length - 1; i >= 0; i--) {
    const t = points[i].time
    const candle = candles.get(t)
    const end = usCloseTime(t * 1000)
    if (!candle || !end || end > o.now || invalid.has(t)) break
    if (bars.length) {
      const next = bars[bars.length - 1].time * 1000
      let missing = false
      for (let day = t * 1000 + DAY; day < next; day += DAY) {
        if (marketSession('US', day + 15 * 3600000) !== 'Closed') {
          missing = true
          break
        }
      }
      if (missing) break
    }
    bars.push(candle)
  }
  return {
    points,
    daily: true,
    source: 'EODHD · 未复权日线',
    ...(bars.length >= 2 ? { bars: bars.reverse() } : {}),
  }
}

export function hasAlpaca(o: WorldOptions) {
  return !!o.alpacaKey?.trim() && !!o.alpacaSecret?.trim()
}
function alpaca(o: WorldOptions, service: 'snapshots' | 'bars', params: Record<string, string>) {
  if (!hasAlpaca(o)) throw new ProviderError('unconfigured')
  const url = new URL('https://data.alpaca.markets/v2/stocks/' + service)
  url.search = new URLSearchParams({ ...params, feed: 'iex' }).toString()
  return worldJson(o, url, {
    pace: 500,
    alpacaRateLimit: true,
    maxBytes: 512 * 1024,
    headers: {
      'APCA-API-KEY-ID': o.alpacaKey!.trim(),
      'APCA-API-SECRET-KEY': o.alpacaSecret!.trim(),
    },
  })
}
function isoMillis(value: unknown) {
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(value)) {
    const t = Date.parse(value)
    if (Number.isSafeInteger(t) && new Date(t).toISOString().slice(0, 10) === value.slice(0, 10))
      return t
  }
}

export async function alpacaQuotes(items: WorldItem[], o: WorldOptions) {
  const result: RealRow[] = []
  const eligible = items.filter(plain)
  for (let i = 0; i < eligible.length; i += 50) {
    const group = eligible.slice(i, i + 50)
    const response = await alpaca(o, 'snapshots', { symbols: group.map((x) => x.symbol).join(',') })
    if (!record(response)) throw new ProviderError('offline')
    for (const item of group) {
      const s = response[item.symbol]
      if (!record(s) || !record(s.latestTrade)) continue
      const price = positive(s.latestTrade.p)
      const at = isoMillis(s.latestTrade.t)
      const timestamp = at ? tradeTime(at, o.now) : undefined
      if (!price || !timestamp || !at) continue
      const row: RealRow = {
        id: item.id,
        source: 'Alpaca · IEX 单场所',
        mode: 'live',
        timestamp,
        price,
      }
      if (record(s.dailyBar)) {
        const date = isoMillis(s.dailyBar.t),
          volume = unsigned(s.dailyBar.v)
        if (date && at >= date && at - date < DAY) {
          if (Number.isSafeInteger(volume)) row.volume = volume
          if (record(s.prevDailyBar)) {
            const prior = isoMillis(s.prevDailyBar.t),
              base = positive(s.prevDailyBar.c)
            if (prior && prior < date && date - prior <= 8 * DAY && base) {
              const delta = (price / base - 1) * 100
              if (Number.isFinite(delta) && delta > -100) row.change = delta
            }
          }
        }
      }
      result.push(row)
    }
  }
  return result
}

export async function alpacaHistory(item: WorldItem, o: WorldOptions) {
  if (!plain(item)) throw new ProviderError('unsupported')
  const { from, to } = daily(o)
  const values = new Map<number, number>(),
    tokens = new Set<string>()
  let cursor = ''
  for (;;) {
    const data = await alpaca(o, 'bars', {
      symbols: item.symbol,
      timeframe: '1Day',
      start: from,
      end: to,
      sort: 'asc',
      adjustment: 'raw',
      limit: '1000',
      ...(cursor ? { page_token: cursor } : {}),
    })
    if (!record(data) || !record(data.bars)) throw new ProviderError('offline')
    const rows = data.bars[item.symbol]
    if (!Array.isArray(rows) || rows.length > 367) throw new ProviderError('offline')
    for (const r of rows) {
      if (!record(r)) continue
      const at = isoMillis(r.t),
        price = positive(r.c)
      if (!at || !price || at > o.now || at < o.now - 366 * DAY) continue
      const key = Math.floor(at / DAY) * 86400
      if (values.has(key)) throw new ProviderError('offline')
      values.set(key, price)
    }
    const next = data.next_page_token
    if (!next) break
    if (
      typeof next !== 'string' ||
      next.length > 2048 ||
      tokens.has(next) ||
      tokens.size >= 366 ||
      !rows.length
    )
      throw new ProviderError('offline')
    tokens.add(next)
    cursor = next
  }
  return { points: ascHistory(values), daily: true, source: 'Alpaca · IEX 未复权日线' }
}
