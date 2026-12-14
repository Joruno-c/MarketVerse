import { hkRestrictedCounter, hkTemporaryCounter, type WorldItem } from '@marketverse/shared'
import { dojoDates, type HkIndicationRow } from './dojo'
import { HkIssuerIndex, exactHkArchiveIssuer } from './hkIdentity'
import { hkTradeSession } from './hkPriorTrade'
import { record, safeLabel } from './usTransport'
import { validIsin } from './usFinance'

type Raw = Record<string, unknown>
type Session = NonNullable<ReturnType<typeof hkTradeSession>>
type TradeCheck = (r: Raw, price: number, low: number, high: number) => boolean
type Indication = NonNullable<WorldItem['hkIndication']>
type Proof = { at: number; latest: string; site?: string | null; snapshot: string }
const rows = new WeakMap<HkIndicationRow, Proof>()
const receipts = new WeakMap<Indication, { row: HkIndicationRow; stamp: string }>()
const positive = (v: unknown): v is number =>
  typeof v === 'number' && v > 0 && v <= Number.MAX_SAFE_INTEGER
const stamp = (item: WorldItem) =>
  JSON.stringify([
    item.id,
    item.symbol,
    item.ref,
    item.name,
    item.alias,
    item.market,
    item.exchange,
    item.currency,
    item.kind,
    item.category,
    item.isin,
    item.referenceShares,
    item.hkIndication,
  ])

// An invalid date cannot prove the absence of a new publication. Inspect all
// raw HK observations, including funds, unknown tickers and rejected records,
// before using any listing, currency, price or timestamp filter.
function daysOf(
  quotes: readonly unknown[],
  older: readonly unknown[],
  last: Session,
  before: Session,
  current: Session,
) {
  const first = new Map<string, Raw | null>(),
    second = new Map<string, Raw | null>()
  for (const source of [quotes, older]) {
    for (let i = source.length - 1; i >= 0; i--) {
      const r = source[i]
      if (!record(r)) return
      const s = r.symbol
      if (
        !(typeof r.exchange === 'string' && r.exchange.trim().toLowerCase() === 'hk') &&
        !(typeof s === 'string' && /\.HK$/i.test(s.trim()))
      )
        continue
      if (
        r.exchange !== 'hk' ||
        typeof s !== 'string' ||
        !/^(?:\d{4}|[1-9]\d{4})\.HK$/.test(s) ||
        !(r.quote_time instanceof Date) ||
        !Number.isFinite(+r.quote_time) ||
        +r.quote_time <= 0
      )
        return
      const t = +r.quote_time
      // Both the provider's UTC date label and the local Hong Kong date
      // must predate the missing session. Reject future / weekend offsets.
      if (t >= current.start - 8 * 3600000 || t >= last.start + 86400000) return
      if (t < before.start) continue
      const day = t >= last.start ? last : before
      if (t >= day.start + 86400000 || source === older) return
      const map = day === last ? first : second
      map.set(s, map.has(s) ? null : r)
    }
  }
  return { first, second }
}

function checked(r: Raw, session: Session, trade: TradeCheck) {
  const price = r.last_price,
    prior = r.pre_close,
    high = r.high,
    low = r.low,
    open = r.open
  const shares = typeof r.total_shares === 'bigint' ? Number(r.total_shares) : r.total_shares
  const t = Number(r.quote_time)
  if (
    t < session.close ||
    t >= session.midnight ||
    !positive(price) ||
    price >= 1e9 ||
    !positive(prior) ||
    prior >= 1e9 ||
    !positive(open) ||
    !positive(low) ||
    !positive(high) ||
    open < low ||
    open > high ||
    !positive(shares) ||
    !Number.isSafeInteger(shares) ||
    !positive(r.market_cap) ||
    Math.abs((price * shares) / r.market_cap - 1) >= 0.002
  )
    return
  const zero = r.volume === 0 || r.volume === 0n
  if (zero) {
    if (
      r.amount !== 0 ||
      r.avg_price !== 0 ||
      low !== price ||
      high !== price ||
      typeof r.change !== 'number' ||
      !(Math.abs(price - prior - r.change) <= 0.000501) ||
      typeof r.change_percent !== 'number' ||
      r.change_percent <= -100 ||
      r.change_percent > 1e9 ||
      !(Math.abs((price / prior - 1) * 100 - r.change_percent) <= 0.015)
    )
      return
  } else if (!trade(r, price, low, high)) return
  return { price, prior, shares, zero, outside: price < low || price > high }
}

/** A prior trading date is never a fallback quote. Bind only the existing
 * zero-volume / out-of-range evidence, and only in a market-wide gap.
 * Breadth thresholds are conservative data quality gates, not market rules. */
