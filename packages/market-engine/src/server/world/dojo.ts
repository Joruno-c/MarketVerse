import { parquetMetadata, parquetMetadataAsync, parquetReadObjects } from 'hyparquet'
import { ProviderError } from '../../provider'
import { marketSession } from '../../session'
import { usCloseTime } from './usSession'
import { record, safeLabel, worldBytes } from './usTransport'
import { hkMasterIndex } from './hkIdentity'
import { hkFundMaster } from './hkFundIdentity'
import { bindHkPriorTrades } from './hkPriorTrade'
import { prepareHkArchive } from './hkArchive'
import { hkDateLabels } from './hkDateLabels'
import { earlierHkRows } from './hkPriorWindow'
import { bindMainlandName, checkedMainlandName } from './mainlandShareNames'
import { observeUSGaps } from './usGapRows'
import type { WorldOptions } from './types'

/** Public, third-party daily observations; never present these as official
 * exchange closes. Dates are UTC-encoded trading dates, not trade times. */
export type DojoRow = {
  symbol: string
  exchange: string
  name: string
  date: string
  price: number
  previous?: number
  change?: number
  volume?: number
  amount?: number
  totalShares?: number
  priorShares?: { date: string; count: number }[]
  marketCap?: number
  currency: string
  venue: string
  kind: 'stock' | 'etf'
  company?: string
  shortName?: string
  listed?: string
  industry?: string
  sector?: string
  isin?: string
}
type Market = 'HK' | 'CN' | 'US'
type Profile = Pick<
  DojoRow,
  'currency' | 'venue' | 'kind' | 'company' | 'shortName' | 'sector' | 'industry' | 'isin'
> & { market: Market; exchange: string; listed?: string; hkName?: string }
export type HkIndicationRow = DojoRow & { basis: 'noVolume' | 'outsideRange'; archive?: true }
export type Snapshot = ReadonlyMap<string, DojoRow> & {
  hkIndications?: ReadonlyMap<string, HkIndicationRow>
}
const MB = 1024 * 1024,
  HOUR = 3600000,
  DAY = 24 * HOUR
const offline = () => new ProviderError('offline')
const datasets = {
  dojo_quote: '6a3140eed4e2a69aadf64da4',
  dojo_stock_info: '6a3140dbd3d77f33c4a3e5e3',
  dojo_stock_kline: '6a31414a6667d46eaf0ee22b',
  dojo_event_remind: '6a3141bad3d77f33c4a3f73a',
}
type Dataset = keyof typeof datasets
type FileRef = { url: URL; size: number }
const masterFields = [
  'ticker',
  'long_name',
  'short_name',
  'market',
  'full_exchange_name',
  'industry',
  'sector',
  'currency',
  'quote_type',
  'isin',
  'is_delisted',
  'delisted_at',
  'first_traded_date',
  'symbol',
]
const quoteFields = [
  'symbol',
  'exchange',
  'name',
  'last_price',
  'pre_close',
  'open',
  'high',
  'low',
  'change',
  'change_percent',
  'volume',
  'amount',
  'avg_price',
  'market_cap',
  'total_shares',
  'quote_time',
]
const venues = new Map([
  ['NYSE', 'N'],
  ['NYSE American', 'AM'],
  ['NYSEArca', 'AM'],
  ['Cboe US', 'AM'],
  ['TXSE', 'AM'],
  ['NasdaqGS', 'OQ'],
  ['NasdaqGM', 'OQ'],
  ['NasdaqCM', 'OQ'],
])

