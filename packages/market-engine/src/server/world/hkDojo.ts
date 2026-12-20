import {
  hkTemporaryCounter,
  hkRestrictedCounter,
  hkRestrictedId,
  type WorldItem,
} from '@marketverse/shared'
import type { DojoRow, Snapshot } from './dojo'
import { attachReferenceShares, referenceQuote } from './referenceQuote'
import {
  renamedHkQuote,
  disclosedHkQuote,
  requiresHkDisclosure,
  supplementalHkStock,
} from './hkIdentity'
import { dailyHkQuote, hkFundPrice, hkFundUnitNote, supplementalHkFund } from './hkFundIdentity'
import { reviewedEtf } from './hkReviewedEtf'
import { hkPriorTrade } from './hkPriorTrade'
import { bindHkEvidenceListing } from './hkDailyEvidence'
import { bindArchivedHkIndication } from './hkArchive'
import { sameListedName, validIsin } from './usFinance'
import { financeIndustry, financeSectors } from './usFinanceTaxonomy'
import { sameCompany } from './asiaIndustry'
import type { cniReport } from './asiaIndustry'
type Classification = Awaited<ReturnType<typeof cniReport>>

const sectors = new Map([
  ...financeSectors,
  ['Healthcare', '医疗健康'],
  ['Technology', '信息技术'],
  ['Basic Materials', '原材料'],
  ['Financial Services', '金融'],
  ['Consumer Cyclical', '可选消费'],
  ['Consumer Defensive', '必选消费'],
] as [string, string][])
const industries = new Map([
  ['Consumer Electronics', '消费电子'],
  ['Semiconductors', '半导体'],
  ['Computer Hardware', '计算机硬件'],
  ['Semiconductor Equipment & Materials', '半导体设备与材料'],
  ['Electronic Components', '电子元件'],
  ['Software - Infrastructure', '基础软件'],
  ['Leisure', '休闲服务'],
  ['Drug Manufacturers - General', '综合制药'],
  ['Diagnostics & Research', '诊断与研究'],
  ['Integrated Freight & Logistics', '综合货运与物流'],
  ['Insurance Brokers', '保险经纪'],
  ['Rental & Leasing Services', '租赁服务'],
  ['Financial Conglomerates', '综合金融'],
  ['Specialty Industrial Machinery', '专用工业机械'],
  ['Household & Personal Products', '家居与个人用品'],
  ['Education & Training Services', '教育与培训服务'],
  ['Advertising Agencies', '广告代理'],
  ['Packaged Foods', '包装食品'],
])

const commonWords = new Set(
  (
    'the and ltd limited holdings holding group company corporation corp inc china hong kong ' +
    'international investment investments securities asset management technology technologies financial industry industrial'
  ).split(' '),
)
function namesOf(name: string) {
  return new Set(
    name
      .toLowerCase()
      .match(/[a-z]{3,}/g)
      ?.filter((word) => !commonWords.has(word)),
  )
}

const exact = (s: string) => s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ')

// Remove an explicit *trading* currency after ETF only. A hedged currency,
// bond denomination, leverage sign or distribution class belongs to the name.
function fundName(value: string, currency: string) {
  const name = exact(value)
  const marker = /(?<=\betf)(?:[- ](hkd|cny|usd)| \((hkd|cny|usd)\))$/.exec(name)
  if (!marker) return name
  if ((marker[1] ?? marker[2]).toUpperCase() === currency) return name.slice(0, marker.index)
}

// One table may add a legal umbrella name before the full product name.
// Never strip prefixes on both sides, or compare only part of a fund title.
function fundTitle(long: string, short: string) {
  if (short.length < 12 || !/\b(?:etf|leveraged product|inverse product)$/.test(short)) return false
  const [issuer, product, more] = long.split(/ - */)
  if (more !== undefined || product !== short) return false
  if (
    !/ (?:trust|series(?: [iv]{1,3})?|ofc|open-ended fund company|asset management(?: limited)?)$/.test(
      issuer,
    )
  )
    return false
  if (issuer.startsWith(short.split(' ')[0] + ' ')) return true
  // A manager may identify itself by its initials in the full product title.
  const manager = /^(.+?)(?: hong kong)? asset management$/.exec(issuer)
  if (!manager) return false
  const initials = manager[1]
    .split(' ')
    .map((word) => word[0])
    .join('')
  return initials.length >= 4 && short.split(' ').includes(initials)
}

