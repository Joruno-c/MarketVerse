import {
  matchesInstrument,
  type WorldItem,
  type WorldHistory,
  type WorldBar,
} from '@marketverse/shared'
import { parquetRead } from 'hyparquet'
import { ProviderError } from '../../provider'
import { marketSession } from '../../session'
import { sameCompany } from './asiaIndustry'
import { hasMainlandNameProof, recheckShanghaiXd } from './mainlandXd'
import { hkSourceConflict, recheckHkStock } from './hkIdentity'
import { recheckHkFund } from './hkFundIdentity'
import { dojoArchive, dojoDates, dojoLoader, dojoQuotes, type DojoRow, type Snapshot } from './dojo'
import { compareNames, referenceVenue } from './referenceListings'
import type { WorldOptions } from './types'
import { sameListedName, validIsin } from './usFinance'
import { plain } from './usQuotes'
import { conflictingUSFund, extraUSNameMatch } from './usExtraIdentity'
import { recheckUSRegistry } from './usRegistryIdentity'
import { newUSHistoryFloor } from './usNewListings'
import { usGapScan } from './usGapRows'
import { hkDailyReview } from './hkDailyEvidence'

type Master = Snapshot
type Region = 'CN' | 'HK' | 'US'
const MAX_DAYS = 30
const DAY = 86400000
const CN_SOURCE = '上交所 · 沪深快照'
const REFERENCE = 'AlphaDojo · 交易日参考价'
const unavailable = () => new ProviderError('unsupported')
const malformed = () => new ProviderError('offline')

/** A public chart may be requested only for a previously validated listing.
 * In particular, a code in a local file must never cause a public data read. */
function symbolFor(i: WorldItem, o: WorldOptions) {
  const q = i.quote,
    m = i.market
  if (
    o.eastmoney ||
    (m === 'HK' && hkSourceConflict(i, o)) ||
    o.marketHistory ||
    o.parquetSample ||
    !q ||
    q.id !== i.id ||
    q.mode !== 'delayed' ||
    typeof q.price !== 'number' ||
    typeof q.timestamp !== 'string' ||
    !(q.price > 0 && q.price < 1e9) ||
    (m !== 'US' && m !== 'HK' && m !== 'CN') ||
    (i.kind !== 'stock' && i.kind !== 'etf')
  )
    return
  const currency = m === 'CN' ? 'CNY' : m === 'HK' ? 'HKD' : 'USD'
  if (i.currency !== currency || !matchesInstrument({ ...i, kind: i.kind, currency })) return
  const at = Date.parse(q.timestamp)
  if (!Number.isFinite(at) || at > o.now || new Date(at).toISOString() !== q.timestamp) return
  const date = q.timestamp.slice(0, 10),
    recent = dojoDates(m, o.now)
  if (q.source === REFERENCE) {
    if (at % DAY !== 0 || !recent.includes(date)) return
  } else if (q.source === CN_SOURCE && m === 'CN') {
    if (q.volume === undefined || !Number.isSafeInteger(q.volume) || q.volume <= 0) return
    const today = Math.floor(o.now / DAY) * DAY
    if (
      !recent.includes(date) &&
      !(at >= today + 90 * 60000 && marketSession('CN', today + 2 * 3600000) === 'Open')
    )
      return
  } else return
  if (m === 'US') return plain(i) ? i.symbol.replace(/\.([A-Z])$/, '-$1') : undefined
  if (m === 'HK') return i.ref === i.symbol.slice(0, -3).padStart(5, '0') ? i.symbol : undefined
  if (i.exchange === 'BSE' || i.ref !== (i.exchange === 'SSE' ? '1.' : '0.') + i.symbol.slice(0, 6))
    return
  return i.symbol.replace(/\.SH$/, '.SS')
}
function identity(i: WorldItem, row: DojoRow, now: number) {
  if (
    row.currency !== i.currency ||
    row.kind !== i.kind ||
    (i.isin && row.isin && i.isin !== row.isin)
  )
    return false
  // Master rows already exclude delistings, secondary codes, unrecognized
  // currencies and unknown venues. Recheck the exact current map listing.
  const q = i.quote!
  if (
    row.date > q.timestamp.slice(0, 10) ||
    (q.source === REFERENCE && (row.date !== q.timestamp.slice(0, 10) || row.price !== q.price))
  )
    return false
  const exactISIN = !!i.isin && i.isin === row.isin && validIsin(i.isin)
  if (i.market === 'US') {
    const latest = dojoDates('US', now)[0]
    const checked = recheckUSRegistry(i, row, latest, now)
    if (checked !== undefined) return checked
    return (
      referenceVenue(row) === i.exchange &&
      !conflictingUSFund(i, row) &&
      ((i.kind === 'etf' && exactISIN) ||
        (!!row.company && compareNames(i, row.company)) ||
        extraUSNameMatch(i, row, latest))
    )
  }
  if (i.market === 'CN')
    return (
      (i.exchange === 'SSE'
        ? row.exchange === 'SH' && row.venue === 'Shanghai'
        : row.exchange === 'SZ' && row.venue === 'Shenzhen') &&
      (hasMainlandNameProof(i) ? recheckShanghaiXd(i, row, now) : sameCompany(i.name, row.name))
    )
  const latest = dojoDates('HK', now)[0]
  const extra = i.kind === 'etf' ? recheckHkFund(i, row, latest) : recheckHkStock(i, row, latest)
  if (extra !== undefined) return extra
  const trim = (name: string) => name.replace(/\s*-H$/i, '').replace(/\bH Shares?$/i, '')
  return (
    row.exchange === 'hk' &&
    row.venue === 'HKSE' &&
    (exactISIN ||
      (!!i.alias && sameCompany(i.alias, row.name)) ||
      (!!row.company && sameListedName(trim(i.name), trim(row.company), i.kind === 'etf')))
  )
}

