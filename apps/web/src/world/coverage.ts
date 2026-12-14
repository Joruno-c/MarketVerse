import { acceptsSupply, supplyFilter, type SupplyFilter } from './supply'
import { topicNames } from './topics'
import { eventFilter, shownEvent, type EventBook } from './marketEvents'
import type { Reports } from './filingReport'
import { classified, type WorldItem } from '@marketverse/shared'
import { dateOnly } from './quoteDate'
import { gapFor, gapKeys, type GapFilter } from './usGap'

const editions = {
  US: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }),
  HK: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Hong_Kong' }),
  CN: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }),
  CRYPTO: new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC' }),
}
export const classificationLabels = {
  unclassified: ['待分类', '尚无细分依据，可能已有报价'],
  issuerIndustry: ['按主营业务整理', '公司披露资料，详情可核对原文'],
  usIssuer: ['美国发行人披露', '结合证券名称和发行人公开文件'],
  usRegistry: ['美国证监会名册', '按挂牌身份和名册核对'],
  usProfiles: ['多份行业资料比对', '按挂牌身份与独立行业资料核对'],
  fundNames: ['基金名称主题', 'ETF 与 LOF 的扩展简称'],
  nameThemes: ['其他名称主题', '按名称分组，未经项目核实'],
  cryptoProjects: ['按加密项目身份整理', '按聚合目录项目编号核对，与名称主题分开'],
  cryptoLabels: ['加密项目资料标签', '按外部项目分类资料整理'],
  krakenTopics: ['Kraken 现货分类', '按本交易所的项目身份整理，不套用聚合市场同名代码'],
  paprikaTopics: ['CoinPaprika 行业', '按同一来源的项目编号和用途标签分组'],
  cryptoTopics: ['项目特征', '按来源原词整理，同一项目可以有多个特征'],
  cryptoPlatforms: ['加密平台标签', '可能含桥接平台，可与行业分组重叠'],
} as const
export type ClassFilter = keyof typeof classificationLabels
export function evidence(item: WorldItem): ClassFilter | undefined {
  if (!classified(item)) return 'unclassified'
  if (item.exchange === 'KRAKEN' && item.market === 'CRYPTO') return 'krakenTopics'
  if (item.exchange === 'PAPRIKA' && item.market === 'CRYPTO') return 'paprikaTopics'
  if (item.industryFromIssuer) return 'issuerIndustry'
  if (item.market === 'US' && item.usBusiness) {
    if (item.usBusiness.source === 'issuer') return 'usIssuer'
    if (item.usBusiness.source === 'registry') return 'usRegistry'
    if (item.usBusiness.source === 'profiles') return 'usProfiles'
  }
  if (item.fundTheme) return 'fundNames'
  if (item.cryptoLabel) return 'cryptoLabels'
  if (
    item.exchange === 'COINLORE' &&
    item.market === 'CRYPTO' &&
    (item.industry === '项目归类' || item.industry?.startsWith('项目归类 · '))
  )
    return 'cryptoProjects'
  if (item.industry?.startsWith('名称主题 · ')) return 'nameThemes'
}
export function classRows(items: readonly WorldItem[]) {
  const result = new Map<ClassFilter, number>()
  for (const item of items) {
    const key = evidence(item)
    if (key) result.set(key, (result.get(key) ?? 0) + 1)
    if (topicNames(item).length) result.set('cryptoTopics', (result.get('cryptoTopics') ?? 0) + 1)
    if (item.market === 'CRYPTO' && item.cryptoPlatforms?.labels.length)
      result.set('cryptoPlatforms', (result.get('cryptoPlatforms') ?? 0) + 1)
  }
  return (Object.keys(classificationLabels) as ClassFilter[])
    .filter((key) => result.has(key))
    .map((key) => ({
      key,
      label: classificationLabels[key][0],
      detail: classificationLabels[key][1],
      n: result.get(key)!,
    }))
}
export type PriceFilter =
  | SupplyFilter
  | GapFilter
  | ClassFilter
  | 'events'
  | 'recentEx'
  | 'upcomingPay'
  | 'upcomingEx'
  | 'grossCash'
  | 'reportedCash'
  | 'withShares'
  | 'specialCash'
  | 'scripChoice'
  | 'nasdaqStatus'
  | 'usNonCommon'
  | 'referenceShares'
  | 'bseShares'
  | 'comparable'
  | 'changed'
  | 'reported'
  | 'issuedDifference'
  | 'noVolume'
  | 'outsideRange'
  | 'cryptoChange'
  | 'cryptoNoChange'
  | 'cryptoMoves'
  | 'priorTrade'
  | 'bjArchive'
  | 'all'
  | 'priced'
  | 'missing'
  | `feed:${string}`