function sameFund(item: WorldItem, row: DojoRow) {
  // A changed label or newly added identifier must not bypass the
  // counter-specific checks for individually reviewed funds.
  if (reviewedEtf(item.symbol)) return false
  if (item.category !== 'ETF' || !item.isin || !validIsin(item.isin) || !row.company) return false
  const listing = fundName(item.name, item.currency)
  const source = fundName(row.company, row.currency)
  if (!listing || !source) return false
  if (listing === source || fundTitle(source, listing) || fundTitle(listing, source)) return true
  // Allow an explicit "Index" immediately before ETF for these benchmark
  // names. A different basket, currency, hedge or multiplier must still fail.
  if (
    /^ishares (?:core )?(?:csi 300|nasdaq 100|msci taiwan) etf$/.test(listing) &&
    fundTitle(source, listing.replace(/ etf$/, ' index etf'))
  )
    return true
  if (
    listing.startsWith('global x ') &&
    !listing.endsWith(' etf') &&
    fundTitle(source, listing + ' etf')
  )
    return true
  // Only expand a short Hang Seng index name with independent confirmation
  // from the exact Chinese name. Do not remove its counter suffix.
  return (
    !!item.alias &&
    item.alias === row.name &&
    /[\u3400-\u9fff]/.test(item.alias) &&
    /\bhs\b/.test(listing) &&
    fundTitle(source, listing.replace(/\bhs\b/, 'hang seng') + ' index etf')
  )
}

function recent(code: string, row: DojoRow, report?: Classification) {
  if (!report) return
  const age = Date.parse(row.date) - Date.parse(report.date + '-01')
  if (age >= 0 && age <= 366 * 86400000) return report.tags.get(code)
}

/** An exchange code alone is not an issuer identifier. Cross-check the two
 * independent master tables before attaching a price, alias or industry. */
