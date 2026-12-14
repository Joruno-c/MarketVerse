import { fx } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import {
  buildingLevel,
  positionHeight,
  defaultThresholds,
  type Portfolio,
  type Summary,
  type Transaction,
  type Operation,
} from '@marketverse/portfolio-engine'
import type { Grid, Tower } from '@marketverse/city-engine'

/** A symbol is not an identity. Keep the CoinLore identifier visible even
 * when the other token has been sold and is only present in past frames. */
export function assetLabel(id: string, symbol: string) {
  const coin = /^COINLORE:crypto:(C\d+):USD$/.exec(id)
  return coin ? symbol + ' · ' + coin[1] : symbol
}

export const names: Record<Operation, string> = {
  buy: '买入',
  sell: '卖出',
  deposit: '入金',
  withdrawal: '出金',
  dividend: '股息',
  fee: '费用',
  set: '调整持仓',
  split: '拆股',
}
export function transaction(
  type: Operation,
  price: string,
  q?: Quote,
  quantity = '1',
  rate = '1',
): Transaction {
  return {
    id: crypto.randomUUID(),
    type,
    price,
    quantity,
    fee: '0',
    timestamp: new Date().toISOString(),
    ...(q ? { assetId: q.id } : {}),
    currency: q?.currency ?? 'USD',
    fxRate: rate,
  }
}
export function newCity(name: string, cash: string): Portfolio {
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    transactions: Number(cash) > 0 ? [transaction('deposit', cash)] : [],
    manual: false,
    layout: {},
    thresholds: [...defaultThresholds],
  }
}
export function example(data: Quote[]) {
  const p = newCity('星港金融城 · 示例', '15000')
  for (const [symbol, qty, price] of [
    ['NVDA', '70', '151.61'],
    ['AAPL', '85', '218'],
    ['0700.HK', '200', '493.50'],
    ['BTC', '0.1', '85123.70'],
    ['VOO', '20', '562'],
    ['600519.SH', '60', '1572'],
    ['TSLA', '40', '351.73'],
    ['NVDA', '170', '151.61'],
    ['BTC', '0.3', '85123.70'],
    ['VOO', '45', '562'],
  ]) {
    const item = data.find((q) => q.symbol === symbol)!
    p.transactions.push(transaction('set', price, item, qty, String(fx[item.currency])))
  }
  const now = Date.now()
  p.transactions.forEach((t, i) => {
    t.timestamp = new Date(now - (405 - 31 * i) * 86400000).toISOString()
  })
  return p
}
export function plain(n: number) {
  return n.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 12 })
}

/** Dedicated, in-memory journal. Keep the live city library and the original
 * replay example completely independent of the dividend demonstration. */
export function dividendExample(data: Quote[], compact = false) {
  const stock = (symbol: string) => data.find((q) => q.symbol === symbol)!
  const nvda = stock('NVDA'),
    apple = stock('AAPL'),
    fund = stock('VOO')
  const p = newCity('股息到账 · 只读示例', '40000')
  p.manual = true
  // Keep both endpoints in frame on a narrow screen without changing the
  // player's own city or moving any building during the replay.
  p.layout = compact
    ? {
        [nvda.id]: { x: 0, z: 1 },
        [apple.id]: { x: -1, z: 1 },
        [fund.id]: { x: 1, z: -1 },
        cash: { x: 1, z: 0 },
      }
    : {
        [nvda.id]: { x: -1, z: 1 },
        [apple.id]: { x: -2, z: 1 },
        [fund.id]: { x: 1, z: -2 },
        cash: { x: 1, z: -1 },
      }
  p.transactions.push(
    transaction('buy', '150', nvda, '105'),
    transaction('buy', '190', apple, '50'),
    transaction('buy', '560', fund, '8'),
    transaction('dividend', '42.50', nvda),
  )
  p.transactions.forEach((row, i) => {
    row.timestamp = new Date(Date.UTC(2025, i, 12, 15)).toISOString()
  })
  return p
}
export function dollars(n: number) {
  return (
    (n < 0 ? '−' : '') +
    '$' +
    Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  )
}

const lots: Grid[] = []
for (let r = 0; r <= 12; r++) {
  for (let x = -r; x <= r; x++)
    for (let z = -r; z <= r; z++) if (Math.max(Math.abs(x), Math.abs(z)) === r) lots.push({ x, z })
}
// Reserve the first recorded lot of each asset, even if a position later closes.
export function planCity(p: Portfolio): Record<string, Grid> {
  const plan = p.manual ? { ...p.layout } : ({} as Record<string, Grid>)
  const key = (g: Grid) => g.x + ',' + g.z
  const occupied = new Set(Object.values(plan).map(key))
  const available = lots.filter((g) => !occupied.has(key(g)))
  let index = 0
  for (const { assetId, type } of p.transactions)
    if (assetId && type !== 'dividend') plan[assetId] ??= available[index++]
  plan.cash ??= available[index]
  return plan
}
export function designCity(
  p: Portfolio,
  s: Summary,
  profitColor: boolean,
  plan = planCity(p),
): Tower[] {
  function plot(id: string, value: number) {
    const g = plan[id]
    const level = buildingLevel(value, p.thresholds)
    return {
      ...g,
      level,
      id,
      width: 1.72 + level * 0.13,
      height: positionHeight(value, p.thresholds),
    }
  }
  const buildings: Tower[] = s.holdings.map((h) => {
    const q = h.quote
    return {
      ...plot(q.id, h.value),
      market: q.market,
      sector: q.sector,
      industry: q.industry,
      symbol: q.symbol,
      name: q.name,
      changeMissing: !profitColor && !Number.isFinite(q.change),
      kind: q.kind,
      activity: Number.isFinite(q.rvol) ? q.rvol : 1,
      change: profitColor ? (h.cost ? ((h.unrealized + h.fx) * 100) / h.cost : 0) : q.change || 0,
    }
  })
  if (s.cash > 0)
    buildings.push({
      ...plot('cash', s.cash),
      market: 'US',
      sector: '现金',
      symbol: '现金',
      kind: 'cash',
      activity: 1,
      change: 0,
    })
  return buildings
}
