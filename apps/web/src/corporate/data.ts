import { useEffect } from 'react'
import { phoneBuild } from '../phone/runtime'
import type { CorporateData, DividendNotice, Quote } from '@marketverse/shared'
import { create } from 'zustand'
import { z } from 'zod'

const sources = new Set([
  'emweb.eastmoney.com',
  'smarterdividends.com',
  'quote.eastmoney.com',
  'data.eastmoney.com',
  'fundf10.eastmoney.com',
  'gu.qq.com',
  'www.etnet.com.hk',
  'eodhd.com',
  'data.sec.gov',
  'api.quotelinks.com',
  'www.szse.cn',
])
const source = z.union([
  z.object({
    local: z.literal(true),
    href: z.literal(''),
    provider: z
      .string()
      .regex(/^本机 · [A-Za-z0-9\p{Script=Han}][A-Za-z0-9\p{Script=Han} ·()（）_-]{0,29}$/u),
    asOf: z.iso.date().optional(),
  }),
  z.object({
    local: z.undefined().optional(),
    provider: z.string().min(1).max(40),
    asOf: z.iso.date().optional(),
    href: z.url().refine((s) => {
      try {
        const u = new URL(s)
        return (
          u.protocol === 'https:' &&
          !u.port &&
          !u.username &&
          !u.password &&
          sources.has(u.hostname)
        )
      } catch {
        return false
      }
    }),
  }),
])
const date = z.iso.date()
const payload = z.object({
  id: z.string(),
  symbol: z.string(),
  exchange: z.string(),
  market: z.enum(['US', 'HK', 'CN']),
  kind: z.enum(['stock', 'etf']),
  currency: z.enum(['USD', 'HKD', 'CNY']),
  checkedAt: z.iso.datetime(),
  localFile: z.enum(['matched', 'unmatched', 'invalid', 'disabled']).optional(),
  capital: z
    .object({
      source,
      date,
      asOf: z.enum(['quote', 'filing', 'updated', 'report', 'daily']),
      precision: z.int().min(2).optional(),
      unit: z.enum(['股', '份']),
      total: z.int().positive(),
      float: z.int().positive().optional(),
      activity: z
        .object({
          timestamp: z.iso.datetime(),
          volume: z.int().min(0),
          scale: z.literal([1, 100]),
          denominator: z.enum(['total', 'float']),
          percentage: z.number().nonnegative().optional(),
        })
        .optional(),
    })
    .optional(),
  dividendSource: source.optional(),
  dividendPreview: z.object({ exDate: date, payDate: date.optional() }).strict().optional(),
  dividends: z
    .array(
      z.object({
        exDate: date,
        announced: date.optional(),
        recordDate: date.optional(),
        payDate: date.optional(),
        currency: z.enum(['USD', 'HKD', 'CNY']).optional(),
        perUnit: z
          .string()
          .regex(/^\d{1,10}(\.\d{1,13})?$/)
          .refine((s) => Number(s) > 0),
        alternate: z.boolean().optional(),
        adr: z.boolean().optional(),
      }),
    )
    .max(20),
  notes: z.array(z.string().max(200)).max(8),
})
type Identity = Pick<CorporateData, 'id' | 'kind' | 'symbol' | 'market' | 'currency' | 'exchange'>
export type Offer = DividendNotice & {
  asset: string
  entry: string
  region: CorporateData['market']
}
export type Disclosures = Omit<CorporateData, 'dividends'> & { dividends: Offer[] }

// The existing ledger validates UUIDs and rejects duplicate transaction IDs.
// A revised amount, changed payment day or alternate vendor cannot bypass that check.
export async function receiptId(id: string, exDate: string) {
  const seed = JSON.stringify(['MarketVerse/credit/1', id, exDate])
  const bytes = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed)),
  ).slice(0, 16)
  bytes[6] = (bytes[6] & 15) | 128
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-')
}

export async function normalizeDisclosures(q: Identity, raw: unknown): Promise<Disclosures> {
  const data = payload.parse(raw)
  const providerDate = data.dividendSource?.asOf
  const isCalendar = data.dividendSource?.provider === 'SmarterDividends'
  if (
    data.id !== q.id ||
    data.kind !== q.kind ||
    data.symbol !== q.symbol ||
    data.market !== q.market ||
    data.currency !== q.currency ||
    data.exchange !== q.exchange ||
    (data.capital && data.capital.unit !== (q.kind === 'etf' ? '份' : '股')) ||
    ((data.capital?.source.local || data.dividendSource?.local) && data.localFile !== 'matched') ||
    (data.capital && (data.capital.asOf === 'daily') !== Boolean(data.capital.source.local)) ||
    (data.dividends.length && !data.dividendSource) ||
    (data.dividendPreview &&
      (!isCalendar ||
        !providerDate ||
        data.dividendPreview.exDate <= providerDate ||
        (data.dividendPreview.payDate &&
          data.dividendPreview.payDate < data.dividendPreview.exDate))) ||
    (isCalendar &&
      (data.market !== 'US' ||
        !providerDate ||
        providerDate > data.checkedAt.slice(0, 10) ||
        data.dividends.some((n) => n.exDate > providerDate || !n.payDate))) ||
    new Set(data.dividends.map((n) => n.exDate)).size !== data.dividends.length ||
    data.dividends.some(
      (n) =>
        (n.payDate && (n.payDate < n.exDate || (n.recordDate && n.payDate < n.recordDate))) ||
        (n.announced && (n.announced > n.exDate || (n.recordDate && n.announced > n.recordDate))),
    )
  )
    throw new Error('无效公告')
  const dividends = await Promise.all(
    data.dividends.map(async (n) => ({
      ...n,
      asset: q.id,
      region: q.market,
      entry: await receiptId(q.id, n.exDate),
    })),
  )
  return { ...data, dividends }
}

