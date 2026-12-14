import {
  matchesInstrument,
  type WorldItem,
  type WorldBook,
  type RealRow,
} from '@marketverse/shared'
import { dojoDates, type DojoRow } from './dojo'
import { referenceVenue } from './referenceListings'
import { referenceQuote } from './referenceQuote'
import { reviewDigest } from './usBusinessEvidence'
import { conflictingUSFund, extraUSNameMatch } from './usExtraIdentity'
import {
  validIsin,
  type USCompanyProfile,
  type USFundIdentity,
  type USCapitalIdentity,
} from './usFinance'
import { usCapitalReview } from './usCapital'
import type { USIssuerNames } from './usIndustry'
import { priceReviews } from './usPriceEvidence'
import { fundReviews } from './usFundEvidence'
import { reviewedSecurity } from './usSecurityReview'
import { parseDay } from './usTransport'
import {
  withinFundReports,
  type USRegisteredIssuer,
  type USFundSeries,
  type activeReviewRecords,
} from './usRegistry'

type Sources = {
  remaining: ReadonlyMap<string, DojoRow>
  records: Awaited<ReturnType<typeof activeReviewRecords>>
  profiles: ReadonlyMap<string, USCompanyProfile>
  funds: ReadonlyMap<string, USFundIdentity>
  issuers: ReadonlyMap<string, USIssuerNames>
  capital?: {
    master: ReadonlyMap<string, DojoRow>
    profiles: ReadonlyMap<string, USCapitalIdentity>
  }
}
type Evidence =
  | {
      kind: 'stock'
      listedClass: true
      identity: USCapitalIdentity
      company: USRegisteredIssuer
      asOf: string
      jan: USIssuerNames
    }
  | {
      kind: 'stock'
      identity: USCompanyProfile
      company: USRegisteredIssuer
      asOf: string
      jan?: USIssuerNames
    }
  | { kind: 'etf'; identity: USFundIdentity; series: USFundSeries }

const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const active = (date: string) => date >= '2026-12-11' && date < '2027-06-01'
const note = '挂牌全名、发行人和独立证券资料复核'
function evidenceFor(i: WorldItem, s: Sources): Evidence | undefined {
  if (i.kind === 'stock') {
    const identity = s.profiles.get(i.id),
      company = s.records.exchange?.get(i.symbol),
      asOf = s.records.exchangeDay
    if (identity && company && asOf)
      return { kind: 'stock', identity, company, asOf, jan: s.issuers.get(i.id) }
  }
  if (i.kind === 'etf') {
    const identity = s.funds.get(i.id),
      series = s.records.fund(i.symbol)
    if (identity && series) return { kind: 'etf', identity, series }
  }
}
function issuer(s: string) {
  return s
    .toLowerCase()
    .replace(/^the /, '')
    .replace(/,? (?:corporation|corp\.?)$/, ' corp')
    .replace(/,? (?:company|co\.?)$/, ' co')
    .replace(/,? (?:incorporated|inc\.?)$/, ' inc')
    .replace(/ n\.v\.$/, ' nv')
    .replace(/ mfg\. corp$/, ' mfg corp')
}

// The independent review includes a US CUSIP. Its own check digit (the
// penultimate ISIN character) must also work, even with a valid ISIN.
function validUSNumber(isin: string) {
  if (!/^US[A-Z0-9]{8}\d{2}$/.test(isin)) return false
  let sum = 0
  for (let i = 2; i <= 10; i++) {
    const n = Number.parseInt(isin[i], 36) * (i % 2 ? 2 : 1)
    sum += Math.floor(n / 10) + (n % 10)
  }
  return sum % 10 === 0
}

function classIssuer(s: string) {
  return s
    .toLowerCase()
    .replace(/,? (?:incorporated|inc\.?)$/, ' inc')
    .replace(/,? (?:corporation|corp\.?)$/, ' corp')
}

