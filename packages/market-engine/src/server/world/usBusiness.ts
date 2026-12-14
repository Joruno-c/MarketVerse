import type { WorldBook, WorldItem } from '@marketverse/shared'
import { dojoDates, type DojoRow } from './dojo'
import { referenceVenue } from './referenceListings'
import {
  officialRegistrants,
  reviewDigest,
  reviewedBusiness,
  reviewDay,
  reviewedTrust,
  type Review,
} from './usBusinessEvidence'
import type { USCompanyProfile } from './usFinance'
import type { USIssuerNames } from './usIndustry'
import type { USRegisteredIssuer } from './usRegistry'
import { closedFunds } from './usClosedFunds'

type Sources = {
  data: ReadonlyMap<string, DojoRow>
  profiles: ReadonlyMap<string, USCompanyProfile>
  issuers: ReadonlyMap<string, USIssuerNames>
  registry?: ReadonlyMap<string, USRegisteredIssuer>
}

const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const fundReviewDay = '2026-12-14'
function reviewedAt(time: number) {
  if (!Number.isFinite(time)) return false
  const day = eastern.format(time)
  return day >= reviewDay && day < '2027-06-01'
}

// No sector is inferred from the ticker. Compare the original listing and
// *all* relevant evidence with the precise set reviewed for each decision.
// No provider records are bundled or replayed as quote input.
function confirmed(item: WorldItem, review: Review, latest: string | undefined, sources?: Sources) {
  const { symbol, id, name, category, sector, industry } = item
  const trust = reviewedTrust(symbol, id, name)
  if (
    item.kind !== 'stock' ||
    item.market !== 'US' ||
    item.currency !== 'USD' ||
    item.ref !== symbol ||
    item.id !== [item.exchange, 'stock', symbol, 'USD'].join(':') ||
    item.usNonCommon !== (trust ? 'trust' : undefined) ||
    item.note ||
    item.usBusiness
  )
    return false
  const fields: unknown[] = [id, name, category, sector, industry, item.nasdaqStatus?.code]
  const registered = sources?.registry?.get(symbol)
  if (review.basis === 'issuer' || review.basis === 'registry') {
    // Independent primary evidence also applies outside public quote mode.
    // If SEC provided a record, require the same reviewed CIK, full name
    // and exact venue label (including its broader NYSE tag for GLU/NXB).
    if (sources?.registry) {
      const actual =
        registered && reviewDigest([registered.cik, registered.name, registered.exchange])
      if (actual !== officialRegistrants.get(symbol)) return false
    }
  } else {
    if (
      !sources ||
      !registered ||
      registered.exchange !== item.exchange ||
      registered.cik !== review.cik
    )
      return false
    fields.push(registered.name, registered.cik)
    const profile = sources.profiles.get(id)
    const master = sources.data.get(symbol)
    // The legacy FinanceDatabase name for LSPD is not used as evidence.
    // Its current company name must match the SEC and the active master.
    if (symbol !== 'LSPD') {
      if (!profile || [item.isin, master?.isin].some((code) => code && code !== profile.isin))
        return false
      fields.push(profile.name, profile.sector, profile.industry, profile.country, profile.isin)
    } else if (
      !master ||
      master.company !== registered.name ||
      (master.isin && item.isin && master.isin !== item.isin)
    )
      return false
    if (master) {
      if (
        master.symbol !== symbol ||
        master.currency !== 'USD' ||
        master.kind !== 'stock' ||
        referenceVenue(master) !== item.exchange ||
        master.date !== latest ||
        !master.company ||
        (master.listed && master.listed > master.date)
      )
        return false
      fields.push(master.company, master.sector, master.industry)
    }
    if (review.basis === 'correction') {
      const jan = sources.issuers.get(id)
      if (
        !jan ||
        jan.company !== registered.name ||
        !master ||
        !profile ||
        !item.quote ||
        item.quote.id !== id ||
        item.quote.source !== 'AlphaDojo · 交易日参考价' ||
        item.quote.price !== master.price ||
        item.quote.timestamp !== master.date + 'T00:00:00.000Z'
      )
        return false
      fields.push(jan.listing, jan.company)
    }
  }
  return reviewDigest(fields) === review.digest
}

