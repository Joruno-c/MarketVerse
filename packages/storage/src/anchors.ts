import { z } from 'zod'
import { dateOnly, matchesInstrument } from '@marketverse/shared'

const finite = z.number().finite()
const amount = finite.positive()
const date = z.iso.datetime({ offset: true })
const text = z.string().min(1).max(192)
const point = z
  .object({
    time: date,
    price: amount,
    factor: amount,
    cap: amount.nullable(),
    baseHeight: amount.max(16),
    high: amount,
  })
  .strict()
  .refine((p) => p.price * p.factor <= p.high)
export type AnchorPoint = z.infer<typeof point>
const record = z
  .object({
    version: z.literal(1),
    id: text,
    source: text,
    exchange: text,
    currency: z.enum(['USD', 'HKD', 'CNY']),
    market: z.enum(['US', 'HK', 'CN', 'CRYPTO']),
    basis: z.enum(['simulation', 'spot', 'split', 'reviewed']),
    x: finite.int().min(-32).max(32),
    z: finite.int().min(-32).max(32),
    seed: finite.int().min(0).max(4294967295),
    width: amount.min(1).max(2.7),
    scale: z.literal('cap-log-v1'),
    gain: z.union([z.literal(1), z.literal(2)]),
    start: point,
    alternate: point.optional(),
    active: z.enum(['start', 'alternate']),
    last: z
      .object({ time: date, price: amount, factor: amount, change: finite.nullable() })
      .strict(),
    confirmations: z
      .array(z.object({ day: z.iso.date(), ratio: amount, at: date }).strict())
      .max(4096),
  })
  .strict()
  .refine(
    (r) =>
      (r.active === 'start' || !!r.alternate) &&
      Number.isFinite(r.last.price * r.last.factor) &&
      r.last.price * r.last.factor > 0 &&
      new Set(r.confirmations.map((c) => c.day)).size === r.confirmations.length,
  )
export type AnchorRecord = z.infer<typeof record>
export type AnchorScope = Pick<
  AnchorRecord,
  'id' | 'source' | 'exchange' | 'market' | 'currency' | 'basis'
>
type AnchorBook = 'private' | 'atlas'
export const atlasAnchorPrefix = 'marketverse.atlas.1.'
export const atlasPreferenceKey = 'marketverse.atlas.longTerm'
export function anchorKey(scope: AnchorScope, book: AnchorBook = 'private') {
  // A change in a provider's split coverage must not silently start a new
  // Atlas history. The full basis is retained and checked before advancing.
  const equity = scope.basis === 'reviewed' || scope.basis === 'split'
  return (
    (book === 'atlas' ? atlasAnchorPrefix : 'marketverse.growth.1.') +
    JSON.stringify([
      scope.market,
      scope.id,
      scope.exchange,
      scope.currency,
      scope.source,
      book === 'atlas' && equity ? 'equity' : scope.basis,
    ])
  )
}
export interface StoredAnchor {
  record?: AnchorRecord
  raw: string | null
  error?: string
}

const calendars = new Map<AnchorScope['market'], Intl.DateTimeFormat>()
export function anchorTradingDay(scope: Pick<AnchorScope, 'market' | 'source'>, time: string) {
  if (dateOnly(scope.source)) return time.slice(0, 10)
  let fmt = calendars.get(scope.market)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('sv-SE', {
      timeZone: {
        US: 'America/New_York',
        CN: 'Asia/Shanghai',
        HK: 'Asia/Hong_Kong',
        CRYPTO: 'UTC',
      }[scope.market],
    })
    calendars.set(scope.market, fmt)
  }
  return fmt.format(new Date(time))
}

function atlasIdentity(r: AnchorRecord) {
  const [exchange, kind, code, currency] = r.id.split(':')
  if (
    exchange !== r.exchange ||
    !code ||
    currency !== r.currency ||
    (kind !== 'stock' && kind !== 'crypto' && kind !== 'etf')
  )
    return false
  // Kraken is a live map-only venue, outside the ledger's instrument catalog.
  if (r.market === 'CRYPTO' && r.exchange === 'KRAKEN')
    return /^KRAKEN:crypto:[A-Z0-9]{1,24}:USD$/.test(r.id)
  return matchesInstrument({ ...r, kind, symbol: code.replaceAll('_', '$') })
}