export function prepareHkArchive(
  profiles: unknown[],
  quotes: unknown[],
  older: readonly unknown[],
  sessions: string[],
  now: number,
  trade: TradeCheck,
) {
  if (sessions.length < 3) return
  const [current, last, before] = sessions.map(hkTradeSession)
  if (!current || !last || !before || now < current.close) return
  const days = daysOf(quotes, older, last, before, current)
  if (!days || days.first.size < 1000 || days.second.size < 1000) return
  const index = new HkIssuerIndex()
  const active = new Map<string, Raw | null>()
  for (const p of profiles) {
    if (
      !record(p) ||
      typeof p.ticker !== 'string' ||
      !(p.market === 'hk' || /\.HK$/i.test(p.ticker.trim()))
    )
      continue
    index.add(p.ticker, p.long_name, p.short_name, p.zh_short_name, p.website, p.isin)
    const key = p.ticker
    if (active.has(key)) {
      active.set(key, null)
      continue
    }
    active.set(key, p)
  }
  const approved = new Map<string, string | null | undefined>()
  let witnesses = 0
  for (const [symbol, r] of days.first) {
    const p = active.get(symbol),
      previous = days.second.get(symbol)
    if (
      !p ||
      !r ||
      !previous ||
      !/^\d{4}\.HK$/.test(symbol) ||
      hkTemporaryCounter(symbol) ||
      p.market !== 'hk' ||
      p.symbol !== 'ALL_HK' ||
      p.full_exchange_name !== 'HKSE' ||
      p.currency !== 'HKD' ||
      p.quote_type !== 'EQUITY' ||
      p.is_delisted !== false ||
      p.delisted_at !== null ||
      typeof p.first_traded_date !== 'string' ||
      !/^(?:19|20)\d\d-\d\d-\d\dT00:00:00\+00:00$/.test(p.first_traded_date) ||
      p.first_traded_date.slice(0, 10) > before.date ||
      !Number.isFinite(Date.parse(p.first_traded_date)) ||
      new Date(p.first_traded_date).toISOString().slice(0, 10) !==
        p.first_traded_date.slice(0, 10) ||
      (p.isin !== null && (typeof p.isin !== 'string' || !validIsin(p.isin))) ||
      !safeLabel(p.long_name, 230) ||
      !safeLabel(p.short_name, 140) ||
      !safeLabel(p.zh_short_name, 90) ||
      p.zh_short_name !== r.name ||
      r.name !== previous.name ||
      typeof r.name !== 'string' ||
      !/[\u3400-\u9fff]/.test(r.name) ||
      /旧|舊|供股|权证|[- ](?:[A-Z]*R|U)$/i.test(r.name)
    )
      continue
    const a = checked(r, last, trade),
      b = checked(previous, before, trade)
    if (!a || !b || b.outside || a.shares !== b.shares || Math.abs(a.prior - b.price) > 1e-9)
      continue
    const entry = index.unique('0' + symbol.slice(0, 4), p.isin ?? undefined)
    if (!entry?.uniqueName || !entry.uniqueShort || !entry.local || p.website === undefined)
      continue
    if (!a.zero && !a.outside) {
      if (!b.zero) witnesses++
      continue
    }
    approved.set(symbol, entry.site)
  }
  if (witnesses < 256 || !approved.size) return
  return (row: HkIndicationRow) => {
    if (!approved.has(row.symbol) || row.date !== last.date || row.kind !== 'stock') return false
    row.archive = true
    rows.set(row, {
      at: now,
      latest: current.date,
      site: approved.get(row.symbol),
      snapshot: JSON.stringify(row),
    })
    return true
  }
}

export function bindArchivedHkIndication(
  item: WorldItem,
  original: WorldItem | undefined,
  row: HkIndicationRow,
  latest: string,
) {
  const proof = rows.get(row)
  if (
    !proof ||
    proof.latest !== latest ||
    proof.snapshot !== JSON.stringify(row) ||
    !original ||
    !item.hkIndication?.archive ||
    !row.company ||
    !exactHkArchiveIssuer(original, row.company, proof.site) ||
    original.id !== item.id ||
    original.isin !== item.isin ||
    original.name !== item.name ||
    original.symbol !== item.symbol ||
    original.ref !== item.ref ||
    original.kind !== 'stock' ||
    original.currency !== 'HKD' ||
    original.market !== 'HK' ||
    original.exchange !== 'HKEX' ||
    original.category !== '股票' ||
    item.id !== 'HKEX:stock:' + row.symbol + ':HKD' ||
    item.ref !== '0' + row.symbol.slice(0, 4) ||
    item.kind !== 'stock' ||
    item.category !== '股票' ||
    item.alias !== row.name ||
    item.quote ||
    item.referenceShares?.date !== row.date ||
    item.referenceShares.count !== row.totalShares ||
    item.referenceShares.source !== 'AlphaDojo' ||
    hkRestrictedCounter(item)
  )
    return false
  receipts.set(item.hkIndication, { row, stamp: stamp(item) })
  return true
}

// The calendar must still have the exact master batch, matching terms and
// the same two completed trading days. Serialization loses the receipt.
export function verifiedArchivedHkIndication(item: WorldItem, row: HkIndicationRow, now: number) {
  const indication = item.hkIndication,
    receipt = indication && receipts.get(indication),
    proof = rows.get(row)
  if (
    !receipt ||
    !proof ||
    receipt.row !== row ||
    !indication?.archive ||
    !row.archive ||
    item.quote ||
    hkRestrictedCounter(item) ||
    now < proof.at ||
    !Number.isFinite(now) ||
    receipt.stamp !== stamp(item) ||
    proof.snapshot !== JSON.stringify(row)
  )
    return false
  const [latest, last] = dojoDates('HK', now)
  return latest === proof.latest && last === row.date
}
