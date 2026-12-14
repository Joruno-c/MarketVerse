import type { WorldItem } from '@marketverse/shared'
import { issuerBusiness } from '@marketverse/shared'
import { marketSession, MINUTE } from '../../session'
import { dojoDates, type DojoRow } from './dojo'
import { attachReferenceShares } from './referenceQuote'
import { checkedMainlandName, checkedShares } from './mainlandShareNames'

type Report = {
  date: string
  tags: ReadonlyMap<string, { name: string; sector: string; industry: string }>
}
type Observation = {
  item: WorldItem
  listed: string
  full: string
  original: string
}
const proofs = new WeakMap<
  WorldItem,
  { master: DojoRow; signature: string; previousXD?: boolean }
>()

function fresh(at: number, now: number) {
  const phase = marketSession('CN', at)
  return (
    (phase === 'Open' || phase === 'Break') &&
    marketSession('CN', now) === phase &&
    at <= now &&
    now - at < 5 * MINUTE
  )
}

function money(n: unknown): n is number {
  return typeof n === 'number' && n > 0 && n < 1e9 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6
}
function positive(n: unknown): n is number {
  return typeof n === 'number' && n > 0 && n <= Number.MAX_SAFE_INTEGER
}

function title(o: Observation, row: DojoRow) {
  if (!/^[\u3400-\u9fff]{4}$/.test(row.name) || o.item.name !== 'XD' + row.name.slice(0, 3))
    return false
  if (o.item.symbol !== '688799.SH') return o.full === 'XD' + row.name
  // The extended and regular titles for this one observation differ by 大.
  // Never normalize that character away for other issuers or dates.
  return (
    o.item.quote?.timestamp.startsWith('2026-12-14T') &&
    row.date === '2026-12-11' &&
    o.listed === '2021-07-13' &&
    row.name === '华纳药厂' &&
    o.full === 'XD华纳大药厂' &&
    row.company === 'Hunan Warrant Pharmaceutical Co.,Ltd'
  )
}

function confirmed(item: WorldItem, code: string, o: Observation, row: DojoRow, now: number) {
  const q = item.quote
  if (
    !q ||
    o.item !== item ||
    o.original !== JSON.stringify(item) ||
    q.id !== item.id ||
    q.mode !== 'delayed' ||
    q.source !== '上交所 · 沪深快照' ||
    item.market !== 'CN' ||
    item.exchange !== 'SSE' ||
    item.currency !== 'CNY' ||
    item.kind !== 'stock' ||
    item.category !== '股票' ||
    item.symbol !== code + '.SH' ||
    item.id !== 'SSE:stock:' + item.symbol + ':CNY' ||
    item.ref !== '1.' + code ||
    item.board !== (code.startsWith('60') ? '沪市主板' : '科创板') ||
    item.sector !== '待分类' ||
    item.referenceShares ||
    item.industry ||
    item.alias !== undefined ||
    item.note ||
    item.cnPrevious ||
    item.industryFromIssuer ||
    (item.isin && item.isin !== row.isin)
  )
    return false
  const at = Date.parse(q.timestamp)
  if (!fresh(at, now)) return false
  const days = dojoDates('CN', at, 3)
  return (
    row.symbol === code + '.SS' &&
    row.kind === 'stock' &&
    row.exchange === 'SH' &&
    row.currency === 'CNY' &&
    row.venue === 'Shanghai' &&
    row.listed === o.listed &&
    row.listed <= days[2] &&
    row.date === days[0] &&
    title(o, row) &&
    money(row.price) &&
    positive(row.amount) &&
    positive(row.volume) &&
    Number.isSafeInteger(row.volume) &&
    positive(row.totalShares) &&
    Number.isSafeInteger(row.totalShares) &&
    positive(row.marketCap) &&
    Math.abs((row.totalShares * row.price) / row.marketCap - 1) < 0.002 &&
    row.priorShares?.length === 2 &&
    [0, 1].every(
      (i) =>
        row.priorShares?.[i]?.date === days[i + 1] && row.priorShares[i].count === row.totalShares,
    )
  )
}