export function dojoTarget(dataset: Dataset, location: string) {
  const url = new URL(location)
  if (
    url.origin !== 'https://us.aws.cdn.hf.co' ||
    url.username ||
    url.password ||
    url.hash ||
    !url.pathname.startsWith('/xet-bridge-us/' + datasets[dataset] + '/') ||
    !/^\/xet-bridge-us\/[a-f0-9]{24}\/[a-f0-9]{64}$/.test(url.pathname) ||
    !url.searchParams.get('Signature') ||
    !url.searchParams.get('Policy') ||
    !/^\d{9,12}$/.test(url.searchParams.get('Expires') ?? '')
  )
    throw offline()
  return url
}
let pausedUntil = 0
async function locate(dataset: Dataset, o: WorldOptions): Promise<FileRef> {
  o.signal?.throwIfAborted()
  if (pausedUntil > Date.now()) throw new ProviderError('throttled', pausedUntil - Date.now())
  const limit = AbortSignal.timeout(18_000)
  const r = await o.request(
    'https://huggingface.co/datasets/AlphaDojo/' + dataset + '/resolve/main/data.parquet',
    {
      method: 'HEAD',
      redirect: 'manual',
      signal: o.signal ? AbortSignal.any([limit, o.signal]) : limit,
    },
  )
  await r.body?.cancel().catch(() => {})
  if (r.status === 429 || r.status === 403 || r.status === 503) {
    const value = r.headers.get('retry-after') ?? ''
    const until = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value)
    pausedUntil = Math.max(Date.now() + 120000, Number.isSafeInteger(until) ? until : 0)
    throw new ProviderError('throttled', pausedUntil - Date.now())
  }
  const size = Number(r.headers.get('x-linked-size'))
  if (
    r.status !== 302 ||
    !Number.isSafeInteger(size) ||
    size < 16 ||
    size > (dataset === 'dojo_stock_info' ? 8 : 1024) * MB
  )
    throw offline()
  return { url: dojoTarget(dataset, r.headers.get('location') ?? ''), size }
}

async function readRange(file: FileRef, start: number, end: number, o: WorldOptions) {
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    end <= start ||
    end > file.size ||
    end - start > 48 * MB
  )
    throw offline()
  const request: typeof fetch = async (url, init) => {
    const r = await o.request(url, init)
    if (
      r.ok &&
      (r.status !== 206 ||
        r.headers.get('content-range') !== 'bytes ' + start + '-' + (end - 1) + '/' + file.size)
    ) {
      await r.body?.cancel().catch(() => {})
      throw offline()
    }
    return r
  }
  const bytes = await worldBytes({ ...o, request }, file.url, {
    pace: 950,
    maxBytes: end - start,
    headers: { Range: 'bytes=' + start + '-' + (end - 1) },
  })
  if (bytes.byteLength !== end - start) throw offline()
  return bytes
}
/** Event metadata and ranges use the same fixed dataset/redirect checks as
 * the quote reader. Only expose bounded reads, never the signed location. */
export async function dojoEventFile(o: WorldOptions) {
  const file = await locate('dojo_event_remind', o)
  if (file.size > 96 * MB) throw offline()
  return {
    byteLength: file.size,
    slice: (start: number, end = file.size) => readRange(file, start, end, o),
  }
}
async function readProfiles(o: WorldOptions) {
  const ref = await locate('dojo_stock_info', o)
  const file = await worldBytes(o, ref.url, { pace: 950, maxBytes: ref.size })
  if (file.byteLength !== ref.size) throw offline()
  const metadata = parquetMetadata(file, { geoparquet: false })
  if (
    metadata.num_rows > 100000n ||
    metadata.num_rows < 1n ||
    metadata.row_groups.length > 16 ||
    metadata.row_groups.some((g) => g.total_byte_size > 64n * 1024n * 1024n)
  )
    throw offline()
  const available = new Set(metadata.schema.map((s) => s.name))
  const columns = masterFields.filter((name) => name !== 'short_name' || available.has(name))
  if (available.has('website') && available.has('zh_short_name')) {
    try {
      return await parquetReadObjects({
        file,
        metadata,
        columns: [...columns, 'website', 'zh_short_name'],
      })
    } catch {
      // A defective optional HK column cannot disable standard quotes.
      // Re-read the original fields from the same bounded in-memory buffer.
      o.signal?.throwIfAborted()
    }
  }
  return parquetReadObjects({ file, metadata, columns })
}
const dailyBlocks = [
  ['symbol', 'kline_t', 'bar_time'],
  ['close', 'vol'],
  ['adj_factor_cum', 'dividends', 'splits', 'exchange', 'name'],
]
const candleColumns = ['open', 'high', 'low']
// Daily charts and the public directory's independent daily-bar check share
// this budget. Close/vol still have to fit their own 16 MiB limit first.
const candleBudget = 40 * MB
/** The snapshot contains many sessions despite its title. Both files are
 * range-only: fetch a bounded footer, then only the selected column blocks.
 * Never fall back to downloading the full archive. */
