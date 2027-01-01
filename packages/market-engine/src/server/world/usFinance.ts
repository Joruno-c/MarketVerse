import type { WorldBook } from '@marketverse/shared'
import type { WorldOptions } from './types'
import { ProviderError } from '../../provider'
import { safeLabel, worldText } from './usTransport'
import { reviewedBusiness } from './usBusinessEvidence'
import { priceReviews } from './usPriceEvidence'
import {
  financeStatusColumn,
  csvRows,
  financeIndustry,
  financeTheme,
  financeSectors,
} from './usFinanceTaxonomy'

export type USCompanyProfile = {
  name: string
  sector: string
  industry: string
  country: string
  isin: string
}
type Row = {
  name: string
  sector: string
  industry?: string
  isin?: string
  profile?: USCompanyProfile
  capitalIsin?: string
}
export type USFundIdentity = { name: string; isin: string }
export type USCapitalIdentity = USFundIdentity & { uniqueEquity?: true }
// ISO 6166 doubles every second decimal digit, starting to the left of
// the final check digit. Never attach an unchecked external identifier.
export function validIsin(code: string) {
  if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(code)) return false
  const digits = code.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))
  let total = 0
  for (let i = 0; i < digits.length; i++) {
    const digit = Number(digits[i]) * ((digits.length - i) % 2 ? 1 : 2)
    total += digit > 9 ? digit - 9 : digit
  }
  return total % 10 === 0
}
type Source = { kind: 'stock' | 'etf'; venue: string; file: string; mic: string }
const venues: Record<string, [string, string]> = {
  NMS: ['NASDAQ', 'XNAS'],
  NCM: ['NASDAQ', 'XNAS'],
  NGM: ['NASDAQ', 'XNAS'],
  NYQ: ['NYSE', 'XNYS'],
  ASE: ['NYSEAMERICAN', 'XASE'],
  PCX: ['ARCA', 'ARCX'],
  BTS: ['BATS', 'BATS'],
}
const sources: Source[] = []
for (const kind of ['stock', 'etf'] as const) {
  for (const file of kind === 'stock'
    ? ['NMS', 'NYQ', 'ASE', 'NCM', 'NGM']
    : ['PCX', 'BTS', 'NGM', 'NMS', 'NYQ']) {
    const [venue, mic] = venues[file]
    sources.push({ kind, file, venue, mic })
  }
}
function normalize(raw: string, fund: boolean) {
  let s = raw.normalize('NFKC').toLowerCase().replaceAll('&', ' and ').trim()
  if (!fund) {
    s = s
      .replace(/\s+(?:-\s*)?(?:ads|adr)s?\b.*$/, '')
      .replace(/\s+(?:-\s*)?new york registry shares?.*$/, '')
      .replace(/\s+(?:-\s*)?series [a-z] common stock\b.*$/, '')
    s = s.replace(
      /\s+(?:-\s*)?(?:american deposit(?:a|o)ry (?:shares?|receipts?)|class [a-z](?:[\s.-]|$)|(?:ordinary|common|voting|non-voting) (?:shares?|stock)|shares? of (?:beneficial|common)).*$/,
      '',
    )
    s = s
      .trim()
      .replace(/\bn\.?v\.?$/, 'nv')
      .replace(/\bs\.?a\.?$/, 'sa')
  }
  s = s
    .replace(/^(?:the|a)\s+/, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!fund)
    s = s.replace(
      /(?: (?:corporation|corp|inc|incorporated|plc|co|company|ltd|limited|sa|nv|llc|ag|se|lp))+$/,
      '',
    )
  return s.replaceAll(' ', '')
}
export function sameListedName(listing: string, source: string, fund = false) {
  const share = /\b(?:class|series)\s+([a-z0-9]+)\b/i
  const a = share.exec(listing)?.[1],
    b = share.exec(source)?.[1]
  if (a && b && a.toUpperCase() !== b.toUpperCase()) return false
  const ref = normalize(source, fund)
  if (ref.length < 2) return false
  if (normalize(listing, fund) === ref) return true
  if (!fund) return false
  // Nasdaq often prefixes an ETF's exact legal name with its trust's name.
  const separate = listing.split(' - ')
  return separate.length === 2 && ref.length >= 12 && normalize(separate[1], true) === ref
}

