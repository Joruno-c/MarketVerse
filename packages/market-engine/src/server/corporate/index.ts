import type { CapitalSnapshot, CorporateData, Instrument } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { validInstrument, eodKey, type CorporateOptions } from './base'
import { tencentCapital, eastCapital, eodCapital } from './capital'
import {
  eodDividends,
  eastDividends,
  etnetDividends,
  smarterDividends,
  type Distributions,
} from './dividends'
import { Sec } from './sec'
import { quotelinksCapital } from './quotelinks'
import { szseCapital } from './mainland'

export type { CorporateOptions }
const sec = new Sec()

// Fall through independently. An inaccessible distribution feed must not suppress a valid share count.
async function first<T>(sources: (() => Promise<T | undefined>)[], complete: (data: T) => boolean) {
  let partial: T | undefined
  for (const get of sources) {
    try {
      const value = await get()
      if (value && complete(value)) return value
      partial ??= value
    } catch {
      // No third-party response body, contact address or credential crosses this boundary.
    }
  }
  return partial
}

export async function fetchCorporate(
  q: Instrument,
  o: CorporateOptions,
  local?: { capital?: CapitalSnapshot; distributions?: Distributions },
): Promise<CorporateData> {
  if (!validInstrument(q)) throw new ProviderError('unsupported')
  const { id, market, symbol, kind, exchange, currency } = q
  const key = eodKey(q, o)
  const capitalSources: (() => Promise<CapitalSnapshot | undefined>)[] = []
  const snapshots: typeof capitalSources = []
  const dividendSources: (() => Promise<Distributions | undefined>)[] = []
  if (o.eastmoney) {
    snapshots.push(() => eastCapital(q, o))
    if (market !== 'HK' || kind !== 'etf') dividendSources.push(() => eastDividends(q, o))
  }
  if (o.tencent) snapshots.push(() => tencentCapital(q, o))
  if (o.etnet && market === 'HK') dividendSources.push(() => etnetDividends(q, o))
  if (key) {
    dividendSources.push(() => eodDividends(q, o, key))
    if (kind === 'stock' && !snapshots.length) capitalSources.push(() => eodCapital(q, o, key))
  }
  if (o.secAgent && market === 'US' && kind === 'stock')
    capitalSources.push(() => sec.capital(q, o))
  if (market === 'US' && kind === 'stock') capitalSources.push(() => quotelinksCapital(q, o))
  if (market === 'CN' && exchange === 'SZSE' && symbol.endsWith('.SZ'))
    capitalSources.push(() => szseCapital(q, o))
  if (market === 'US') dividendSources.push(() => smarterDividends(q, o))
  // Preserve a valid current count even if the volume basis is uncertain. Do
  // not overwrite it with a rounded list or older filing just to get activity.
  const [capital, dist] = await Promise.all([
    local?.capital ??
      first(snapshots, (c) => !!c.activity).then((r) => r ?? first(capitalSources, () => true)),
    // A conflicted day must not be silently restored by a less detailed source.
    local?.distributions ??
      first(dividendSources, (d) => d.rows.length > 0 || !!d.ambiguous || !!d.preview),
  ])
  const notes: string[] = []
  if (!capital)
    notes.push(
      snapshots.length || capitalSources.length
        ? '股本或基金份额暂缺。'
        : kind === 'etf'
          ? '还没有启用基金份额源。'
          : '还没有启用股本源。',
    )
  if (!dist)
    notes.push(dividendSources.length ? '分红源暂不可用，请稍后重试。' : '该证券还没有启用分红源。')
  else if (!dist.rows.length && !dist.ambiguous) notes.push('没有可核验的现金分红记录。')
  if (dist?.ambiguous) notes.push('同一除息日有多笔不同记录，已略过，请查原始公告。')
  if (
    (!capital && !capitalSources.length && !snapshots.length) ||
    (!dist && !dividendSources.length)
  ) {
    const where =
      market === 'HK'
        ? '可在「披露易」按证券代码查阅发行人公告。'
        : market === 'CN'
          ? '可按证券代码查阅交易所的权益分派实施公告或基金分红公告。'
          : ''
    notes.push(where + '也可在本机配置 CORPORATE_FILE，补充已获授权的股本、份额或分红记录。')
  }
  return {
    id,
    market,
    symbol,
    kind,
    exchange,
    currency,
    checkedAt: new Date(o.now).toISOString(),
    capital,
    dividendSource: dist?.source,
    dividendPreview: dist?.preview,
    dividends: dist?.rows ?? [],
    notes,
  }
}