export async function dojoArchive(dataset: 'dojo_quote' | 'dojo_stock_kline', o: WorldOptions) {
  const daily = dataset === 'dojo_stock_kline'
  const blocks = daily ? dailyBlocks : [quoteFields.slice(0, 14), quoteFields.slice(14)]
  const columns = blocks.flat()
  const ref = await locate(dataset, o)
  let footer = 0
  const metadata = await parquetMetadataAsync(
    {
      byteLength: ref.size,
      slice: (start, end = ref.size) => {
        footer += end - start
        if (end - start > 512 * 1024 || footer > MB) throw offline()
        return readRange(ref, start, end, o)
      },
    },
    { initialFetchSize: daily ? 350000 : 131072, geoparquet: false },
  )
  const count = Number(metadata.num_rows)
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > (daily ? 32000000 : 12000000) ||
    metadata.row_groups.length > 32 ||
    metadata.row_groups.reduce((n, g) => n + g.num_rows, 0n) !== metadata.num_rows
  )
    throw offline()
  const wanted = Math.min(daily ? 1048576 : 82000, count)
  const ranges: { start: number; end: number; data?: ArrayBuffer }[] = []
  let covered = 0,
    expanded = 0
  for (const group of metadata.row_groups.slice(daily ? -1 : -2).reverse()) {
    if (group.num_rows < 1n || group.num_rows > 1048576n) throw offline()
    const select = (name: string) => {
      const candidates = group.columns.filter((x) => x.meta_data?.path_in_schema.join('.') === name)
      if (candidates.length !== 1) throw offline()
      const c = candidates[0]
      const d = c?.meta_data
      if (
        !d ||
        c?.file_path ||
        d.num_values !== group.num_rows ||
        d.codec !== 'SNAPPY' ||
        !Number.isSafeInteger(Number(d.total_uncompressed_size)) ||
        d.total_uncompressed_size <= 0n ||
        d.total_uncompressed_size > 48n * 1024n * 1024n
      )
        throw offline()
      const start = Number(d.dictionary_page_offset ?? d.data_page_offset),
        end = start + Number(d.total_compressed_size)
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 4 ||
        end <= start ||
        end > ref.size
      )
        throw offline()
      return { start, end, expanded: Number(d.total_uncompressed_size), type: d.type }
    }
    const chosen = columns.map(select)
    expanded += chosen.reduce((sum, c) => sum + c.expanded, 0)
    for (let i = 1; i < chosen.length; i++) if (chosen[i].start < chosen[i - 1].end) throw offline()
    let offset = 0
    for (const block of blocks) {
      ranges.push({ start: chosen[offset].start, end: chosen[offset + block.length - 1].end })
      offset += block.length
    }
    covered += Number(group.num_rows)
    // Klines read a single group. Extend the existing close/vol request only
    // when all three optional pages immediately precede it. Do not widen the
    // limits for the mandatory columns, the quote feed or any other archive.
    if (daily) {
      const bytes = ranges.reduce((n, r) => n + r.end - r.start, 0)
      if (bytes > 16 * MB || expanded > 64 * MB) throw offline()
      let extra
      try {
        extra = candleColumns.map(select)
      } catch {
        // Missing or incompatible price fields cannot disable a valid close.
      }
      if (
        extra &&
        extra.every(
          (c, i, a) => c.type === 'DOUBLE' && c.end === (a[i + 1]?.start ?? ranges[1].start),
        ) &&
        extra[0].start >= ranges[0].end &&
        bytes + ranges[1].start - extra[0].start <= candleBudget &&
        expanded + extra.reduce((sum, c) => sum + c.expanded, 0) <= 64 * MB
      ) {
        ranges[1].start = extra[0].start
        columns.splice(columns.indexOf('close'), 0, ...candleColumns)
      }
    }
    if (covered >= wanted) break
  }
  if (
    !covered ||
    expanded > (daily ? 64 : 190) * MB ||
    ranges.reduce((n, r) => n + r.end - r.start, 0) > (daily ? candleBudget : 56 * MB)
  )
    throw offline()
  for (const r of ranges) r.data = await readRange(ref, r.start, r.end, o)
  const file = {
    byteLength: ref.size,
    slice: (a: number, b = ref.size) => {
      const span = ranges.find((r) => a >= r.start && b <= r.end)
      if (!span?.data) throw offline()
      return span.data.slice(a - span.start, b - span.start)
    },
  }
  return {
    file,
    metadata,
    rowStart: count - Math.min(wanted, covered),
    columns,
    useOffsetIndex: false,
  }
}
export function dojoDates(market: Market, now: number, sessions: 2 | 3 | 7 = 2) {
  const result: string[] = []
  const start = Math.floor(now / DAY) * DAY
  if (!Number.isFinite(now)) return result
  for (let n = 0; n < 14 && result.length < sessions; n++) {
    const day = start - n * DAY
    const session = marketSession(market, day + (market === 'US' ? 15 : 2) * HOUR)
    if (session === 'Unknown') break
    if (session !== 'Open') continue
    const close =
      market === 'US'
        ? usCloseTime(day)
        : market === 'CN'
          ? day + 7 * HOUR
          : day + (marketSession('HK', day + 6 * HOUR) === 'Open' ? 8 : 4) * HOUR + 10 * 60_000
    if (close && now >= close) result.push(new Date(day).toISOString().slice(0, 10))
  }
  return result
}
function profilesOf(rows: unknown[]) {
  const out = new Map<string, Profile>(),
    seen = new Set<string>()
  for (const r of rows) {
    if (
      !record(r) ||
      typeof r.ticker !== 'string' ||
      typeof r.market !== 'string' ||
      typeof r.full_exchange_name !== 'string' ||
      typeof r.currency !== 'string' ||
      r.symbol !== 'ALL_' + r.market.toUpperCase() ||
      (r.quote_type !== 'EQUITY' && r.quote_type !== 'ETF')
    )
      continue
    const symbol = r.ticker,
      venue = r.full_exchange_name,
      currency = r.currency
    if (seen.has(symbol)) {
      out.delete(symbol)
      continue
    }
    seen.add(symbol)
    if (r.is_delisted !== false || r.delisted_at != null) continue
    const listed =
      typeof r.first_traded_date === 'string' ? r.first_traded_date.slice(0, 10) : undefined
    if (
      listed &&
      (!/^\d{4}-\d\d-\d\d$/.test(listed) ||
        !Number.isFinite(Date.parse(listed)) ||
        !new Date(listed).toISOString().startsWith(listed))
    )
      continue
    const market = r.market.toUpperCase()
    if (market !== 'HK' && market !== 'CN' && market !== 'US') continue
    let exchange: string | undefined
    if (
      market === 'HK' &&
      venue === 'HKSE' &&
      /^(?:\d{4}|[1-9]\d{4})\.HK$/.test(symbol) &&
      ['HKD', 'CNY', 'USD'].includes(currency)
    )
      exchange = 'hk'
    if (market === 'US' && currency === 'USD' && /^[A-Z0-9][A-Z0-9.-]{0,20}$/.test(symbol))
      exchange = venues.get(venue)
    if (market === 'CN' && currency === 'CNY') {
      if (venue === 'Shenzhen' && /^\d{6}\.SZ$/.test(symbol)) exchange = 'SZ'
      if (venue === 'Shanghai' && /^\d{6}\.SS$/.test(symbol)) exchange = 'SH'
    }
    if (!exchange) continue
    out.set(symbol, {
      market,
      listed,
      exchange,
      venue,
      currency,
      kind: r.quote_type === 'ETF' ? 'etf' : 'stock',
      company: safeLabel(r.long_name, 230),
      hkName: market === 'HK' ? safeLabel(r.zh_short_name, 90) : undefined,
      shortName: market === 'US' ? safeLabel(r.short_name, 140) : undefined,
      industry: safeLabel(r.industry, 90),
      sector: safeLabel(r.sector, 80),
      isin:
        typeof r.isin === 'string' && /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(r.isin) ? r.isin : undefined,
    })
  }
  return out
}
function positive(v: unknown) {
  return typeof v === 'number' && v > 0 && v <= Number.MAX_SAFE_INTEGER ? v : undefined
}
function quantity(v: unknown) {
  const n = typeof v === 'bigint' ? Number(v) : v
  if (typeof n === 'number' && Number.isSafeInteger(n) && n > 0) return n
}