/** Created once for one public directory. Evidence never crosses a batch or
 * follows a symbol to a different object. Prices remain exchange observations. */
export class ShanghaiXd {
  private readonly rows = new Map<string, Observation>()
  private readonly names = new Map<string, Observation>()

  candidate(code: string, name: string) {
    return name.startsWith('XD') || checkedMainlandName(code)
  }

  // parseMainland checked the complete 16-column batch, unique codes,
  // venue, listing day and clocks, including both ends of the lunch break.
  observe(item: WorldItem, row: unknown[], listed: string, session: 'Open' | 'Break') {
    const [
      code,
      name,
      price,
      previous,
      change,
      percent,
      volume,
      total,
      open,
      high,
      low,
      kind,
      sub,
      full,
    ] = row
    if (
      !item.quote ||
      item.name !== name ||
      typeof code !== 'string' ||
      typeof full !== 'string' ||
      kind !== 'ES' ||
      !money(price) ||
      !money(previous) ||
      !money(open) ||
      !money(high) ||
      !money(low) ||
      !positive(volume) ||
      !Number.isSafeInteger(volume) ||
      !positive(total) ||
      open < low ||
      open > high ||
      price < low ||
      price > high ||
      total / volume < low - 0.0001 ||
      total / volume > high + 0.0001 ||
      typeof change !== 'number' ||
      !(Math.abs(price - previous - change) < 1e-7) ||
      typeof percent !== 'number' ||
      !(Math.abs((price / previous - 1) * 100 - percent) <= 0.0051)
    )
      return
    const sh = item.exchange === 'SSE'
    if (sh) {
      if (
        !/^(60|68)\d{4}$/.test(code) ||
        sub !== (code.startsWith('60') ? 'ASH' : 'KSH') ||
        row[15] !== 'T111    '
      )
        return
    } else if (
      item.exchange !== 'SZSE' ||
      sub !== (code.startsWith('30') ? '3' : '1') ||
      row[15] !== (session === 'Break' ? 'B0     ' : 'T0     ')
    )
      return
    if (sh && /^XD[\u3400-\u9fff]{3}$/.test(name) && /^XD[\u3400-\u9fff]{4,5}$/.test(full))
      this.rows.set(code, { item, full, listed, original: JSON.stringify(item) })
    else if (checkedMainlandName(code))
      this.names.set(code, { item, full, listed, original: JSON.stringify(item) })
  }

  apply(
    items: Map<string, WorldItem>,
    master: ReadonlyMap<string, DojoRow>,
    report: Report | undefined,
    now: number,
  ) {
    if (!this.rows.size) return 0
    if (
      !report ||
      !/^20\d\d-(?:0[1-9]|1[0-2])$/.test(report.date) ||
      now - Date.parse(report.date + '-01') > 550 * 86400000
    ) {
      this.rows.clear()
      return 0
    }
    let matched = 0
    for (const [code, observed] of this.rows) {
      const item = items.get(code),
        row = master.get(code + '.SS'),
        tag = report.tags.get(code)
      if (
        !item ||
        !row ||
        !tag ||
        !tag.industry ||
        !tag.sector ||
        /待分类|未分类/.test(tag.sector) ||
        tag.name !== row.name ||
        report.date < observed.listed.slice(0, 7) ||
        report.date > row.date.slice(0, 7) ||
        !confirmed(item, code, observed, row, now)
      )
        continue
      const next = attachReferenceShares(
        { ...item, sector: tag.sector, industry: tag.industry, alias: tag.name },
        { ...row, priorShares: row.priorShares?.map((p) => ({ ...p })) },
      )
      if (!next.referenceShares) continue
      proofs.set(next, { master: row, signature: JSON.stringify([next, row]) })
      items.set(code, next)
      matched++
    }
    this.rows.clear()
    return matched
  }

