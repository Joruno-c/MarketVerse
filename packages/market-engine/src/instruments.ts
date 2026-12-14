import type { Instrument, WorldItem, Quote } from '@marketverse/shared'
import { hkRestrictedCounter, restrictedUSCounter } from '@marketverse/shared'

/** The ledger and its FX tables only support these three currencies and
 * asset types. Other counters remain observable in their original units. */
export function investable(q: WorldItem): q is WorldItem & Instrument {
  return (
    q.kind !== 'security' &&
    q.exchange !== 'PAPRIKA' &&
    !hkRestrictedCounter(q) &&
    !restrictedUSCounter(q) &&
    ['USD', 'HKD', 'CNY'].includes(q.currency) &&
    /^[A-Za-z0-9_.-]{1,32}:(stock|crypto|etf):[A-Za-z0-9_.-]{1,32}:(USD|CNY|HKD)$/.test(q.id)
  )
}

export function instrumentOf(q: Instrument): Instrument {
  const {
    id,
    market,
    exchange,
    symbol,
    name,
    kind,
    currency,
    sector,
    industry,
    category,
    board,
    ref,
    isin,
  } = q
  return {
    id,
    market,
    exchange,
    symbol,
    name,
    kind,
    currency,
    sector,
    category,
    ...(industry ? { industry } : {}),
    ...(board ? { board } : {}),
    ...(ref ? { ref } : {}),
    ...(isin ? { isin } : {}),
  }
}

export function quoteFor(item: WorldItem & Instrument): Quote {
  const row = item.quote
  return {
    ...instrumentOf(item),
    ...row,
    id: item.id,
    price: row?.price ?? NaN,
    change: row?.change ?? NaN,
    marketCap: row?.marketCap ?? NaN,
    volume: row?.volume ?? NaN,
    turnover: row?.turnover ?? NaN,
    rvol: NaN,
    timestamp: row?.timestamp ?? '',
    source: row?.source ?? '仅有目录',
    mode: row?.mode ?? 'delayed',
  }
}