// Veto a second class in the directory even when the SEC lookup skipped it
// or its trading record is missing. This comparison never grants a price.
function classConflicts(book: WorldBook, sources: Sources) {
  const owners = new Map<string, string>()
  const conflicts = new Set<string>()
  function observe(id: string, key?: string) {
    if (!key) return
    const owner = owners.get(key)
    if (owner && owner !== id) {
      conflicts.add(owner)
      conflicts.add(id)
    } else owners.set(key, id)
  }
  for (const item of book.items) {
    observe(item.id, item.isin)
    observe(item.id, sources.capital?.master.get(item.symbol)?.isin)
    if (item.kind !== 'stock') continue
    const stem = item.name.split(/\s+(?:-\s+)?(?:class|series|common|ordinary|voting)\s/i)[0]
    observe(item.id, classIssuer(stem))
    observe(item.id, sources.capital?.profiles.get(item.id)?.isin)
    observe(item.id, sources.records.exchange?.get(item.symbol)?.cik.toString())
  }
  return conflicts
}

// A missing company field is acceptable only for an independently identified
// listed class. Neither a ticker, a truncated name, nor the SEC issuer alone
// establishes which share is trading. Keep the full title, including class.
function listedClass(
  item: WorldItem,
  row: DojoRow,
  latest: string,
  facts: Extract<Evidence, { listedClass: true }>,
) {
  const { identity, company, jan, asOf } = facts
  const name = /^(.+?) (?:- )?Class [AB] Common Stock$/i.exec(item.name)?.[1]
  const registered = parseDay(asOf, Date.parse(latest))
  if (
    !name ||
    !/^.{4,},? (?:inc\.?|incorporated|corp\.?|corporation)$/i.test(name) ||
    /\b(?:class|series|voting|acquisition|spac|trusts?|funds?|et[fn]s?|deposit\w*|ad[rs]s?|notes?|units?|rights?|preferred|warrants?|beneficial|reit[s]?|bonds?)\b|[?�]/i.test(
      name,
    ) ||
    item.category !== '股票' ||
    item.alias ||
    item.usGap ||
    row.company !== undefined ||
    !registered ||
    Date.parse(latest) - registered * 1000 > 14 * 86400000 ||
    !parseDay(row.listed, registered * 1000) ||
    !identity.uniqueEquity ||
    !validUSNumber(identity.isin) ||
    !Number.isSafeInteger(company.cik) ||
    company.cik <= 0 ||
    company.cik >= 1e10 ||
    company.multiple ||
    company.exchange !== item.exchange ||
    jan.company !== company.name ||
    jan.listing !== item.name ||
    row.name.toLowerCase() !== name.toLowerCase() ||
    row.shortName?.toLowerCase() !== name.toLowerCase() ||
    !row.previous ||
    !(row.previous > 0 && row.previous < 1e9) ||
    Math.abs(row.price / row.previous - 1) > 0.2 ||
    (row.change !== undefined &&
      !(Math.abs((row.price / row.previous - 1) * 100 - row.change) <= 0.05)) ||
    !row.volume ||
    !row.amount ||
    Math.abs((row.price * row.volume) / row.amount - 1) > 0.02
  )
    return false
  return (
    classIssuer(name) === classIssuer(identity.name) &&
    classIssuer(name) === classIssuer(company.name)
  )
}

