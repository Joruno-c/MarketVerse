import { ProviderError } from '@marketverse/market-engine'
import { matchesInstrument, type Instrument } from '@marketverse/shared'
import { readPhoneDirectory } from '@marketverse/market-engine/directory'
import {
  stockQueryCode,
  referenceSymbols,
  sameStockSession,
  expectedStockSession,
  parseAShare,
  type AShareResult,
} from '@marketverse/market-engine/public'
import { phoneListings } from './listings'
import { nativeGet, limitDelay } from './requests'
import { SharedReads } from './sharedReads'

export type DirectoryMarket = 'US' | 'CN' | 'HK'
export type DirectoryHit = Readonly<{ item: Instrument; code: string; words: string }>
export type DirectoryView = Readonly<{
  market: DirectoryMarket
  rows: readonly DirectoryHit[]
  at: number
}>
export type DirectoryReceipt = { at: number; result: AShareResult }
export const receiptValid = (m: DirectoryMarket, packet: DirectoryReceipt, now: number) =>
  fresh(packet.at, now, 60_000) && sameStockSession(m, packet.at, now)
type DirectoryBook = {
  view: DirectoryView
  byId: ReadonlyMap<string, DirectoryHit>
  prices: Map<string, DirectoryReceipt>
}

const bundled = new Set([
  ...Array.from(phoneListings.values(), stockQueryCode),
  ...referenceSymbols.map((s) => 'us' + s),
])
const limits = { US: 6 * 1024 * 1024, HK: 8 * 1024 * 1024, CN: 5 * 1024 * 1024 }
const minimum = { US: 2000, HK: 500, CN: 2500 }
const fresh = (at: number, now: number, ttl = 900_000) => now >= at && now - at < ttl
const offline = () => new ProviderError('offline')
const unsupported = () => new ProviderError('unsupported')
export const directoryWord = (word: string) =>
  word
    .normalize('NFKC')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '')

export function directoryPage(view: DirectoryView, query: string) {
  const word = directoryWord(query)
  if (!word) return view.rows
  const exact: DirectoryHit[] = [],
    starts: DirectoryHit[] = [],
    rest: DirectoryHit[] = []
  const hk = view.market === 'HK' ? /^(?:HK)?(\d{1,5})(?:\.HK)?$/.exec(word) : null
  const compact = hk ? 'HK' + hk[1].padStart(5, '0') : word
  for (const hit of view.rows) {
    const { item } = hit
    if (
      item.symbol === word ||
      hit.code === compact ||
      (view.market === 'CN' && hit.code.slice(2) === word)
    )
      exact.push(hit)
    else if (item.symbol.startsWith(word) || hit.code.startsWith(word)) starts.push(hit)
    else if (hit.words.includes(word)) rest.push(hit)
  }
  return [...exact, ...starts, ...rest]
}
async function readText(response: Response, max: number, signal: AbortSignal) {
  if (response.status !== 200 || response.headers.has('Content-Range') || !response.body)
    throw offline()
  const size = response.headers.get('Content-Length')
  if (size !== null && (!/^\d+$/.test(size) || Number(size) > max)) throw offline()
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true }),
    chunks: string[] = []
  let seen = 0
  try {
    for (;;) {
      signal.throwIfAborted()
      const { done, value } = await reader.read()
      if (done) break
      seen += value.byteLength
      if (seen > max) throw offline()
      chunks.push(decoder.decode(value, { stream: true }))
    }
    if (size !== null && Number(size) !== seen) throw offline()
    chunks.push(decoder.decode())
    return chunks.join('')
  } finally {
    await reader.cancel().catch(() => {})
  }
}

// Keep only additional identities. No user-entered text, holdings or full
// provider files are persisted or sent to any directory publisher.
export class PhoneDirectories {
  private readonly flights = new SharedReads<DirectoryView>()
  private readonly reads = new SharedReads<DirectoryReceipt>()
  private readonly directory = new Map<DirectoryMarket, DirectoryBook>()
  private readonly blocked = new Map<DirectoryMarket, number>()

  constructor(
    private readonly query: (
      market: DirectoryMarket,
      path: string,
      signal: AbortSignal,
      now: number,
      count: number,
    ) => Promise<{ raw: unknown; end: number }>,
  ) {}

  async open(m: DirectoryMarket, signal: AbortSignal) {
    signal.throwIfAborted()
    if (m !== 'US' && m !== 'CN' && m !== 'HK') throw unsupported()
    const now = Date.now()
    const saved = this.directory.get(m)
    if (saved && fresh(saved.view.at, now)) return saved.view
    const wait = (this.blocked.get(m) ?? 0) - now
    if (wait > 0) throw new ProviderError('throttled', wait)
    return this.flights.read(m, signal, async (shared) => {
      const res = await nativeGet('catalog/' + m, shared)
      shared.throwIfAborted()
      if (res.status === 429 || res.headers.has('Retry-After')) {
        const stamp = Date.now()
        const retry = limitDelay(res, stamp)
        this.blocked.set(m, stamp + retry)
        throw new ProviderError('throttled', retry)
      }
      const text = await readText(res, limits[m], shared)
      const data = await readPhoneDirectory(m, text, Date.now(), shared)
      if (data.size < minimum[m]) throw offline()
      const byId = new Map<string, DirectoryHit>()
      let start = performance.now()
      for (const [key, item] of data) {
        if (bundled.has(key) || phoneListings.has(item.id)) continue
        const hit = Object.freeze({
          item: Object.freeze(item),
          code: key.toUpperCase(),
          words: directoryWord(item.name) + ' ' + directoryWord(item.symbol) + ' ' + item.exchange,
        })
        byId.set(item.id, hit)
        if ((byId.size & 127) === 0 && performance.now() - start > 6) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0))
          shared.throwIfAborted()
          start = performance.now()
        }
      }
      shared.throwIfAborted()
      if (!byId.size) throw offline()
      const view = Object.freeze({
        market: m,
        rows: Object.freeze([...byId.values()]),
        at: Date.now(),
      })
      this.directory.set(m, { view, byId, prices: new Map() })
      return view
    })
  }
  async quote(view: DirectoryView, id: string, signal: AbortSignal) {
    signal.throwIfAborted()
    const m = view.market,
      book = this.directory.get(m),
      now = Date.now()
    if (!book || book.view !== view || !fresh(view.at, now)) throw unsupported()
    const item = book.byId.get(id)?.item
    if (!item || item.market !== m || item.id !== id || !matchesInstrument(item))
      throw unsupported()
    const key = stockQueryCode(item)
    if (!key || bundled.has(key)) throw unsupported()
    if (!expectedStockSession(m, now)) throw offline()
    const cached = book.prices.get(id)
    if (cached && receiptValid(m, cached, now)) return cached
    const result = await this.reads.read(view.at + '/' + id, signal, async (shared) => {
      const { raw, end } = await this.query(m, 'counter/' + key, shared, now, 1)
      shared.throwIfAborted()
      if (!sameStockSession(m, now, end) || this.directory.get(m) !== book || !fresh(view.at, end))
        throw offline()
      const value = parseAShare(item, raw, end)
      if (value.quote.id !== id) throw offline()
      if (book.prices.size >= 64) {
        const oldest = book.prices.keys().next().value
        if (oldest) book.prices.delete(oldest)
      }
      const receipt = { at: now, result: value }
      book.prices.set(id, receipt)
      return receipt
    })
    signal.throwIfAborted()
    const stamp = Date.now()
    if (!receiptValid(m, result, stamp) || !fresh(view.at, stamp) || this.directory.get(m) !== book)
      throw offline()
    return result
  }
}