  // Both CNI and the issuer fallback can add a classification to a shallow
  // copy. Require the very same exchange observation and no other changes.
  applyShares(
    items: Map<string, WorldItem>,
    master: ReadonlyMap<string, DojoRow>,
    report: Report | undefined,
    now: number,
  ) {
    let count = 0
    for (const [code, observed] of this.names) {
      const item = items.get(code),
        sh = code.startsWith('60')
      const row = master.get(code + (sh ? '.SS' : '.SZ'))
      if (
        !item ||
        !row ||
        !item.quote ||
        item.quote !== observed.item.quote ||
        !fresh(Date.parse(item.quote.timestamp), now) ||
        item.quote.source !== '上交所 · 沪深快照' ||
        item.quote.id !== item.id ||
        item.quote.mode !== 'delayed' ||
        item.exchange !== (sh ? 'SSE' : 'SZSE') ||
        item.kind !== 'stock' ||
        item.market !== 'CN' ||
        item.currency !== 'CNY' ||
        item.referenceShares ||
        item.alias ||
        item.cnPrevious ||
        item.note ||
        observed.original !== JSON.stringify(observed.item) ||
        observed.original !==
          JSON.stringify({
            ...item,
            sector: '待分类',
            industry: undefined,
            industryFromIssuer: undefined,
          })
      )
        continue
      // An older classification can corroborate an issuer's full title
      // without replacing the project's separate issuer-based grouping.
      if (
        (sh || code === '300295') &&
        (!report ||
          !/^20\d\d-(?:0[1-9]|1[0-2])$/.test(report.date) ||
          report.date < observed.listed.slice(0, 7) ||
          report.date > row.date.slice(0, 7) ||
          now - Date.parse(report.date + '-01') > 550 * 86400000)
      )
        continue
      const tag = report?.tags.get(code)
      if (sh) {
        if (
          !tag ||
          !tag.sector ||
          !tag.industry ||
          tag.name !== item.name ||
          tag.sector !== item.sector ||
          /待分类|未分类/.test(tag.sector) ||
          item.industryFromIssuer ||
          tag.industry !== item.industry
        )
          continue
      } else {
        const issuer = issuerBusiness(item)
        if (
          !issuer ||
          !item.industryFromIssuer ||
          issuer.sector !== item.sector ||
          issuer.industry !== item.industry ||
          (code === '300295' ? tag?.name !== observed.full : report?.tags.has(code))
        )
          continue
      }
      const priorShares = checkedShares(
        row,
        code,
        item.name,
        observed.full,
        observed.listed,
        dojoDates('CN', now, 3),
      )
      if (!priorShares) continue
      const next = attachReferenceShares({ ...item, alias: row.name }, { ...row, priorShares })
      if (!next.referenceShares) continue
      proofs.set(next, { master: row, signature: JSON.stringify([next, row]), previousXD: sh })
      items.set(code, next)
      count++
    }
    this.names.clear()
    return count
  }
}

// Only user-requested calendars and charts can consult this proof. A fresh
// master, a copied listing or a mutated quote cannot inherit an alias match.
export function hasMainlandNameProof(item: WorldItem) {
  return (
    proofs.has(item) ||
    (item.kind === 'stock' &&
      !!item.alias &&
      ((item.exchange === 'SSE' && /^XD[\u3400-\u9fff]{3}$/.test(item.name)) ||
        (item.market === 'CN' && checkedMainlandName(item.symbol.slice(0, 6)))))
  )
}
export function requiredXdDates(item: WorldItem, today: string) {
  const check = proofs.get(item)
  if (!check || item.exchange !== 'SSE') return
  return check.previousXD
    ? { exDate: check.master.date, recordDate: item.referenceShares?.previous?.[0]?.date }
    : { exDate: today, recordDate: check.master.date }
}
export function recheckShanghaiXd(item: WorldItem, row: DojoRow, now: number) {
  const check = proofs.get(item)
  if (!check || check.master !== row || !item.quote || !Number.isFinite(now)) return false
  const stamp = Date.parse(item.quote.timestamp)
  return (
    now >= stamp &&
    now - stamp < 86400000 &&
    Math.floor((now + 28800000) / 86400000) === Math.floor((stamp + 28800000) / 86400000) &&
    dojoDates('CN', now)[0] === row.date &&
    check.signature === JSON.stringify([item, row])
  )
}