// Quotes must have survived dojoRows and every duplicate, symbol, terms
// and ISIN veto in finishUSReferences. The additional issuer checks below
// cannot repair a missing or failed quote. No business label is price proof.
function verified(item: WorldItem, row: DojoRow, latest: string, facts: Evidence) {
  const { identity } = facts
  if (
    item.market !== 'US' ||
    item.currency !== 'USD' ||
    item.kind !== facts.kind ||
    item.usNonCommon ||
    item.nasdaqStatus ||
    item.ref !== item.symbol ||
    !/^[A-Z]{1,6}$/.test(item.symbol) ||
    !matchesInstrument({ ...item, kind: facts.kind, currency: 'USD' }) ||
    row.symbol !== item.symbol ||
    row.kind !== item.kind ||
    row.currency !== 'USD' ||
    referenceVenue(row) !== item.exchange ||
    row.date !== latest ||
    !active(latest) ||
    !row.listed ||
    row.listed > latest ||
    !row.shortName ||
    !row.name ||
    !(row.price > 0 && row.price < 1e9) ||
    !row.volume ||
    !Number.isSafeInteger(row.volume) ||
    row.volume <= 0 ||
    !row.amount ||
    !Number.isFinite(row.amount) ||
    row.amount <= 0 ||
    Math.abs((row.price * row.volume) / row.amount - 1) > 0.1 ||
    !validIsin(identity.isin) ||
    (item.isin && item.isin !== identity.isin) ||
    (row.isin && row.isin !== identity.isin)
  )
    return false
  if ('listedClass' in facts) return listedClass(item, row, latest, facts)
  if (!row.company) return false
  const fields: unknown[] = [
    item.id,
    item.name,
    item.category,
    item.isin,
    row.exchange,
    row.venue,
    row.name,
    row.company,
    row.shortName,
    row.isin,
    row.listed,
    identity.name,
    identity.isin,
  ]
  if (facts.kind === 'stock') {
    const { company, jan } = facts
    const age = Date.parse(latest) - Date.parse(facts.asOf)
    if (
      company.exchange !== item.exchange ||
      row.listed > facts.asOf ||
      !Number.isSafeInteger(company.cik) ||
      company.cik <= 0 ||
      !Number.isFinite(age) ||
      age > 14 * 86400000 ||
      (jan && jan.company !== company.name) ||
      issuer(company.name) !== issuer(row.company) ||
      issuer(identity.name.replace(/ Common Subordinate Voting Shares$/, '')) !==
        issuer(row.company)
    )
      return false
    fields.push(facts.identity.country, company.cik, company.name, jan?.listing, jan?.company)
  } else {
    const { key, older, newer } = facts.series
    if (
      !withinFundReports(row.listed, latest) ||
      !identity.isin.startsWith('US') ||
      row.isin !== identity.isin ||
      conflictingUSFund(item, row, identity) ||
      key !== older.key ||
      key !== newer.key ||
      older.entity !== newer.entity ||
      [older, newer].some(
        (r) => r.title !== 'ETF Shares' && r.title.toLowerCase() !== r.name.toLowerCase(),
      )
    )
      return false
    fields.push(key, newer.entity, older.name, older.title, newer.name, newer.title)
    const fund = fundReviews.get(item.symbol)
    if (fund) {
      // Check the exact class and strategy on both annual reports against
      // the daily title as well. Never infer a direction from a ticker.
      return (
        item.category === '交易所交易基金' &&
        validUSNumber(identity.isin) &&
        !!row.previous &&
        row.previous > 0 &&
        row.previous < 1e9 &&
        Math.abs((row.price * row.volume) / row.amount - 1) <= 0.02 &&
        (row.change === undefined ||
          Math.abs((row.price / row.previous - 1) * 100 - row.change) <= 0.05) &&
        ![older, newer].some((r) =>
          conflictingUSFund(item, row, { name: r.name, isin: identity.isin }),
        ) &&
        reviewDigest(fields) === fund
      )
    }
  }
  // Exact spelling across all independent fields is mandatory even where
  // the titles represent a documented change or a truncated display name.
  return priceReviews.get(item.symbol) === reviewDigest(fields)
}

// A second listing with the same identifier in either master invalidates
// this additional check, even if that other listing has no quote today.
function overlappingFunds(book: WorldBook, sources: Sources) {
  const owner = new Map<string, string>()
  const duplicate = new Set<string>()
  function observe(id: string, isin?: string) {
    if (!isin) return
    const old = owner.get(isin)
    if (old && old !== id) duplicate.add(isin)
    else owner.set(isin, id)
  }
  for (const [id, info] of sources.funds) observe(id, info.isin)
  for (const i of book.items) {
    if (i.kind !== 'etf') continue
    observe(i.id, i.isin)
    observe(i.id, sources.capital?.master.get(i.symbol)?.isin)
    observe(i.id, sources.remaining.get(i.id)?.isin)
  }
  return duplicate
}

type Proof = { master: DojoRow; evidence: Evidence; signature: string }
const proofs = new WeakMap<RealRow, Proof>()
const checked = new WeakSet<DojoRow>()
export function recheckUSPrice(item: WorldItem, row: DojoRow, latest: string, now?: number) {
  const saved = item.quote && proofs.get(item.quote)
  if (!saved) return item.note === note || checked.has(row) ? false : undefined
  return (
    now !== undefined &&
    Number.isFinite(now) &&
    active(eastern.format(now)) &&
    item.note === note &&
    saved.master === row &&
    saved.signature === JSON.stringify([item, row, saved.evidence]) &&
    verified(item, row, latest, saved.evidence)
  )
}

