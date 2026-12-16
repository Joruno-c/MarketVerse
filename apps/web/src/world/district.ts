import { investable, quoteFor } from '@marketverse/market-engine'
import { marketLayout, type Tower } from '@marketverse/city-engine'
import type { WorldItem } from '@marketverse/shared'
import { emptyPlotHeight, priceHeight } from '../growth/priceHeight'
import { coordinate } from './mapModel'
import { buildingIndustry } from './businessTheme'

/** A missing quote is a neutral low plot. Its ID remains selectable and never
 * becomes a priced security in the growth engine or in the accounting module. */
export function district(rows: WorldItem[], models: ReadonlyMap<string, Tower>): Tower[] {
  const layouts = marketLayout(rows.filter(investable).map(quoteFor), 'price', undefined, models)
  const known = new Map(layouts.map((t) => [t.id, t]))
  return rows.map((item, i) => {
    const { id, symbol, name, sector, market } = item
    const industry = buildingIndustry(item)
    const lof = market === 'CN' && item.kind === 'security' && item.category === 'LOF'
    const q = item.quote,
      at = coordinate(i, rows.length, market === 'HK')
    const t = known.get(id)
    if (t && q) {
      const model = models.get(id)
      return {
        ...t,
        ...at,
        industry,
        change: model?.change ?? t.change,
        changeMissing: model?.changeMissing ?? t.changeMissing,
      }
    }
    return {
      id,
      symbol,
      name,
      sector,
      industry:
        industry ??
        (market === 'US' && sector === '其他证券' && item.kind === 'security'
          ? item.category
          : undefined),
      market,
      kind: lof ? 'etf' : item.kind === 'security' ? 'stock' : item.kind,
      ...at,
      width: 1.96,
      // Missing quotes share one low, neutral building height. Keep enough
      // room for the company's emblem and the industry silhouette.
      height:
        q && q.price > 0 && Number.isFinite(q.price)
          ? priceHeight(market, q.price)
          : emptyPlotHeight,
      changeMissing: q?.change === undefined,
      change: q?.change ?? 0,
      activity: 0,
      busy: 0,
      luxury: 0,
      grade: 0,
    }
  })
}