export function parseFinanceUS(text: string, s: Source, stockNumbers?: string[]) {
  const rows = csvRows(text)
  const head = rows.next().value ?? []
  const fund = s.kind === 'etf'
  const cc = fund ? 2 : 3,
    last = financeStatusColumn(head, fund)
  if (
    head[0] !== 'symbol' ||
    head[1] !== 'name' ||
    head[cc] !== 'currency' ||
    last < 0 ||
    head[7] !== 'exchange' ||
    head[8] !== 'mic' ||
    head[4] !== (fund ? 'category_group' : 'sector') ||
    head[fund ? 5 : 6] !== (fund ? 'category' : 'industry')
  )
    throw new ProviderError('offline')
  const values = new Map<string, Row>(),
    seen = new Set<string>()
  const country = head.indexOf('country'),
    stockIsin = head.indexOf('isin')
  const companyFields =
    !fund &&
    country >= 0 &&
    country === head.lastIndexOf('country') &&
    stockIsin >= 0 &&
    stockIsin === head.lastIndexOf('isin')
  for (const cols of rows) {
    // Even another symbol with incomplete taxonomy or in a different market
    // tier vetoes a unique-equity assertion. Never use it as positive proof.
    if (companyFields && stockNumbers && validIsin(cols[stockIsin]))
      stockNumbers.push(cols[stockIsin])
    if (
      cols.length !== head.length ||
      cols[7] !== s.file ||
      cols[8] !== s.mic ||
      cols[last] !== 'False' ||
      cols[cc] !== 'USD'
    )
      continue
    const symbol = cols[0].replace(/-([A-Z])$/, '.$1')
    const name = safeLabel(cols[1], 260)
    if (!name || !/^[A-Z0-9]{1,10}(?:\.[A-Z])?$/.test(symbol)) continue
    if (seen.has(symbol)) {
      values.delete(symbol)
      continue
    }
    seen.add(symbol)
    const sector = fund ? '指数基金' : financeSectors.get(cols[4])
    const industry = fund ? financeTheme(cols[4], cols[5]) : financeIndustry(cols[6])
    const isin = fund && head[9] === 'isin' && validIsin(cols[9]) ? cols[9] : undefined
    // Identity conflicts are relevant even if our category dictionary has no translation.
    if (!sector || (!industry && !isin)) continue
    // Keep these identifiers private to the independent review paths.
    // In particular, never turn an equity ISIN into a price or a public field.
    const profile =
      companyFields &&
      industry &&
      (reviewedBusiness.has(symbol) || priceReviews.has(symbol)) &&
      validIsin(cols[stockIsin]) &&
      safeLabel(cols[country])
        ? {
            name,
            sector: cols[4],
            industry: cols[6],
            country: cols[country],
            isin: cols[stockIsin],
          }
        : undefined
    const capitalIsin =
      companyFields &&
      cols[country] === 'United States' &&
      /^US/.test(cols[stockIsin]) &&
      validIsin(cols[stockIsin]) &&
      !/\b(?:REITs?|trusts?|funds?|ETFs?)\b/i.test(cols[6])
        ? cols[stockIsin]
        : undefined
    values.set(symbol, { name, sector, industry, isin, profile, capitalIsin })
  }
  return values
}
type Memo = { at: number; rows: Map<string, Row>; stockNumbers: string[] }
const cache = new WeakMap<typeof fetch, Map<string, Memo>>()
async function getFile(s: Source, o: WorldOptions) {
  const files = cache.get(o.request) ?? new Map<string, Memo>()
  cache.set(o.request, files)
  const key = (s.kind === 'etf' ? 'etfs' : 'equities') + '/' + s.file + '.csv'
  const previous = files.get(key)
  if (previous && o.now >= previous.at && o.now - previous.at < 6 * 3600_000) return previous
  const url = new URL(
    'https://raw.githubusercontent.com/JerBouma/FinanceDatabase/main/database/' + key,
  )
  const text = await worldText(o, url, {
    pace: 1150,
    maxBytes: 8 * 1024 * 1024,
    completeFile: true,
  })
  const stockNumbers: string[] = []
  const entry = { at: o.now, rows: parseFinanceUS(text, s, stockNumbers), stockNumbers }
  files.set(key, entry)
  return entry
}
export async function enrichFinanceUS(
  book: WorldBook,
  o: WorldOptions,
  fundIdentities?: Map<string, USFundIdentity>,
  profiles?: Map<string, USCompanyProfile>,
  capital?: Map<string, USCapitalIdentity>,
) {
  const universe = book.items.filter(
    (x) =>
      x.kind === 'etf' ||
      (fundIdentities && x.kind === 'security' && x.category === '交易所交易票据') ||
      (x.kind === 'stock' && (!x.industry || x.sector === '未分类')),
  )
  if (!universe.length) return book
  const keys = new Set(
    universe.map((x) => x.exchange + '/' + (x.kind === 'security' ? 'etf' : x.kind)),
  )
  const files = sources.filter((s) => keys.has(s.venue + '/' + s.kind))
  if (!files.length) return book
  const all = new Map<string, Row>(),
    seen = new Set<string>()
  const numbers = new Set<string>(),
    duplicated = new Set<string>()
  let equityFiles = 0
  let errors = 0
  for (const [index, s] of files.entries()) {
    o.signal?.throwIfAborted()
    try {
      const { rows: data, stockNumbers } = await getFile(s, o)
      if (capital && s.kind === 'stock' && stockNumbers.length) {
        equityFiles++
        for (const isin of stockNumbers) {
          if (numbers.has(isin)) duplicated.add(isin)
          numbers.add(isin)
        }
      }
      for (const [symbol, row] of data) {
        const key = s.venue + '/' + s.kind + '/' + symbol
        if (seen.has(key)) {
          all.delete(key)
          continue
        }
        seen.add(key)
        all.set(key, row)
      }
    } catch (e) {
      o.signal?.throwIfAborted()
      errors++
      if (e instanceof ProviderError && ['throttled', 'unconfigured'].includes(e.code)) break
    }
    if (index === 0 || index === 4)
      o.publish?.({
        ...book,
        partial: true,
        notes: [
          ...book.notes,
          '正在校对上市公司和 ETF 分类 ' + (index + 1) + ' / ' + files.length + '。',
        ],
      })
  }
  let stocks = 0,
    funds = 0
  const allEquities = equityFiles === sources.filter((s) => s.kind === 'stock').length
  const items = book.items.map((item) => {
    const fund = item.kind === 'etf'
    if ((profiles || capital) && item.kind === 'stock') {
      const record = all.get(item.exchange + '/stock/' + item.symbol)
      if (record?.profile) profiles?.set(item.id, record.profile)
      if (record?.capitalIsin && !item.referenceShares && !item.quote && item.category === '股票') {
        const identity: USCapitalIdentity = { name: record.name, isin: record.capitalIsin }
        if (allEquities && !duplicated.has(identity.isin)) identity.uniqueEquity = true
        capital?.set(item.id, identity)
      }
    }
    if (
      fundIdentities &&
      (fund || (item.kind === 'security' && item.category === '交易所交易票据'))
    ) {
      const evidence = all.get(item.exchange + '/etf/' + item.symbol)
      if (evidence?.isin) fundIdentities.set(item.id, { name: evidence.name, isin: evidence.isin })
    }
    if (!fund && (item.kind !== 'stock' || (item.industry && item.sector !== '未分类'))) return item
    const match = all.get(item.exchange + '/' + item.kind + '/' + item.symbol)
    if (!match || !sameListedName(item.name, match.name, fund)) return item
    if (item.isin && match.isin && item.isin !== match.isin) return item
    if (!match.industry) return item
    if (fund) funds++
    else stocks++
    const sector = item.sector === '未分类' ? match.sector : item.sector
    const industry =
      fund && item.industry && !match.industry.includes(item.industry)
        ? item.industry + ' · ' + match.industry
        : match.industry
    return { ...item, sector, industry, ...(match.isin && !item.isin ? { isin: match.isin } : {}) }
  })
  const notes = [
    ...book.notes,
    'FinanceDatabase 按挂牌所、代码及名称补充 ' +
      stocks +
      ' 个股票行业和 ' +
      funds +
      ' 个 ETF 类别。',
  ]
  if (errors) notes.push('部分细分资料暂不可用，保留已有分类。')
  return { ...book, items, notes }
}
