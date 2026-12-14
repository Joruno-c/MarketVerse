import {
  matchesInstrument,
  type RealRow,
  type WorldBook,
  type WorldItem,
} from '@marketverse/shared'
import { dojoDates, type DojoRow } from './dojo'
import { referenceQuote } from './referenceQuote'
import { referenceVenue } from './referenceListings'
import type { WorldOptions } from './types'
import { conflictingUSFund } from './usExtraIdentity'
import { validIsin, type USFundIdentity } from './usFinance'
import type { USIssuerNames } from './usIndustry'
import { isUS } from './usQuotes'
import { usRegistry, withinFundReports, type USRegistry } from './usRegistry'
import { recheckUSPrice } from './usPriceReview'

type Check =
  | { type: 'direct' }
  | { type: 'exchange'; issuer: string }
  | { type: 'funds'; before: string; after: string }
function fold(s: string) {
  return s.trim().replace(/\s+/g, ' ').toLowerCase()
}
function shortForm(short: string, title: string) {
  return (
    fold(short) === fold(title) || (title.length > 31 && fold(short) === fold(title.slice(0, 31)))
  )
}
// Preserve the entire legal issuer. Only allow spelling variants in the
// terminal incorporation suffix, never strip a state, class, or region.
function issuer(s: string) {
  return fold(s)
    .replace(/,? (?:corporation|corp\.?)$/, ' corp')
    .replace(/,? (?:incorporated|inc\.?)$/, ' inc')
    .replace(/,? (?:limited|ltd\.?)$/, ' ltd')
}

const strategy =
  /\b(?:short|long|inverse|leveraged?|bear|bull|class|series|daily|double|triple|ultra\w*|etns?)\b|\d\s*[x×]|\bx\s*\d|[+−-]\s*\d|%|倍|杠杆|反向|做空|做多/
function fund(item: WorldItem, row: DojoRow, other: USFundIdentity): Check | undefined {
  const name = fold(item.name),
    company = fold(row.company ?? ''),
    title = fold(row.name),
    independent = fold(other.name)
  if (
    item.category !== '交易所交易基金' ||
    !name.endsWith(' etf') ||
    name.length < 12 ||
    !shortForm(row.shortName!, item.name) ||
    conflictingUSFund(item, row, other) ||
    [name, company, title, independent].some((s) => strategy.test(s.normalize('NFKC')))
  )
    return

  if (name === title && independent === name) {
    if (!row.company && fold(row.shortName!) === name) return { type: 'direct' }
    // The legal trust prefix must repeat the sponsor in the complete fund name.
    if (company.endsWith(' - ' + name)) {
      const prefix = company.slice(0, -name.length - 3)
      const trust = /^(.{4,}) exchange traded fund [ivx]+$/.exec(prefix)?.[1]
      if (
        (trust && name.startsWith(trust + ' ')) ||
        (prefix.endsWith(' shares') && name.startsWith(prefix + ' '))
      )
        return { type: 'direct' }
    }
  }
  const mark = (s: string) => s.replace(/ *\(r\)(?= |$)|[®™]/g, '')
  const year = / (20\d\d) municipal bond etf$/.exec(name)?.[1]
  if (
    year &&
    year >= row.date.slice(0, 4) &&
    row.isin === other.isin &&
    name !== company &&
    mark(company) === name &&
    mark(independent) === name &&
    title
      .replace(' exchange traded self idx ft ', ' ')
      .replace(/ mun bd etf$/, ' municipal bond etf') === name
  )
    return { type: 'direct' }

  // A name change can be confirmed only by uninterrupted registration of
  // one CIK, series and class, with an independent source on each side.
  if (
    !company.endsWith(' etf') ||
    name === company ||
    !withinFundReports(row.listed!, row.date) ||
    name.match(/\d+(?:\.\d+)?/g)?.join('/') !== company.match(/\d+(?:\.\d+)?/g)?.join('/')
  )
    return
  if (independent === name && title === company)
    return { type: 'funds', before: name, after: company }
  if (independent === company && title === name)
    return { type: 'funds', before: company, after: name }
}