function calendar(market: Region, now: number) {
  const days: number[] = []
  const latest = Date.parse(dojoDates(market, now)[0])
  for (let i = 0; i < 60 && days.length < MAX_DAYS && Number.isFinite(latest); i++) {
    const day = latest - i * DAY
    const state = marketSession(market, day + (market === 'US' ? 15 : 2) * 3600000)
    if (state === 'Unknown') break
    if (state === 'Open') days.push(day)
  }
  return { days, index: new Map(days.map((value, index) => [value, index])) }
}
type Window = ReturnType<typeof calendar>
type Working = {
  sessions: Window
  listed: number
  start: number
  close: Float64Array
  factor: Float64Array
  // Four extra values per session (open, high, low, volume). Close and
  // date live only in the validated line, never in an independent series.
  ohlv?: Float64Array
}
type DailySeries = { points: Float64Array; ohlv?: Float64Array }
type Series = Map<string, DailySeries> & { hkEvidence: ReturnType<typeof hkDailyReview>['result'] }
type ReadValue = (i: number) => unknown
type CandleColumns = { open: ReadValue; high: ReadValue; low: ReadValue }

// A failed snapshot is never a price, a volume or a chart point. Keep its
// independently identified listing available for a same-day daily-bar check
// only when the snapshot had a real trade and a single range anomaly.
function extraListings(master: Master, now: number) {
  type Listing = Pick<
    DojoRow,
    'name' | 'company' | 'currency' | 'exchange' | 'venue' | 'listed' | 'date'
  >
  const listings = new Map<string, Listing>()
  const us = usGapScan(master)
  if (us && us.date === dojoDates('US', now)[0]) {
    for (const [code, s] of us.signals) {
      if (
        typeof s === 'object' &&
        s.reason === 'openRange' &&
        s.symbol === code &&
        s.date === us.date
      )
        listings.set(code, s)
    }
  }
  const today = dojoDates('HK', now)[0]
  for (const [code, row] of master.hkIndications ?? []) {
    if (
      row.symbol === code &&
      row.date === today &&
      row.currency === 'HKD' &&
      row.exchange === 'hk' &&
      row.basis === 'outsideRange' &&
      !row.archive &&
      row.listed &&
      row.listed <= today &&
      row.volume &&
      row.volume > 0
    )
      listings.set(code, row)
  }
  return listings
}

