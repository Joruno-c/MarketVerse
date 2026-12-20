import {
  hkRestrictedCounter,
  type RealRow,
  type WorldBar,
  type WorldHistory,
  type WorldItem,
} from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { dojoDates, dojoQuotes, type HkIndicationRow, type Snapshot } from './dojo'
import { dojoDailyBars } from './dojoHistory'
import { referenceQuote } from './referenceQuote'
import type { WorldOptions } from './types'
import { validIsin } from './usFinance'
import { sameHkEvidenceListing } from './hkDailyEvidence'

export const hkCloseSource = 'AlphaDojo · 港股日线核验收盘'
export const hkNominalSource = 'AlphaDojo · 港股名义收市参考'
type Proof = { row: HkIndicationRow; signature: string; bars: WorldBar[] }
const proofs = new WeakMap<RealRow, Proof>()

function signature(item: WorldItem) {
  const q = item.quote,
    shares = item.referenceShares
  return JSON.stringify([
    item.id,
    item.symbol,
    item.ref,
    item.name,
    item.alias,
    item.isin,
    item.currency,
    item.kind,
    item.market,
    item.exchange,
    item.category,
    q?.id,
    q?.source,
    q?.price,
    q?.mode,
    q?.timestamp,
    q?.volume,
    q?.turnover,
    q?.change,
    q?.absoluteChange,
    q?.marketCap,
    shares?.count,
    shares?.date,
    shares?.source,
  ])
}

// The snapshot and daily OHLCV are separate files from the same provider.
// A price outside the snapshot range is never used alone. Require consecutive
// closes, identical volume and the actual turnover average inside the daily range.
function candidate(
  code: string,
  item: WorldItem,
  data: Snapshot,
  latest: string,
  basis: HkIndicationRow['basis'] = 'outsideRange',
) {
  const field = item.hkIndication,
    row = data.hkIndications?.get(item.symbol)
  if (
    !field ||
    field.archive ||
    field.basis !== basis ||
    field.source !== 'AlphaDojo' ||
    item.quote ||
    item.market !== 'HK' ||
    item.exchange !== 'HKEX' ||
    item.currency !== 'HKD' ||
    item.kind !== 'stock' ||
    item.category !== '股票' ||
    hkRestrictedCounter(item) ||
    item.ref !== code ||
    !/^0\d{4}$/.test(code) ||
    item.symbol !== code.slice(1) + '.HK' ||
    item.id !== 'HKEX:stock:' + item.symbol + ':HKD' ||
    data.has(item.symbol) ||
    !row ||
    row.archive ||
    row.basis !== basis ||
    row.exchange !== 'hk' ||
    row.venue !== 'HKSE' ||
    row.currency !== 'HKD' ||
    row.kind !== 'stock' ||
    row.symbol !== item.symbol ||
    row.date !== latest ||
    field.date !== latest ||
    row.price !== field.price ||
    !row.listed ||
    row.listed > latest ||
    (basis === 'outsideRange' ? !row.volume || !row.amount : !!row.volume || !!row.amount) ||
    !row.previous ||
    !row.totalShares ||
    !row.marketCap ||
    item.referenceShares?.count !== row.totalShares ||
    item.referenceShares.source !== 'AlphaDojo' ||
    item.referenceShares.date !== latest ||
    (item.isin && row.isin && row.isin !== item.isin) ||
    row.name !== item.alias ||
    Math.abs((row.price * row.totalShares) / row.marketCap - 1) >= 0.002
  )
    return
  return row
}

