import { ProviderError } from '../../provider'
import { dojoLoader } from './dojo'
import type { WorldOptions } from './types'
import { csvRows } from './usFinanceTaxonomy'
import { record, safeLabel, worldBytes } from './usTransport'

export type USRegisteredIssuer = { name: string; exchange: string; cik: number; multiple?: true }
type Series = { key: string; entity: string; name: string; title: string }
export type USFundSeries = { older: Series; newer: Series; key: string }
type Rename = { before: string; after: string }
export type USRegistry = {
  exchange?: ReadonlyMap<string, Pick<USRegisteredIssuer, 'name' | 'exchange'>>
  exchangeDay?: string
  funds?: ReadonlyMap<string, Rename>
}

// Fixed SEC downloads only. No per-issuer EDGAR calls, user contacts, keys,
// symbols or third-party redirects. SEC directories are evidence, never prices.
const base = 'https://www.sec.gov/files/'
const series =
  'investment/data/other/investment-company-series-class-information/investment-company-series-class-'
const priorDay = '2025-06-02'
const recentDay = '2026-06-01'
const day = 86400000
const cooldown = 600000
const unavailable = () => new ProviderError('offline', 300000)
const symbol = /^[A-Z]{1,6}$/
const classId = /^C\d{9}$/
const seriesId = /^S\d{9}$/
let pausedUntil = 0

function table(text: string, fields: string) {
  const raw: unknown = JSON.parse(text)
  if (
    !record(raw) ||
    !Array.isArray(raw.fields) ||
    raw.fields.length !== 4 ||
    !raw.fields.every((field) => typeof field === 'string') ||
    raw.fields.join(',') !== fields ||
    !Array.isArray(raw.data) ||
    raw.data.length < 1 ||
    raw.data.length > 65000
  )
    throw unavailable()
  return raw.data as unknown[]
}
function unique<T>(map: Map<string, T>, seen: Set<string>, code: string, value?: T) {
  if (seen.has(code)) map.delete(code)
  else if (value !== undefined) map.set(code, value)
  seen.add(code)
}
function validCIK(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value < 1e10
}

export function registeredIssuers(text: string) {
  const result = new Map<string, USRegisteredIssuer>(),
    seen = new Set<string>()
  const issuers = new Set<number>(),
    multiple = new Set<number>()
  for (const row of table(text, 'cik,name,ticker,exchange')) {
    if (!Array.isArray(row) || row.length !== 4) throw unavailable()
    const [cik, name, code, venue] = row as unknown[]
    // A second class can have an unsupported ticker, venue or suffix. Count
    // these rows before filtering, without making them eligible for pricing.
    if (validCIK(cik)) {
      if (issuers.has(cik)) multiple.add(cik)
      issuers.add(cik)
    }
    if (typeof code !== 'string') continue
    const key = code.trim().toUpperCase()
    if (!/^[A-Z]{1,6}(?:-P[A-Z]{1,2})?$/.test(key)) continue
    const company = safeLabel(name),
      exchange = safeLabel(venue)?.toUpperCase()
    unique(
      result,
      seen,
      key,
      code === key &&
        validCIK(cik) &&
        company &&
        !company.includes('�') &&
        exchange &&
        ['NASDAQ', 'NYSE', 'TXSE'].includes(exchange)
        ? { name: company, exchange, cik }
        : undefined,
    )
  }
  for (const company of result.values()) if (multiple.has(company.cik)) company.multiple = true
  return result
}

// A single class cannot identify two listed symbols, nor vice versa. Keep
// both directions of the veto even when one of the other fields is invalid.
function classes<T>() {
  const byCode = new Map<string, T>(),
    seen = new Set<string>(),
    owner = new Map<string, string>()
  return {
    byCode,
    add(code: unknown, cls: unknown, value?: T) {
      if (typeof code !== 'string') return
      const key = code.trim().toUpperCase()
      if (!symbol.test(key)) return
      if (typeof cls === 'string' && classId.test(cls)) {
        const prior = owner.get(cls)
        if (prior) {
          byCode.delete(prior)
          value = undefined
        } else owner.set(cls, key)
      } else value = undefined
      unique(byCode, seen, key, code === key ? value : undefined)
    },
  }
}

export function registeredFunds(text: string) {
  const entries = classes<string>()
  for (const row of table(text, 'cik,seriesId,classId,symbol')) {
    if (!Array.isArray(row) || row.length !== 4) throw unavailable()
    const [cik, id, cls, code] = row as unknown[]
    entries.add(
      code,
      cls,
      validCIK(cik) && typeof id === 'string' && seriesId.test(id) && typeof cls === 'string'
        ? [cik, id, cls].join('/')
        : undefined,
    )
  }
  return entries.byCode
}
const header =
  'Reporting File Number,CIK Number,Entity Name,Entity Org Type,Series ID,Series Name,Class ID,Class Name,Class Ticker,Address_1,Address_2,City,State,Zip Code'
