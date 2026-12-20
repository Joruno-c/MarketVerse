import { ProviderError } from '../../provider'
import { record, worldJson } from './usTransport'
import type { WorldOptions } from './types'

// OpenFIGI v3 public mapping permits 10 identifiers per request and 25
// requests per minute. The input is the complete public market gap scan,
// never a security requested by a client, user file, account or watchlist.
const endpoint = 'https://api.openfigi.com/v3/mapping'
const limit = 50
export type Counter = {
  isin: string
  ticker: string
  issuer: string
  ids?: readonly [string, string, string]
}
type Result = { checked: number; verified: Set<string>; incomplete: boolean }
type Cache = { key: string; time: number; ttl: number; result: Promise<Result> }
const cache = new WeakMap<typeof fetch, Cache>()

// Require the full legal name in the provider's spelling. For fixed-width
// labels, compare the entire 28-character field, including the -H suffix.
// A shorter arbitrary prefix is never accepted.
export function figiIssuerLabel(company: string, hShare: boolean) {
  if (!/^[A-Za-z0-9 ()&.,'-]{4,160}$/.test(company)) return
  const label = company
    .toUpperCase()
    .replace(/[.,()]/g, ' ')
    .replace(/\bCOMPANY\b/g, 'CO')
    .replace(/\bLIMITED\b/g, 'LTD')
    .replace(/\s+/g, ' ')
    .trim()
  if (
    label.length < 8 ||
    !/[A-Z]/.test(label) ||
    /\b(?:ETF|ETN|REIT|ADR|GDR|WARRANTS?|RIGHTS?|FUND|TRUST|DEPOSITARY|UNITS?|CLASS|SERIES|PREFERRED|RMB|USD)\b/.test(
      label,
    )
  )
    return
  const clipped = label.slice(0, hShare ? 26 : 28).trimEnd()
  return clipped + (hShare ? '-H' : '')
}

function identifier(value: unknown): value is string {
  if (typeof value !== 'string' || !/^BBG[0-9BCDFGHJKLMNPQRSTVWXYZ]{8}\d$/.test(value)) return false
  let sum = 0
  for (let i = 0; i < 11; i++) {
    const number = parseInt(value[i], 36) * (i % 2 ? 2 : 1)
    sum += Math.floor(number / 10) + (number % 10)
  }
  return (sum + Number(value[11])) % 10 === 0
}

function match(raw: unknown, counter: Counter) {
  if (
    !record(raw) ||
    raw.warning !== undefined ||
    raw.error !== undefined ||
    !Array.isArray(raw.data) ||
    raw.data.length !== 1
  )
    return
  const row: unknown = raw.data[0]
  if (
    !record(row) ||
    row.name !== counter.issuer ||
    row.ticker !== counter.ticker ||
    row.securityDescription !== counter.ticker ||
    row.exchCode !== 'HK' ||
    row.marketSector !== 'Equity' ||
    row.securityType !== 'Common Stock' ||
    row.securityType2 !== 'Common Stock' ||
    ['delisted', 'suspended', 'halted', 'stale'].some(
      (key) => row[key] !== undefined && row[key] !== false,
    ) ||
    (row.active !== undefined && row.active !== true) ||
    (row.currency !== undefined && row.currency !== 'HKD') ||
    (row.micCode !== undefined && row.micCode !== 'XHKG') ||
    (row.isin !== undefined && row.isin !== counter.isin) ||
    !identifier(row.figi) ||
    !identifier(row.compositeFIGI) ||
    !identifier(row.shareClassFIGI) ||
    (counter.ids &&
      (counter.ids[0] !== row.figi ||
        counter.ids[1] !== row.compositeFIGI ||
        counter.ids[2] !== row.shareClassFIGI))
  )
    return
  const ids = new Set([row.figi, row.compositeFIGI, row.shareClassFIGI])
  if (ids.size === 3) return ids
}

async function read(o: WorldOptions, counters: Counter[]): Promise<Result> {
  const valid = new Map<string, Set<string>>()
  const occurrences = new Map<string, number>()
  let checked = 0
  for (let start = 0; start < counters.length; start += 10) {
    o.signal?.throwIfAborted()
    const chunk = counters.slice(start, start + 10)
    const body = JSON.stringify(
      chunk.map(({ isin }) => ({
        idType: 'ID_ISIN',
        idValue: isin,
        micCode: 'XHKG',
        currency: 'HKD',
        marketSecDes: 'Equity',
      })),
    )
    const request: typeof fetch = (url, init) => o.request(url, { ...init, method: 'POST', body })
    const timeout = AbortSignal.timeout(9500)
    const signal = o.signal ? AbortSignal.any([o.signal, timeout]) : timeout
    try {
      const raw = await worldJson({ request, now: o.now, signal }, new URL(endpoint), {
        pace: 2500,
        maxBytes: 64 * 1024,
        headers: { 'content-type': 'application/json' },
        pauseOnForbidden: true,
        retryFloorMs: 15 * 60000,
      })
      if (!Array.isArray(raw) || raw.length !== chunk.length) break
      checked += chunk.length
      for (const [n, counter] of chunk.entries()) {
        const ids = match(raw[n], counter)
        if (!ids) continue
        valid.set(counter.isin, ids)
        for (const id of ids) occurrences.set(id, (occurrences.get(id) ?? 0) + 1)
      }
    } catch {
      o.signal?.throwIfAborted()
      break
    }
  }
  const verified = new Set<string>()
  for (const [isin, ids] of valid)
    if ([...ids].every((id) => occurrences.get(id) === 1)) verified.add(isin)
  return { verified, checked, incomplete: checked < counters.length }
}

export async function verifyHkCounters(counters: Counter[], day: string, o: WorldOptions) {
  o.signal?.throwIfAborted()
  if (
    o.eastmoney ||
    o.hkLocal ||
    o.hkex ||
    o.tushareHKWorld ||
    o.hkEodBulk ||
    o.marketHistory ||
    o.parquetSample
  )
    throw new ProviderError('unsupported')
  const batch = counters.slice(0, limit)
  const key = JSON.stringify([day, batch])
  let entry = cache.get(o.request)
  if (!entry || entry.key !== key || o.now < entry.time || o.now - entry.time >= entry.ttl) {
    const next: Cache = { key, time: o.now, ttl: 6 * 3600000, result: read(o, batch) }
    next.result = next.result
      .then((value) => {
        if (value.incomplete) next.ttl = 15 * 60000
        return value
      })
      .catch((e: unknown) => {
        if (cache.get(o.request) === next) cache.delete(o.request)
        throw e
      })
    entry = next
    cache.set(o.request, next)
  }
  const result = await entry.result
  o.signal?.throwIfAborted()
  return {
    ...result,
    verified: new Set(result.verified),
    incomplete: result.incomplete || counters.length > limit,
  }
}
