import type { WorldItem } from '@marketverse/shared'
import { hkRestrictedCounter } from '@marketverse/shared'
import type { Snapshot } from './dojo'
import { attachReferenceShares, referenceQuote } from './referenceQuote'
import { sameListedName, validIsin } from './usFinance'

// HKSCC SET/026/2025, Appendix A, page 3. Review the legal name, the HKD
// listing and both current trades. Prefixing any ticker with 8 is unsafe.
const dual = new Map([
  ['80020', 'SenseTime Group Inc.'],
  ['80388', 'Hong Kong Exchanges and Clearing Limited'],
  ['80700', 'Tencent Holdings Limited'],
  ['80883', 'CNOOC Limited'],
  ['80941', 'China Mobile Limited'],
  ['80992', 'Lenovo Group Limited'],
  ['81211', 'BYD Company Limited'],
  ['81810', 'Xiaomi Corporation'],
  ['82318', 'Ping An Insurance (Group) Company of China, Ltd.'],
  ['82388', 'BOC Hong Kong (Holdings) Limited'],
  ['83690', 'Meituan'],
  ['89988', 'Alibaba Group Holding Limited'],
])

export function addHkDualCounters(
  items: Map<string, WorldItem>,
  data: Snapshot,
  latest: string,
  reserved: ReadonlySet<string>,
) {
  let added = 0
  for (const [code, name] of dual) {
    if (items.has(code) || reserved.has(code)) continue
    const symbol = code + '.HK'
    const baseCode = '0' + code.slice(1)
    const baseSymbol = code.slice(1) + '.HK'
    const base = items.get(baseCode),
      row = data.get(symbol),
      primary = data.get(baseSymbol)
    if (
      !row ||
      !base ||
      !primary ||
      data.hkIndications?.has(symbol) ||
      data.hkIndications?.has(baseSymbol) ||
      hkRestrictedCounter(base) ||
      base.id !== 'HKEX:stock:' + baseSymbol + ':HKD' ||
      base.market !== 'HK' ||
      base.exchange !== 'HKEX' ||
      base.currency !== 'HKD' ||
      base.kind !== 'stock' ||
      base.ref !== baseCode ||
      base.symbol !== baseSymbol ||
      (base.isin && !validIsin(base.isin)) ||
      !sameListedName(base.name, name) ||
      base.quote?.source !== 'AlphaDojo · 交易日参考价' ||
      base.quote.id !== base.id ||
      base.quote.timestamp !== latest + 'T00:00:00.000Z' ||
      base.quote.price !== primary.price ||
      primary.symbol !== baseSymbol ||
      primary.currency !== 'HKD' ||
      row.symbol !== symbol ||
      row.currency !== 'CNY' ||
      [primary, row].some(
        (r) =>
          r.company !== name ||
          r.exchange !== 'hk' ||
          r.venue !== 'HKSE' ||
          r.kind !== 'stock' ||
          r.date !== latest ||
          !r.listed ||
          r.listed > latest ||
          !r.amount ||
          !r.volume ||
          !r.marketCap ||
          !r.previous ||
          r.change === undefined ||
          !(r.price > 0 && r.price < 1e9) ||
          !r.totalShares ||
          !Number.isSafeInteger(r.totalShares) ||
          Math.abs((r.totalShares * r.price) / r.marketCap - 1) >= 0.002 ||
          (r.isin && r.isin !== base.isin),
      ) ||
      row.totalShares !== primary.totalShares ||
      row.name !== primary.name + (primary.name.endsWith('-W') ? 'R' : '-R')
    )
      continue
    const id = 'HKEX:stock:' + symbol + ':CNY'
    // Keep this counter's own price, size and turnover. No conversion from
    // HKD, no copied primary quote, ISIN, calendar or portfolio metadata.
    const item: WorldItem = {
      id,
      symbol,
      ref: code,
      market: 'HK',
      exchange: 'HKEX',
      currency: 'CNY',
      kind: 'stock',
      category: '股票',
      name,
      alias: row.name,
      sector: base.sector,
      industry: base.industry,
      quote: referenceQuote(id, row),
      note: '人民币柜台。与港元柜台 ' + baseCode + ' 共用发行人，股本与市值请勿重复相加。',
    }
    if (hkRestrictedCounter(item)) continue
    items.set(code, attachReferenceShares(item, row))
    added++
  }
  return added
}