function matches(item: WorldItem, code: string, row: DojoRow, report?: Classification) {
  if (
    hkRestrictedCounter(item) ||
    requiresHkDisclosure(item) ||
    item.market !== 'HK' ||
    item.exchange !== 'HKEX' ||
    item.ref !== code ||
    item.quote ||
    !/^\d{5}$/.test(code) ||
    code === '00000' ||
    item.id !== ['HKEX', item.kind, item.symbol, item.currency].join(':') ||
    !/^(?:\d{4}|[1-9]\d{4})\.HK$/.test(item.symbol) ||
    row.symbol !== item.symbol ||
    row.symbol.slice(0, -3).padStart(5, '0') !== code ||
    item.currency !== row.currency ||
    row.exchange !== 'hk' ||
    row.venue !== 'HKSE' ||
    (item.isin && row.isin && item.isin !== row.isin) ||
    (/-[WS]*R$/i.test(row.name) && row.currency !== 'CNY') ||
    (/-U$/i.test(row.name) && row.currency !== 'USD')
  )
    return false
  if (item.kind === 'security' && item.category === 'REIT') {
    // AlphaDojo uses ETF for these trusts. Preserve the read-only directory
    // instrument and require both the English legal name and a local record.
    const local = recent(code, row, report)
    return !!(
      item.isin &&
      validIsin(item.isin) &&
      row.sector === 'Real Estate' &&
      row.industry?.startsWith('REIT - ') &&
      row.company &&
      /\breal estate investment trust$/i.test(item.name) &&
      exact(item.name) === exact(row.company) &&
      local?.name === row.name &&
      local.sector === '房地产' &&
      /[\u3400-\u9fff]/.test(local.name)
    )
  }
  if (item.kind !== row.kind) return false
  if (item.kind === 'etf') return sameFund(item, row)
  if (item.isin && row.isin) return validIsin(item.isin)
  if (item.alias && sameCompany(item.alias, row.name)) return true
  const norm = (s: string) => s.replace(/\s*-H$/i, '').replace(/\bH Shares?$/i, '')
  if (row.company && sameListedName(norm(item.name), norm(row.company))) return true
  // Expand unambiguous spelling differences only for an otherwise complete
  // legal name and a listing with a valid check digit.
  if (row.company && item.isin && validIsin(item.isin)) {
    const longName = (s: string) =>
      norm(s)
        .normalize('NFD')
        .replace(/(?<=[A-Za-z])[\u0300-\u036f]+/g, '')
        .replace(/\bint['’]l\b/gi, 'International')
        .replace(/\bgrp\b/gi, 'Group')
        .replace(/\btech\b/gi, 'Technology')
    if (item.name.length >= 15 && sameListedName(longName(item.name), longName(row.company)))
      return true
  }
  // English name changes need an independent, recent Hong Kong listing match.
  // Never substitute a mainland listing identifier or match an English prefix.
  if (!report || !item.isin || item.kind !== 'stock' || !row.company) return false
  const local = recent(code, row, report)
  if (!local || !/[\u3400-\u9fff]/.test(local.name) || !sameCompany(local.name, row.name))
    return false
  const source = namesOf(row.company)
  return [...namesOf(item.name)].some((word) => source.has(word))
}

function classify(item: WorldItem, row: DojoRow) {
  if (item.kind !== 'stock' || !row.sector || !row.industry || item.industry) return false
  const sector = sectors.get(row.sector)
  const detail = financeIndustry(row.industry) ?? industries.get(row.industry)
  if (!sector || !detail || (item.sector !== '待分类' && item.sector !== sector)) return false
  item.sector = sector
  item.industry = detail
  return true
}

type Supplement = {
  reserved: ReadonlySet<string>
  latest: string
  equities?: ReadonlyMap<string, WorldItem>
  fundCodes?: ReadonlySet<string>
  funds?: ReadonlyMap<string, WorldItem>
  equityCodes?: ReadonlySet<string>
}

// Only a current HKD equity, independently named by the Hong Kong portion
// of the CNI report, may fill a gap in two successfully loaded directories.
// A used code is reserved even if its source row failed a listing check.
function addStocks(
  items: Map<string, WorldItem>,
  data: ReadonlyMap<string, DojoRow>,
  report: Classification,
  { reserved, latest }: Supplement,
) {
  const seen = new Set<string>(),
    ambiguous = new Set<string>()
  for (const [code, local] of report.tags) {
    if (!/^\d{5}$/.test(code)) continue
    if (seen.has(local.name)) ambiguous.add(local.name)
    seen.add(local.name)
  }
  const known = new Set([...items.values()].map((i) => exact(i.name)))
  const issuers = new Set<string>()
  for (const row of data.values()) {
    if (row.exchange !== 'hk' || row.currency !== 'HKD' || !row.company) continue
    const issuer = exact(row.company)
    if (issuers.has(issuer)) known.add(issuer)
    issuers.add(issuer)
  }
  let count = 0
  for (const [code, local] of report.tags) {
    if (
      !/^0\d{4}$/.test(code) ||
      code === '00000' ||
      hkTemporaryCounter(code + '.HK') ||
      items.has(code) ||
      reserved.has(code) ||
      ambiguous.has(local.name)
    )
      continue
    const symbol = code.slice(1) + '.HK'
    if (hkRestrictedId('HKEX:stock:' + symbol + ':HKD')) continue
    const row = data.get(symbol)
    if (
      !row ||
      row.symbol !== symbol ||
      row.kind !== 'stock' ||
      row.currency !== 'HKD' ||
      row.venue !== 'HKSE' ||
      row.exchange !== 'hk' ||
      row.date !== latest ||
      !recent(code, row, report) ||
      row.isin || // no second independent ISIN for an omitted directory entry
      row.name !== local.name ||
      !/[\u3400-\u9fff]{2}/.test(row.name) ||
      /旧|股权|供股|认购|权证|房托|信托|-([A-Z]*R|U)$/i.test(row.name) ||
      !row.company ||
      !/\b(limited|ltd|inc|corporation|corp)\.?$/i.test(row.company) ||
      /\b(?:reit|etf|rights|rts)\b/i.test(row.company) ||
      known.has(exact(row.company)) ||
      !row.sector ||
      sectors.get(row.sector) !== local.sector ||
      !row.volume ||
      !row.amount ||
      !row.marketCap ||
      !row.totalShares
    )
      continue
    const item: WorldItem = {
      id: 'HKEX:stock:' + symbol + ':HKD',
      ref: code,
      symbol,
      name: row.company,
      alias: local.name,
      exchange: 'HKEX',
      market: 'HK',
      currency: 'HKD',
      kind: 'stock',
      category: '股票',
      sector: local.sector,
      industry: local.industry,
      note: '由国证香港分类与 AlphaDojo 补充，未列入公开主目录。',
    }
    known.add(exact(row.company))
    items.set(code, item)
    count++
  }
  return count
}

export function applyHkDojo(
  items: Map<string, WorldItem>,
  data: Snapshot,
  report?: Classification,
  supplement?: Supplement,
) {
  const dates = new Set<string>()
  const added = report && supplement ? addStocks(items, data, report, supplement) : 0
  let priced = 0,
    daily = 0,
    renamed = 0,
    classified = 0,
    trusts = 0,
    supplemental = 0,
    disclosed = 0,
    supplementalFunds = 0,
    funds = 0
  for (const [code, item] of items) {
    if (hkTemporaryCounter(item.symbol) || item.industryFromIssuer) continue
    const row = data.get(item.symbol)
    if (!row) continue
    let next: WorldItem
    if (
      item.kind === 'security' &&
      (item.category === '每日杠杆产品' || item.category === '每日反向产品')
    ) {
      const original = supplement?.funds?.get(code)
      if (
        !original ||
        !supplement?.equityCodes ||
        supplement.equityCodes.has(code) ||
        !supplement.fundCodes?.has(code) ||
        data.hkIndications?.has(item.symbol) ||
        item.ref !== code
      )
        continue
      const product = dailyHkQuote(item, original, row, supplement.latest)
      if (!product) continue
      next = product
      daily++
    } else if (hkRestrictedCounter(item)) continue
    else if (matches(item, code, row, report)) {
      next =
        item.kind !== 'stock'
          ? { ...item, quote: hkFundPrice(item.id, row), note: (item.note ?? '') + hkFundUnitNote }
          : { ...attachReferenceShares(item, row), quote: referenceQuote(item.id, row) }
    } else if (item.kind === 'etf') {
      const original = supplement?.funds?.get(code)
      if (
        !original ||
        !supplement?.equityCodes ||
        supplement.equityCodes.has(code) ||
        !supplement.fundCodes?.has(code) ||
        data.hkIndications?.has(item.symbol) ||
        item.ref !== code
      )
        continue
      const extra = supplementalHkFund(item, original, row, supplement.latest)
      if (!extra) continue
      next = extra
      supplementalFunds++
    } else {
      const original = supplement?.equities?.get(code)
      if (
        !original ||
        !supplement?.fundCodes ||
        supplement.fundCodes.has(code) ||
        data.hkIndications?.has(item.symbol) ||
        item.ref !== code
      )
        continue
      const extra = supplementalHkStock(item, original, row, supplement.latest)
      if (!extra) continue
      next = extra
      if (disclosedHkQuote(extra.quote)) disclosed++
      else if (renamedHkQuote(extra.quote)) renamed++
      else supplemental++
    }
    if (next.referenceShares && item.currency !== 'HKD' && !next.note)
      next.note = '参考股本用于核对本柜台市值。同一发行人的多个柜台可能共用股数，请勿相加。'
    if (!next.alias && row.name !== item.name && row.name.length <= 90) next.alias = row.name
    if (
      next.quote &&
      !disclosedHkQuote(next.quote) &&
      !renamedHkQuote(next.quote) &&
      classify(next, row)
    )
      classified++
    dates.add(row.date)
    if (item.kind === 'security' && item.category === 'REIT') trusts++
    if (item.kind === 'etf') funds++
    items.set(code, next)
    priced++
  }
  let noVolume = 0,
    archivedStocks = 0,
    outsideRange = 0
  // Only after the public price source succeeds. A fallback feed must not
  // inherit an indication from a discarded market response.
  if (priced && data.hkIndications?.size) {
    for (const [code, item] of items) {
      if (
        item.quote ||
        item.industryFromIssuer ||
        item.kind === 'security' ||
        hkTemporaryCounter(item.symbol) ||
        data.has(item.symbol)
      )
        continue
      const row = data.hkIndications.get(item.symbol)
      if (
        !row ||
        row.currency !== 'HKD' ||
        (supplement && !row.archive && row.date !== supplement.latest) ||
        !matches(item, code, row, report)
      )
        continue
      const next = attachReferenceShares(item, row)
      if (item.kind === 'stock' && !next.referenceShares) continue
      if (!row.archive && classify(next, row)) classified++
      const { basis, date, price } = row
      const alias =
        item.alias || (row.name !== item.name && row.name.length <= 90 ? row.name : undefined)
      const priorTrade = hkPriorTrade(item, row)
      const display: WorldItem = {
        ...next,
        alias,
        hkIndication: {
          source: 'AlphaDojo',
          basis,
          date,
          price,
          ...(row.archive && { archive: true }),
          ...(priorTrade && { priorTrade }),
        },
      }
      if (row.archive) {
        if (
          !supplement?.equityCodes?.has(code) ||
          !supplement.fundCodes ||
          supplement.fundCodes.has(code) ||
          item.hkIndication ||
          item.referenceShares ||
          !bindArchivedHkIndication(display, supplement.equities?.get(code), row, supplement.latest)
        )
          continue
        archivedStocks++
      } else if (basis === 'noVolume') noVolume++
      else outsideRange++
      bindHkEvidenceListing(display, row)
      items.set(code, display)
    }
  }
  return {
    priced,
    supplemental,
    disclosed,
    supplementalFunds,
    daily,
    renamed,
    classified,
    dates: [...dates].sort(),
    added,
    trusts,
    funds,
    noVolume,
    outsideRange,
    archivedStocks,
  }
}