export function finishUSReviews(book: WorldBook, now: number, sources: Sources): WorldBook {
  const stamp = Date.parse(book.asOf)
  if (
    book.market !== 'US' ||
    book.partial ||
    (!sources.remaining.size && !sources.capital?.profiles.size) ||
    !Number.isFinite(stamp) ||
    !Number.isFinite(now) ||
    stamp > now ||
    now - stamp > 14 * 86400000 ||
    !active(eastern.format(now)) ||
    !active(eastern.format(stamp))
  )
    return book
  const latest = dojoDates('US', now)[0]
  if (!latest || !active(latest) || eastern.format(stamp) < latest) return book
  const today = eastern.format(now)
  let overlapping: Set<string> | undefined
  let conflicts: Set<string> | undefined
  const capital =
    sources.capital &&
    usCapitalReview(
      book,
      sources.capital.master,
      sources.capital.profiles,
      sources.issuers,
      sources.records,
      now,
    )
  let stocks = 0,
    etfs = 0,
    shares = 0,
    securities = 0
  const items = book.items.map((item) => {
    if (item.note || item.referenceShares) return item
    if (item.quote) {
      if (!capital || item.kind !== 'stock') return item
      const row = sources.capital?.master.get(item.symbol)
      if (!row || !extraUSNameMatch(item, row, latest)) return item
      const next = capital(item, row)
      if (next.referenceShares) shares++
      return next
    }
    const row = sources.remaining.get(item.id)
    if (!row) return item
    if (item.kind === 'security') {
      const next = reviewedSecurity(item, row, latest, today, sources.records)
      if (next !== item) securities++
      return next
    }
    let evidence: Evidence | undefined
    if (item.kind === 'stock' && row.company === undefined && !priceReviews.has(item.symbol)) {
      const identity = sources.capital?.profiles.get(item.id)
      const company = sources.records.exchange?.get(item.symbol)
      const asOf = sources.records.exchangeDay
      const jan = sources.issuers.get(item.id)
      if (
        !identity ||
        !company ||
        !asOf ||
        !jan ||
        sources.capital?.master.get(item.symbol) !== row ||
        !parseDay(asOf, now) ||
        now - Date.parse(asOf) > 14 * 86400000
      )
        return item
      conflicts ??= classConflicts(book, sources)
      if (conflicts.has(item.id)) return item
      evidence = { kind: 'stock', listedClass: true, identity, company, asOf, jan }
    } else if (item.kind === 'etf' && fundReviews.has(item.symbol)) {
      overlapping ??= overlappingFunds(book, sources)
      if (!row.isin || overlapping.has(row.isin)) return item
    } else if (!priceReviews.has(item.symbol)) return item
    evidence ??= evidenceFor(item, sources)
    if (!evidence || !verified(item, row, latest, evidence)) return item
    const quote = referenceQuote(item.id, { ...row, marketCap: undefined, totalShares: undefined })
    const priced = { ...item, quote, note }
    // Include any newly checked share data in the immutable history proof.
    const next =
      capital && item.kind === 'stock' && !('listedClass' in evidence)
        ? capital(priced, row)
        : priced
    if (next.referenceShares) shares++
    proofs.set(quote, { master: row, evidence, signature: JSON.stringify([next, row, evidence]) })
    checked.add(row)
    if (item.kind === 'stock') stocks++
    else etfs++
    return next
  })
  if (!stocks && !etfs && !securities && !shares) return book
  return {
    ...book,
    items,
    source: book.source.includes('AlphaDojo') ? book.source : book.source + ' + AlphaDojo',
    notes: [
      ...book.notes,
      ...(stocks || etfs
        ? [
            `按挂牌、发行人和份额资料另核实 ${stocks} 项股票类与 ${etfs} 项 ETF 的 AlphaDojo 交易日参考价（${latest}）。`,
          ]
        : []),
      ...(securities
        ? [
            `按发行人登记和证券条款另核实 ${securities} 项只读证券的 AlphaDojo 交易日参考价（${latest}）。不用于记账。`,
          ]
        : []),
      ...(shares
        ? [
            `按美国发行人、挂牌股类及同日价量另核实 ${shares} 项市值口径参考股本（${latest}），不作为换手率分母。`,
          ]
        : []),
    ],
  }
}
