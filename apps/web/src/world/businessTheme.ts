import type { WorldItem } from '@marketverse/shared'

/** The US business review is separate from the raw description, retained
 * for text search and source inspection. */
export function mapIndustry(item: WorldItem) {
  return (item.market === 'US' ? item.usBusiness?.detail : undefined) ?? item.industry
}

/** Fund names can inform the skyline, never the sector or the stock ledger. */
export function buildingIndustry(item: WorldItem) {
  if (
    item.market === 'CN' &&
    item.fundTheme &&
    ((item.kind === 'etf' && item.category === 'ETF') ||
      (item.kind === 'security' && item.category === 'LOF'))
  )
    return '名称主题 · ' + item.fundTheme
  return mapIndustry(item)
}
