import { matchesInstrument, type WorldBook, type WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import { referenceVenue } from './referenceListings'
import { referenceQuote } from './referenceQuote'
import { validIsin, type USFundIdentity } from './usFinance'

// An additional name check only. The caller still has to reject ambiguous
// tickers and conflicts in the second fund directory.
// Keep every word, number, punctuation mark and legal suffix.
function fold(value?: string) {
  return value?.trim().toLowerCase().replace(/\s+/g, ' ') ?? ''
}
const legal = /^.{2,} (?:inc\.?|incorporated|corp\.?|corporation|ltd\.?|limited|plc)$/
const classes =
  /\b(?:class|cl|series|ser|tranche|preferred|preference|pfd|deposit[ao]ry|adrs?|adss?|gdrs?|etns?|receipts?|warrants?|rights?|units?|convertible|beneficial)\b|存托|存託|优先股|權證|权证|认购权/
const strategy =
  /\b(?:inverse|short|long|leveraged?|bull(?:ish)?|bear(?:ish)?|daily|double|triple|ultra\w*|negative|positive)\b|\d\s*[x×]|\bx\s*\d|[+−-]\s*\d|%|倍|反向|做多|做空|杠杆|槓桿/
const states = new Set(
  'al ak az ar ca co ct de dc fl ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy'.split(
    ' ',
  ),
)
// A reused ticker can join a current fund profile to a quote still carrying
// the old note's name. Same ISIN in two master files cannot clear that veto.
export function conflictingUSFund(
  item: WorldItem,
  row: Pick<DojoRow, 'name' | 'shortName' | 'company'>,
  other?: USFundIdentity,
) {
  if (item.kind !== 'etf') return false
  let factor: number | undefined,
    direction = 0
  for (const [raw, abbreviated] of [
    [item.name, false],
    [row.company, false],
    [row.name, false],
    [other?.name, false],
    [row.shortName, true],
  ] as const) {
    if (!raw) continue
    const label = fold(raw.normalize('NFKC')).replaceAll('−', '-')
    if (/(?:^|[^a-z])etns?\b|\bexchange[- ]traded notes?\b|交易所交易票据/.test(label)) return true
    const x = /([+-]?\d+(?:\.\d+)?)\s*(?:x\b|×|倍)/.exec(label)?.[1]
    const inverse =
      /\b(?:inverse|bear|ultrashort|ultrapro\s*short)\b|做空|反向/.test(label) ||
      (x && (Number(x) < 0 || /\bshort(?![- ]term)\b/.test(label)))
    const bull = /\bbull\b|做多/.test(label) || (x && /\blong(?![- ]term)\b/.test(label))
    // A profile short name may end at the multiplier before "Short".
    const side = inverse ? -1 : bull || (x && !abbreviated) ? 1 : 0
    if (side && direction && side !== direction) return true
    if (side) direction = side
    if (x) {
      const current = Math.abs(Number(x))
      if (factor !== undefined && factor !== current) return true
      factor = current
    }
  }
  return false
}
function sameFund(name: string, company: string, short: string, title: string) {
  if (!company || [name, company, short, title].some((v) => strategy.test(v))) return false
  const suffix = /^(.{10,}?) (etf|index fund|fund)$/
  const a = suffix.exec(name),
    b = suffix.exec(company)
  // No interchangeable factors, dates, share classes or fund strategies.
  if (!a || !b || a[1] !== b[1] || (a[2] === 'etf') === (b[2] === 'etf')) return false
  if (title === name) return true
  if (short !== name || !/\p{Script=Han}/u.test(title)) return false
  // Localized names are never affirmative evidence. They may still expose
  // a different benchmark number or target date.
  const numbers = (s: string) =>
    s
      .normalize('NFKC')
      .match(/\d+(?:\.\d+)?/g)
      ?.join('|')
  const shown = numbers(title)
  return !shown || shown === numbers(name)
}
function sameStock(category: string, name: string, company: string, short: string, title: string) {
  if (category !== '股票' && category !== '房地产投资信托') return false
  if (!company) {
    const base = /^(.+?)(?: -)? (?:common stock|ordinary shares)$/.exec(name)?.[1]
    return category === '股票' && !!base && legal.test(base) && base === short && base === title
  }
  if (!legal.test(company)) return false
  const regional = /^(.+?) \(([a-z]{2})\)(?: -)? common stock$/.exec(name)
  if (regional) {
    const [, issuer, state] = regional
    return (
      category === '股票' &&
      issuer === company &&
      states.has(state) &&
      short === issuer + ' (' + state + ')' &&
      !Array.from(title.matchAll(/\(([a-z]{2})\)/g)).some((m) => m[1] !== state) &&
      (title === name || title === short || /\p{Script=Han}/u.test(title))
    )
  }
  if (category === '房地产投资信托') {
    if (name === company + ' reit common stock')
      return short === company + ' reit' && (title === name || /\p{Script=Han}/u.test(title))
    return title === name && name === company + ' (reit)'
  }
  // An issuer alone does not identify a subordinate voting share.
  const base = /^(.+?)(?: -)? (?:subordinate voting shares(?:, no par value)?|ord shares)$/.exec(
    name,
  )?.[1]
  return base === company && title === name
}

// The exchange and the daily title must agree on every class, group and
// jurisdiction character. The master issuer alone never identifies a series.
// A 31-character short name can only veto this match, never establish it.
function documentedStock(name: string, company: string, short: string, title: string) {
  if (
    !company ||
    !short ||
    (short !== title &&
      short !== company &&
      !(short.length === 31 && short === title.slice(0, 31))) ||
    /[^\x20-\x7e]|%|\b(?:etfs?|funds?|trust|reit|notes?|bonds?)\b/.test(name + ' ' + company) ||
    classes.test(company) ||
    /\bvoting\b/.test(company)
  )
    return false
  if (/^.{2,} (?:inc\.|corporation)$/.test(company)) {
    if (name === title + ' common stock' && title.startsWith(company + ' - ')) {
      const descriptor = title.slice(company.length + 3)
      return (
        descriptor === 'voting' ||
        (/^series (?:[0-9]|[a-z] [a-z]+(?: [a-z]+)? group)$/.test(descriptor) &&
          !classes.test(descriptor.slice(7)))
      )
    }
    if (
      (name === title + ' common stock' || name === title + ' common shares') &&
      title.startsWith(company + ' ')
    ) {
      const place = /^\(([a-z]+)\)$/.exec(title.slice(company.length + 1))?.[1]
      return !!place && (states.has(place) || place === 'delaware' || place === 'canada')
    }
  }
  if (name === title + ' - common stock' && /^.{2,} company \(the\)$/.test(title))
    return company === 'the ' + title.slice(0, -6)
  if (name === title + ' - ordinary shares' && /^.{2,} plc$/.test(title))
    return company === title.slice(0, -4) + ' public limited company'
  return false
}

export function extraUSNameMatch(item: WorldItem, row: DojoRow, latestDay: string | undefined) {
  if (
    item.market !== 'US' ||
    item.usNonCommon ||
    item.currency !== 'USD' ||
    row.currency !== 'USD' ||
    item.kind !== row.kind ||
    item.ref !== item.symbol ||
    item.symbol !== row.symbol ||
    !/^[A-Z]{1,6}$/.test(item.symbol) ||
    referenceVenue(row) !== item.exchange ||
    !matchesInstrument({ ...item, kind: row.kind, currency: 'USD' }) ||
    !latestDay ||
    row.date !== latestDay ||
    !row.listed ||
    row.listed > latestDay ||
    !(row.price > 0 && row.price < 1e9) ||
    !row.volume ||
    !Number.isSafeInteger(row.volume) ||
    row.volume <= 0 ||
    !row.amount ||
    !Number.isFinite(row.amount) ||
    row.amount <= 0 ||
    (item.isin && (!validIsin(item.isin) || (row.isin && item.isin !== row.isin))) ||
    (row.isin && !validIsin(row.isin))
  )
    return false
  const name = fold(item.name),
    company = fold(row.company),
    short = fold(row.shortName),
    title = fold(row.name)
  const names = [name, company, short, title]
  if (!name || !title || names.some((v) => /[?�]/.test(v))) return false
  if (/[^\x20-\x7e]/.test(name + company + short)) return false
  if (
    item.kind === 'stock' &&
    item.category === '股票' &&
    !item.note &&
    !item.isin &&
    !row.isin &&
    // An additional unit sanity check for this narrow fallback only.
    // Large intraday moves are left unpriced even when the name agrees.
    Math.abs((row.price * row.volume) / row.amount - 1) <= 0.1 &&
    documentedStock(name, company, short, title)
  )
    return true
  if (names.some((v) => classes.test(v))) return false
  // A shortened short_name cannot establish identity. It may only be
  // disregarded if both the complete long_name and exact quote title agree.
  if (
    company &&
    short &&
    short !== name &&
    short !== company &&
    !(short.length === 31 && title === name && short === name.slice(0, 31)) &&
    !name.endsWith(' common stock')
  )
    return false
  if (item.kind === 'etf') {
    if (
      item.category !== '交易所交易基金' ||
      (row.isin && !row.isin.startsWith('US')) ||
      (item.isin && !item.isin.startsWith('US'))
    )
      return false
    return sameFund(name, company, short, title)
  }
  return sameStock(item.category, name, company, short, title)
}

/** Last pass on the public US directory, after the ordinary matchers and
 * duplicate/ISIN vetoes. Only supplement missing prices. Never overwrite
 * current metadata or use a short name as the master company field. */
export function attachExtraUSReferences(
  book: WorldBook,
  allowed: ReadonlyMap<string, DojoRow>,
  latestDay: string | undefined,
  identities: ReadonlyMap<string, USFundIdentity>,
): WorldBook {
  if (!latestDay || book.market !== 'US') return book
  let stocks = 0,
    funds = 0
  const items = book.items.map((item) => {
    if (item.quote || (item.kind !== 'stock' && item.kind !== 'etf')) return item
    const row = allowed.get(item.symbol)
    if (!row || !extraUSNameMatch(item, row, latestDay)) return item
    if (item.kind === 'etf') {
      const other = identities.get(item.id)
      if (
        other &&
        (!validIsin(other.isin) ||
          !other.isin.startsWith('US') ||
          (row.isin && row.isin !== other.isin) ||
          (item.isin && item.isin !== other.isin) ||
          ![fold(item.name), fold(row.company)].includes(fold(other.name)))
      )
        return item
      funds++
    } else stocks++
    return {
      ...item,
      quote: referenceQuote(item.id, { ...row, marketCap: undefined, totalShares: undefined }),
    }
  })
  if (!stocks && !funds) return book
  return {
    ...book,
    items,
    source: book.source.includes('AlphaDojo') ? book.source : book.source + ' + AlphaDojo',
    notes: [
      ...book.notes,
      '按挂牌全名、证券主档及行情名称复核，另补充 ' +
        stocks +
        ' 项股票类和 ' +
        funds +
        ' 项 ETF 的交易日参考价（' +
        latestDay +
        '）。',
    ],
  }
}
