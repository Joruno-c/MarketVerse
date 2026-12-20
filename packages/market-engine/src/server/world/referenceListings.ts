import { matchesInstrument, type WorldItem, type WorldBook } from '@marketverse/shared'
import type { WorldOptions } from './types'
import { dojoDates, dojoQuotes, type DojoRow } from './dojo'
import { attachReferenceShares, referenceQuote } from './referenceQuote'
import { sameListedName, validIsin } from './usFinance'
import { isUS, plain } from './usQuotes'
import { sameCompany } from './asiaIndustry'
import { financeIndustry } from './usFinanceTaxonomy'
import { independentUSRows } from './usNewListings'

// The profile names are independent of the exchange list. Do not infer a
// listing from a fuzzy prefix, a Chinese nickname, or a US tape code alone.
const venues = new Map([
  ['OQ/NasdaqGS', 'NASDAQ'],
  ['OQ/NasdaqGM', 'NASDAQ'],
  ['OQ/NasdaqCM', 'NASDAQ'],
  ['N/NYSE', 'NYSE'],
  ['AM/NYSE American', 'NYSEAMERICAN'],
  ['AM/NYSEArca', 'ARCA'],
  ['AM/Cboe US', 'BATS'],
  ['AM/TXSE', 'TXSE'],
])
export function referenceVenue(row: Pick<DojoRow, 'exchange' | 'venue'>) {
  return venues.get(row.exchange + '/' + row.venue)
}
const groups = new Map([
  ['Technology', '信息技术'],
  ['Basic Materials', '原材料'],
  ['Industrials', '工业'],
  ['Consumer Cyclical', '可选消费'],
  ['Consumer Defensive', '必选消费'],
  ['Financial Services', '金融'],
  ['Healthcare', '医疗健康'],
  ['Energy', '能源'],
  ['Utilities', '公用事业'],
  ['Real Estate', '房地产'],
  ['Communication Services', '通信服务'],
])
function localCategory(item: WorldItem, row: DojoRow) {
  if (item.kind !== 'stock') return item
  item = attachReferenceShares(item, row)
  const group = row.sector && groups.get(row.sector)
  if (!group) return item
  const unknown = /^待分类$|^未分类$/.test(item.sector)
  if (!unknown && (item.industry || item.sector !== group)) return item
  const industry = row.industry && (financeIndustry(row.industry) ?? row.industry)
  return {
    ...item,
    sector: unknown ? group : item.sector,
    industry: item.industry || industry || undefined,
  }
}

function corporateName(value: string) {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+(?:\(new\)|new|\(reit\)|\(the\))(?=\s+(?:common|ordinary|class)\b)/i, '')
    .replace(/\bSoci[eé]t[eé] Anonyme\b/gi, 'SA')
    .replace(/\bNational Association\b/gi, 'N.A.')
    .replace(/(?:\s+-)?\s+American Depository Shares?\b.*$/i, '')
    .trim()
}

