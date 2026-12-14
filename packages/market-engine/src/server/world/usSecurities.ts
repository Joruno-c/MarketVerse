import { matchesInstrument, type WorldBook, type WorldItem } from '@marketverse/shared'
import { dojoDates, type DojoRow } from './dojo'
import { attachFundReferences, referenceVenue } from './referenceListings'
import { referenceQuote } from './referenceQuote'
import { validIsin, type USFundIdentity } from './usFinance'
import { isUS } from './usQuotes'
import { attachExtraUSReferences, conflictingUSFund } from './usExtraIdentity'

// The quote file uses "stock" for several unrelated instrument classes.
// Require the entire issuer in both the listing and the independent profile,
// then check the instrument description separately, including its issuer.
function issuer(value: string) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replaceAll('&', ' and ')
    .replace(/[.,'’]/g, '')
    .replace(/[\s-]+/g, ' ')
    .trim()
    .replace(/^the | \(the\)$/g, '')
    .replace(/\bcorporation\b/g, 'corp')
    .replace(/\bincorporated\b/g, 'inc')
    .replace(/\blimited\b/g, 'ltd')
    .replace(/\bcompany\b/g, 'co')
    .replace(/\bhldgs\b/g, 'holdings')
    .replace(/\bintl\b/g, 'international')
    .replace(/\bfinl\b/g, 'financial')
    .replace(/\bacq\b/g, 'acquisition')
    .replace(/\bbancorporation\b/g, 'bancorp')
}
function sameIssuer(listing: string, company: string, description?: string) {
  const a = issuer(listing),
    b = issuer(company)
  const matches = (name: string) =>
    name === b || (name.length >= 10 && name === b.replace(/ (inc|corp|ltd)$/, ''))
  return a.length >= 4 && matches(a) && (description === undefined || matches(issuer(description)))
}
function dateIn(value: string) {
  const dates = Array.from(
    value.matchAll(/\b(?:(\d{1,2})\/(\d{1,2})\/(20\d\d|\d\d)|(20\d\d-\d\d-\d\d))\b/g),
  )
  if (!dates.length) return
  if (dates.length > 1) return ''
  const [, day, month, year, full] = dates[0]
  const iso =
    full || '20' + year.slice(-2) + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0')
  const parsed = Date.parse(iso)
  return Number.isFinite(parsed) && new Date(parsed).toISOString().startsWith(iso) ? iso : ''
}
function unique(value: string, pattern: RegExp) {
  const tokens = new Set(Array.from(value.matchAll(pattern), (m) => m[1].toUpperCase()))
  return tokens.size === 1 ? [...tokens][0] : tokens.size ? null : undefined
}
function coupon(value: string) {
  const rate = unique(value, /\b(\d+(?:\.\d+)?)\s*%/g)
  return rate ? Number(rate) : rate
}
function cumulative(value: string) {
  if (/\b(?:non[ -]?|nn ?|n)cum(?:ulative)?\b/i.test(value)) return false
  if (/\bcum(?:ulative)?\b/i.test(value)) return true
}
const preference = /\b(?:preferred|preference|pfd|pref|prf|pfrd)\b/i
const debt = /\b(?:notes?|debentures?|deb|nts|bonds?)\b/i
const terms =
  /\s+(?:-\s*)?(?=\d+(?:\.\d+)?\s*%|(?:deposit[ao]ry|dep shs?|preferred|pfd|series|ser|class|cl|fixed|perpetual|floating|variable rate|non[- ]cum(?:ulative)?|cum(?:ulative)?)\b)/i
function rateSecurity(item: WorldItem, company: string, title: string, date: string) {
  const x = item.name.search(terms),
    y = title.search(terms)
  if (x < 1 || y < 1 || !sameIssuer(item.name.slice(0, x), company, title.slice(0, y))) return false
  const left = item.name.slice(x),
    right = title.slice(y)
  const c1 = coupon(left),
    c2 = coupon(right)
  if (c1 === null || c2 === null || (c1 !== undefined && c2 !== undefined && c1 !== c2))
    return false
  if (item.category === '债务证券') {
    const year = unique(left, /\bdue\s+(20\d{2})\b/gi)
    const statedYear = unique(right, /\bdue\s+(20\d{2})\b/gi)
    if (/\bsenior\b/i.test(left) && /\bsub(?:ord(?:inated)?)?\b/i.test(right)) return false
    if (/\bsubordinated\b/i.test(left) && /\b(?:senior|sr)\b/i.test(right)) return false
    return (
      !!year &&
      year > date.slice(0, 4) &&
      year === dateIn(right)?.slice(0, 4) &&
      (statedYear === undefined || statedYear === year) &&
      !!c1 &&
      c1 === c2 &&
      debt.test(left) &&
      debt.test(right) &&
      !preference.test(right)
    )
  }
  if (!preference.test(left) || !preference.test(right) || debt.test(right)) return false
  const cum1 = cumulative(left),
    cum2 = cumulative(right)
  if (cum1 !== undefined && cum2 !== undefined && cum1 !== cum2) return false
  const series = /\b(?:series|ser\.?|sr\.?)\s+['"]?([a-z0-9]+(?:-[a-z0-9]+)*)\b/gi
  const shareClass = /\b(?:class|cl\.?)\s+['"]?([a-z0-9]+(?:-[a-z0-9]+)*)\b/gi
  const ratio = /\b(\d+\/\d+)(?:st|nd|rd|th)?\b/gi
  let matched = false
  for (const p of [series, shareClass, ratio]) {
    const a = unique(left.replaceAll(',', ''), p),
      b = unique(right.replaceAll(',', ''), p)
    if (a === null || b === null || (a && b && a !== b)) return false
    if (p === series && a !== b) return false
    if (a && b && p !== ratio) matched = true
  }
  return matched
}

const unitTypes = new Map([
  ['认股权证', [/\s+-\s+warrants?$/i, /\s+(?:c\/)?(?:wts?|warrants?)\b/i]],
  ['组合单位', [/\s+-\s+units?\.?$/i, /\s+units?\b/i]],
  ['认购权', [/\s+-\s+rights?$/i, /\s+(?:ord|com|shs?|subs\/rts)\b/i]],
])
function sameSecurity(
  item: WorldItem,
  row: Pick<DojoRow, 'name' | 'kind' | 'company' | 'date' | 'isin'>,
  identity?: USFundIdentity,
) {
  const { name: title, company, date } = row
  if (!company || /[?�]/.test(item.name + title + company)) return false
  const expiry = dateIn(title)
  if (expiry !== undefined && expiry < date) return false
  if (item.category === '交易所交易票据') {
    return (
      row.kind === 'etf' &&
      !!identity &&
      validIsin(identity.isin) &&
      identity.isin === row.isin &&
      /\b(?:etns?|exchange[- ]traded notes?)\b/i.test(item.name) &&
      item.name.toLowerCase() === identity.name.toLowerCase()
    )
  }
  if (row.kind !== 'stock') return false
  const pair = unitTypes.get(item.category)
  if (pair) {
    const x = item.name.search(pair[0]),
      y = title.search(pair[1])
    if (x < 1 || y < 1 || !sameIssuer(item.name.slice(0, x), company, title.slice(0, y)))
      return false
    if (item.category !== '组合单位' && /\bunits?\b/i.test(title)) return false
    if (/\b(?:expired|redeemed|cancelled)\b/i.test(title)) return false
    return item.category !== '认购权' || /\((?:subs?\/(?:rts?|rights?)|s\/rs?)\b/i.test(title)
  }
  if (item.category === '优先股及存托份额' || item.category === '债务证券')
    return rateSecurity(item, company, title, date)
  if (item.category === '合伙份额') {
    const m =
      /^(.+? L\.?P\.?)(?: -)? (?:Common Units Representing Limited Partner(?:ship)? Interests|Limited Partnership Units)$/i.exec(
        item.name,
      )
    return !!m && sameIssuer(m[1], company, title.replace(/ Limited Partnership$/i, ''))
  }
  if (preference.test(title) || /\b(?:warrants?|wts?|units?|notes?)\b/i.test(title)) return false
  if (!/\p{Script=Han}/u.test(title) && issuer(title.replace(/ SBI$/i, '')) !== issuer(company))
    return false
  if (item.category === '基金或信托证券')
    return sameIssuer(item.name.replace(/(?: - Closed End Fund| SBI)$/i, ''), company)
  return (
    item.category === '其他挂牌证券' &&
    /\b(?:Trust|Corporation|Limited|Ltd\.?|ASA|Business Development Company)$/i.test(item.name) &&
    issuer(item.name.replace(/ - Business Development Company$/i, '')) === issuer(company)
  )
}

function fundTitle(value: string) {
  // Retain signs, leverage, dates, series, issuer and every benchmark word.
  return value
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/ (?:index fund )?etf(?: shares)?$/, '')
}
function fundAlias(name: string, identity: USFundIdentity) {
  const a = fundTitle(name)
  if (/[?�]/.test(name) || a.length < 10 || !identity.isin.startsWith('US')) return false
  return (
    name.toLowerCase() === identity.name.toLowerCase() ||
    (a === fundTitle(identity.name) &&
      /\betf(?: shares)?$/i.test(name) &&
      /\betf(?: shares)?$/i.test(identity.name))
  )
}
function ticker(item: WorldItem) {
  if (item.kind === 'etf' || item.kind === 'stock') return item.symbol.replace(/\.([A-Z])$/, '-$1')
  if (item.kind !== 'security') return
  if (/^[A-Z]{1,6}$/.test(item.symbol)) return item.symbol
  if (item.category === '优先股及存托份额' && /^[A-Z]{1,5}\$[A-Z]{1,2}$/.test(item.symbol))
    return item.symbol.replace('$', '-P')
}
export { ticker as usReferenceTicker, sameSecurity as matchesUSSecurity }
function positive(n: number | undefined) {
  return n !== undefined && Number.isFinite(n) && n > 0
}

/** Called only on the public US path, after loading the independent fund
 * directory. Do not mutate the shared multi-market quote cache. */
export function finishUSReferences(
  book: WorldBook,
  data: ReadonlyMap<string, DojoRow>,
  now: number,
  identities: ReadonlyMap<string, USFundIdentity>,
  remaining?: Map<string, DojoRow>,
) {
  const days = dojoDates('US', now),
    notes = [...book.notes]
  const blocked = new Set<string>(),
    termsConflict = new Set<string>()
  const seen = new Set<string>(),
    ambiguous = new Set<string>()
  for (const item of book.items) {
    const code = ticker(item) ?? item.symbol
    if (seen.has(code)) ambiguous.add(code)
    seen.add(code)
  }
  let count = 0
  const items = book.items.map((item) => {
    if (item.quote || item.kind === 'stock' || !isUS(item)) return item
    const code = ticker(item)
    if (!code || ambiguous.has(code)) return item
    const row = data.get(code),
      identity = identities.get(item.id)
    if (
      !row ||
      row.symbol !== code ||
      row.currency !== 'USD' ||
      referenceVenue(row) !== item.exchange ||
      !days.includes(row.date)
    )
      return item
    if (item.kind === 'etf') {
      if (row.kind !== 'etf' || !matchesInstrument({ ...item, kind: 'etf', currency: 'USD' }))
        return item
      if (
        identity &&
        row.isin &&
        (identity.isin !== row.isin || (item.isin && item.isin !== identity.isin))
      ) {
        blocked.add(code)
        return { ...item, note: '两份资料的 ISIN 不一致，保留目录，不显示参考价。' }
      }
      if (conflictingUSFund(item, row, identity)) {
        termsConflict.add(code)
        return { ...item, note: '品种或杠杆信息不一致，保留目录，不显示参考价。' }
      }
      if (!identity || !row.isin) return item
      return !item.isin && validIsin(identity.isin) && fundAlias(item.name, identity)
        ? { ...item, isin: identity.isin }
        : item
    }
    if (
      item.kind !== 'security' ||
      item.referenceShares ||
      item.id !== [item.exchange, 'security', item.symbol.replaceAll('$', '_'), 'USD'].join(':') ||
      row.date !== days[0] ||
      (row.listed && row.listed > row.date) ||
      !positive(row.price) ||
      !positive(row.amount) ||
      !positive(row.volume) ||
      (item.isin && item.isin !== row.isin) ||
      !sameSecurity(item, row, identity)
    )
      return item
    count++
    // Never attribute an issuer's equity capitalisation to its warrants,
    // preferred series or notes. Keep kind=security and the listing's ID.
    return {
      ...item,
      quote: referenceQuote(item.id, { ...row, totalShares: undefined, marketCap: undefined }),
    }
  })
  if (count)
    notes.push(
      'AlphaDojo 另核实 ' + count + ' 项只读证券的交易日参考价（' + days[0] + '）。不用于记账。',
    )
  if (blocked.size)
    notes.push('另有 ' + blocked.size + ' 个 ETF 的 ISIN 不一致，未采用这些参考价。')
  if (termsConflict.size)
    notes.push('另有 ' + termsConflict.size + ' 个 ETF 的品种或杠杆信息不一致，未采用这些参考价。')
  const source =
    count && !book.source.includes('AlphaDojo') ? book.source + ' + AlphaDojo' : book.source
  const allowed =
    blocked.size || ambiguous.size || termsConflict.size
      ? new Map(
          [...data].filter(
            ([key]) => !blocked.has(key) && !ambiguous.has(key) && !termsConflict.has(key),
          ),
        )
      : data
  const priced = attachFundReferences({ ...book, items, notes, source }, allowed, now)
  const result = attachExtraUSReferences(priced, allowed, days[0], identities)
  // Carry forward only the unique quote rows that survived every earlier
  // veto. The registry pass cannot undo a conflicting ISIN, class or symbol.
  if (remaining)
    for (const item of result.items) {
      if (item.quote || item.note) continue
      const symbol = ticker(item)
      const row = symbol && allowed.get(symbol)
      if (row && row.symbol === symbol) remaining.set(item.id, row)
    }
  return result
}