// Only the newest contiguous segment can be graphed. Missing trading days,
// duplicate rows, zero-volume halts and corporate actions are hard boundaries.
// We never calculate a split ratio or synthesize adjusted prices.
function compact(data: Working) {
  const { close, factor, start, sessions } = data
  let stop = start
  for (; stop < close.length; stop++) {
    if (!(close[stop] > 0)) break
    if (stop > start && (factor[stop - 1] < 0 || factor[stop - 1] !== Math.abs(factor[stop]))) break
  }
  if (stop - start < 2) return
  const result = new Float64Array((stop - start) * 2)
  for (let i = stop - 1, n = 0; i >= start; i--) {
    result[n++] = sessions.days[i] / 1000
    result[n++] = close[i]
  }
  // A bad high/low cannot erase a good close. Keep only the contiguous
  // candle suffix ending on the very last displayed trading day.
  const { ohlv } = data
  if (!ohlv) return { points: result }
  let end = start
  while (end < stop && ohlv[end * 4] > 0) end++
  if (end - start < 2) return { points: result }
  const extra = new Float64Array((end - start) * 4)
  for (let i = end - 1, n = 0; i >= start; i--) {
    const offset = i * 4
    extra[n++] = ohlv[offset]
    extra[n++] = ohlv[offset + 1]
    extra[n++] = ohlv[offset + 2]
    extra[n++] = ohlv[offset + 3]
  }
  return { points: result, ohlv: extra }
}

function collect(
  master: Master,
  now: number,
  first: number,
  end: number,
  column: (name: string) => ReadValue,
  candles?: CandleColumns,
): Series {
  const dates = { CN: calendar('CN', now), HK: calendar('HK', now), US: calendar('US', now) }
  const symbol = column('symbol'),
    interval = column('kline_t'),
    time = column('bar_time')
  const price = column('close'),
    volume = column('vol'),
    venue = column('exchange'),
    name = column('name')
  const factor = column('adj_factor_cum'),
    split = column('splits'),
    dividend = column('dividends')
  const working = new Map<string, Working>()
  const extra = extraListings(master, now)
  const review = hkDailyReview(master, dojoDates('HK', now)[0])
  for (let n = first; n < end; n++) {
    const day = time(n)
    if (
      typeof day !== 'number' ||
      day < now - 62 * DAY ||
      day > now ||
      day % DAY !== 0 ||
      interval(n) !== '1D'
    )
      continue
    const ticker = symbol(n)
    if (typeof ticker !== 'string') continue
    if (candles && review.wants(ticker, day))
      review.check(ticker, day, {
        open: candles.open(n),
        high: candles.high(n),
        low: candles.low(n),
        close: price(n),
        volume: volume(n),
        factor: factor(n),
        split: split(n),
        dividend: dividend(n),
        exchange: venue(n),
        name: name(n),
      })
    const row = master.get(ticker) ?? extra.get(ticker)
    if (!row || (row.currency !== 'USD' && row.currency !== 'CNY' && row.currency !== 'HKD'))
      continue
    const sessions = row.exchange === 'hk' ? dates.HK : row.currency === 'USD' ? dates.US : dates.CN
    const dayIndex = sessions.index.get(day)
    if (dayIndex === undefined) continue
    let data = working.get(ticker)
    if (!data) {
      const start = sessions.index.get(Date.parse(row.date))
      if (start === undefined || start > 1) continue
      data = {
        sessions,
        start,
        listed: row.listed ? Date.parse(row.listed) : 0,
        close: new Float64Array(sessions.days.length),
        factor: new Float64Array(sessions.days.length),
      }
      working.set(ticker, data)
    }
    if (dayIndex < data.start || day < data.listed) continue
    const p = price(n),
      v = volume(n),
      a = factor(n),
      s = split(n),
      d = dividend(n),
      x = venue(n),
      label = name(n)
    // The current kline table has null exchange and name. In that case
    // identity is supplied by the contemporaneous, unique master+quote join.
    if (
      data.close[dayIndex] !== 0 ||
      typeof p !== 'number' ||
      !(p > 0 && p < 1e9) ||
      typeof v !== 'number' ||
      !Number.isSafeInteger(v) ||
      v <= 0 ||
      typeof a !== 'number' ||
      !(a > 0 && a < 1e9) ||
      typeof s !== 'number' ||
      !(s >= 0 && s < 1e9) ||
      typeof d !== 'number' ||
      !(d >= 0 && d < 1e9) ||
      (x !== null && x !== row.exchange && x !== row.venue) ||
      (label !== null &&
        (typeof label !== 'string' || (label !== row.name && label !== row.company)))
    ) {
      data.close[dayIndex] = NaN
      continue
    }
    data.close[dayIndex] = p
    data.factor[dayIndex] = s > 0 || d > 0 ? -a : a
    if (candles) {
      const open = candles.open(n),
        high = candles.high(n),
        low = candles.low(n)
      // No clamping, rounding or mixing in prices from the quote table.
      if (
        typeof open !== 'number' ||
        typeof high !== 'number' ||
        typeof low !== 'number' ||
        !(low > 0 && low <= open && open <= high && high < 1e9 && low <= p && p <= high)
      )
        continue
      const extra = (data.ohlv ??= new Float64Array(sessions.days.length * 4))
      const offset = dayIndex * 4
      extra[offset] = open
      extra[offset + 1] = high
      extra[offset + 2] = low
      extra[offset + 3] = v
    }
  }
  const results: Series = Object.assign(new Map<string, DailySeries>(), {
    hkEvidence: review.result,
  })
  for (const [symbol, data] of working) {
    const points = compact(data)
    if (points) results.set(symbol, points)
  }
  return results
}

