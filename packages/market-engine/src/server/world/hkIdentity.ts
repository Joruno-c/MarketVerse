import { createHash } from 'node:crypto'
import {
  hkIssuerBusiness,
  hkRestrictedCounter,
  type RealRow,
  type WorldItem,
} from '@marketverse/shared'
import type { DojoRow, Snapshot } from './dojo'
import { figiIssuerLabel, verifyHkCounters, type Counter } from './hkOpenFigi'
import { reviewedHShare, approvedHShare } from './hkListedNames'
import { referenceQuote, attachReferenceShares } from './referenceQuote'
import { exactHkRename, exactHkRenameSites, needsHkRename } from './hkRenames'
import { isSupplementalHkFund } from './hkFundIdentity'
import type { WorldOptions } from './types'
import { validIsin } from './usFinance'
import { record, safeLabel } from './usTransport'

const normalize = (v: unknown) =>
  safeLabel(v, 240)?.normalize('NFKC').toUpperCase().replace(/\s+/g, ' ') ?? ''

// Never fetch a website or parse it as a navigable URL. Only two bare ASCII
// host forms are accepted, with an optional www. or trailing slash. An invalid
// or shared site is a veto even when comparing complete short names.
function fingerprint(raw: unknown): string | null | undefined {
  if (raw == null || raw === '') return
  if (typeof raw !== 'string' || raw.length > 256) return null
  const host = /^https?:\/\/(?:www\.)?([a-z0-9.-]+)\/?$/i.exec(raw)?.[1]?.toLowerCase()
  if (
    !host ||
    /^(?:com|net|org|gov|edu|ac|co|idv|mil)\.(?:cn|hk|uk|tw|sg)$/.test(host) ||
    !/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.(?:com|net|org|cn|com\.cn|hk|com\.hk|co\.uk|com\.tw|com\.sg|ai|tech)$/.test(
      host,
    ) ||
    /^(?:xn--|www\.|github\.|gitlab\.|wordpress\.|blogspot\.|wixsite\.|weebly\.|google\.|facebook\.|linkedin\.|bloomberg\.|yahoo\.|example\.|squarespace\.|notion\.|godaddysites\.)/.test(
      host,
    )
  )
    return null
  return createHash('sha256').update(host).digest('hex')
}

const common = new Set(
  (
    'AND THE INC CHINA HONG KONG GROUP HOLDING HOLDINGS LIMITED LTD COMPANY CORPORATION CORP ' +
    'INTERNATIONAL INDUSTRIAL TECHNOLOGY TECHNOLOGIES SERVICES ENERGY INVESTMENT CAPITAL FINANCIAL HEALTH ' +
    'MEDICAL INDUSTRY DEVELOPMENT MANAGEMENT GLOBAL ENTERPRISE ENTERPRISES CONSTRUCTION ELECTRONICS TECH ' +
    'BEIJING SHANGHAI SHENZHEN JIANGSU GUANGDONG QINGDAO ZHEJIANG BANK NEW ASIA PACIFIC REAL ESTATE'
  ).split(' '),
)
function terms(name: string) {
  const words = name.match(/[A-Z0-9]+/g) ?? []
  const result = new Set<string>()
  const distinct = (w: string) => w.length >= 2 && /[A-Z]/.test(w) && !common.has(w)
  for (const [i, word] of words.entries()) {
    if (!distinct(word)) continue
    if (word.length >= 4) result.add(word)
    const next = words[i + 1]
    if (next && distinct(next) && word.length + next.length >= 7) result.add(word + ' ' + next)
  }
  return result
}