function fundName(value: string) {
  return value
    .replace(/^.+?\b(?:ETF Trust|Trust|Trust [IVX]+|Funds)\s+-\s+(?=.{10})/i, '')
    .replace(/\s+ETF(?: Shares)?$/i, '')
    .replace(/([123]X) Shares$/i, '$1')
    .trim()
}
export function compareNames(item: WorldItem, company: string) {
  const fund = item.kind === 'etf'
  if (sameListedName(item.name, company, fund)) return true
  if (fund) {
    // The exchange and issuer use these two exact names for QQQ.
    if (
      item.symbol === 'QQQ' &&
      item.name === 'Invesco QQQ Trust, Series 1' &&
      company === 'Invesco QQQ Trust'
    )
      return true
    const a = fundName(item.name),
      b = fundName(company)
    return a.length >= 8 && sameListedName(a, b, true)
  }
  return sameListedName(corporateName(item.name), corporateName(company))
}
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
function readOnlyFund(item: WorldItem) {
  // Closed-end funds may be quoted in the source equity file. Never
  // promote them to common stock or permit ledger writes for them.
  return (
    item.kind === 'security' &&
    item.category === '基金或信托证券' &&
    isUS(item) &&
    /^[A-Z]{1,6}$/.test(item.symbol) &&
    item.id === [item.exchange, 'security', item.symbol, 'USD'].join(':')
  )
}
function usCode(item: WorldItem) {
  return item.symbol.replace(/\.([A-Z])$/, '-$1')
}
// Legacy stock IDs can represent trust units or depositary preferred shares.
// Preserve the price for that listing, never the issuer's ordinary share base.
function withoutUSCapital(item: WorldItem) {
  if (!item.usNonCommon || (!item.referenceShares && item.quote?.marketCap === undefined))
    return item
  const clean = { ...item }
  delete clean.referenceShares
  if (item.quote) {
    clean.quote = { ...item.quote }
    delete clean.quote.marketCap
  }
  return clean
}
export function attachUSReferences(
  book: WorldBook,
  data: ReadonlyMap<string, DojoRow>,
  now: number,
) {
  const days = dojoDates('US', now)
  const dates = new Set<string>()
  let eligible = 0,
    count = 0,
    classified = 0,
    localized = 0
  let funds = 0
  const items = book.items.map((entry) => {
    const listing = withoutUSCapital(entry)
    // An ISIN conflict can only be ruled out after FinanceDatabase loads.
    // Never publish provisional fund quotes that could later be withdrawn.
    if (listing.kind === 'etf') return listing
    if (listing.usNonCommon && listing.usNonCommon !== 'trust') return listing
    const readOnly = readOnlyFund(listing)
    if (
      !readOnly &&
      (!plain(listing) ||
        listing.kind !== 'stock' ||
        !matchesInstrument({ ...listing, kind: listing.kind, currency: 'USD' }))
    )
      return listing
    if (!readOnly) eligible++
    const ticker = usCode(listing)
    const row = data.get(ticker)
    if (
      !row ||
      row.symbol !== ticker ||
      row.currency !== 'USD' ||
      row.kind !== (readOnly ? 'stock' : listing.kind) ||
      referenceVenue(row) !== listing.exchange ||
      !days.includes(row.date) ||
      !row.company ||
      !compareNames(listing, row.company) ||
      (listing.isin && row.isin && listing.isin !== row.isin)
    )
      return listing
    if (readOnly) funds++
    const observation = listing.usNonCommon
      ? { ...row, marketCap: undefined, totalShares: undefined, priorShares: undefined }
      : row
    let item = localCategory(listing, observation)
    if (item.sector !== listing.sector) classified++
    if (!item.alias && /\p{Script=Han}/u.test(row.name)) {
      item = { ...item, alias: row.name }
      localized++
    }
    // Keep a timestamped quote from this trading day or a later one.
    if (item.quote && eastern.format(Date.parse(item.quote.timestamp)) >= row.date) return item
    dates.add(row.date)
    count++
    return { ...item, quote: referenceQuote(item.id, observation) }
  })
  const notes = [
    ...book.notes,
    count
      ? 'AlphaDojo 按挂牌所、代码、品种、美元币种和名称另匹配 ' +
        count +
        ' 项交易日参考价（' +
        [...dates].sort().join('、') +
        '）。目录中候选股票共 ' +
        eligible +
        ' 项，未标示复权方式。'
      : 'AlphaDojo 本批未补充可核实的美股参考价。',
  ]
  if (funds) notes.push('参考价中另含 ' + funds + ' 项基金或信托类证券，仍仅供查阅。')
  if (classified || localized)
    notes.push('按同一份主档补充 ' + classified + ' 项行业及 ' + localized + ' 个中文搜索别名。')
  return { ...book, items, notes, source: book.source + (count ? ' + AlphaDojo' : '') }
}
export async function supplementUS(
  book: WorldBook,
  o: WorldOptions,
): Promise<{
  book: WorldBook
  data?: ReadonlyMap<string, DojoRow>
  master?: ReadonlyMap<string, DojoRow>
}> {
  if (!book.items.some(plain)) return { book }
  o.publish?.({
    ...book,
    partial: true,
    notes: [...book.notes, '正在按交易日核对美股和 ETF 的公开参考报价。'],
  })
  try {
    const master = await dojoQuotes(o)
    const data = independentUSRows(book, master)
    return { book: attachUSReferences(book, data, o.now), data, master }
  } catch {
    o.signal?.throwIfAborted()
    return {
      book: {
        ...book,
        partial: true,
        notes: [...book.notes, 'AlphaDojo 交易日快照暂不可用，已保留目录及其他有效报价。'],
      },
    }
  }
}