type Chunk = { rowStart: number; rowEnd: number; columnData: ArrayLike<unknown> }
async function readSeries(o: WorldOptions, master: Master) {
  const options = await dojoArchive('dojo_stock_kline', o)
  o.signal?.throwIfAborted()
  const end = Number(options.metadata.num_rows)
  // Decode column pages in place. Avoid allocating one JS object per row,
  // and preserve exact midnight rather than rounding submillisecond timestamps.
  const decode = async (selected: string[]) => {
    // Keep callbacks from a failed decoder separate from a subsequent
    // close-only pass, even when a pending page resolves after rejection.
    const columns = new Map<string, Chunk[]>()
    await parquetRead({
      ...options,
      columns: selected,
      parsers: {
        timestampFromMilliseconds: (n) => Number(n),
        timestampFromMicroseconds: (n) => (n % 1000n === 0n ? Number(n / 1000n) : NaN),
        timestampFromNanoseconds: (n) => (n % 1000000n === 0n ? Number(n / 1000000n) : NaN),
      },
      onChunk: (page) => {
        const chunks = columns.get(page.columnName) ?? []
        chunks.push(page)
        columns.set(page.columnName, chunks)
      },
    })
    return columns
  }
  let columns: Map<string, Chunk[]>
  let full = options.columns?.includes('open')
  try {
    columns = await decode(options.columns)
  } catch (e) {
    o.signal?.throwIfAborted()
    if (!full) throw e
    // Decode just the original columns from the same bounded buffers.
    // In particular, never retry a network error or download a second file.
    full = false
    columns = await decode(
      options.columns.filter((key) => key !== 'open' && key !== 'high' && key !== 'low'),
    )
  }
  o.signal?.throwIfAborted()
  // Columns can have different page boundaries. Every accessor is consumed
  // in ascending physical row order, never zipped by page number.
  function column(name: string): ReadValue {
    const chunks = columns.get(name)
    if (!chunks?.length) throw malformed()
    let next = options.rowStart
    for (const chunk of chunks) {
      if (
        !Number.isSafeInteger(chunk.rowEnd) ||
        chunk.rowStart !== next ||
        chunk.rowEnd <= next ||
        chunk.rowEnd - next !== chunk.columnData.length
      )
        throw malformed()
      next = chunk.rowEnd
    }
    if (next !== end) throw malformed()
    let pos = 0
    return (n) => {
      while (chunks[pos].rowEnd <= n) pos++
      return chunks[pos].columnData[n - chunks[pos].rowStart]
    }
  }
  let candles: CandleColumns | undefined
  if (full) {
    try {
      candles = { open: column('open'), high: column('high'), low: column('low') }
    } catch {
      // Partial or overlapping optional pages provide no reliable candles.
    }
  }
  return collect(master, o.now, options.rowStart, end, column, candles)
}

