import { hkTradeSession } from './hkPriorTrade'
import { record } from './usTransport'

type Raw = Record<string, unknown>
type Listing = {
  market: string
  currency: string
  kind: string
  company?: string
  hkName?: string
  listed?: string
}
type TradeCheck = (r: Raw, price: number, low: number, high: number) => boolean
const minute = 60_000
const positive = (x: unknown): x is number =>
  typeof x === 'number' && x > 0 && x <= Number.MAX_SAFE_INTEGER

// AlphaDojo has published a complete HK session *before* the UTC instant
// suggested by its timestamps. Only recognise the local clock pattern in
// a whole, completed full-day batch. Never turn a label into a trade time.
// See docs/WORLD_ASIA.md for the independent daily-bar comparison.
export function hkDateLabels(
  quotes: readonly unknown[],
  master: ReadonlyMap<string, Listing>,
  date: string | undefined,
  now: number,
  trade: TradeCheck,
): ReadonlySet<Raw> | undefined {
  if (!date || !Number.isFinite(now)) return
  const day = hkTradeSession(date)
  if (!day || day.close !== day.start + 490 * minute || now < day.close || now >= day.midnight)
    return
  const seen = new Set<string>()
  const companies = new Set<string>()
  const accepted = new Set<Raw>()
  let morning = 0,
    afternoon = 0,
    auction = 0
  for (const r of quotes) {
    if (!record(r)) return
    const symbol = r.symbol
    if (
      !(typeof r.exchange === 'string' && r.exchange.trim().toLowerCase() === 'hk') &&
      !(typeof symbol === 'string' && /\.HK$/i.test(symbol.trim()))
    )
      continue
    if (
      r.exchange !== 'hk' ||
      typeof symbol !== 'string' ||
      !/^(?:\d{4}|[1-9]\d{4})\.HK$/.test(symbol) ||
      !(r.quote_time instanceof Date) ||
      !Number.isFinite(+r.quote_time) ||
      +r.quote_time <= 0
    )
      return
    const t = +r.quote_time - day.start
    if (t < 0) continue
    // Any future date, mixed UTC clock, repeated code or a post-auction
    // timestamp prevents the entire supplementary interpretation.
    if (
      t < 540 * minute ||
      t >= 970 * minute ||
      (t > 720 * minute && t < 780 * minute) ||
      seen.has(symbol)
    )
      return
    seen.add(symbol)
    const p = master.get(symbol)
    const price = r.last_price,
      low = r.low,
      high = r.high
    if (
      !p ||
      p.market !== 'HK' ||
      p.currency !== 'HKD' ||
      !p.listed ||
      p.listed > date ||
      !p.company ||
      !p.hkName ||
      p.hkName !== r.name ||
      t < 560 * minute ||
      (t > 562 * minute && t < 570 * minute) ||
      (t > 960 * minute && t < 968 * minute) ||
      !positive(price) ||
      price >= 1e9 ||
      !positive(low) ||
      !positive(high) ||
      !positive(r.open) ||
      r.open < low ||
      r.open > high ||
      price < low ||
      price > high ||
      !trade(r, price, low, high)
    )
      continue
    accepted.add(r)
    // Only distinct HKD equity issuers with coherent capital and trades
    // can attest to the clock. The thresholds are data quality guards.
    const shares = typeof r.total_shares === 'bigint' ? Number(r.total_shares) : r.total_shares
    if (
      p.kind !== 'stock' ||
      companies.has(p.company) ||
      !positive(shares) ||
      !Number.isSafeInteger(shares) ||
      !positive(r.market_cap) ||
      Math.abs((price * shares) / r.market_cap - 1) >= 0.002
    )
      continue
    companies.add(p.company)
    if (t <= 720 * minute) morning++
    else if (t <= 960 * minute) afternoon++
    else auction++
  }
  if (companies.size >= 1000 && morning >= 16 && afternoon >= 128 && auction >= 256) return accepted
}