export function attachCNReferences(
  items: Map<string, WorldItem>,
  data: ReadonlyMap<string, DojoRow>,
  now: number,
) {
  let count = 0,
    classified = 0
  const dates = new Set<string>(),
    days = dojoDates('CN', now)
  for (const [code, item] of items) {
    if (
      item.market !== 'CN' ||
      item.kind !== 'stock' ||
      item.currency !== 'CNY' ||
      !matchesInstrument({ ...item, kind: 'stock', currency: 'CNY' }) ||
      item.exchange === 'BSE' ||
      item.symbol.slice(0, 6) !== code
    )
      continue
    const sh = item.exchange === 'SSE'
    const symbol = code + (sh ? '.SS' : '.SZ')
    const row = data.get(symbol)
    if (
      !row ||
      row.symbol !== symbol ||
      row.currency !== 'CNY' ||
      row.kind !== 'stock' ||
      row.exchange !== (sh ? 'SH' : 'SZ') ||
      row.venue !== (sh ? 'Shanghai' : 'Shenzhen') ||
      !days.includes(row.date) ||
      !sameCompany(item.name, row.name) ||
      (item.isin && row.isin && item.isin !== row.isin)
    )
      continue
    let result = localCategory(item, row)
    if (item.sector !== result.sector) classified++
    // Only directories used after a whole venue request failed may be filled.
    // A reported but unpriced security could be halted.
    if (!item.quote && item.note?.startsWith('巨潮公司目录') && row.date === days[0]) {
      result = { ...result, quote: referenceQuote(item.id, row), note: '巨潮目录 · 交易状态待核实' }
      count++
      dates.add(row.date)
    }
    if (item !== result) items.set(code, result)
  }
  return { count, classified, dates: [...dates].sort() }
}

/** FinanceDatabase independently identifies the exact fund after matching
 * the exchange name. Only then can we fill a different sponsor spelling. */
export function attachFundReferences(
  book: WorldBook,
  data: ReadonlyMap<string, DojoRow>,
  now: number,
) {
  let count = 0,
    byId = 0,
    conflicts = 0
  const days = dojoDates('US', now),
    dates = new Set<string>()
  const items = book.items.map((i) => {
    if (
      i.quote ||
      i.kind !== 'etf' ||
      !plain(i) ||
      !matchesInstrument({ ...i, kind: 'etf', currency: 'USD' })
    )
      return i
    const code = usCode(i),
      row = data.get(code)
    if (
      !row ||
      row.symbol !== code ||
      row.currency !== 'USD' ||
      row.kind !== 'etf' ||
      referenceVenue(row) !== i.exchange ||
      !days.includes(row.date)
    )
      return i
    if (row.isin && i.isin && row.isin !== i.isin) {
      conflicts++
      return { ...i, note: '两份资料的 ISIN 不一致，保留目录，不显示参考价。' }
    }
    if (i.isin && row.isin === i.isin && validIsin(i.isin)) byId++
    else if (!row.company || !compareNames(i, row.company)) return i
    count++
    dates.add(row.date)
    return {
      ...i,
      ...(!i.alias && /\p{Script=Han}/u.test(row.name) ? { alias: row.name } : {}),
      quote: referenceQuote(i.id, row),
    }
  })
  const notes = [...book.notes]
  if (count)
    notes.push(
      '按挂牌所、代码、币种、品种和名称或 ISIN 补充 ' +
        count +
        ' 个 ETF 的交易日参考价（' +
        [...dates].sort().join('、') +
        '），其中 ' +
        byId +
        ' 个通过两份主档的 ISIN 复核。',
    )
  if (conflicts) notes.push('另有 ' + conflicts + ' 个 ETF 的 ISIN 不一致，未采用这些参考价。')
  return {
    ...book,
    items,
    notes,
    source:
      count && !book.source.includes('AlphaDojo') ? book.source + ' + AlphaDojo' : book.source,
  }
}
