import type {
  Market,
  Quote,
  RealPoint,
  RealRow,
  AdjustedDaily,
  WorldBar,
} from '@marketverse/shared'
import { z } from 'zod'
import { quotes } from '../demo'
import { ProviderError } from '../provider'
import { equityJson } from './equitiesHttp'

type EquityMarket = Exclude<Market, 'CRYPTO'>
type HKVendor = 'tushare' | 'eodhd'
type Raw = Record<string, unknown>
const publicSymbols = ['AAPL', 'AMZN', 'TSLA', 'VTI']
const samples: Record<EquityMarket, string[]> = {
  US: [...publicSymbols, 'NVDA', 'MSFT'],
  HK: ['0700.HK', '9988.HK', '0005.HK', '1299.HK', '1211.HK', '0941.HK'],
  CN: ['600519.SH', '000858.SZ', '300750.SZ', '601318.SH', '600036.SH', '002594.SZ'],
}
const timeZones = { US: 'America/New_York', HK: 'Asia/Hong_Kong', CN: 'Asia/Shanghai' }
const dayMs = 86_400_000

function privateKey(key: string) {
  return key.trim() !== '' && key.trim().toLowerCase() !== 'demo'
}

// Only the bundled catalogue is eligible. Never construct a request from a user's portfolio.
export function equityUniverse(market: EquityMarket, key: string, full = false): Quote[] {
  const ownKey = privateKey(key)
  if (!ownKey && market !== 'US') return []
  const symbols = ownKey ? samples[market] : publicSymbols
  return quotes.filter(
    (q) =>
      q.market === market && ((full && ownKey && market !== 'HK') || symbols.includes(q.symbol)),
  )
}

function eodTicker(q: Quote) {
  if (q.market === 'US') return q.symbol + '.US'
  if (q.market === 'HK') return q.symbol
  return q.symbol.replace(/\.SH$/, '.SHG').replace(/\.SZ$/, '.SHE')
}

function usesTushare(market: EquityMarket, vendor: HKVendor) {
  if (market !== 'HK') return false
  if (vendor !== 'tushare' && vendor !== 'eodhd') throw new ProviderError('unsupported')
  return vendor === 'tushare'
}

