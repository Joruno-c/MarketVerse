import type { WorldBook, WorldItem } from '@marketverse/shared'
import type { USIssuerNames } from './usIndustry'
import type { USRegisteredIssuer } from './usRegistry'
import { isUS } from './usQuotes'
import { usReferenceTicker } from './usSecurities'
import { sicName } from './usSicNames'
import { parseDay, safeLabel } from './usTransport'

type Registry = {
  exchange?: ReadonlyMap<string, USRegisteredIssuer>
  exchangeDay?: string
}

function legal(name: string) {
  return name
    .toLowerCase()
    .replace(/,? (?:corporation|corp\.?)$/, ' corp')
    .replace(/,? (?:company|co\.?)$/, ' co')
    .replace(/,? (?:incorporated|inc\.?)$/, ' inc')
    .replace(/,? (?:limited|ltd\.?)$/, ' ltd')
}
function listed(item: WorldItem, issuer: USRegisteredIssuer) {
  return (
    isUS(item) &&
    !item.nasdaqStatus &&
    !item.usNonCommon &&
    !item.isin &&
    !item.usBusiness &&
    safeLabel(item.name, 400) === item.name &&
    !/[?�]/.test(item.name) &&
    item.exchange === issuer.exchange &&
    issuer.multiple === true &&
    Number.isSafeInteger(issuer.cik) &&
    issuer.cik > 0 &&
    issuer.cik < 1e10 &&
    item.id === [item.exchange, item.kind, item.symbol.replaceAll('$', '_'), 'USD'].join(':')
  )
}
function companyName(item: WorldItem) {
  return /^(.+?)(?: -)? (?:Class [A-Z] )?(?:common stock|common shares?|ordinary shares?)$/i.exec(
    item.name,
  )?.[1]
}

// An SEC registrant may have several securities or even different obligors.
// Require the complete issuer in the title and a separate security description.
// In particular a subsidiary name following a parent name is not a coupon.
function terms(item: WorldItem, company: string) {
  if (!item.name.toLowerCase().startsWith(company.toLowerCase() + ' ')) return false
  const term = item.name.slice(company.length + 1).replace(/^- /, '')
  switch (item.category) {
    case '认股权证':
      return /^(?:redeemable )?warrants?\.?$/i.test(term)
    case '组合单位':
      return /^(?:(?:corporate|tangible equity) )?units?\.?$/i.test(term)
    case '认购权':
      return /^(?:share )?rights?\.?$/i.test(term)
    case '债务证券':
      return /^\d{1,2}(?:\.\d+)?% .*\b(?:bonds?|debentures?|notes?)\b/i.test(term)
    case '优先股及存托份额':
      return (
        /^(?:\d{1,2}(?:\.\d+)?% |series [A-Z0-9]+\b|deposit[ao]ry shares?\b|(?:perpetual )?preferred\b|fixed[- ]rate\b)/i.test(
          term,
        ) && /\b(?:preferred|preference|pfd)\b/i.test(term)
      )
    default:
      return false
  }
}

/** Enrich only after the price passes. This has no authority to establish a
 * security's price, terms, capitalization, entitlement or ledger eligibility. */
export function issuerIndustries(
  book: WorldBook,
  names: ReadonlyMap<string, USIssuerNames>,
  records: Registry,
  now: number,
): WorldBook {
  const { exchange, exchangeDay } = records
  const at = Date.parse(book.asOf)
  const age = 14 * 86400000
  if (
    book.market !== 'US' ||
    book.partial ||
    !book.referenceBars ||
    !/^Nasdaq Trader(?: \+ |$)/.test(book.source) ||
    !exchange ||
    !exchangeDay ||
    !names.size ||
    !Number.isFinite(now) ||
    !Number.isFinite(at) ||
    at > now ||
    now - at > age ||
    !parseDay(exchangeDay, at) ||
    now - Date.parse(exchangeDay) > age
  )
    return book

  const parents = new Map<number, WorldItem>()
  const ambiguous = new Set<number>()
  const seen = new Set<string>(),
    duplicates = new Set<string>()
  const companies = new Set<string>(),
    sharedNames = new Set<string>()
  for (const item of book.items) {
    const code = usReferenceTicker(item) ?? item.symbol
    if (seen.has(code)) duplicates.add(code)
    seen.add(code)
    if (item.kind !== 'stock') continue
    const name = companyName(item)
    if (name) {
      const key = legal(name)
      if (companies.has(key)) sharedNames.add(key)
      companies.add(key)
    }
    const issuer = exchange.get(code)
    if (!issuer) continue
    if (parents.has(issuer.cik)) ambiguous.add(issuer.cik)
    else parents.set(issuer.cik, item)
  }
  let count = 0
  const items = book.items.map((item): WorldItem => {
    if (
      item.kind !== 'security' ||
      item.sector !== '其他证券' ||
      item.industry ||
      item.referenceShares ||
      item.usGap ||
      (item.note && !item.quote)
    )
      return item
    const code = usReferenceTicker(item)
    if (!code || duplicates.has(code)) return item
    const issuer = exchange.get(code)
    if (!issuer || ambiguous.has(issuer.cik) || !listed(item, issuer)) return item
    const stock = parents.get(issuer.cik)
    if (
      !stock ||
      stock.category !== '股票' ||
      stock.note ||
      stock.usGap ||
      !stock.industry ||
      !listed(stock, issuer) ||
      duplicates.has(stock.symbol) ||
      !/^[A-Z]{1,6}$/.test(stock.symbol)
    )
      return item
    const registered = exchange.get(stock.symbol),
      jan = names.get(stock.id)
    const company = companyName(stock)
    if (
      !registered ||
      registered.cik !== issuer.cik ||
      registered.exchange !== issuer.exchange ||
      registered.name !== issuer.name ||
      !jan ||
      jan.company !== issuer.name ||
      !company ||
      company.length < 4 ||
      sharedNames.has(legal(company)) ||
      ![stock.name, company].includes(jan.listing) ||
      legal(company) !== legal(issuer.name) ||
      !terms(item, company)
    )
      return item
    // Some acquisition vehicles already carry a prospective target's SIC.
    // Do not treat a deal announcement as a completed change of business.
    if (
      /\b(?:acquisitions?|merger|spac|blank check)\b/i.test(company) &&
      stock.industry !== 'Blank Checks · SIC 6770'
    )
      return item
    const detail = sicName(stock.industry)
    if (!detail) return item
    count++
    return {
      ...item,
      industry: stock.industry,
      usBusiness: {
        source: 'profiles',
        asOf: exchangeDay,
        detail: '发行人行业 · ' + detail,
        cik: issuer.cik,
        href: 'https://www.sec.gov/edgar/browse/?CIK=' + String(issuer.cik).padStart(10, '0'),
      },
    }
  })
  if (!count) return book
  return {
    ...book,
    items,
    notes: [
      ...book.notes,
      '按 SEC 发行人登记、挂牌全称及 SIC 行业描述，补充 ' +
        count +
        ' 项只读证券的发行人行业。行业仅描述发行人，不代表证券条款或投资标的。',
    ],
  }
}
