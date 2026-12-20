import type { WorldBook, WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import type { USRegisteredIssuer } from './usRegistry'

// SEC 8-A (1661059, 2026-12-11) and 6-K (1873454, 2026-12-09).
// Only the issuer disclosures are shared with the earlier directory notice.
export const avereDisclosure = {
  sector: '医疗健康',
  detail: '生物制药 · 炎症性疾病药物研发',
  cik: 1661059,
  href: 'https://www.sec.gov/Archives/edgar/data/1661059/000110465926123934/tm2623032-12_424b3.htm',
}
export const formindDisclosure = {
  sector: '信息技术',
  detail: '教育科技 · 智能评测与教学软件',
  cik: 1873454,
  href: 'https://www.sec.gov/Archives/edgar/data/1873454/000152013826000566/ex99-1.htm',
}

// Nasdaq Trader ECA 2026-933 / 2026-925. These entries stand on their own.
// The former symbols are vetoes only; they are never used for a lookup.
const listings = new Map([
  [
    'AVRX',
    {
      ...avereDisclosure,
      issuer: 'Avere Therapeutics, Inc.',
      title: 'Avere Therapeutics, Inc. - Common Stock',
      board: '纳斯达克全球市场',
      conflict: 'NXTC',
    },
  ],
  [
    'FMND',
    {
      ...formindDisclosure,
      issuer: 'Formind Group Inc.',
      title: 'Formind Group Inc. - Class A Ordinary Shares',
      board: '纳斯达克资本市场',
      conflict: 'RYET',
    },
  ],
])
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const firstDirectory = Date.parse('2026-12-14T02:32Z') // Dec 13, 21:32 ET
const firstClose = Date.parse('2026-12-14T21:00Z')
const effective = '2026-12-14'

function listing(item: WorldItem) {
  const info = listings.get(item.symbol)
  if (
    info &&
    item.market === 'US' &&
    item.exchange === 'NASDAQ' &&
    item.kind === 'stock' &&
    item.id === 'NASDAQ:stock:' + item.symbol + ':USD' &&
    item.currency === 'USD' &&
    item.name === info.title &&
    item.ref === item.symbol
  )
    return info
}

// A vendor can relabel historical data to a current ticker. Do not pass
// pre-conversion units to any public pricing pass. Leave the original master
// untouched for the independent gap scan and other markets.
export function independentUSRows(book: WorldBook, master: ReadonlyMap<string, DojoRow>) {
  let clean: Map<string, DojoRow> | undefined
  for (const item of book.items) {
    if (!listing(item)) continue
    const row = master.get(item.symbol)
    if (!row) continue
    if (row.date < effective) {
      clean ??= new Map(master)
      clean.delete(item.symbol)
    } else if (row.date === effective || row.priorShares?.some((s) => s.date < effective)) {
      clean ??= new Map(master)
      clean.set(item.symbol, {
        ...row,
        priorShares: row.priorShares?.filter((s) => s.date >= effective),
        ...(row.date === effective && { previous: undefined, change: undefined }),
      })
    }
  }
  return clean ?? master
}

// The issuer confirmed a special distribution of TORM shares in New York.
// Until the provider supplies an adjustment, keep later price comparisons
// on the same side of the ex-date, including in the regular quote path.
export function specialDistributionDate(item: WorldItem) {
  if (
    item.id === 'NYSE:stock:HAFN:USD' &&
    item.symbol === 'HAFN' &&
    item.name === 'Hafnia Limited Common Shares'
  )
    return '2026-12-18'
}

export function newUSHistoryFloor(item: WorldItem) {
  if (listing(item)) return Date.parse(effective) / 1000
  const exDate = specialDistributionDate(item)
  if (exDate) return Date.parse(exDate) / 1000
}

// Dated pre-trade business evidence only. Actual trades, issuer data, a
// different share class, a conflicting registry or an expired scan all veto it.
export function reviewUSNewListings(
  book: WorldBook,
  now: number,
  registry?: ReadonlyMap<string, USRegisteredIssuer>,
): WorldBook {
  const created = Date.parse(book.asOf)
  if (
    book.market !== 'US' ||
    book.partial ||
    !book.referenceBars ||
    !book.source.startsWith('Nasdaq Trader + ') ||
    !(created >= firstDirectory && created <= now && now < firstClose)
  )
    return book
  const day = eastern.format(created)
  let count = 0
  const items = book.items.map((item, index): WorldItem => {
    const info = listing(item)
    if (
      !info ||
      item.category !== '股票' ||
      item.board !== info.board ||
      item.usNonCommon ||
      item.sector !== '未分类' ||
      item.usBusiness ||
      item.industry ||
      item.alias ||
      item.quote ||
      item.referenceShares ||
      item.isin ||
      item.note ||
      item.nasdaqStatus?.code !== 'D' ||
      item.nasdaqStatus.asOf !== day ||
      item.usGap?.source !== 'AlphaDojo' ||
      item.usGap.reason !== 'noRow' ||
      item.usGap.date !== '2026-12-11' ||
      book.items.some(
        (i, n) => i.symbol === info.conflict || (n !== index && i.symbol === item.symbol),
      )
    )
      return item
    const sec = registry?.get(item.symbol)
    if (
      sec &&
      (sec.cik !== info.cik ||
        sec.exchange !== 'NASDAQ' ||
        sec.name.toUpperCase() !== info.issuer.toUpperCase())
    )
      return item
    count++
    const { sector, detail, cik, href } = info
    return {
      ...item,
      sector,
      industry: detail,
      usBusiness: { source: 'issuer', asOf: '2026-12-13', detail, cik, href },
    }
  })
  return count
    ? {
        ...book,
        items,
        notes: [
          ...book.notes,
          '另按发行人披露核对 ' +
            count +
            ' 个新代码的业务。名册出现新代码不代表已有成交，不沿用旧股行情或股本。',
        ],
      }
    : book
}