type Observation = {
  name: string
  count: number
  hkTrade?: boolean
  cnTrade?: boolean
  hkPrice?: number
}
type ObservationDays = (Observation | null | undefined)[]

// The snapshot file may contain older trading dates too. Reuse only the
// exact same market, counter, symbol and title, after the first listing.
// The additional third day is never eligible for the quote fallback.
function observedShares(
  r: Record<string, unknown>,
  now: number,
  hkLabel: boolean,
): Observation | null {
  const name = safeLabel(r.name, 100)
  const price = positive(r.last_price),
    open = positive(r.open),
    low = positive(r.low),
    high = positive(r.high)
  const count = quantity(r.total_shares),
    cap = positive(r.market_cap)
  if (
    !name ||
    !(r.quote_time instanceof Date) ||
    (+r.quote_time > now && !hkLabel) ||
    !price ||
    price >= 1e9 ||
    !low ||
    !high ||
    !open ||
    open < low ||
    open > high ||
    price < low ||
    price > high ||
    !quantity(r.volume) ||
    !count ||
    !cap ||
    !(Math.abs((price * count) / cap - 1) < 0.002)
  )
    return null
  if (r.exchange === 'hk')
    return { name, count, hkTrade: hkActivity(r, price, low, high), hkPrice: price }
  if (
    (r.exchange === 'SH' || r.exchange === 'SZ') &&
    typeof r.symbol === 'string' &&
    checkedMainlandName(r.symbol.slice(0, 6))
  )
    return {
      name,
      count,
      // The vendor's two-decimal average is checked against the actual
      // amount and volume. Require 15:00–23:59 on the same Shanghai day.
      cnTrade:
        r.name === name &&
        r.quote_time.getUTCHours() >= 7 &&
        r.quote_time.getUTCHours() < 16 &&
        checkedActivity(r, price, low, high, 0.005001),
    }
  return { name, count }
}