export function priceGroup(item: WorldItem): PriceFilter {
  if (!item.quote) return 'missing'
  const name = item.quote.source
  return ('feed:' +
    (name.startsWith('本机文件') || name.startsWith('本机 CSV') ? '本机文件' : name)) as PriceFilter
}
export function filingFilter(filter: PriceFilter) {
  return filter === 'reported' || filter === 'issuedDifference'
}
export function acceptsPrice(
  item: WorldItem,
  filter: PriceFilter,
  reports?: Reports,
  events?: EventBook,
) {
  if (supplyFilter(filter)) return acceptsSupply(item, filter)
  if (filter === 'cryptoMoves') return hasPeriods(item)
  if (eventFilter(filter)) return !!shownEvent(events, item.id, filter)
  if (filter.startsWith('gap:')) return gapFor(item)?.reason === filter.slice(4)
  if (filter === 'cryptoChange' || filter === 'cryptoNoChange')
    return (
      item.market === 'CRYPTO' &&
      !!item.quote &&
      Number.isFinite(item.quote.change) === (filter === 'cryptoChange')
    )
  if (filter === 'cryptoTopics') return !!topicNames(item).length
  if (filter === 'cryptoPlatforms')
    return item.market === 'CRYPTO' && !!item.cryptoPlatforms?.labels.length
  if (Object.hasOwn(classificationLabels, filter)) return evidence(item) === filter
  if (filter === 'nasdaqStatus') return !!item.nasdaqStatus
  if (filter === 'usNonCommon') return !!item.usNonCommon
  if (filter === 'referenceShares') return item.kind === 'stock' && !!item.referenceShares
  if (filter === 'bseShares')
    return (
      item.kind === 'stock' && item.exchange === 'BSE' && item.referenceShares?.source === 'BSE'
    )
  if (filter === 'comparable')
    return item.kind === 'stock' && !!item.referenceShares?.previous?.length
  if (filter === 'changed') {
    const ref = item.referenceShares
    return item.kind === 'stock' && !!ref?.previous?.some((value) => value.count !== ref.count)
  }
  if (filingFilter(filter)) {
    const row = reports?.get(item.id)
    return !!row && (filter === 'reported' || row.issued !== row.outstanding)
  }
  if (filter === 'all') return true
  if (filter === 'bjArchive') return !!beijingArchive(item)
  if (filter === 'priorTrade')
    return (
      !item.quote &&
      item.market === 'HK' &&
      item.currency === 'HKD' &&
      !!item.hkIndication?.priorTrade
    )
  if (filter === 'noVolume' || filter === 'outsideRange')
    return !item.quote && item.market === 'HK' && item.hkIndication?.basis === filter
  if (filter === 'priced') return !!item.quote
  return filter === priceGroup(item)
}

