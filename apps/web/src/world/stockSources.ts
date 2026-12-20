import type { WorldItem } from '@marketverse/shared'
import { stockGap } from './stockBook'

/** Historical trades are a separate inspection aid, never a quote. */
export function priorPrint(item: WorldItem) {
  const evidence = item.hkIndication
  const prior = evidence?.priorTrade
  if (
    item.market !== 'HK' ||
    item.currency !== 'HKD' ||
    item.quote ||
    !evidence ||
    evidence.source !== 'AlphaDojo' ||
    !prior ||
    !/^\d{4}-\d\d-\d\d$/.test(prior.date) ||
    !(prior.date < evidence.date) ||
    !Number.isFinite(prior.price) ||
    prior.price <= 0 ||
    !Number.isSafeInteger(prior.volume) ||
    prior.volume <= 0 ||
    !Number.isFinite(prior.amount) ||
    prior.amount <= 0
  )
    return
  return prior
}

export function stockFacets(rows: WorldItem[]) {
  const sources = new Map<string, number>()
  const gaps = new Map<string, number>()
  let historical = 0
  for (const row of rows) {
    if (row.quote) {
      const name = row.quote.source
      sources.set(name, (sources.get(name) ?? 0) + 1)
    } else {
      const name = stockGap(row)
      gaps.set(name, (gaps.get(name) ?? 0) + 1)
      if (priorPrint(row)) historical++
    }
  }
  const largest = (m: Map<string, number>) => Array.from(m).sort((a, b) => b[1] - a[1])
  return { sources: largest(sources), gaps: largest(gaps), historical }
}
export function byFacet(rows: WorldItem[], key: string) {
  if (!key) return rows
  if (key === 'prior') return rows.filter((i) => !!priorPrint(i))
  return rows.filter((i) => key === (i.quote ? 'source:' + i.quote.source : 'gap:' + stockGap(i)))
}