function ordinary(item: WorldItem, row: DojoRow, other: USIssuerNames) {
  if (row.company || item.category !== '股票') return
  const name = /^(.+?)(?: -)? (?:common stock|common shares|ordinary shares)$/i.exec(item.name)?.[1]
  if (
    !name ||
    !/^.{4,} (?:inc\.|corporation|limited)$/i.test(name) ||
    /\b(?:class|series|reit|deposit\w+|trust|etf|etn|fund|warrants?|notes?|units?|preferred|voting|rights?|ads|adr)\b/i.test(
      name,
    ) ||
    fold(name) !== fold(row.name) ||
    !shortForm(row.shortName!, name) ||
    issuer(name) !== issuer(other.company) ||
    ![fold(name), fold(item.name)].includes(fold(other.listing))
  )
    return
  return issuer(name)
}

function splitRate(s: string) {
  const m = /^(.+?)(?: -)? (\d{1,2}(?:\.\d{1,6})?)%\s*(.+)$/i.exec(s)
  if (!m || Number(m[2]) <= 0 || s.split('%').length !== 2) return
  return { name: issuer(m[1]), coupon: Number(m[2]), terms: fold(m[3]) }
}
function rank(s = '') {
  return s
    .replaceAll('-', ' ')
    .replace(/\b(?:rst|resettable)\b/g, 'reset')
    .replace(/\bfxd\b/g, 'fixed')
    .replace(/\brt\b/g, 'rate')
    .replace(/\bjr\b/g, 'junior')
    .replace(/\bsr\b/g, 'senior')
    .replace(/\bsub(?:ord)?\b/g, 'subordinated')
    .replace(/\s+/g, ' ')
    .trim()
}
function debt(item: WorldItem, row: DojoRow) {
  const p = splitRate(item.name),
    q = splitRate(row.name)
  if (
    !p ||
    !q ||
    p.coupon !== q.coupon ||
    p.name !== q.name ||
    (row.company && p.name !== issuer(row.company)) ||
    ![item.name, row.name, row.company].some((s) => s && shortForm(row.shortName!, s))
  )
    return
  const a = /^(?:(.+) )?(notes?|debentures?|bonds?) due (20\d\d)$/.exec(p.terms)
  const b =
    /^(?:(.+) )?(notes?|nts?|debentures?|deb|bonds?)(?: due)? (?:(\d\d)\/(\d\d)\/)?((?:20)?\d\d)(?: usd(?:25|100|1000))?$/.exec(
      q.terms,
    )
  if (
    !a ||
    !b ||
    a[2][0] !== b[2][0] ||
    a[3] <= row.date.slice(0, 4) ||
    a[3].slice(-2) !== b[5].slice(-2) ||
    (b[5].length === 2 && !b[3])
  )
    return
  if (b[3]) {
    const date = a[3] + '-' + b[4] + '-' + b[3]
    if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
      return
  }
  const terms = rank(a[1])
  if (
    terms === rank(b[1]) &&
    /^(?:(?:fixed rate reset )?(?:junior )?(?:subordinated|senior))?$/.test(terms)
  )
    return p.name
}
function token(s: string, pattern: RegExp) {
  const all = Array.from(s.matchAll(pattern))
  return all.length === 1 ? all[0][1].toUpperCase() : all.length ? null : undefined
}
const dailyDeposit =
  /^(?:non cu(?:m)? )?dep (?:shs? (?:ea )?(?:rep(?:stg)?|rp)|rep) 1\/(?:20|40|100|400|1000)(?:th)?(?: (?:non cu(?:m)?|cum))?(?: (?:int|pr pf|pf(?: st| shs)?|cl [a-z]{1,2}))? (?:ser|sr) [a-z]{1,2}$/
