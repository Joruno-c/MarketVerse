import { restrictedUSCounter, type WorldBook, type WorldItem } from '@marketverse/shared'
import { avereDisclosure, formindDisclosure } from './usNewListings'

// Rechecked on the New York directory of 2026-12-13 against Nasdaq Trader
// ECA 2026-933 and 2026-925. The planned symbols below are never aliases.
const reviews = new Map([
  [
    'NXTC',
    {
      board: '纳斯达克全球市场',
      next: 'AVRX',
      ...avereDisclosure,
      action: '合并涉及 3 股旧股换 1 股新股',
    },
  ],
  [
    'RYET',
    {
      board: '纳斯达克资本市场',
      next: 'FMND',
      ...formindDisclosure,
      action: '公司计划将 30 股合为 1 股，并重分类为 A 类普通股',
    },
  ],
])
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const reviewed = '2026-12-13'
const effective = '2026-12-14'
const unchanged = (b: WorldBook) => b

// Split before sending any ticker to an external provider or matching any
// profile. Reinsert the exchange rows in order in every published snapshot.
export function isolateUSTransitions(book: WorldBook) {
  const held: { index: number; item: WorldItem }[] = []
  book.items.forEach((item, index) => {
    if (!restrictedUSCounter(item)) return
    const {
      id,
      market,
      exchange,
      name,
      symbol,
      ref,
      currency,
      kind,
      category,
      board,
      nasdaqStatus,
    } = item
    held.push({
      index,
      item: {
        id,
        market,
        exchange,
        name,
        symbol,
        ref,
        currency,
        kind,
        category,
        board,
        nasdaqStatus,
        sector: '未分类',
        note: '名册中的新名称与旧代码并列。仅供查阅，不沿用旧股报价、历史或股本。',
      },
    })
  })
  if (!held.length) return { directory: book, restore: unchanged, review: unchanged }
  const directory = { ...book, items: book.items.filter((i) => !restrictedUSCounter(i)) }
  function restore(snapshot: WorldBook): WorldBook {
    const items = snapshot.items.slice()
    for (const { index, item } of held) items.splice(index, 0, item)
    return { ...snapshot, items }
  }
  // A dated business explanation only for the exact reviewed public scan.
  // Stale, conflicting or opt-in snapshots retain just the read-only notice.
  function review(snapshot: WorldBook, now: number): WorldBook {
    const created = Date.parse(book.asOf)
    if (
      book.source !== 'Nasdaq Trader' ||
      book.partial ||
      snapshot.partial ||
      !snapshot.referenceBars ||
      !Number.isFinite(created) ||
      !Number.isFinite(now) ||
      created > now ||
      now - created >= 2 * 86400000 ||
      eastern.format(created) !== reviewed ||
      eastern.format(now) > effective
    )
      return snapshot
    const items = snapshot.items.slice()
    let count = 0
    for (const { index, item } of held) {
      const original = book.items[index]
      const current = items[index]
      const match = reviews.get(item.symbol)
      if (
        !match ||
        !current ||
        !restrictedUSCounter(current) ||
        current.id !== item.id ||
        original.quote ||
        original.referenceShares ||
        original.usNonCommon ||
        original.isin ||
        original.industry ||
        original.usBusiness ||
        original.alias ||
        original.sector !== '未分类' ||
        item.ref !== item.symbol ||
        item.category !== '股票' ||
        item.board !== match.board ||
        item.nasdaqStatus?.code !== 'D' ||
        item.nasdaqStatus.asOf !== reviewed ||
        current.usGap?.source !== 'AlphaDojo' ||
        current.usGap.reason !== 'terms' ||
        current.usGap.date !== '2026-12-11' ||
        book.items.some(
          (i, n) => i.symbol === match.next || (n !== index && i.symbol === item.symbol),
        )
      )
        continue
      const { sector, detail, cik, href, next, action } = match
      count++
      items[index] = {
        ...current,
        sector,
        industry: detail,
        usBusiness: { source: 'issuer', asOf: reviewed, detail, cik, href },
        note:
          '美东 ' +
          reviewed +
          ' 名册中的新名称与旧代码并列。' +
          action +
          '。纳斯达克公告列出的代码切换日为 ' +
          effective +
          '，拟用代码 ' +
          next +
          '。仅供查阅，不沿用旧股报价、历史或股本。',
      }
    }
    return count
      ? {
          ...snapshot,
          items,
          notes: [
            ...snapshot.notes,
            '另按发行人披露说明 ' + count + ' 项代码变更期间的业务，未沿用原证券行情。',
          ],
        }
      : snapshot
  }
  return { directory, restore, review }
}
