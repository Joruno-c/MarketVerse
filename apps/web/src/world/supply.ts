import type { WorldItem } from '@marketverse/shared'

export const supplyFields = {
  circulating: '流通量',
  total: '总量',
  max: '供应上限',
} as const
export const supplyFilters = {
  supplyAll: ['有供应资料', '至少一项数量可核对'],
  supplyComplete: ['三项齐全', '流通量、总量和供应上限'],
  supplyCirculating: ['有流通量', '按项目原生单位列示'],
  supplyTotal: ['有总量', '可与同一条记录中的流通量对照'],
  supplyMax: ['有供应上限', '以来源记录的上限为准'],
  supplyEqual: ['总量等于上限', '只比较本批总量和上限'],
  supplyBelow: ['总量低于上限', '不推算未来增发量'],
  supplyNoMax: ['未列上限', '已有数量资料，未核实供应上限'],
  supplyNone: ['暂无供应资料', '缺少记录或数据未通过核对'],
} as const

export type SupplyFilter = keyof typeof supplyFilters
export const supplyKeys = Object.keys(supplyFilters) as SupplyFilter[]
type Supply = NonNullable<WorldItem['cryptoSupply']>
type Field = keyof typeof supplyFields

export function supplyFilter(key: string): key is SupplyFilter {
  return Object.hasOwn(supplyFilters, key)
}
export function supplyColumns(filter: SupplyFilter): Field[] {
  // Only the first two columns are visible in narrow layouts.
  if (filter === 'supplyEqual' || filter === 'supplyBelow' || filter === 'supplyMax')
    return ['total', 'max', 'circulating']
  return ['circulating', 'total', 'max']
}

function listing(item: WorldItem) {
  return (
    item.market === 'CRYPTO' &&
    item.kind === 'crypto' &&
    item.exchange === 'COINLORE' &&
    item.currency === 'USD' &&
    !!item.ref &&
    /^[1-9]\d{0,14}$/.test(item.ref) &&
    item.id === 'COINLORE:crypto:C' + item.ref + ':USD'
  )
}

// Compare canonical decimals without rounding through floating point.
function verified(s: Supply) {
  if (typeof s.asOf !== 'string' || s.asOf.length !== 24) return false
  const t = Date.parse(s.asOf)
  if (!Number.isFinite(t) || new Date(t).toISOString() !== s.asOf || t > Date.now() + 60000)
    return false
  let last: string | undefined
  for (const value of [s.circulating, s.total, s.max]) {
    if (value === undefined) continue
    if (
      typeof value !== 'string' ||
      value === '0' ||
      !/^(?:0|[1-9]\d{0,35})(?:\.\d{0,23}[1-9])?$/.test(value)
    )
      return false
    const [whole, fraction = ''] = value.split('.')
    const key = whole.padStart(36, '0') + fraction
    if (last && key < last) return false
    last = key
  }
  return !!last
}
export function tokenSupply(item: WorldItem) {
  const data = item.cryptoSupply
  return data && listing(item) && verified(data) ? data : undefined
}
function matches(s: Supply | undefined, key: SupplyFilter) {
  if (!s) return key === 'supplyNone'
  switch (key) {
    case 'supplyAll':
      return true
    case 'supplyComplete':
      return !!(s.circulating && s.total && s.max)
    case 'supplyCirculating':
      return !!s.circulating
    case 'supplyTotal':
      return !!s.total
    case 'supplyMax':
      return !!s.max
    case 'supplyNoMax':
      return !s.max
    case 'supplyEqual':
      return !!s.max && s.total === s.max
    case 'supplyBelow':
      return !!(s.total && s.max && s.total !== s.max)
    case 'supplyNone':
      return false
  }
}
export function acceptsSupply(item: WorldItem, key: SupplyFilter) {
  return listing(item) && matches(tokenSupply(item), key)
}
export function supplySummary(items: readonly WorldItem[]) {
  if (!items.length || items[0].exchange !== 'COINLORE') return []
  const counts = supplyKeys.map(() => 0)
  for (const item of items) {
    if (!listing(item)) continue
    const data = tokenSupply(item)
    for (let i = 0; i < supplyKeys.length; i++) if (matches(data, supplyKeys[i])) counts[i]++
  }
  if (!counts[0]) return []
  return supplyKeys.flatMap((key, i) => (counts[i] ? [{ key, n: counts[i] }] : []))
}
export function quantityText(value?: string) {
  if (!value) return '—'
  const [whole, fraction] = value.split('.')
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? '.' + fraction : '')
}

// Fixed point with 24 decimal places matches the source parser. Report a
// rounded hundredth of a percent without turning a partial ratio into 100%.
export function supplyRatio(n: string, d: string) {
  const units = (x: string) => {
    const [whole, fraction = ''] = x.split('.')
    return BigInt(whole + fraction.padEnd(24, '0'))
  }
  const a = units(n),
    b = units(d)
  const hundredths = (10000n * a + b / 2n) / b
  if (hundredths === 0n) return '<0.01%'
  if (hundredths === 10000n && a < b) return '>99.99%'
  return (Number(hundredths) / 100).toFixed(2) + '%'
}