function preferred(item: WorldItem, row: DojoRow) {
  const q = splitRate(row.name)
  const parts = item.name.split(/ depositary shares\b/i)
  if (
    !q ||
    parts.length !== 2 ||
    !row.company ||
    !shortForm(row.shortName!, item.name) ||
    !dailyDeposit.test(q.terms) ||
    !/\b(?:preferred|preference)\b/i.test(parts[1]) ||
    /\b(?:warrants?|notes?|units?|convertible|mandatory|expired|redeemed)\b/i.test(item.name) ||
    q.name !== issuer(row.company) ||
    q.name !== issuer(parts[0])
  )
    return
  const terms = parts[1].replace(/\b1\/1,000(?=th\b|\b)/gi, '1/1000')
  const coupon = token(terms, /\s(\d{1,2}(?:\.\d{1,6})?)\s*%/g)
  if (!coupon || terms.split('%').length !== 2 || Number(coupon) !== q.coupon) return
  const series = /\b(?:series|ser\.?|sr\.?)\s+([a-z0-9-]+)$/gi
  const ratio = /\b(\d+\/\d+)(?:th|rd|st|nd)?\b/gi
  const cls = /\b(?:class|cl\.?)\s+([a-z0-9-]+)\b/gi
  if (terms.split('/').length !== 2 || terms.match(/\b(?:series|ser|sr)\b/gi)?.length !== 1) return
  for (const field of [series, ratio, cls]) {
    const a = token(terms, field),
      b = token(q.terms, field)
    if (
      a === null ||
      b === null ||
      a !== b ||
      (!a && field !== cls) ||
      (field === series && a !== item.symbol.split('$')[1])
    )
      return
  }
  const status = /\b((?:non[ -]*)?cu(?:m(?:ulative)?)?)\b/gi
  const stated = token(terms, status),
    daily = token(q.terms, status)
  if (
    stated === null ||
    daily === null ||
    (stated && daily && stated.startsWith('NON') !== daily.startsWith('NON'))
  )
    return
  return q.name
}

export function registryCandidate(
  item: WorldItem,
  row: DojoRow,
  latest: string,
  other?: USFundIdentity,
  names?: USIssuerNames,
): Check | undefined {
  if (
    !isUS(item) ||
    item.quote ||
    item.note ||
    item.usNonCommon ||
    item.nasdaqStatus ||
    item.referenceShares ||
    item.id !== [item.exchange, item.kind, item.symbol.replaceAll('$', '_'), 'USD'].join(':') ||
    row.symbol !== item.symbol.replace('$', '-P') ||
    referenceVenue(row) !== item.exchange ||
    row.currency !== 'USD' ||
    row.date !== latest ||
    !row.listed ||
    row.listed > latest ||
    !/^\d{4}-\d\d-\d\d$/.test(row.listed) ||
    !Number.isFinite(Date.parse(row.listed)) ||
    new Date(row.listed).toISOString().slice(0, 10) !== row.listed ||
    row.kind !== (item.kind === 'etf' ? 'etf' : 'stock') ||
    !row.shortName ||
    [item.name, row.name, row.company, row.shortName, other?.name].some(
      (s) => s && /[?�]/.test(s),
    ) ||
    !(row.price > 0 && row.price < 1e9) ||
    !row.volume ||
    !Number.isSafeInteger(row.volume) ||
    row.volume < 1 ||
    !row.amount ||
    !Number.isFinite(row.amount) ||
    row.amount <= 0 ||
    Math.abs((row.price * row.volume) / row.amount - 1) > 0.1
  )
    return
  const plain = /^[A-Z]{1,6}$/.test(item.symbol)
  if (item.kind === 'stock' || item.kind === 'etf') {
    if (!plain || !matchesInstrument({ ...item, kind: item.kind, currency: 'USD' })) return
  }
  if (item.kind === 'etf') {
    if (
      !other ||
      !other.isin.startsWith('US') ||
      !validIsin(other.isin) ||
      (row.isin && row.isin !== other.isin) ||
      (item.isin && item.isin !== other.isin)
    )
      return
    return fund(item, row, other)
  }
  if (item.isin || row.isin || !['NYSE', 'NASDAQ', 'TXSE'].includes(item.exchange)) return
  let company: string | undefined
  if (item.kind === 'stock' && names) company = ordinary(item, row, names)
  if (item.kind === 'security') {
    if (plain && item.category === '债务证券') company = debt(item, row)
    if (/^[A-Z]{1,5}\$[A-Z]{1,2}$/.test(item.symbol) && item.category === '优先股及存托份额')
      company = preferred(item, row)
  }
  if (company && company.length >= 4) return { type: 'exchange', issuer: company }
}