// Supplemental HK equity and ETF identities both need a coherent trade.
// Do not infer any fund units outstanding from the ETF's market value.
function hkActivity(r: Record<string, unknown>, price: number, low: number, high: number) {
  return checkedActivity(r, price, low, high, 0.000501)
}
function checkedActivity(
  r: Record<string, unknown>,
  price: number,
  low: number,
  high: number,
  averageTolerance: number,
) {
  const amount = positive(r.amount),
    volume = quantity(r.volume),
    average = positive(r.avg_price),
    prev = positive(r.pre_close)
  return !!(
    amount &&
    volume &&
    average &&
    prev &&
    amount / volume >= low - 1e-9 &&
    amount / volume <= high + 1e-9 &&
    Math.abs(amount / volume - average) <= averageTolerance &&
    typeof r.change === 'number' &&
    Math.abs(price - prev - r.change) <= 0.000501 &&
    typeof r.change_percent === 'number' &&
    r.change_percent > -100 &&
    r.change_percent <= 1e9 &&
    Math.abs((price / prev - 1) * 100 - r.change_percent) <= 0.015
  )
}

export function dojoRows(
  profiles: unknown[],
  quotes: unknown[],
  now: number,
  olderHk: readonly unknown[] = [],
): Snapshot {
  const master = profilesOf(profiles)
  const bindHkFund = hkFundMaster(profiles)
  const dates = {
    US: dojoDates('US', now, 3),
    HK: dojoDates('HK', now, 3),
    CN: dojoDates('CN', now, 3),
  }
  const observations = new Map<string, ObservationDays>()
  const archive = prepareHkArchive(profiles, quotes, olderHk, dates.HK, now, hkActivity)
  const allRows = olderHk.length ? quotes.concat(olderHk) : quotes
  const hkLabels = hkDateLabels(allRows, master, dates.HK[0], now, hkActivity)
  const invalidNameProof = new Set<string>()
  const gaps = observeUSGaps(dates.US[0], now)
  const result = new Map<string, DojoRow>(),
    hkIndications = new Map<string, HkIndicationRow>(),
    latest = new Map<string, string>()
  for (const r of quotes) {
    if (!record(r) || typeof r.symbol !== 'string') continue
    const info = master.get(r.symbol)
    const quoteTime = r.quote_time
    const dated = quoteTime instanceof Date && Number.isFinite(quoteTime.getTime())
    if (
      (!dated || r.exchange !== info?.exchange) &&
      info?.market === 'CN' &&
      checkedMainlandName(r.symbol.slice(0, 6))
    )
      invalidNameProof.add(r.symbol)
    if (!dated) continue
    gaps.read(r, r.symbol, quoteTime.getTime(), info)
    if (!info || r.exchange !== info.exchange) continue
    const date = quoteTime.toISOString().slice(0, 10),
      symbol = r.symbol
    const session = dates[info.market].indexOf(date)
    if (session < 0 || (info.listed && date < info.listed)) continue
    if (info.kind === 'stock' && info.listed && (info.market !== 'HK' || info.currency === 'HKD')) {
      const days = observations.get(symbol) ?? []
      // An invalid or duplicate row is a hard stop, not a missing point
      // that could be bridged to a much older one.
      days[session] =
        days[session] === undefined ? observedShares(r, now, !!hkLabels?.has(r)) : null
      observations.set(symbol, days)
    }
    if (session >= 2) continue
    const old = latest.get(symbol)
    if (old && old > date) continue
    result.delete(symbol)
    hkIndications.delete(symbol)
    if (old === date) continue
    latest.set(symbol, date)
    const name = safeLabel(r.name, 100)
    const price = positive(r.last_price),
      low = positive(r.low),
      high = positive(r.high),
      open = positive(r.open),
      qty = quantity(r.volume)
    if (!name || !price || !low || !high || !open || price >= 1e9 || open < low || open > high)
      continue
    const outside = price < low || price > high
    const extra = !qty || outside
    // Keep the raw HK field strictly outside the normal quote map. In
    // particular a zero-volume entry is not proof of a halt or a trade.
    if (
      extra &&
      (info.market !== 'HK' ||
        info.currency !== 'HKD' ||
        (date !== dates.HK[0] && !(archive && session === 1 && info.kind === 'stock')) ||
        !info.listed ||
        !info.company ||
        (!qty &&
          ((r.volume !== 0n && r.volume !== 0) ||
            r.amount !== 0 ||
            r.avg_price !== 0 ||
            low !== price ||
            high !== price)))
    )
      continue
    const { exchange, venue, currency, kind, company, sector, industry, isin, listed } = info
    const item: DojoRow = {
      symbol,
      name,
      date,
      price,
      exchange,
      venue,
      currency,
      kind,
      company,
      shortName: info.shortName,
      sector,
      industry,
      isin,
      listed,
    }
    const previous = positive(r.pre_close)
    if (previous) {
      item.previous = previous
      const change = r.change_percent
      if (
        typeof change === 'number' &&
        change > -100 &&
        change <= 1e9 &&
        Math.abs((price / previous - 1) * 100 - change) <= 0.015
      )
        item.change = change
    }
    const amount = positive(r.amount)
    if (qty && amount && amount / qty >= low * 0.995 && amount / qty <= high * 1.005) {
      item.amount = amount
      item.volume = qty
    }
    const shares = quantity(r.total_shares),
      cap = positive(r.market_cap)
    if (kind === 'stock' && shares && cap && Math.abs((shares * price) / cap - 1) < 0.002) {
      item.marketCap = cap
      item.totalShares = shares
    }
    if (extra) {
      if (
        item.change === undefined ||
        !item.previous ||
        !shares ||
        !cap ||
        Math.abs((shares * price) / cap - 1) >= 0.002
      )
        continue
      if (outside && (!item.volume || price > high * 1.15 || price < low * 0.85)) continue
      const indication: HkIndicationRow = { ...item, basis: outside ? 'outsideRange' : 'noVolume' }
      if (session === 0 || archive?.(indication)) hkIndications.set(symbol, indication)
    } else {
      if (
        info.market === 'HK' &&
        currency === 'HKD' &&
        kind === 'etf' &&
        session === 0 &&
        (+quoteTime <= now || hkLabels?.has(r)) &&
        hkActivity(r, price, low, high)
      )
        bindHkFund(item)
      result.set(symbol, item)
    }
  }
  const bindHk = hkMasterIndex(profiles)
  for (const [symbol, days] of observations) {
    const item = result.get(symbol),
      main = days[0]
    if (!item || !main || main.name !== item.name || item.totalShares !== main.count) continue
    const info = master.get(symbol)!
    const sessions = dates[info.market]
    if (item.date !== sessions[0]) continue
    let verified = 0
    for (let index = 1; index < days.length; index++) {
      const point = days[index]
      if (!point || point.name !== main.name) break
      if (point.hkTrade && index === verified + 1) verified++
      ;(item.priorShares ??= []).push({ date: sessions[index], count: point.count })
    }
    if (info.market === 'HK' && main.hkTrade) bindHk(item, verified, days[1]?.hkPrice)
    if (info.market === 'CN' && main.cnTrade && !invalidNameProof.has(symbol))
      bindMainlandName(item, days, sessions)
  }
  bindHkPriorTrades(
    hkIndications,
    allRows,
    dojoDates('HK', now, 7).slice(archive ? 1 : 0),
    now,
    hkActivity,
    master,
  )
  gaps.finish(result)
  return Object.assign(result, { hkIndications })
}

