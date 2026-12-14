import { filingListing, type WorldBook, type WorldItem } from '@marketverse/shared'
import { dojoDates, type DojoRow } from './dojo'
import { attachReferenceShares } from './referenceQuote'
import { referenceVenue } from './referenceListings'
import { validIsin, type USCapitalIdentity } from './usFinance'
import type { USRegisteredIssuer } from './usRegistry'
import type { USIssuerNames } from './usIndustry'
import { parseDay } from './usTransport'

type Registry = {
  exchange?: ReadonlyMap<string, USRegisteredIssuer>
  exchangeDay?: string
}

function issuer(value: string) {
  return value
    .toLowerCase()
    .replace(/^the /, '')
    .replace(/,? (?:corporation|corp\.?)$/, ' corp')
    .replace(/,? (?:company|co\.?)$/, ' co')
    .replace(/,? (?:incorporated|inc\.?)$/, ' inc')
}

const excluded =
  /\b(?:class|series|voting|acquisition|spac|trusts?|funds?|et[fn]s?|deposit\w*|ad[rs]s?|notes?|units?|rights?|preferred|warrants?|beneficial|partners?|partnership|reit[s]?|bonds?)\b|信托|存托|优先股|权证|基金/i

// This pass has no price matcher. Call it only *after* a successful public
// quote review, with the very same row. No filing count, issuer-level
// capitalization or recomputed quantity replaces a snapshot observation.
export function usCapitalReview(
  book: WorldBook,
  master: ReadonlyMap<string, DojoRow>,
  profiles: ReadonlyMap<string, USCapitalIdentity>,
  issuers: ReadonlyMap<string, USIssuerNames>,
  registry: Registry,
  now: number,
) {
  const { exchange, exchangeDay } = registry
  if (!exchange || !exchangeDay || !parseDay(exchangeDay, now) || !profiles.size) return
  const days = dojoDates('US', now, 3)
  const latest = days[0]
  if (!latest || now - Date.parse(exchangeDay) > 14 * 86400000) return
  const seen = new Set<number>(),
    ambiguous = new Set<number>()
  for (const i of book.items) {
    if (i.kind !== 'stock') continue
    const registration = exchange.get(i.symbol.replace('.', '-'))
    if (!registration) continue
    if (seen.has(registration.cik)) ambiguous.add(registration.cik)
    seen.add(registration.cik)
  }
  return (item: WorldItem, row: DojoRow): WorldItem => {
    const quote = item.quote
    // Listing history can predate Unix time. Validate a real calendar date
    // against both source dates, independently of the quote timestamp.
    const listed = row.listed
    if (
      !quote ||
      item.referenceShares ||
      item.nasdaqStatus ||
      item.usGap ||
      !filingListing(item, 'public') ||
      quote.id !== item.id ||
      quote.mode !== 'delayed' ||
      quote.source !== 'AlphaDojo · 交易日参考价' ||
      quote.timestamp !== latest + 'T00:00:00.000Z' ||
      quote.marketCap !== undefined ||
      master.get(item.symbol) !== row ||
      row.date !== latest ||
      row.symbol !== item.symbol ||
      row.kind !== 'stock' ||
      row.currency !== 'USD' ||
      referenceVenue(row) !== item.exchange ||
      !listed ||
      listed > exchangeDay ||
      listed > latest ||
      !/^\d{4}-\d{2}-\d{2}$/.test(listed) ||
      !Number.isFinite(Date.parse(listed)) ||
      !new Date(listed).toISOString().startsWith(listed) ||
      !row.shortName ||
      !row.name ||
      row.price !== quote.price ||
      row.volume !== quote.volume ||
      row.amount !== quote.turnover ||
      !row.volume ||
      !Number.isSafeInteger(row.volume) ||
      row.volume <= 0 ||
      !row.amount ||
      !Number.isFinite(row.amount) ||
      row.amount <= 0 ||
      !(row.price > 0 && row.price < 1e9) ||
      Math.abs((row.price * row.volume) / row.amount - 1) > 0.1 ||
      row.priorShares?.some(
        (s, n) =>
          n > 1 ||
          s.date !== days[n + 1] ||
          s.date < listed ||
          !Number.isSafeInteger(s.count) ||
          s.count <= 0,
      )
    )
      return item
    const registered = exchange.get(item.symbol)
    const profile = profiles.get(item.id)
    const jan = issuers.get(item.id)
    const title = /^(.+?)(?: -)? common stock$/i.exec(item.name)
    if (
      !title ||
      !registered ||
      !jan ||
      !profile ||
      !Number.isSafeInteger(registered.cik) ||
      registered.cik <= 0 ||
      ambiguous.has(registered.cik) ||
      registered.exchange !== item.exchange ||
      registered.name !== jan.company ||
      ![item.name, title[1]].includes(jan.listing) ||
      !profile.isin.startsWith('US') ||
      !validIsin(profile.isin) ||
      (item.isin && item.isin !== profile.isin) ||
      (row.isin && row.isin !== profile.isin) ||
      issuer(registered.name) !== issuer(profile.name) ||
      issuer(registered.name) !== issuer(row.company ?? row.name) ||
      [
        item.name,
        item.alias,
        profile.name,
        registered.name,
        row.name,
        row.company,
        row.shortName,
      ].some((s) => s && (excluded.test(s) || /[?�]/.test(s)))
    )
      return item
    return attachReferenceShares(item, row)
  }
}