export function annualFunds(text: string) {
  const rows = csvRows(text),
    fields = rows.next().value
  if (fields?.length !== 14 || fields.join(',') !== header) throw unavailable()
  const entries = classes<Series>()
  let count = 0
  for (const row of rows) {
    if (row.length !== 14 || ++count > 80000) throw unavailable()
    const [, cik, entity, type, id, name, cls, title, code] = row
    if (!code) continue
    // Read no address fields. Preserve the exact ETF share class for the
    // reviewed pairs only. It is excluded from the general rename rule.
    entries.add(
      code,
      cls,
      type === '30' &&
        /^\d{10}$/.test(cik) &&
        validCIK(Number(cik)) &&
        seriesId.test(id) &&
        safeLabel(entity) &&
        safeLabel(name) &&
        !/[?�]/.test(entity + name) &&
        (name.toLowerCase() === title.toLowerCase() || title === 'ETF Shares')
        ? { key: [Number(cik), id, cls].join('/'), entity, name, title }
        : undefined,
    )
  }
  if (!count) throw unavailable()
  return entries.byCode
}
export function nameChanges(
  current: Map<string, string>,
  older: Map<string, Series>,
  newer: Map<string, Series>,
) {
  const result = new Map<string, Rename>()
  for (const [code, key] of current) {
    const a = older.get(code),
      b = newer.get(code)
    if (
      a?.key === key &&
      b?.key === key &&
      a.entity === b.entity &&
      a.name !== b.name &&
      a.title.toLowerCase() === a.name.toLowerCase() &&
      b.title.toLowerCase() === b.name.toLowerCase()
    )
      result.set(code, { before: a.name, after: b.name })
  }
  return result
}

function source<T>(file: string, parse: (text: string) => T, asOf?: string) {
  return dojoLoader(
    async ({ request, now, signal }) => {
      let modified = NaN
      const limit = AbortSignal.timeout(6000)
      const local: WorldOptions = {
        now,
        signal: signal ? AbortSignal.any([limit, signal]) : limit,
        request: async (url, init) => {
          if (pausedUntil > Date.now())
            throw new ProviderError('throttled', pausedUntil - Date.now())
          const r = await request(url, { ...init, credentials: 'omit' })
          if (r.status === 200) modified = Date.parse(r.headers.get('last-modified') ?? '')
          if ([401, 403, 429, 503].includes(r.status))
            pausedUntil = Math.max(pausedUntil, Date.now() + cooldown)
          // usTransport applies the origin-wide pause on a 503 with Retry-After.
          if (r.status === 503 && !r.headers.has('retry-after')) {
            await r.body?.cancel().catch(() => {})
            throw new ProviderError('throttled', cooldown)
          }
          return r
        },
      }
      try {
        const bytes = await worldBytes(local, new URL(base + file), {
          pace: 1100,
          maxBytes: (asOf ? 10 : 2) * 1048576,
          pauseOnForbidden: true,
          retryFloorMs: cooldown,
          headers: { 'User-Agent': 'MarketVerse (automated public listing registry check)' },
        })
        if (
          !Number.isFinite(modified) ||
          modified > now + 60000 ||
          (asOf
            ? new Date(modified).toISOString().slice(0, 10) !== asOf
            : now - modified > 14 * day)
        )
          throw unavailable()
        return {
          day: new Date(modified).toISOString().slice(0, 10),
          rows: parse(new TextDecoder().decode(bytes)),
        }
      } catch (e) {
        if (e instanceof ProviderError && (e.code === 'throttled' || e.code === 'unconfigured'))
          throw new ProviderError('throttled', Math.max(cooldown, e.retryAfterMs ?? 0))
        throw unavailable()
      }
    },
    asOf ? day : day / 4,
    () => file,
  )
}
const issuers = source('company_tickers_exchange.json', registeredIssuers)
// Classification may reuse an already successful price check. Never call
// the registry, extend its expiry, or wait for a pending load for this.
export async function activeUSIssuers(o: WorldOptions) {
  return (await issuers.peek(o))?.rows
}
const funds = source('company_tickers_mf.json', registeredFunds)
const current = source(series + '2026.csv', annualFunds, recentDay)
const previous = source(series + '2025.csv', annualFunds, priorDay)

// This path has no network fallback. Look up just the records already read
// for the same public mode and request context, respecting their own TTLs.
export async function activeReviewRecords(o: WorldOptions) {
  const [companies, classes, earlier, recent] = await Promise.all([
    issuers.peek(o),
    funds.peek(o),
    previous.peek(o),
    current.peek(o),
  ])
  return {
    exchange: companies?.rows,
    exchangeDay: companies?.day,
    fund(symbol: string): USFundSeries | undefined {
      if (!classes || classes.day < recentDay) return
      const key = classes.rows.get(symbol)
      const older = earlier?.rows.get(symbol),
        newer = recent?.rows.get(symbol)
      if (key && older?.key === key && newer?.key === key && older.entity === newer.entity)
        return { key, older, newer }
    },
  }
}

export function withinFundReports(listed: string, quoteDay: string) {
  return listed <= priorDay && quoteDay >= recentDay && quoteDay < '2027-06-01'
}

// Share successful reads only within the same request context. Stop this
// batch on throttling, but keep any independent, successfully checked file.
export async function usRegistry(
  o: WorldOptions,
  exchange: boolean,
  annual: boolean,
): Promise<USRegistry> {
  o.signal?.throwIfAborted()
  const deadline = AbortSignal.timeout(14000)
  const local = { ...o, signal: o.signal ? AbortSignal.any([deadline, o.signal]) : deadline }
  const result: USRegistry = {}
  function stopped(e: unknown) {
    o.signal?.throwIfAborted()
    if (e instanceof ProviderError && e.code === 'throttled') {
      pausedUntil = Math.max(pausedUntil, Date.now() + Math.max(cooldown, e.retryAfterMs ?? 0))
      return true
    }
    return local.signal.aborted
  }
  if (Date.now() < pausedUntil) return result
  if (exchange) {
    try {
      const listing = await issuers(local)
      result.exchange = listing.rows
      result.exchangeDay = listing.day
    } catch (e) {
      if (stopped(e)) return result
    }
  }
  if (annual) {
    try {
      const ids = await funds(local)
      if (ids.day >= recentDay && ids.rows.size) {
        const newer = await current(local)
        if (newer.rows.size)
          result.funds = nameChanges(ids.rows, (await previous(local)).rows, newer.rows)
      }
    } catch (e) {
      stopped(e)
    }
  }
  return result
}