type Issuer = {
  site?: string | null
  short: string
  local: string
  name: string
  words: string[]
  uniqueShort: boolean
  uniqueName: boolean
}
type Directory = Issuer & { isin: string }
type Master = Issuer & { signature: string; prior: DojoRow['priorShares']; explicitStatus: boolean }
const issuers = new WeakMap<WorldItem, Directory>()
const masters = new WeakMap<DojoRow, Master>()
// A mapping-service match does not use the company's website. Bind the
// independent security identifiers even when two issuers share a domain.
const publicListings = new WeakMap<WorldItem, string>()
const publicTrades = new WeakMap<DojoRow, string>()
type HShare = NonNullable<ReturnType<typeof reviewedHShare>>
const reviewedTrades = new WeakMap<DojoRow, HShare>()

// Count by document, including delisted, wrong-currency and rejected rows.
// Only compact, checked facts for each live object survive the join.
export class HkIssuerIndex {
  private counts = new Map<string, number>()
  private rows = new Map<string, Issuer>()
  add(
    symbol: unknown,
    name: unknown,
    short: unknown,
    local: unknown,
    website: unknown,
    isin: unknown,
  ) {
    const code = typeof symbol === 'string' && /^(\d{1,5})(?:\.HK)?$/i.exec(symbol.trim())
    const key = code ? code[1].padStart(5, '0') : ''
    const label = normalize(name)
    const entry: Issuer = {
      name: label,
      short: normalize(short),
      local: normalize(local),
      site: fingerprint(website),
      words: [...terms(label)],
      uniqueShort: false,
      uniqueName: false,
    }
    // A second row with a subpage on this host invalidates uniqueness even
    // if the subpage itself can never qualify as an issuer's home page.
    const bare =
      typeof website === 'string' && website.length < 257
        ? /^https?:\/\/[^/?#:]+/i.exec(website)?.[0]
        : undefined
    for (const field of [
      'c:' + key,
      'n:' + entry.name,
      's:' + entry.short,
      'l:' + entry.local,
      'i:' + normalize(isin),
      'h:' + (entry.site ?? fingerprint(bare)),
      'f:' + figiIssuerLabel(label, false),
      'f:' + figiIssuerLabel(label, true),
      ...entry.words,
    ])
      this.counts.set(field, (this.counts.get(field) ?? 0) + 1)
    if (key) this.rows.set(key, entry)
  }
  independent(key: string, name: string, isin?: string, local?: string) {
    const row = this.rows.get(key)
    if (
      !row ||
      row.name !== normalize(name) ||
      !row.name ||
      this.counts.get('c:' + key) !== 1 ||
      this.counts.get('n:' + row.name) !== 1 ||
      (isin && this.counts.get('i:' + isin) !== 1)
    )
      return false
    if (!local) return true
    if (row.local !== normalize(local) || this.counts.get('l:' + row.local) !== 1) return false
    const labels = [figiIssuerLabel(row.name, false), figiIssuerLabel(row.name, true)].filter(
      Boolean,
    )
    return labels.length > 0 && labels.every((label) => this.counts.get('f:' + label) === 1)
  }
  unique(key: string, isin?: string) {
    const value = this.rows.get(key)
    if (
      !value ||
      this.counts.get('c:' + key) !== 1 ||
      (isin && this.counts.get('i:' + isin) !== 1) ||
      value.site === null ||
      (value.site && this.counts.get('h:' + value.site) !== 1)
    )
      return
    return {
      ...value,
      uniqueName: !!value.name && this.counts.get('n:' + value.name) === 1,
      uniqueShort: !!value.short && this.counts.get('s:' + value.short) === 1,
      local: this.counts.get('l:' + value.local) === 1 ? value.local : '',
      words: value.words.filter((w) => this.counts.get(w) === 1),
    }
  }
  bind(items: ReadonlyMap<string, WorldItem>) {
    for (const [code, item] of items) {
      if (
        item.kind === 'stock' &&
        item.currency === 'HKD' &&
        item.isin &&
        validIsin(item.isin) &&
        this.independent(code, item.name, item.isin)
      )
        publicListings.set(item, listingKey(item))
      const proof = this.unique(code, item.isin)
      if (
        proof &&
        item.kind === 'stock' &&
        item.currency === 'HKD' &&
        item.isin &&
        validIsin(item.isin) &&
        proof.name === normalize(item.name)
      )
        issuers.set(item, { ...proof, isin: item.isin })
    }
  }
}

// Bind the checks to the exact parsed quote, never a row constructed by
// copying a symbol and a display alias from the public directory.
function signature(r: DojoRow) {
  return JSON.stringify([
    r.exchange,
    r.venue,
    r.currency,
    r.kind,
    r.symbol,
    r.name,
    r.company,
    r.isin,
    r.listed,
    r.date,
    r.price,
    r.change,
    r.previous,
    r.volume,
    r.amount,
    r.totalShares,
    r.marketCap,
  ])
}

export function hkMasterIndex(profiles: unknown[]) {
  const index = new HkIssuerIndex()
  const active = new Set<string>()
  const explicit = new Set<string>()
  const reviewed = new Map<string, HShare>()
  for (const p of profiles) {
    if (
      !record(p) ||
      !(p.market === 'hk' || (typeof p.ticker === 'string' && /\.HK$/i.test(p.ticker.trim())))
    )
      continue
    index.add(p.ticker, p.long_name, p.short_name, p.zh_short_name, p.website, p.isin)
    if (typeof p.ticker === 'string' && p.delisted_at === null && p.isin !== undefined)
      explicit.add(p.ticker)
    if (
      p.market === 'hk' &&
      typeof p.ticker === 'string' &&
      p.symbol === 'ALL_HK' &&
      p.full_exchange_name === 'HKSE' &&
      p.is_delisted === false &&
      p.delisted_at == null &&
      p.currency === 'HKD' &&
      p.quote_type === 'EQUITY' &&
      (p.isin == null || (typeof p.isin === 'string' && validIsin(p.isin))) &&
      typeof p.first_traded_date === 'string' &&
      /^(?:19|20)\d\d-\d\d-\d\d(?:T00:00:00(?:Z|\+00:00))?$/.test(p.first_traded_date) &&
      p.website !== undefined &&
      safeLabel(p.short_name, 140) &&
      safeLabel(p.zh_short_name, 90)
    ) {
      active.add(p.ticker)
      const issue = reviewedHShare(p)
      if (issue) reviewed.set(p.ticker, issue)
    }
  }
  return (row: DojoRow, priorCount: number, priorPrice?: number) => {
    if (
      !active.has(row.symbol) ||
      !row.listed ||
      row.listed > row.date ||
      !row.volume ||
      !row.amount ||
      !row.previous ||
      row.change === undefined ||
      !row.totalShares ||
      !row.marketCap ||
      row.name.length > 90
    )
      return
    const code = '0' + row.symbol.slice(0, -3)
    if (
      explicit.has(row.symbol) &&
      row.company &&
      /[\u3400-\u9fff]{2}/.test(row.name) &&
      index.independent(code, row.company, row.isin, row.name)
    )
      publicTrades.set(row, signature(row))
    const entry = index.unique(code, row.isin)
    const issue = reviewed.get(row.symbol)
    if (
      issue &&
      entry?.uniqueShort &&
      !!entry.site &&
      entry.local === issue.local &&
      priorPrice === row.previous &&
      (issue.long === null || entry.uniqueName) &&
      approvedHShare(issue, row, priorCount)
    ) {
      reviewedTrades.set(row, issue)
      publicTrades.set(row, signature(row))
    }
    if (
      !entry ||
      !/[\u3400-\u9fff]{2}/.test(entry.local) ||
      entry.local !== normalize(row.name) ||
      entry.name !== normalize(row.company)
    )
      return
    masters.set(row, {
      ...entry,
      explicitStatus: explicit.has(row.symbol),
      signature: signature(row),
      prior: row.priorShares?.slice(0, priorCount).map((x) => ({ ...x })),
    })
  }
}

const note = {
  website: '已交叉核对唯一发行人域名、英文名称特征与成交表中文简称。',
  short: '已交叉核对两表唯一的完整英文简称与成交表中文简称。',
  rename: '已核对发行人更名公告、历史及现用名称、证券识别码、两表唯一域名和当日成交。',
  disclosure:
    '已按发行人披露核对公司与港股代码，另核对目录 ISIN、主档长短名、上市日、当日成交和股本口径。',
}

// A curated map label by itself must never authorise a price. Restrict
// the additional match to reviewed, active H-share master records. Keep
// the trading abbreviation as-is, including the one issuer whose vendor
// long name is also the announced exchange short name.
// https://www1.hkexnews.hk/listedco/listconews/sehk/2026/1203/2026120302227.pdf#page=4
const reviewed = new Map<string, readonly [string, string, string]>([
  ['CNE100008398', ['2026-12-08', '酷芯', 'Hefei Kuxin Microelectronics Co., Ltd.']],
  [
    'CNE1000081J1',
    ['2026-11-11', 'NEAUTUS', 'Sichuan Neautus Traditional Chinese Medicine Co., Ltd.'],
  ],
  ['CNE100007ZN0', ['2026-10-15', 'TRANSSION', 'Shenzhen Transsion Holdings Co., Ltd.']],
  ['CNE1000080R6', ['2026-12-04', 'MICROINTELLIGEN', 'MICROINTELLIGEN']],
  ['CNE100007X70', ['2026-12-07', '袁记食品', 'Yuen Kee Food Group Co., Ltd.']],
  ['CNE1000081W4', ['2026-11-13', 'ADASPACE', 'Adaspace Technology Co., Ltd.']],
  ['CNE1000081K9', ['2026-11-10', 'XINDE SEMI', 'Jiangsu Xinde Semiconductor Technology Co., Ltd']],
])

// The vendor replaced three early IPO placeholders with their exchange
// abbreviations / full company name. Require the complete observed tuple,
// including the issuer host, and keep the original listing checks below.
// Corresponding allotment announcements are linked in WORLD_ASIA.md.
const updated = new Map<string, readonly [string, string, string]>([
  ['CNE100008398', ['KUXIN', 'Hefei Kuxin Microelectronics Co., Ltd.', 'https://www.artosyn.cn']],
  [
    'CNE1000080R6',
    [
      'MICROINTELLIGEN',
      'Changzhou Microintelligence Co., Ltd',
      'https://www.microintelligence.com.cn',
    ],
  ],
  [
    'CNE100007X70',
    ['YUEN KEE FOOD', 'Yuen Kee Food Group Co., Ltd.', 'https://www.yuanjiyunjiao.com.cn'],
  ],
])
export function renamedHkQuote(q: RealRow) {
  return checks.get(q)?.method === 'rename'
}

export function disclosedHkQuote(q: RealRow) {
  return checks.get(q)?.method === 'disclosure'
}

const figiNote =
  '目录与行情中的英文名称不同或不完整。已按目录 ISIN、OpenFIGI 的香港普通股柜台和发行人名称核对，报价来自 AlphaDojo。'
const mapped = new WeakMap<RealRow, { row: DojoRow; check: string }>()

function listingKey(item: WorldItem) {
  return JSON.stringify([
    item.id,
    item.symbol,
    item.ref,
    item.isin,
    item.name,
    item.market,
    item.exchange,
    item.category,
    item.kind,
    item.currency,
  ])
}
function mappedKey(item: WorldItem) {
  return JSON.stringify([
    listingKey(item),
    item.alias,
    item.hkIndication,
    item.quote,
    item.referenceShares,
  ])
}

function counterFor(
  code: string,
  item: WorldItem,
  original: WorldItem,
  row: DojoRow,
  latest: string,
): Counter | undefined {
  const issue = reviewedTrades.get(row)
  if (
    item.quote ||
    item.referenceShares ||
    item.hkIndication ||
    item.note ||
    item.alias ||
    item.market !== 'HK' ||
    item.exchange !== 'HKEX' ||
    item.currency !== 'HKD' ||
    item.kind !== 'stock' ||
    item.category !== '股票' ||
    !/^0\d{4}$/.test(code) ||
    code === '00000' ||
    item.ref !== code ||
    item.symbol !== code.slice(1) + '.HK' ||
    item.id !== 'HKEX:stock:' + item.symbol + ':HKD' ||
    !item.isin ||
    item.isin.startsWith('US') ||
    hkRestrictedCounter(item) ||
    (!issue && special.test(normalize(item.name))) ||
    requiresHkDisclosure(item) ||
    publicListings.get(original) !== listingKey(item) ||
    publicListings.get(original) !== listingKey(original) ||
    row.exchange !== 'hk' ||
    row.venue !== 'HKSE' ||
    row.currency !== 'HKD' ||
    row.kind !== 'stock' ||
    row.symbol !== item.symbol ||
    row.date !== latest ||
    (!issue && !row.company) ||
    (row.isin && row.isin !== item.isin) ||
    publicTrades.get(row) !== signature(row) ||
    special.test(normalize(row.name)) ||
    !row.volume ||
    !row.amount ||
    !row.totalShares ||
    !row.marketCap ||
    !(row.price > 0 && row.price < 1e9) ||
    !(Math.abs((row.price * row.totalShares) / row.marketCap - 1) < 0.002)
  )
    return
  if (issue) {
    if (item.isin !== issue.isin || item.name !== issue.directory) return
    return { isin: item.isin, ticker: String(Number(code)), issuer: issue.issuer, ids: issue.ids }
  }
  if (!row.company) return
  const issuer = figiIssuerLabel(row.company, item.isin.startsWith('CN'))
  if (issuer) return { isin: item.isin, ticker: String(Number(code)), issuer }
}

/** Only resolve otherwise unpriced directory equities after BOTH public
 * directories have loaded. A failed name mapping can never create a price. */
export async function attachMappedHkStocks(
  items: Map<string, WorldItem>,
  data: Snapshot,
  equities: ReadonlyMap<string, WorldItem>,
  funds: ReadonlySet<string>,
  latest: string,
  o: WorldOptions,
) {
  const requests = []
  for (const [code, original] of equities) {
    const item = items.get(code)
    if (
      !item ||
      item.quote ||
      item.hkIndication ||
      funds.has(code) ||
      data.hkIndications?.has(item.symbol)
    )
      continue
    const row = data.get(item.symbol)
    if (!row) continue
    const counter = counterFor(code, item, original, row, latest)
    if (counter) requests.push({ code, original, item, row, counter })
  }
  if (!requests.length) return { count: 0, checked: 0, incomplete: false }
  requests.sort((a, b) => Number(a.code) - Number(b.code))
  const { verified, checked, incomplete } = await verifyHkCounters(
    requests.map((r) => r.counter),
    latest,
    o,
  )
  let count = 0
  for (const { code, original, item, row, counter } of requests) {
    if (
      !verified.has(counter.isin) ||
      items.get(code) !== item ||
      equities.get(code) !== original ||
      funds.has(code) ||
      data.hkIndications?.has(item.symbol) ||
      data.get(item.symbol) !== row ||
      !counterFor(code, item, original, row, latest)
    )
      continue
    const quote = referenceQuote(item.id, row)
    const result = {
      ...attachReferenceShares(item, { ...row, priorShares: undefined }),
      alias: row.name,
      quote,
      note: figiNote,
    }
    mapped.set(quote, { row, check: mappedKey(result) })
    items.set(code, result)
    count++
  }
  return { count, checked, incomplete }
}

export function requiresHkDisclosure(item: WorldItem) {
  return (
    needsHkRename(item) ||
    (item.market === 'HK' && item.kind === 'stock' && !!item.isin && reviewed.has(item.isin))
  )
}
type Method = keyof typeof note
const checks = new WeakMap<
  RealRow,
  { listing: Directory; method: Method; signature: string; short: string; site?: string | null }
>()
const special =
  /\b(?:ETFS?|ETNS?|REITS?|ADRS?|ADSS?|GDRS?|DRS?|WARRANTS?|RIGHTS?|TRUST|FUNDS?|DEPOSIT[AO]RY|CLASS|SERIES|PREFERRED|PREFERENCE|UNITS?|RMB|CNY|USD)\b|旧|舊|股权|供股|认购|权证|房托|信托|存托|优先股|[甲乙丙]类|[A-Z]股|[- ](?:[AC-Z]|SW|SS|WR|SWR|RS|SB|WP|PF)$|:\/\/|WWW\./

function identify(
  item: WorldItem,
  row: DojoRow,
  listing: Directory,
  latest: string,
): Method | undefined {
  const master = masters.get(row)
  if (
    !master ||
    !/^0\d{4}$/.test(item.ref ?? '') ||
    item.ref === '00000' ||
    hkRestrictedCounter(item) ||
    item.symbol !== item.ref?.slice(1) + '.HK' ||
    item.symbol !== row.symbol ||
    item.id !== 'HKEX:stock:' + item.symbol + ':HKD' ||
    item.market !== 'HK' ||
    item.exchange !== 'HKEX' ||
    item.kind !== 'stock' ||
    item.category !== '股票' ||
    item.currency !== 'HKD' ||
    item.hkIndication ||
    item.isin !== listing.isin ||
    item.isin.startsWith('US') ||
    (row.isin && row.isin !== item.isin) ||
    normalize(item.name) !== listing.name ||
    row.currency !== 'HKD' ||
    row.exchange !== 'hk' ||
    row.venue !== 'HKSE' ||
    row.kind !== 'stock' ||
    row.date !== latest ||
    master.signature !== signature(row)
  )
    return
  if (needsHkRename(item)) {
    if (
      master.explicitStatus &&
      listing.uniqueName &&
      listing.uniqueShort &&
      master.uniqueName &&
      master.uniqueShort &&
      listing.site &&
      master.site &&
      exactHkRenameSites(listing.isin, listing.site, master.site, fingerprint) &&
      exactHkRename(item, row, master.short, master.local)
    )
      return 'rename'
    return
  }
  if (listing.site && master.site && listing.site !== master.site) return
  const fixed = reviewed.get(listing.isin)
  if (fixed) {
    const business = hkIssuerBusiness(item)
    const current = updated.get(listing.isin)
    const labelMatches =
      (master.short === normalize(fixed[1]) && row.company === fixed[2]) ||
      (current &&
        latest >= '2026-12-18' &&
        master.short === current[0] &&
        row.company === current[1] &&
        master.site &&
        master.site === fingerprint(current[2]))
    if (
      business &&
      master.explicitStatus &&
      business.published <= latest &&
      listing.uniqueName &&
      listing.uniqueShort &&
      master.uniqueShort &&
      master.uniqueName &&
      labelMatches &&
      row.listed === fixed[0] &&
      row.name === business.alias &&
      master.local === normalize(business.alias)
    )
      return 'disclosure'
    return
  }
  if (
    [listing.name, master.name, master.short].some((x) => /[^\x20-\x7e]/.test(x)) ||
    [listing.name, master.name, master.short, master.local].some((x) => special.test(x)) ||
    master.short.endsWith('-B') !== master.local.endsWith('-B') ||
    (listing.name.endsWith('-B') && !master.short.endsWith('-B'))
  )
    return
  if (
    listing.site &&
    listing.site === master.site &&
    listing.words.some((w) => master.words.includes(w))
  )
    return 'website'
  if (
    listing.isin.startsWith('CNE') &&
    master.uniqueShort &&
    listing.uniqueShort &&
    listing.name === master.short &&
    terms(listing.name).size > 0
  )
    return 'short'
}

export function supplementalHkStock(
  item: WorldItem,
  original: WorldItem,
  row: DojoRow,
  latest: string,
) {
  const listing = issuers.get(original)
  if (
    !listing ||
    item.quote ||
    item.referenceShares ||
    item.note ||
    item.alias ||
    original.id !== item.id
  )
    return
  const method = identify(item, row, listing, latest)
  if (!method) return
  const master = masters.get(row)!
  const quote = referenceQuote(item.id, row)
  checks.set(quote, {
    listing,
    method,
    signature: master.signature,
    short: master.short,
    site: master.site,
  })
  return {
    ...attachReferenceShares(item, { ...row, priorShares: master.prior?.map((p) => ({ ...p })) }),
    alias: row.name,
    note: note[method],
    quote,
  }
}

// Archive-only rows cannot use aliases, shortened names, domain-only
// matches or any of the separate supplemental-quote methods.
export function exactHkArchiveIssuer(item: WorldItem, company: string, site?: string | null) {
  const directory = issuers.get(item)
  return !!(
    directory?.uniqueName &&
    directory.isin === item.isin &&
    !directory.isin.startsWith('US') &&
    directory.name === normalize(company) &&
    directory.name === normalize(item.name) &&
    !(directory.site && site && directory.site !== site) &&
    !requiresHkDisclosure(item)
  )
}

export function hkSourceConflict(item: WorldItem, o: WorldOptions) {
  if (hkRestrictedCounter(item)) return true
  const extra =
    item.note === figiNote ||
    !!(item.quote && mapped.has(item.quote)) ||
    item.hkIndication?.archive === true ||
    item.note === note.website ||
    item.note === note.rename ||
    requiresHkDisclosure(item) ||
    item.note === note.short ||
    item.note === note.disclosure ||
    (item.quote && checks.has(item.quote)) ||
    isSupplementalHkFund(item)
  return extra && !!(o.hkex || o.hkLocal || o.tushareHKWorld || o.hkEodBulk)
}

// Undefined means a conventional listing. Supplemental listings never
// inherit the conventional alias shortcut if their proof has expired.
export function recheckHkStock(item: WorldItem, row: DojoRow, latest: string) {
  const q = item.quote
  const proof = q && mapped.get(q)
  if (proof || item.note === figiNote)
    return !!(
      proof &&
      proof.row === row &&
      row.date === latest &&
      item.note === figiNote &&
      publicTrades.get(row) === signature(row) &&
      proof.check === mappedKey(item)
    )
  const check = q && checks.get(q)
  if (!check || !q)
    return requiresHkDisclosure(item) ||
      item.note === note.website ||
      item.note === note.rename ||
      item.note === note.short ||
      item.note === note.disclosure
      ? false
      : undefined
  const shares = item.referenceShares,
    master = masters.get(row)
  return (
    !!master &&
    master.site === check.site &&
    master.short === check.short &&
    item.note === note[check.method] &&
    item.alias === row.name &&
    check.signature === signature(row) &&
    identify(item, row, check.listing, latest) === check.method &&
    q.id === item.id &&
    q.source === 'AlphaDojo · 交易日参考价' &&
    q.mode === 'delayed' &&
    q.timestamp === latest + 'T00:00:00.000Z' &&
    q.price === row.price &&
    q.change === row.change &&
    row.previous !== undefined &&
    q.absoluteChange === row.price - row.previous &&
    q.volume === row.volume &&
    q.turnover === row.amount &&
    q.marketCap === row.marketCap &&
    shares?.date === latest &&
    shares.source === 'AlphaDojo' &&
    ((check.method !== 'disclosure' && check.method !== 'rename') ||
      JSON.stringify(shares.previous ?? []) === JSON.stringify(master.prior ?? [])) &&
    shares.count === row.totalShares
  )
}