type Cache<T> = {
  at: number
  until: number
  failed: boolean
  controller: AbortController
  users: number
  done: boolean
  result: Promise<T>
  cleanup?: ReturnType<typeof setTimeout>
  key: string
}
async function readSnapshot(o: WorldOptions) {
  const profiles = await readProfiles(o)
  const archive = await dojoArchive('dojo_quote', o)
  const quotes = await parquetReadObjects(archive)
  o.signal?.throwIfAborted()
  const olderHk = await earlierHkRows(archive, quotes, o.signal)
  o.signal?.throwIfAborted()
  const values = dojoRows(profiles, quotes, o.now, olderHk)
  if (!values.size) throw offline()
  return values
}
function cacheDay(now: number) {
  return (['US', 'CN', 'HK'] as const).map((m) => dojoDates(m, now)[0] ?? '').join('/')
}
/** Independent coalesced reads for directory quotes and opt-in charts.
 * On expiry, release compact results even if the caller never returns. */
export function dojoLoader<T>(
  read: (o: WorldOptions) => Promise<T>,
  ttl: number,
  cacheKey = cacheDay,
) {
  const cache = new WeakMap<typeof fetch, Cache<T>>()
  function active(o: WorldOptions, key: string) {
    const entry = cache.get(o.request)
    if (
      !entry ||
      entry.controller.signal.aborted ||
      (entry.done &&
        ((!entry.failed && entry.key !== key) || o.now < entry.at - ttl || o.now >= entry.until))
    )
      return
    return entry
  }
  function peek(o: WorldOptions) {
    const entry = active(o, cacheKey(o.now))
    if (entry?.done && !entry.failed) return entry.result
  }
  async function load(o: WorldOptions): Promise<T> {
    o.signal?.throwIfAborted()
    const key = cacheKey(o.now)
    if (key === '//') throw new ProviderError('unsupported')
    let entry = active(o, key)
    if (!entry) {
      const { request, now } = o
      clearTimeout(cache.get(request)?.cleanup)
      const controller = new AbortController()
      const started = Date.now()
      const current: Cache<T> = {
        at: now,
        until: now + ttl,
        failed: false,
        controller,
        users: 0,
        done: false,
        key,
        result: read({ request, now, signal: controller.signal })
          .catch((e: unknown) => {
            current.failed = true
            const delay = e instanceof ProviderError ? e.retryAfterMs : undefined
            current.until = now + Math.max(0, Date.now() - started) + Math.max(60000, delay ?? 0)
            if (e instanceof ProviderError) throw e
            throw offline()
          })
          .finally(() => {
            current.done = true
            if (cache.get(request) === current && !current.failed) {
              current.cleanup = setTimeout(() => {
                if (cache.get(request) === current) cache.delete(request)
              }, ttl)
              current.cleanup.unref?.()
            }
          }),
      }
      entry = current
      cache.set(o.request, entry)
    }
    const current = entry
    current.users++
    let released = false
    const release = () => {
      if (released) return
      released = true
      if (--current.users === 0 && !current.done) current.controller.abort()
    }
    o.signal?.addEventListener('abort', release, { once: true })
    try {
      const result = await current.result
      o.signal?.throwIfAborted()
      if (current.key !== key) return load(o)
      return result
    } finally {
      o.signal?.removeEventListener('abort', release)
      release()
    }
  }
  return Object.assign(load, { peek })
}
export const dojoQuotes = dojoLoader(readSnapshot, 30 * 60000)