// Each master generation has its own bounded series cache. No raw byte ranges,
// addresses, market directories or customer portfolio data are serialized.
const charts = new WeakMap<Master, ReturnType<typeof dojoLoader<Series>>>()
async function dailySeries(master: Master, o: WorldOptions) {
  let load = charts.get(master)
  if (!load) {
    load = dojoLoader((options) => readSeries(options, master), 15 * 60000)
    charts.set(master, load)
  }
  return load(o)
}

function materializeBars(data: DailySeries) {
  const { points, ohlv } = data
  if (!ohlv) return
  const bars: WorldBar[] = []
  const start = points.length - ohlv.length / 2
  for (let n = 0; n < ohlv.length; n += 4) {
    const index = start + n / 2
    bars.push({
      time: points[index],
      open: ohlv[n],
      high: ohlv[n + 1],
      low: ohlv[n + 2],
      close: points[index + 1],
      volume: ohlv[n + 3],
    })
  }
  return bars
}

/** Complete consecutive bars only. The caller must separately check the
 * listing, market and final trading date. Never fetch a user-supplied symbol. */
export async function dojoDailyBars(master: Master, o: WorldOptions) {
  const series = await dailySeries(master, o)
  return {
    hkEvidence: series.hkEvidence,
    get(symbol: string) {
      const data = series.get(symbol)
      if (data) return materializeBars(data)
    },
  }
}

export async function dojoHistory(item: WorldItem, o: WorldOptions): Promise<WorldHistory> {
  o.signal?.throwIfAborted()
  const symbol = symbolFor(item, o)
  if (!symbol) throw unavailable()
  const master = await (item.quote!.source === CN_SOURCE && !hasMainlandNameProof(item)
    ? dojoQuotes(o)
    : dojoQuotes.peek(o))
  const row = master?.get(symbol)
  if (!master || !row || row.symbol !== symbol || !identity(item, row, o.now)) throw unavailable()
  const data = (await dailySeries(master, o)).get(symbol)
  if (!data) throw unavailable()
  const { points: series } = data
  // Independent files can disagree. This is a local withholding threshold,
  // not an exchange rule, a price correction or a target for rescaling bars.
  const inconsistent = (value: number) =>
    Math.abs(series[series.length - 1] / value - 1) > 0.05 + 1e-12
  const quote = item.quote!
  if (
    inconsistent(row.price) ||
    (quote.source === CN_SOURCE &&
      quote.timestamp.startsWith(row.date) &&
      Date.parse(quote.timestamp) >= Date.parse(row.date) + 7 * 3600000 &&
      inconsistent(quote.price))
  )
    throw unavailable()
  const points = []
  for (let n = 0; n < series.length; n += 2) points.push({ time: series[n], value: series[n + 1] })
  const history: WorldHistory = {
    points,
    source: 'AlphaDojo · 独立日线（复权口径未明）',
    daily: true,
  }
  const bars = materializeBars(data)
  if (bars) history.bars = bars
  if (item.market === 'US') {
    const start = newUSHistoryFloor(item)
    if (start !== undefined) {
      history.points = history.points.filter((p) => p.time >= start)
      if (history.points.length < 2) throw unavailable()
      if (history.bars) history.bars = history.bars.filter((bar) => bar.time >= start)
    }
  }
  return history
}
