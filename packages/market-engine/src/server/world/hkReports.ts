import { hkIssuerBusiness, hkTemporaryCounter, type WorldItem } from '@marketverse/shared'

/** A temporary line can be reassigned. Keep the historical identifier for
 * saved references, but do not inherit issuer facts or investment eligibility. */
export function protectHkCounter(item: WorldItem): WorldItem {
  const board = item.market === 'HK' && hkTemporaryCounter(item.symbol)
  if (!board) return item
  const { id, ref, symbol, market, exchange, name, alias, currency, isin } = item
  return {
    id,
    ref,
    symbol,
    market,
    exchange,
    name,
    alias,
    currency,
    isin,
    kind: 'security',
    category: '临时柜台',
    board: board === 'GEM' ? 'GEM 临时柜台' : '主板临时柜台',
    sector: '待分类',
    note: '该代码位于港交所临时柜台区间，可能被重复使用。仅供查阅，未核实当前发行人及交易状态。',
  }
}

const originalSector = new Map([
  ['01312', '原材料'],
  ['08035', '金融'],
  ['08222', '工业'],
])
// A legacy industry can be replaced only in the exact snapshot reviewed
// against a dated issuer report. Keep all new upstream classifications.
const replaced = new Map<string, readonly [string, string, string]>([
  ['01312', ['原材料', '建筑材料', '2026-04-23']],
  ['01735', ['工业', '建筑与工程', '2026-11-26']],
  ['01830', ['可选消费', '消费者服务', '2026-11-16']],
])

/** Run only after all quote and classification joins have finished. Never
 * use a newly added Chinese search alias as evidence for an existing quote. */
export function applyHkBusinesses(
  items: Map<string, WorldItem>,
  now: number,
  canClassify: boolean,
) {
  const result = { supplemented: 0, regrouped: 0, temporary: 0 }
  if (!Number.isFinite(now) || Math.abs(now) > 8e15) return result
  const today = new Date(now + 8 * 3600000).toISOString().slice(0, 10)
  const seen = new Set<string>(),
    collisions = new Set<string>()
  const keys = (item: WorldItem) => [
    item.symbol,
    item.ref,
    item.isin,
    item.name.trim().normalize('NFKC').toUpperCase(),
  ]
  if (canClassify)
    for (const item of items.values()) {
      if (item.market !== 'HK') continue
      for (const key of keys(item)) {
        if (!key) continue
        if (seen.has(key)) collisions.add(key)
        seen.add(key)
      }
    }
  for (const [code, item] of items) {
    if (item.market !== 'HK') continue
    if (hkTemporaryCounter(item.symbol)) {
      if (
        item.kind !== 'security' ||
        item.category !== '临时柜台' ||
        item.quote ||
        item.referenceShares ||
        item.hkIndication ||
        item.industry
      )
        items.set(code, protectHkCounter(item))
      result.temporary++
      continue
    }
    if (!canClassify || code !== item.ref || item.industryFromIssuer) continue
    const former = replaced.get(code)
    if (former && today < former[2]) continue
    if (item.industry && (!former || item.sector !== former[0] || item.industry !== former[1]))
      continue
    const business = hkIssuerBusiness(item)
    if (!business || business.published > today || keys(item).some((k) => k && collisions.has(k)))
      continue
    if (item.sector !== '待分类' && item.sector !== business.sector) {
      if (item.sector !== originalSector.get(code)) continue
      result.regrouped++
    }
    const next: WorldItem = {
      ...item,
      industryFromIssuer: true,
      sector: business.sector,
      industry: business.industry,
    }
    if (!item.quote && !item.hkIndication && !item.referenceShares) next.alias = business.alias
    items.set(code, next)
    result.supplemented++
  }
  return result
}
