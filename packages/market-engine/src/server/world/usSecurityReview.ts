import type { WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import { referenceVenue } from './referenceListings'
import { referenceQuote } from './referenceQuote'
import { reviewDigest } from './usBusinessEvidence'
import { isUS } from './usQuotes'
import type { activeReviewRecords } from './usRegistry'
import { usReferenceTicker } from './usSecurities'
import { securityReviews } from './usSecurityEvidence'
import { preferredReviews } from './usPreferredEvidence'
import { closedFundPrices } from './usClosedFunds'

// Terms can change before a stated maturity. Re-examine the filings before
// the next calendar year, especially for units with a settlement date.
const expires = '2027-01-01'

// Additional veto for independently reviewed preferred issues and fund shares.
// Never match a new instrument by normalizing its name. The exact original
// issuer, titles, venue, CIK and listing date remain bound by the digest.
function issuer(value: string) {
  return value
    .toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/^the /, '')
    .replace(/\bcorporation\b/g, 'corp')
    .replace(/\bincorporated\b/g, 'inc')
    .replace(/\blimited\b/g, 'ltd')
    .replace(/\s+/g, ' ')
    .trim()
}
function corroborated(item: WorldItem, row: DojoRow, registryName: string, fund: boolean) {
  if (
    item.category !== (fund ? '基金或信托证券' : '优先股及存托份额') ||
    !row.company ||
    !row.shortName ||
    !row.volume ||
    !row.amount ||
    !row.previous ||
    !(row.previous > 0 && row.previous < 1e9) ||
    Math.abs((row.price * row.volume) / row.amount - 1) > 0.05 ||
    (row.change !== undefined &&
      !(Math.abs((row.price / row.previous - 1) * 100 - row.change) <= 0.05))
  )
    return false
  if (fund) {
    const name = (s: string) => issuer(s).replaceAll('&', 'and')
    return name(row.company) === name(registryName)
  }
  const legal = issuer(row.company)
  const short = row.shortName.toLowerCase()
  return (
    legal.length >= 4 &&
    issuer(registryName.replace(/ \/(DE|IN|MD)\/$/i, '')) === legal &&
    issuer(item.name).startsWith(legal + ' ') &&
    [item.name, row.name, row.company].some((name) => name.toLowerCase().startsWith(short))
  )
}

// Called only with unique, valid quote rows left by finishUSReferences.
// These instruments are reported as "stock" by the pricing source. Never
// promote them to equity, use their equity capitalisation, or enable charts.
export function reviewedSecurity(
  item: WorldItem,
  row: DojoRow,
  latest: string,
  today: string,
  records: Awaited<ReturnType<typeof activeReviewRecords>>,
): WorldItem {
  const preferred = preferredReviews.get(item.symbol)
  const fund = closedFundPrices.get(item.symbol)
  const digest = fund ?? preferred ?? securityReviews.get(item.symbol)
  if (!digest || today >= expires || latest >= expires || latest < '2026-12-11') return item
  const ticker = usReferenceTicker(item)
  const company = ticker && records.exchange?.get(ticker)
  const date = records.exchangeDay
  if (
    !company ||
    !date ||
    date >= expires ||
    !(Math.abs(Date.parse(latest) - Date.parse(date)) <= 14 * 86400000) ||
    !Number.isSafeInteger(company.cik) ||
    company.cik <= 0 ||
    !isUS(item) ||
    item.kind !== 'security' ||
    item.quote ||
    item.note ||
    item.nasdaqStatus ||
    item.usNonCommon ||
    item.referenceShares ||
    item.isin ||
    item.id !== [item.exchange, 'security', item.symbol.replaceAll('$', '_'), 'USD'].join(':') ||
    row.symbol !== ticker ||
    row.kind !== 'stock' ||
    row.currency !== 'USD' ||
    row.isin ||
    row.date !== latest ||
    !row.listed ||
    row.listed > latest ||
    row.listed > date ||
    !row.name ||
    !row.company ||
    !row.shortName ||
    company.exchange !== item.exchange ||
    referenceVenue(row) !== item.exchange ||
    !(row.price > 0 && row.price < 1e9) ||
    !row.volume ||
    !Number.isSafeInteger(row.volume) ||
    row.volume <= 0 ||
    !row.amount ||
    !Number.isFinite(row.amount) ||
    row.amount <= 0 ||
    Math.abs((row.price * row.volume) / row.amount - 1) > 0.1 ||
    (fund !== undefined &&
      (item.usBusiness?.source !== 'registry' ||
        item.usBusiness.cik !== company.cik ||
        item.usBusiness.detail !== item.industry)) ||
    ((preferred !== undefined || fund !== undefined) &&
      (date > today || !corroborated(item, row, company.name, fund !== undefined))) ||
    digest !==
      reviewDigest([
        item.id,
        item.name,
        item.category,
        row.symbol,
        row.exchange,
        row.venue,
        row.name,
        row.company,
        row.shortName,
        row.listed,
        company.cik,
        company.name,
      ])
  )
    return item
  return {
    ...item,
    quote: referenceQuote(item.id, { ...row, marketCap: undefined, totalShares: undefined }),
    note: '发行人登记、挂牌与证券条款复核，仅供查阅',
  }
}
