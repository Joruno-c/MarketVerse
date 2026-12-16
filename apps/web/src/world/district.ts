import { investable, quoteFor } from '@marketverse/market-engine'
import { capDimensions, marketLayout, type Tower } from '@marketverse/city-engine'
import { matchesInstrument, type WorldItem } from '@marketverse/shared'
import { emptyPlotHeight, priceHeight } from '../growth/priceHeight'
import { coordinate } from './mapModel'
import { buildingIndustry } from './businessTheme'

export const capCurrency = { US: 'USD', HK: 'HKD', CN: 'CNY', CRYPTO: 'USD' } as const

/** Only compare a provider's explicit market cap in the native scale. Neither
 * shares, fund assets nor 24-hour trading volume are capitalization inputs. */
export function districtCap(item: WorldItem): number | undefined {
  const q = item.quote
  const cap = q?.marketCap
  if (
    !q ||
    q.id !== item.id ||
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    cap === undefined ||
    !Number.isFinite(cap) ||
    cap <= 0 ||
    item.currency !== capCurrency[item.market]
  )
    return
  if (item.market === 'CRYPTO')
    return item.kind === 'crypto' && (item.exchange === 'COINLORE' || item.exchange === 'PAPRIKA')
      ? cap
      : undefined
  if (
    item.kind === 'stock' &&
    !item.usNonCommon &&
    item.category === '股票' &&
    investable(item) &&
    matchesInstrument(item)
  )
    return cap
}

/** A missing quote is a neutral low plot. Its ID remains selectable and never
 * becomes a priced security in the growth engine or in the accounting module. */
export function district(
  rows: WorldItem[],
  models: ReadonlyMap<string, Tower>,
  capView = false,
): Tower[] {
  const layouts = capView
    ? []
    : marketLayout(rows.filter(investable).map(quoteFor), 'price', undefined, models)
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
    const cap = capView ? districtCap(item) : undefined
    const model = cap === undefined ? undefined : models.get(id)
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
      ...(capView
        ? capDimensions(market, cap ?? NaN)
        : {
            width: 1.96,
            height:
              q && q.price > 0 && Number.isFinite(q.price)
                ? priceHeight(market, q.price)
                : emptyPlotHeight,
            luxury: 0,
            grade: 0,
          }),
      changeMissing: q?.change === undefined,
      change: q?.change ?? 0,
      activity: model?.activity ?? 0,
      busy: model?.busy ?? 0,
    }
  })
}