function confirmed(check: Check, row: DojoRow, registry: USRegistry) {
  if (check.type === 'direct') return true
  if (check.type === 'exchange') {
    const match = registry.exchange?.get(row.symbol)
    return (
      !!match &&
      !!registry.exchangeDay &&
      row.listed! <= registry.exchangeDay &&
      match.exchange === referenceVenue(row) &&
      issuer(match.name) === check.issuer
    )
  }
  const pair = registry.funds?.get(row.symbol)
  return !!pair && fold(pair.before) === check.before && fold(pair.after) === check.after
}

const notes = {
  direct: '基金全称与独立主档复核',
  exchange: 'SEC 发行人与挂牌条款复核',
  funds: 'SEC 跨年度基金系列和份额类别复核',
}
const proof = new WeakMap<RealRow, { master: DojoRow; signature: string }>()
const checked = new WeakSet<DojoRow>()

// Only a checked public quote in the exact same master generation can open
// these charts. A copied record cannot enter the ordinary ISIN / name path.
export function recheckUSRegistry(item: WorldItem, row: DojoRow, latest: string, now?: number) {
  const stored = item.quote && proof.get(item.quote)
  if (!stored) {
    const reviewed = recheckUSPrice(item, row, latest, now)
    if (reviewed !== undefined) return reviewed
    return checked.has(row) || Object.values(notes).includes(item.note ?? '') ? false : undefined
  }
  return (
    row.date === latest && stored.master === row && stored.signature === JSON.stringify([item, row])
  )
}

type Candidate = { row: DojoRow; check: Check }
function append(
  book: WorldBook,
  candidates: Map<WorldItem, Candidate>,
  registry: USRegistry,
  latest: string,
) {
  let count = 0
  const items = book.items.map((item) => {
    const entry = candidates.get(item)
    if (!entry || !confirmed(entry.check, entry.row, registry)) return item
    const { row, check } = entry
    const quote = referenceQuote(item.id, { ...row, marketCap: undefined, totalShares: undefined })
    const next = { ...item, quote, note: notes[check.type] }
    if (item.kind !== 'security') {
      proof.set(quote, { master: row, signature: JSON.stringify([next, row]) })
      checked.add(row)
    }
    count++
    return next
  })
  if (!count) return book
  const basis =
    registry.exchange || registry.funds ? 'SEC 公开登记与独立主档' : '基金全称与独立主档'
  return {
    ...book,
    items,
    source: book.source.includes('AlphaDojo') ? book.source : book.source + ' + AlphaDojo',
    notes: [
      ...book.notes,
      '经' + basis + '复核，另补充 ' + count + ' 项 AlphaDojo 交易日参考价（' + latest + '）。',
    ],
  }
}

export async function completeUSRegistry(
  book: WorldBook,
  rows: ReadonlyMap<string, DojoRow>,
  funds: ReadonlyMap<string, USFundIdentity>,
  issuers: ReadonlyMap<string, USIssuerNames>,
  o: WorldOptions,
): Promise<WorldBook> {
  const latest = dojoDates('US', o.now)[0]
  if (
    !latest ||
    book.market !== 'US' ||
    !rows.size ||
    !(Date.parse(book.asOf) >= Date.parse(latest) && Date.parse(book.asOf) <= o.now)
  )
    return book
  const direct = new Map<WorldItem, Candidate>(),
    pending = new Map<WorldItem, Candidate>()
  let exchange = false,
    annual = false
  for (const item of book.items) {
    const row = rows.get(item.id)
    if (!row) continue
    const check = registryCandidate(item, row, latest, funds.get(item.id), issuers.get(item.id))
    if (!check) continue
    if (check.type === 'direct') direct.set(item, { check, row })
    else {
      pending.set(item, { check, row })
      if (check.type === 'exchange') exchange = true
      else annual = true
    }
  }
  const base = direct.size ? append(book, direct, {}, latest) : book
  if (!pending.size) return base
  o.publish?.({
    ...base,
    partial: true,
    notes: [...base.notes, '正在用 SEC 公开登记复核其余候选证券。'],
  })
  const registry = await usRegistry(o, exchange, annual)
  o.signal?.throwIfAborted()
  const result = append(base, pending, registry, latest)
  if ((exchange && !registry.exchange) || (annual && !registry.funds))
    return {
      ...result,
      notes: [...result.notes, '部分 SEC 公开登记暂不可用，保留已核实的报价，其余项目只显示目录。'],
    }
  return result
}