// Atlas has no simulated listings or alternate baseline. Ignore a row whose
// identity or timeline cannot be verified, even if it has a familiar prefix.
function validAtlas(r: AnchorRecord) {
  const crypto = r.market === 'CRYPTO'
  const last = Date.parse(r.last.time)
  const start = Date.parse(r.start.time)
  const basis = r.start.price * r.start.factor
  const comparable = r.last.price * r.last.factor
  if (
    !atlasIdentity(r) ||
    (r.basis === 'spot') !== crypto ||
    (r.basis !== 'split' && r.start.factor !== 1) ||
    (crypto && r.last.factor !== 1) ||
    r.basis === 'simulation' ||
    r.active !== 'start' ||
    r.alternate ||
    !r.source.trim() ||
    /[\p{Cc}\p{Cf}]/u.test(r.source) ||
    !(start <= last) ||
    !(basis > 0) ||
    !(comparable <= r.start.high) ||
    !(comparable / basis > 0) ||
    !Number.isFinite(100 * (comparable / basis))
  )
    return false
  if (r.basis !== 'reviewed') return r.confirmations.length === 0
  let previous = start
  let day = anchorTradingDay(r, r.start.time)
  let factor = r.start.factor
  for (const event of r.confirmations) {
    const time = Date.parse(event.at)
    if (
      !(time > previous && time <= last) ||
      event.day <= day ||
      event.day !== anchorTradingDay(r, event.at)
    )
      return false
    previous = time
    day = event.day
    factor *= event.ratio
  }
  return factor === r.last.factor && day === anchorTradingDay(r, r.last.time)
}

function decode(key: string, raw: string, book: AnchorBook) {
  try {
    const result = record.safeParse(JSON.parse(raw))
    if (
      result.success &&
      anchorKey(result.data, book) === key &&
      (book !== 'atlas' || validAtlas(result.data))
    )
      return result.data
  } catch {
    // Do not display unparsed storage contents, including malformed private text.
  }
}

export function readAnchor(
  scope: AnchorScope,
  storage: Pick<Storage, 'getItem'>,
  book: AnchorBook = 'private',
): StoredAnchor {
  try {
    const key = anchorKey(scope, book)
    const raw = storage.getItem(key)
    if (raw === null) return { raw }
    const value = decode(key, raw, book)
    if (value) return { record: value, raw }
  } catch {
    /* Inform the caller, never overwrite a corrupt or newer version. */
  }
  return { raw: null, error: '成长记录不可用，已保留原数据。' }
}
export function writeAnchor(
  value: AnchorRecord,
  prior: StoredAnchor,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  book: AnchorBook = 'private',
): StoredAnchor {
  if (prior.error) return prior
  try {
    const key = anchorKey(value, book)
    if (storage.getItem(key) !== prior.raw)
      return { ...prior, error: '其他页面已调整成长记录，请刷新后再试。' }
    const checked = record.parse(value)
    if (book === 'atlas' && !validAtlas(checked))
      return { ...prior, error: '版图记录未通过校验，未能保存。' }
    const raw = JSON.stringify(checked)
    if (raw !== prior.raw) storage.setItem(key, raw)
    return { record: value, raw }
  } catch {
    return { ...prior, error: '成长记录未能保存，当前调整仅本页可见。' }
  }
}

export type AtlasObservation = { record: AnchorRecord; raw: string }

/** Read only when the user opens the local manager. Do not scan on quote ticks. */
export function atlasObservations(storage: Pick<Storage, 'length' | 'key' | 'getItem'>) {
  const rows: AtlasObservation[] = []
  let invalid = 0
  const length = storage.length
  for (let i = 0; i < length; i++) {
    const key = storage.key(i)
    if (!key?.startsWith(atlasAnchorPrefix)) continue
    const raw = storage.getItem(key)
    if (raw === null) continue
    const value = decode(key, raw, 'atlas')
    if (value) rows.push({ record: value, raw })
    else invalid++
  }
  rows.sort(
    (a, b) =>
      Date.parse(b.record.last.time) - Date.parse(a.record.last.time) ||
      a.record.id.localeCompare(b.record.id) ||
      a.record.source.localeCompare(b.record.source),
  )
  const preference = storage.getItem(atlasPreferenceKey)
  return {
    rows,
    invalid,
    active: preference === '1',
    unknownPreference: preference !== null && preference !== '1',
  }
}

/** Never accept a free-form key. Only remove the exact, reviewed Atlas snapshot. */
export function removeAtlasObservation(
  item: AtlasObservation,
  storage: Pick<Storage, 'getItem' | 'removeItem'>,
) {
  const key = anchorKey(item.record, 'atlas')
  const saved = decode(key, item.raw, 'atlas')
  if (!saved || JSON.stringify(saved) !== JSON.stringify(item.record)) return 'invalid'
  if (storage.getItem(atlasPreferenceKey) !== null) return 'active'
  if (storage.getItem(key) !== item.raw) return 'changed'
  storage.removeItem(key)
  return storage.getItem(key) === null ? 'removed' : 'changed'
}
