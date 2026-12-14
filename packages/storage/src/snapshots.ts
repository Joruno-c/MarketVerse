import {
  compareTimestamps,
  postSplitPrice,
  portfolioAssets,
  makeSnapshotValuer,
  type CitySnapshot,
  type Portfolio,
} from '@marketverse/portfolio-engine'
import type { Quote } from '@marketverse/shared'

const invalid = () => new Error('城市快照与流水、布局或估值不一致。')

/** Restore only the recorded marks, even after later backdated transactions were appended. */
export function snapshotSummary(p: Portfolio, s: CitySnapshot, catalog: Quote[]) {
  return makeSnapshotReader(p, catalog)(s)
}

/** Bind to one immutable portfolio. Reuse the reader across snapshots, including reverse seeks. */
export function makeSnapshotReader(p: Portfolio, catalog: Quote[]) {
  const value = makeSnapshotValuer(p, catalog)
  const assets = new Map(portfolioAssets(p, catalog).map((q) => [q.id, q]))
  const dynamic = new Set(p.instruments?.map((i) => i.id))
  return (s: CitySnapshot) => {
    const marked = new Set<string>()
    const book = s.marks.map((mark): Quote => {
      const asset = assets.get(mark.id)
      if (
        !asset ||
        (dynamic.has(mark.id) && mark.mode === 'demo') ||
        /MarketParquet/i.test(mark.source) ||
        marked.has(mark.id) ||
        (mark.mode === 'demo') !== (s.mode === 'demo') ||
        (s.mode === 'market' && Date.parse(mark.timestamp) > Date.parse(s.at) + 60000)
      )
        throw invalid()
      marked.add(mark.id)
      const { id, symbol, name, kind, currency, sector, market, exchange } = asset
      const { price, rvol, change, mode, source, timestamp } = mark
      return {
        id,
        symbol,
        name,
        kind,
        currency,
        sector,
        market,
        exchange,
        industry: asset.industry,
        category: asset.category,
        price,
        volume: NaN,
        marketCap: NaN,
        turnover: NaN,
        rvol: rvol ?? NaN,
        change: change ?? NaN,
        mode,
        source,
        timestamp,
      }
    })
    const summary = value(s.size, book, {
      USD: 1,
      HKD: s.rates.HKD ?? NaN,
      CNY: s.rates.CNY ?? NaN,
    })
    const ids = summary.holdings.map((h) => h.quote.id)
    if (ids.length !== marked.size || summary.total !== s.total) throw invalid()
    if (s.fxDate && s.fxDate > s.at.slice(0, 10)) throw invalid()
    if (
      s.mode === 'market' &&
      summary.holdings.some((h) => h.quote.currency !== 'USD') &&
      (!s.fxDate || !s.fxSource)
    )
      throw invalid()
    if (summary.cash > 0) ids.push('cash')
    if (
      Object.keys(s.layout).length !== ids.length ||
      ids.some((id) => !Object.hasOwn(s.layout, id))
    )
      throw invalid()
    return summary
  }
}

export function checkSnapshots(p: Portfolio, catalog: Quote[], previous?: Portfolio) {
  if (!p.snapshots?.length) return
  // Existing observations cannot be rewritten by a later ledger edit. A new transaction
  // can have an earlier date, but its insertion position must follow the saved prefix.
  const unchanged =
    previous &&
    JSON.stringify(p.transactions.slice(0, previous.transactions.length)) ===
      JSON.stringify(previous.transactions)
  const prior = unchanged ? new Set(previous.snapshots?.map((s) => JSON.stringify(s))) : undefined
  let read: ReturnType<typeof makeSnapshotReader> | undefined
  let size = 0,
    at = ''
  const splitAt = new Map<string, Portfolio['transactions'][number]>()
  let mode: CitySnapshot['mode'] | undefined
  for (const s of p.snapshots) {
    const t = Date.parse(s.at)
    if (
      s.size < size ||
      s.size > p.transactions.length ||
      (at && compareTimestamps(s.at, at) <= 0) ||
      t > Date.now() + 60000
    )
      throw invalid()
    for (let i = size; i < s.size; i++) {
      const tx = p.transactions[i]
      if (compareTimestamps(tx.timestamp, s.at) > 0) throw invalid()
      if (tx.split && tx.assetId) {
        mode = tx.split.mode
        const last = splitAt.get(tx.assetId)
        if (!last || compareTimestamps(tx.timestamp, last.timestamp) > 0)
          splitAt.set(tx.assetId, tx)
      }
    }
    if (mode && mode !== s.mode) throw invalid()
    if (mode === 'market')
      for (const mark of s.marks) {
        const effective = splitAt.get(mark.id)
        if (!effective || postSplitPrice(mark, effective.currency, effective.timestamp)) continue
        // Backups saved before date-aware validation may include an accepted
        // same-day observation. Only preserve that historical read path for
        // those earlier feeds. New valuations always require a post-split mark.
        const legacy =
          mark.source.startsWith('AShareAPI') ||
          mark.source.startsWith('Global X') ||
          mark.source === 'EODHD · 交易日收盘'
        if (!legacy || compareTimestamps(mark.timestamp, effective.timestamp) < 0) throw invalid()
      }
    at = s.at
    size = s.size
    if (!prior?.has(JSON.stringify(s))) {
      read ??= makeSnapshotReader(p, catalog)
      read(s)
    }
  }
}
