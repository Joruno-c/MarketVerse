import { matchesInstrument, type WorldBook, type WorldItem } from '@marketverse/shared'
import { dojoDates, type DojoRow } from './dojo'
import { compareNames, referenceVenue } from './referenceListings'
import { conflictingUSFund } from './usExtraIdentity'
import { validIsin, type USFundIdentity, type USCompanyProfile } from './usFinance'
import type { USIssuerNames } from './usIndustry'
import { usGapScan, type GapIdentity } from './usGapRows'
import { isUS } from './usQuotes'
import type { USRegisteredIssuer } from './usRegistry'
import { matchesUSSecurity, usReferenceTicker } from './usSecurities'

type Reason = NonNullable<WorldItem['usGap']>['reason']
type Sources = {
  funds: ReadonlyMap<string, USFundIdentity>
  exchange?: ReadonlyMap<string, USRegisteredIssuer>
  profiles: ReadonlyMap<string, USCompanyProfile>
  issuers: ReadonlyMap<string, USIssuerNames>
}
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const title = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
function issuer(s: string) {
  return title(s)
    .replace(/,? (?:corporation|corp\.?)$/, ' corp')
    .replace(/,? (?:company|co\.?)$/, ' co')
    .replace(/,? (?:incorporated|inc\.?)$/, ' inc')
    .replace(/,? (?:limited|ltd\.?)$/, ' ltd')
}
const other =
  /\b(?:class|series|notes?|units?|trust|fund|rights?|preferred|deposit\w*|adr|ads|warrants?|et[fn]|beneficial|partners?|partnership)\b/i
// Old SPAC and renamed tickers can have an otherwise plausible long
// name paired with another issuer's short name. This can only veto.
function consistentShortName(item: WorldItem, row: GapIdentity) {
  if (!row.shortName || !row.company) return false
  const short = title(row.shortName)
  return [row.company, row.name, item.name, item.name.replace(' - ', ' ')].some(
    (s) => title(s) === short || (s.length > 31 && title(s.slice(0, 31)) === short),
  )
}
function diagnosis(item: WorldItem, row: GapIdentity | DojoRow, sources: Sources): Reason {
  const { company, name } = row
  if (referenceVenue(row) !== item.exchange) return 'conflict'
  const fund = sources.funds.get(item.id)
  const profile = sources.profiles.get(item.id)
  if (
    (item.kind !== 'security' && row.kind !== item.kind) ||
    (item.kind === 'etf' && conflictingUSFund(item, row, fund)) ||
    (item.isin && row.isin && row.isin !== item.isin) ||
    (profile && [item.isin, row.isin].some((code) => code && code !== profile.isin)) ||
    (fund && ((row.isin && row.isin !== fund.isin) || (item.isin && item.isin !== fund.isin)))
  )
    return 'conflict'
  if (!company || /[?�]/.test(item.name + company + name)) return 'master'
  if (
    !('reason' in row) ||
    item.usNonCommon ||
    item.nasdaqStatus ||
    item.note ||
    !consistentShortName(item, row)
  )
    return 'terms'
  if (item.kind === 'security') {
    // A coupon, series, underlying issuer or warrant code on its own
    // is insufficient. Use the same listing and title tests as pricing.
    if (!['认股权证', '组合单位', '认购权'].includes(item.category)) return 'terms'
    return matchesUSSecurity(item, row, fund) ? row.reason : 'terms'
  }
  if (!compareNames(item, company)) return 'terms'
  if (item.kind === 'etf') {
    if (
      !fund ||
      !validIsin(fund.isin) ||
      row.isin !== fund.isin ||
      ![company, name, fund.name].every((t) => title(t) === title(item.name))
    )
      return 'terms'
    return row.reason
  }
  // A plain issuer name cannot establish a share class or an ADR.
  const legal = item.name.replace(/ (?:- )?(?:Common Stock|Common Shares|Ordinary Shares)$/i, '')
  const registered = sources.exchange?.get(item.symbol)
  const jan = sources.issuers.get(item.id)
  if (
    !registered ||
    !Number.isSafeInteger(registered.cik) ||
    registered.cik <= 0 ||
    legal === item.name ||
    item.category !== '股票' ||
    registered.exchange !== item.exchange ||
    (profile && issuer(profile.name) !== issuer(company)) ||
    (jan && jan.company !== registered.name) ||
    (row.shortName && other.test(row.shortName)) ||
    ![legal, company, name, registered.name].every(
      (t) => !other.test(t) && issuer(t) === issuer(company),
    )
  )
    return 'terms'
  return row.reason
}

// Applied once to the final public US book. No date or content inferred
// from another generation, and no value is attached to a quoted entry.
export function explainUSGaps(
  book: WorldBook,
  master: ReadonlyMap<string, DojoRow>,
  now: number,
  sources: Sources,
): WorldBook {
  const scan = usGapScan(master)
  if (!scan || book.partial || book.market !== 'US' || !book.referenceBars || !Number.isFinite(now))
    return book
  const { date, signals } = scan
  const created = Date.parse(book.asOf)
  if (
    !Number.isFinite(created) ||
    created > now ||
    eastern.format(created) < date ||
    date !== dojoDates('US', now)[0]
  )
    return book
  const seen = new Set<string>(),
    duplicates = new Set<string>()
  for (const i of book.items) {
    const key = usReferenceTicker(i) ?? i.symbol
    if (seen.has(key)) duplicates.add(key)
    seen.add(key)
  }
  function reason(i: WorldItem): Reason {
    const code = usReferenceTicker(i)
    if (!code || !/^[A-Z0-9][A-Z0-9.-]{0,20}$/.test(code)) return 'format'
    if (duplicates.has(code)) return 'conflict'
    const state = signals.get(code)
    if (typeof state === 'string') return state
    const row = state ?? master.get(code)
    if (!row || row.date !== date) return 'noRow'
    return row.symbol === code ? diagnosis(i, row, sources) : 'conflict'
  }
  let changed = false
  const items = book.items.map((item): WorldItem => {
    if (
      item.quote ||
      !isUS(item) ||
      item.id !== [item.exchange, item.kind, item.symbol.replaceAll('$', '_'), 'USD'].join(':') ||
      (item.kind !== 'security' &&
        !matchesInstrument({ ...item, kind: item.kind, currency: 'USD' }))
    )
      return item
    changed = true
    return { ...item, usGap: { source: 'AlphaDojo', date, reason: reason(item) } }
  })
  return changed ? { ...book, items } : book
}