// Run after all pricing, with the same active snapshot. Never change quote,
// ISIN, shares, history proof or an existing SIC description.
export function classifyUS(book: WorldBook, now: number, sources?: Sources): WorldBook {
  if (book.market !== 'US') return book
  const timestamp = Date.parse(book.asOf)
  const enabled =
    !book.partial &&
    reviewedAt(now) &&
    reviewedAt(timestamp) &&
    timestamp <= now + 60000 &&
    now - timestamp <= 14 * 86400000
  const latest = enabled && sources ? dojoDates('US', now)[0] : undefined
  const funds =
    enabled && eastern.format(now) >= fundReviewDay && eastern.format(timestamp) >= fundReviewDay
  const seen = new Set<string>(),
    repeated = new Set<string>()
  if (enabled)
    for (const i of book.items) {
      if (!reviewedBusiness.has(i.symbol) && !closedFunds.has(i.symbol)) continue
      if (seen.has(i.symbol)) repeated.add(i.symbol)
      seen.add(i.symbol)
    }
  let extra = 0,
    corrected = 0,
    closed = 0,
    special = 0
  const items = book.items.map((item) => {
    // Do this after the generic fund price matchers. The word "Bond" or
    // "Preferred" can describe the portfolio, not the security being sold.
    const fund = funds && !repeated.has(item.symbol) && closedFunds.get(item.symbol)
    const registration = fund && sources?.registry?.get(item.symbol)
    if (
      fund &&
      registration &&
      item.market === 'US' &&
      item.kind === 'security' &&
      item.currency === 'USD' &&
      item.ref === item.symbol &&
      item.id === [item.exchange, 'security', item.symbol, 'USD'].join(':') &&
      !item.note &&
      !item.usBusiness &&
      !item.industry &&
      !item.nasdaqStatus &&
      !item.referenceShares &&
      !item.usNonCommon &&
      !item.isin &&
      reviewDigest([
        item.id,
        item.name,
        item.category,
        registration.cik,
        registration.name,
        registration.exchange,
      ]) === fund.digest
    ) {
      closed++
      const { cik } = registration
      return {
        ...item,
        category: '基金或信托证券',
        industry: fund.detail,
        usBusiness: {
          source: 'registry',
          asOf: fundReviewDay,
          detail: fund.detail,
          cik,
          href: 'https://www.sec.gov/edgar/browse/?CIK=' + String(cik).padStart(10, '0'),
        },
      } satisfies WorldItem
    }
    const review = enabled && !repeated.has(item.symbol) && reviewedBusiness.get(item.symbol)
    if (review && confirmed(item, review, latest, sources)) {
      const { sector, detail, href, cik, basis } = review
      const source = basis === 'correction' ? (href ? 'issuer' : 'profiles') : basis
      if (basis === 'correction') corrected++
      else extra++
      return {
        ...item,
        ...(item.symbol === 'GEO' && { category: '股票' }),
        sector,
        industry: item.industry ?? detail,
        usBusiness: { source, asOf: reviewDay, detail, ...(href && { href }), ...(cik && { cik }) },
      } satisfies WorldItem
    }
    if (item.usNonCommon && item.sector === '未分类') {
      special++
      return { ...item, sector: '其他证券' }
    }
    return item
  })
  if (!extra && !corrected && !special && !closed) return book
  const notes = [...book.notes]
  if (closed) notes.push(`核实 ${closed} 项封闭式基金份额，保留原挂牌编号，仅供查阅。`)
  if (extra || corrected)
    notes.push(
      '按 ' +
        reviewDay +
        ' 复核的发行人及名册资料补充 ' +
        extra +
        ' 项业务分类，另校正 ' +
        corrected +
        ' 项行业分组，保留原始 SIC 描述。',
    )
  if (special) notes.push('另有 ' + special + ' 项非普通证券仅按证券类型归组。')
  return { ...book, items, notes }
}