export function hasPeriods(item: WorldItem) {
  const moves = item.cryptoMoves
  return (
    item.market === 'CRYPTO' &&
    !!item.quote &&
    !!moves &&
    item.quote.timestamp === moves.asOf &&
    Number.isFinite(moves.hour) &&
    Number.isFinite(moves.week) &&
    Number.isFinite(item.quote.change)
  )
}
type Part = { id: PriceFilter; label: string; n: number; oldest: string; newest: string }
export function quoteCoverage(items: readonly WorldItem[]) {
  const parts = new Map<PriceFilter, Part>()
  const stamps = new Map<string, string>()
  const gaps = new Map<(typeof gapKeys)[number], number>()
  let noVolume = 0,
    priorTrade = 0,
    bjArchive = 0,
    outsideRange = 0,
    shares = 0,
    bseShares = 0,
    periods = 0,
    comparable = 0,
    changed = 0,
    stocks = 0,
    notices = 0,
    terms = 0,
    withPrice = 0,
    stocksPriced = 0,
    themes = 0
  for (const i of items) {
    if (hasPeriods(i)) periods++
    if (i.nasdaqStatus) notices++
    if (i.usNonCommon) terms++
    if (i.kind === 'stock' && !i.usNonCommon) {
      stocks++
      if (i.referenceShares) {
        shares++
        if (acceptsPrice(i, 'bseShares')) bseShares++
        if (acceptsPrice(i, 'comparable')) comparable++
        if (acceptsPrice(i, 'changed')) changed++
      }
    }
    if (i.fundTheme || i.industry?.startsWith('名称主题 · ')) themes++
    const id = priceGroup(i)
    let part = parts.get(id)
    if (!part) {
      part = {
        id,
        label: id === 'missing' ? '未取得报价' : id.slice(5),
        n: 0,
        oldest: '',
        newest: '',
      }
      parts.set(id, part)
    }
    part.n++
    if (!i.quote) {
      if (i.bjArchive && beijingArchive(i)) bjArchive++
      const gap = gapFor(i)
      if (gap) gaps.set(gap.reason, (gaps.get(gap.reason) ?? 0) + 1)
      if (i.market === 'HK') {
        if (acceptsPrice(i, 'priorTrade')) priorTrade++
        if (i.hkIndication?.basis === 'noVolume') noVolume++
        else if (i.hkIndication?.basis === 'outsideRange') outsideRange++
      }
      continue
    }
    withPrice++
    if (i.kind === 'stock' && !i.usNonCommon) stocksPriced++
    const { timestamp, source } = i.quote
    let date = timestamp.slice(0, 10)
    if (!dateOnly(source)) {
      const key = i.market + '/' + timestamp
      date = stamps.get(key) ?? editions[i.market].format(new Date(timestamp))
      stamps.set(key, date)
    }
    if (!part.oldest || date < part.oldest) part.oldest = date
    if (date > part.newest) part.newest = date
  }
  const rows = [...parts.values()].sort(
    (a, b) =>
      Number(a.id === 'missing') - Number(b.id === 'missing') ||
      b.n - a.n ||
      a.label.localeCompare(b.label, 'zh-CN'),
  )
  return {
    rows,
    gaps: gapKeys.flatMap((reason) => (gaps.has(reason) ? [{ reason, n: gaps.get(reason)! }] : [])),
    shares,
    bseShares,
    periods,
    notices,
    terms,
    comparable,
    changed,
    withPrice,
    stocks,
    stocksPriced,
    themes,
    noVolume,
    priorTrade,
    bjArchive,
    outsideRange,
  }
}

/** Historical display only. Keep this value out of the current quote path. */
export function beijingArchive(item: WorldItem) {
  const value = item.bjArchive
  if (
    !value ||
    item.quote ||
    item.market !== 'CN' ||
    item.exchange !== 'BSE' ||
    item.kind !== 'stock' ||
    item.currency !== 'CNY' ||
    !/^92\d{4}\.BJ$/.test(item.symbol) ||
    item.id !== 'BSE:stock:' + item.symbol + ':CNY'
  )
    return
  const date = Date.parse(value.date)
  if (
    !Number.isFinite(date) ||
    date >= Date.now() ||
    new Date(date).toISOString().slice(0, 10) !== value.date ||
    !Number.isFinite(value.close) ||
    value.close <= 0 ||
    !Number.isSafeInteger(value.volume) ||
    value.volume <= 0 ||
    !Number.isFinite(value.turnover) ||
    value.turnover <= 0
  )
    return
  return value
}