function object(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function numeric(value: unknown) {
  if (typeof value === 'string' && /^-?\d{1,16}(?:\.\d{1,16})?$/.test(value)) value = Number(value)
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= Number.MAX_SAFE_INTEGER
    ? value
    : undefined
}

function normalize(q: Quote, raw: Raw, source: string, now: number): RealRow | undefined {
  if (raw.currency !== undefined && raw.currency !== q.currency) return
  const price = numeric(raw.close)
  const seconds = numeric(raw.timestamp)
  if (price === undefined || price <= 0 || seconds === undefined || !Number.isSafeInteger(seconds))
    return
  // Weekends and holiday closures retain the last observed time. Never re-date a quote on fetch.
  const time = seconds * 1000
  if (time < now - 14 * dayMs || time > now + 60_000) return
  const row: RealRow = {
    id: q.id,
    mode: 'delayed',
    source,
    price,
    timestamp: new Date(time).toISOString(),
  }
  const volume = numeric(raw.volume)
  if (volume !== undefined && volume >= 0 && Number.isSafeInteger(volume)) row.volume = volume
  const previous = numeric(raw.previousClose)
  const change =
    numeric(raw.change_p) ??
    (previous && previous > 0 ? numeric(100 * (price / previous - 1)) : undefined)
  if (change !== undefined && change > -100) row.change = change
  return row
}

async function eodBatch(assets: Quote[], key: string, request: typeof fetch): Promise<RealRow[]> {
  const codes = assets.map(eodTicker)
  const records = await equityJson(
    request,
    key,
    { path: 'real-time/' + codes[0] },
    {
      s: codes.slice(1).join(','),
    },
  )
  if (!Array.isArray(records)) throw new ProviderError('offline')
  const rows = new Map<string, Raw>()
  for (const record of records) {
    if (!object(record)) continue
    const code = record.code
    if (typeof code !== 'string' || !codes.includes(code)) continue
    if (rows.has(code)) throw new ProviderError('offline')
    rows.set(code, record)
  }
  const result: RealRow[] = []
  const source = privateKey(key) ? 'EODHD · 延迟' : 'EODHD · 公开样本'
  const now = Date.now()
  for (const asset of assets) {
    const raw = rows.get(eodTicker(asset))
    const row = raw && normalize(asset, raw, source, now)
    if (row) result.push(row)
  }
  return result
}

async function hkBars(
  request: typeof fetch,
  key: string,
  symbol: string,
  from: string,
  to: string,
  snapshot: boolean,
) {
  // Only Tushare's hk_daily uses a five-digit code for these six listings.
  const code = symbol.padStart(8, '0')
  const fields = snapshot ? 'ts_code,trade_date,close,pct_chg,vol' : 'ts_code,trade_date,close'
  const body = await equityJson(
    request,
    key,
    { fields },
    {
      ts_code: code,
      start_date: from.replaceAll('-', ''),
      end_date: to.replaceAll('-', ''),
    },
  )
  if (!object(body)) throw new ProviderError('offline')
  if (body.code !== 0) {
    const message = typeof body.msg === 'string' ? body.msg : ''
    if (/访问频率|每分钟最多|每小时最多|每天最多|限流/.test(message)) {
      const wait = message.includes('每天') ? dayMs : message.includes('每小时') ? 3600000 : 60000
      throw new ProviderError('throttled', wait)
    }
    if (body.code === 2002 || /token|权限/i.test(message)) throw new ProviderError('unconfigured')
    throw new ProviderError('offline')
  }
  const data = body.data
  if (
    !object(data) ||
    !Array.isArray(data.items) ||
    !Array.isArray(data.fields) ||
    data.items.length > 367
  )
    throw new ProviderError('offline')
  const names = data.fields
  if (
    new Set(names).size !== names.length ||
    !['ts_code', 'trade_date', 'close'].every((name) => names.includes(name))
  )
    throw new ProviderError('offline')
  const date = z.iso.date()
  const seen = new Set<string>()
  // Tushare returns column names separately; never assume the vendor's order is fixed.
  const rows = data.items.map((item) => {
    if (
      !Array.isArray(item) ||
      item.length !== names.length ||
      item[names.indexOf('ts_code')] !== code
    )
      throw new ProviderError('offline')
    const day = item[names.indexOf('trade_date')]
    if (typeof day !== 'string' || !/^\d{8}$/.test(day)) throw new ProviderError('offline')
    const iso = day.slice(0, 4) + '-' + day.slice(4, 6) + '-' + day.slice(6)
    if (!date.safeParse(iso).success || iso < from || iso > to || seen.has(iso))
      throw new ProviderError('offline')
    seen.add(iso)
    return {
      date: iso,
      timestamp: Date.parse(iso) / 1000,
      close: item[names.indexOf('close')],
      change_p: item[names.indexOf('pct_chg')],
      volume: item[names.indexOf('vol')],
    }
  })
  return rows.sort((a, b) => a.timestamp - b.timestamp)
}

export async function fetchEquities(
  market: EquityMarket,
  key: string,
  request: typeof fetch = fetch,
  full = false,
  hkVendor: HKVendor = 'tushare',
): Promise<RealRow[]> {
  const assets = equityUniverse(market, key, full)
  if (!assets.length) throw new ProviderError('unconfigured')
  const token = privateKey(key) ? key.trim() : 'demo'
  const rows: RealRow[] = []
  if (usesTushare(market, hkVendor)) {
    const now = Date.now()
    const { to } = historyWindow('HK')
    const from = new Date(Date.parse(to) - 13 * dayMs).toISOString().slice(0, 10)
    // hk_daily documents one symbol per query. Keep the window small and stop on quota errors.
    for (const asset of assets) {
      const latest = (await hkBars(request, token, asset.symbol, from, to, true)).at(-1)
      const row = latest && normalize(asset, latest, 'Tushare · 港股日终', now)
      if (row) rows.push(row)
    }
  } else {
    // EODHD recommends 15–20 symbols per HTTP request.
    for (let start = 0; start < assets.length; start += 16) {
      rows.push(...(await eodBatch(assets.slice(start, start + 16), token, request)))
    }
  }
  if (!rows.length) throw new ProviderError('offline')
  return rows
}

function historyWindow(market: EquityMarket) {
  const to = new Intl.DateTimeFormat('sv-SE', { timeZone: timeZones[market] }).format(Date.now())
  const prior = new Date(to)
  prior.setUTCFullYear(prior.getUTCFullYear() - 1)
  if (to.endsWith('-02-29')) prior.setUTCDate(0)
  return { from: prior.toISOString().slice(0, 10), to }
}

export async function fetchEquitySeries(
  q: Quote,
  key: string,
  request: typeof fetch = fetch,
  full = false,
  hkVendor: HKVendor = 'tushare',
): Promise<{ points: RealPoint[]; adjustedDaily?: AdjustedDaily; bars?: WorldBar[] }> {
  if (q.market === 'CRYPTO') throw new ProviderError('unsupported')
  const assets = equityUniverse(q.market, key, full)
  if (!assets.length) throw new ProviderError('unconfigured')
  const asset = assets.find(
    (a) => a.id === q.id && a.symbol === q.symbol && a.currency === q.currency,
  )
  if (!asset) throw new ProviderError('unsupported')
  const hkDaily = usesTushare(q.market, hkVendor)
  const code = eodTicker(asset)
  const { from, to } = historyWindow(q.market)
  let bars: unknown
  if (hkDaily) {
    bars = await hkBars(request, key.trim(), asset.symbol, from, to, false)
  } else {
    bars = await equityJson(
      request,
      privateKey(key) ? key.trim() : 'demo',
      { path: 'eod/' + code },
      {
        from,
        to,
        period: 'd',
        order: 'a',
      },
    )
  }
  if (!Array.isArray(bars) || bars.length < 2 || bars.length > 367)
    throw new ProviderError('offline')
  const points: RealPoint[] = []
  const candles: WorldBar[] = []
  const adjusted: RealPoint[] = []
  const date = z.iso.date()
  for (const bar of bars) {
    if (!object(bar)) throw new ProviderError('offline')
    // Some historical responses include identity fields. A different counter
    // or denomination must not be charted under this listing.
    if (
      !hkDaily &&
      ((bar.code !== undefined && bar.code !== code) ||
        (bar.currency !== undefined && bar.currency !== asset.currency))
    )
      throw new ProviderError('offline')
    const day = date.safeParse(bar.date)
    const value = numeric(bar.close)
    if (!day.success || day.data < from || day.data > to || value === undefined || value <= 0) {
      throw new ProviderError('offline')
    }
    // UTC midnight encodes the trading date, not a fabricated timestamp for the closing auction.
    const time = Date.parse(day.data) / 1000
    if (points.length && points[points.length - 1].time >= time) throw new ProviderError('offline')
    points.push({ time, value })
    // A bar must be traceable to a raw close. Never impute highs/lows from
    // neighbouring closes or turn a missing quantity into zero.
    const open = numeric(bar.open)
    const high = numeric(bar.high)
    const low = numeric(bar.low)
    const volume = numeric(bar.volume)
    if (
      !hkDaily &&
      open !== undefined &&
      high !== undefined &&
      low !== undefined &&
      low > 0 &&
      low <= Math.min(open, value) &&
      high >= Math.max(open, value) &&
      volume !== undefined &&
      Number.isSafeInteger(volume) &&
      volume >= 0
    )
      candles.push({ time, open, high, low, close: value, volume })
    else candles.length = 0
    // Keep adjusted closes isolated from the raw chart and tower series.
    // A missing value breaks the comparable run. Never substitute a raw close.
    const adjustedClose = numeric(bar.adjusted_close)
    if (q.market !== 'HK' && adjustedClose !== undefined && adjustedClose > 0)
      adjusted.push({ time, value: adjustedClose })
    else adjusted.length = 0
  }
  const series = candles.length < 2 ? { points } : { points, bars: candles }
  if (adjusted.length < 6) return series
  return {
    ...series,
    adjustedDaily: {
      id: q.id,
      source: 'EODHD',
      basis: 'splits-and-dividends',
      points: adjusted.slice(-22),
    },
  }
}

export async function fetchEquityHistory(
  q: Quote,
  key: string,
  request: typeof fetch = fetch,
  full = false,
  hkVendor: HKVendor = 'tushare',
): Promise<RealPoint[]> {
  return (await fetchEquitySeries(q, key, request, full, hkVendor)).points
}