export async function reconcileHkCloses(
  items: Map<string, WorldItem>,
  data: Snapshot,
  o: WorldOptions,
  details?: { nominal: number; historical: number },
) {
  const [latest, previous] = dojoDates('HK', o.now)
  if (
    !latest ||
    !previous ||
    o.eastmoney ||
    o.hkex ||
    o.hkLocal ||
    o.tushareHKWorld ||
    o.hkEodBulk ||
    !data.hkIndications?.size
  )
    return 0
  const pending = [...items].filter(([code, item]) => candidate(code, item, data, latest))
  if (!pending.length) return 0
  o.signal?.throwIfAborted()
  const table = await dojoDailyBars(data, o)
  o.signal?.throwIfAborted()
  let count = 0
  for (const [code, item] of pending) {
    if (items.get(code) !== item) continue
    const row = candidate(code, item, data, latest)
    if (!row?.amount || !row.volume || !row.listed || row.listed > previous) continue
    if (
      item.isin &&
      validIsin(item.isin) &&
      !item.note &&
      sameHkEvidenceListing(item, row) &&
      table.hkEvidence?.(row)?.nominal
    ) {
      // Only report the vendor's dated close. Its reference price can
      // legitimately be outside matched trades. Do not invent a timestamp,
      // trade at that price, conventional OHLC bar or percentage change.
      const next: WorldItem = {
        ...item,
        quote: {
          id: item.id,
          source: hkNominalSource,
          mode: 'delayed',
          timestamp: new Date(latest).toISOString(),
          price: row.price,
        },
        note: '两份同源日表核对的名义收市参考高于最高成交价或低于最低成交价。仅按交易日展示，非实际成交或官方报价。',
      }
      delete next.hkIndication
      items.set(code, next)
      count++
      if (details) details.nominal++
      continue
    }
    const bars = table.get(item.symbol)
    const bar = bars?.at(-1),
      prior = bars?.at(-2)
    if (
      !bars ||
      !bar ||
      !prior ||
      bar.time !== Date.parse(latest) / 1000 ||
      prior.time !== Date.parse(previous) / 1000 ||
      bar.close !== row.price ||
      prior.close !== row.previous ||
      bar.volume !== row.volume ||
      !(
        bar.low > 0 &&
        bar.low <= bar.open &&
        bar.open <= bar.high &&
        bar.low <= bar.close &&
        bar.close <= bar.high &&
        bar.high < 1e9
      ) ||
      row.amount / row.volume < bar.low - 1e-9 ||
      row.amount / row.volume > bar.high + 1e-9
    )
      continue
    const quote: RealRow = { ...referenceQuote(item.id, row), source: hkCloseSource }
    const next = {
      ...item,
      quote,
      note: '快照价格在快照高低价之外。已与同日日线收盘、成交量、成交均价和前收核对，复权口径未列。',
    }
    delete next.hkIndication
    const firstTrade = Date.parse(row.listed) / 1000
    proofs.set(quote, {
      row,
      signature: signature(next),
      bars: bars.filter((b) => b.time >= firstTrade),
    })
    items.set(code, next)
    count++
  }
  // Reuse the same daily read for verified historical prints only. A
  // no-volume listing by itself never triggers a chart download.
  if (table.hkEvidence)
    for (const [code, item] of items) {
      const field = item.hkIndication
      if (
        !field ||
        field.basis !== 'noVolume' ||
        field.priorTrade ||
        !item.isin ||
        !validIsin(item.isin)
      )
        continue
      const row = candidate(code, item, data, latest, 'noVolume')
      const prior =
        row && sameHkEvidenceListing(item, row) ? table.hkEvidence(row)?.prior : undefined
      if (!prior || prior.date >= latest || prior.totalShares !== row?.totalShares) continue
      items.set(code, { ...item, hkIndication: { ...field, priorTrade: prior } })
      if (details) details.historical++
    }
  return count
}

export function hkCloseProof(item: WorldItem, data: Snapshot | undefined, now: number) {
  const proof = item.quote && proofs.get(item.quote)
  if (
    !proof ||
    item.hkIndication ||
    hkRestrictedCounter(item) ||
    proof.signature !== signature(item) ||
    data?.has(item.symbol) ||
    data?.hkIndications?.get(item.symbol) !== proof.row ||
    proof.row.date !== dojoDates('HK', now)[0]
  )
    return
  return proof
}

export async function hkReconciledHistory(item: WorldItem, o: WorldOptions): Promise<WorldHistory> {
  o.signal?.throwIfAborted()
  const proof = hkCloseProof(item, await dojoQuotes.peek(o), o.now)
  if (!proof || o.eastmoney || o.hkex || o.hkLocal || o.tushareHKWorld || o.hkEodBulk)
    throw new ProviderError('unsupported')
  const bars = proof.bars.map((b) => ({ ...b }))
  return {
    daily: true,
    bars,
    points: bars.map(({ time, close }) => ({ time, value: close })),
    source: 'AlphaDojo · 港股独立日线（复权口径未明）',
  }
}