const formatters = {
  US: 'America/New_York',
  HK: 'Asia/Hong_Kong',
  CN: 'Asia/Shanghai',
  CRYPTO: 'UTC',
}
export function upcomingPreview(data: Disclosures, at = new Date()) {
  if (!data.dividendPreview) return
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: formatters[data.market] }).format(at)
  if (data.dividendPreview.exDate > date) return data.dividendPreview
}
export function creditPossible(n: Offer, at = new Date()) {
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: formatters[n.region] }).format(at)
  return (n.payDate ?? n.exDate) <= date && (!n.recordDate || n.recordDate <= date)
}

type Mode = 'local' | 'east' | 'public'
type RecordState = { data?: Disclosures; until: number; mode: Mode; error?: boolean }
const cache = create<Map<string, RecordState>>(() => new Map())
const pending = new Map<string, { controller: AbortController; mode: Mode }>()
export const isFileQuote = (source?: string) => source?.startsWith('本机文件 · ') === true
export const disclosureKey = (id: string, local: boolean) => (local ? 'file/' : 'public/') + id
function set(id: string, state: RecordState) {
  const next = new Map(cache.getState())
  const key = disclosureKey(id, state.mode === 'local')
  next.delete(key)
  if (next.size >= 200) next.delete(next.keys().next().value!)
  cache.setState(next.set(key, state), true)
}
function update(q: Identity, mode: Mode, force = false) {
  const state = cache.getState().get(disclosureKey(q.id, mode === 'local'))
  const previous = pending.get(q.id)
  if (previous?.mode === mode) return
  previous?.controller.abort()
  if (!force && state && state.mode === mode && Date.now() < state.until) return
  const controller = new AbortController()
  pending.set(q.id, { controller, mode })
  if (force && state?.data?.localFile) set(q.id, { until: 0, mode })
  const url =
    '/api/corporate/' +
    q.market +
    '/' +
    encodeURIComponent(q.id) +
    (mode === 'local' ? '?local=1' : mode === 'east' ? '?east=1' : '')
  void fetch(url, {
    headers: { 'x-marketverse': '1' },
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(22000)]),
  })
    .then(async (response) => {
      if (!response.ok) throw new Error()
      return normalizeDisclosures(q, await response.json())
    })
    .then((data) => {
      if (!controller.signal.aborted) set(q.id, { data, until: Date.now() + 300000, mode })
    })
    .catch(() => {
      if (!controller.signal.aborted) set(q.id, { error: true, until: Date.now() + 60000, mode })
    })
    .finally(() => {
      if (pending.get(q.id)?.controller === controller) pending.delete(q.id)
    })
}

export function usePublished(id?: string, source?: string) {
  return cache((s) => (id ? s.get(disclosureKey(id, isFileQuote(source)))?.data : undefined))
}

/** No request is issued from the private city, portfolio editor, or replay. */
export function usePublicSelection(q: Quote, market: boolean, east: boolean, local = false) {
  const mode: Mode = local || isFileQuote(q.source) ? 'local' : east ? 'east' : 'public'
  const record = cache((s) => s.get(disclosureKey(q.id, mode === 'local')))
  const { id, kind, symbol, currency, exchange } = q
  const region = q.market
  const active = !phoneBuild && market && q.mode !== 'demo' && (kind === 'stock' || kind === 'etf')
  useEffect(() => {
    if (!active) return
    const load = () => {
      if (!document.hidden) update({ id, kind, symbol, currency, exchange, market: region }, mode)
    }
    const initial = setTimeout(() => {
      if (!document.hidden)
        update(
          { id, kind, symbol, currency, exchange, market: region },
          mode,
          Boolean(cache.getState().get(disclosureKey(id, mode === 'local'))?.data?.localFile),
        )
    }, 360)
    const interval = setInterval(load, 60000)
    document.addEventListener('visibilitychange', load)
    return () => {
      clearTimeout(initial)
      clearInterval(interval)
      document.removeEventListener('visibilitychange', load)
    }
  }, [active, id, kind, symbol, currency, exchange, region, mode])
  return market && record?.mode !== mode ? undefined : record
}

export function retryPublic(q: Quote, east: boolean, local = false) {
  if (phoneBuild) return
  if (q.mode !== 'demo' && (q.kind === 'stock' || q.kind === 'etf'))
    update(
      { ...q, kind: q.kind },
      local || isFileQuote(q.source) ? 'local' : east ? 'east' : 'public',
      true,
    )
}
