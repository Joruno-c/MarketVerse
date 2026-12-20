import { supportsReferenceBars } from '@marketverse/shared'
import { dojoHistory } from './dojoHistory'
import { supplementUS } from './referenceListings'
import type { WorldItem, WorldBook, RealRow } from '@marketverse/shared'
import type { WorldProvider, WorldOptions } from './types'
import { ProviderError } from '../../provider'
import { usDirectory } from './usCatalog'
import { isolateUSTransitions } from './usTransitions'
import { reviewUSNewListings } from './usNewListings'
import { enrichUS, type USIssuerNames } from './usIndustry'
import type { DojoRow } from './dojo'
import { completeUSRegistry } from './usRegistryIdentity'
import {
  enrichFinanceUS,
  type USCapitalIdentity,
  type USCompanyProfile,
  type USFundIdentity,
} from './usFinance'
import { activeReviewRecords } from './usRegistry'
import { finishUSReviews } from './usPriceReview'
import { explainUSGaps } from './usGap'
import { completeUSDaily, usDailyHistory, usDailySource } from './usDaily'
import { classifyUS } from './usBusiness'
import { issuerIndustries } from './usIssuerIndustries'
import { finishUSReferences } from './usSecurities'
import { sampleQuotes, marketHistory } from './usSample'
import { eastUS, eastUSHistory, enrichUSEast, tencentUS } from './usLicensed'
import {
  alpacaHistory,
  alpacaQuotes,
  eodBulk,
  eodHistory,
  eodQuotes,
  hasAlpaca,
  personalEod,
  plain,
  publicUS,
} from './usQuotes'

function merge(book: WorldBook, rows: RealRow[], source: string): WorldBook {
  const quotes = new Map(rows.map((q) => [q.id, q]))
  return {
    ...book,
    source: book.source + ' + ' + source,
    items: book.items.map((item) =>
      quotes.has(item.id) ? { ...item, quote: quotes.get(item.id) } : item,
    ),
  }
}
async function book(options: WorldOptions): Promise<WorldBook> {
  const { directory, restore, review } = isolateUSTransitions(await usDirectory(options))
  const { publish } = options
  const o: WorldOptions = publish
    ? { ...options, publish: (snapshot) => publish(restore(snapshot)) }
    : options
  const issuers = new Map<string, USIssuerNames>()
  const core = await coreBook(o, issuers, directory)
  const {
    book: quoted,
    data,
    master,
  } = 'publicBook' in core
    ? await supplementUS(core.publicBook, o)
    : { book: core, data: undefined }
  o.publish?.({
    ...quoted,
    partial: true,
    notes: [...quoted.notes, '正在核对股票和 ETF 补充分类。'],
  })
  const identities = data && new Map<string, USFundIdentity>()
  const profiles = new Map<string, USCompanyProfile>()
  const capital = new Map<string, USCapitalIdentity>()
  const full = await enrichFinanceUS(quoted, o, identities, data && profiles, data && capital)
  if (!data || !identities) return restore(classifyUS(full, o.now))
  const remaining = new Map<string, DojoRow>()
  const priced = finishUSReferences(full, data, o.now, identities, remaining)
  const result = await completeUSRegistry(priced, remaining, identities, issuers, o)
  const records = await activeReviewRecords(o)
  const labeled = classifyUS(result, o.now, { data, profiles, issuers, registry: records.exchange })
  const reviewed = finishUSReviews(labeled, o.now, {
    remaining,
    records,
    profiles,
    issuers,
    funds: identities,
    capital: { master: data, profiles: capital },
  })
  const linked = issuerIndustries(reviewed, issuers, records, o.now)
  const explained = explainUSGaps(restore(linked), master ?? data, o.now, {
    funds: identities,
    exchange: records.exchange,
    profiles,
    issuers,
  })
  const final = reviewUSNewListings(review(explained, o.now), o.now, records.exchange)
  return completeUSDaily(final, master ?? data, { records, issuers, profiles }, options)
}
/** Only the exchange directory is scanned. No user holdings, selections or
 * locally supplied names participate. A scan is opt-in independently of keys. */
async function scanAlpaca(original: WorldBook, o: WorldOptions) {
  if (!hasAlpaca(o))
    return {
      ...original,
      partial: true,
      notes: [...original.notes, '已选择 Alpaca 分批行情，缺少密钥，保留目录。'],
    }
  const eligible = original.items.filter(plain)
  const batches = Math.ceil(eligible.length / 50)
  const started = Date.now()
  const rows: RealRow[] = []
  const notes = [
    ...original.notes,
    'Alpaca IEX 仅反映单场所。按每批最多 50 只扫描股票和 ETF，本轮最多请求 ' +
      batches +
      ' 次，占用账户额度。',
  ]
  let done = 0
  const snapshot = (status: string, partial: boolean): WorldBook => ({
    ...merge(original, rows, 'Alpaca IEX'),
    partial: partial || original.partial,
    notes: [
      ...notes,
      '已完成 ' +
        done +
        ' / ' +
        batches +
        ' 批，匹配 ' +
        rows.length +
        ' / ' +
        eligible.length +
        ' 项。' +
        status,
    ],
  })
  o.publish?.(snapshot('正在核对最新成交。', true))
  try {
    for (let i = 0; i < eligible.length; i += 50) {
      o.signal?.throwIfAborted()
      rows.push(
        ...(await alpacaQuotes(eligible.slice(i, i + 50), {
          ...o,
          now: o.now + Date.now() - started,
        })),
      )
      done++
      if (done === 1 || done % 5 === 0) o.publish?.(snapshot('正在分批读取。', true))
    }
  } catch (e) {
    o.signal?.throwIfAborted()
    const cause =
      e instanceof ProviderError && e.code === 'throttled'
        ? '达到上游限额，已停止。'
        : '行情读取中断，请核对授权和连接。'
    return snapshot(cause + '不再自动补查本批或切换计费源。', true)
  }
  return snapshot('未成交或缺报的品种只显示目录。', !rows.length)
}
async function coreBook(
  o: WorldOptions,
  issuers: Map<string, USIssuerNames>,
  directory: WorldBook,
): Promise<WorldBook | { publicBook: WorldBook }> {
  let result = directory
  o.publish?.({
    ...result,
    partial: true,
    notes: [...result.notes, '正在按公司名称和挂牌代码匹配行业。'],
  })
  const notes = [...result.notes]
  try {
    const { items, count } = await enrichUS(result.items, o, issuers)
    result = { ...result, items }
    notes.push('根据 JANalytics 汇总的 SEC 行业描述匹配 ' + count + ' 项，行业分组由本项目整理。')
  } catch {
    o.signal?.throwIfAborted()
    notes.push('暂时无法核对 SEC 行业分类，保留已知类别。')
  }
  result = { ...result, notes }
  if (o.parquetSample) {
    if (o.marketHistory)
      notes.push('单只历史使用 GetMarketHistory 未复权收盘，与复权样本的口径和价格可能不同。')
    o.publish?.({
      ...result,
      partial: true,
      notes: [...notes, '正在核对最近已收盘交易日的个人试用样本。'],
    })
    try {
      const sample = await sampleQuotes(result.items, o)
      return {
        ...merge(result, sample.rows, 'MarketParquet 试用样本'),
        partial: result.partial || sample.partial,
        notes: [...notes, ...sample.notes],
      }
    } catch {
      o.signal?.throwIfAborted()
      return {
        ...result,
        partial: true,
        notes: [...notes, 'MarketParquet 试用样本暂不可用。请核对试用权限、交易日期或稍后刷新。'],
      }
    }
  }
  if (o.eastmoney) return enrichUSEast(result, o)
  if (o.tencent) {
    notes.push('已启用经授权的腾讯财经美股快照。按需刷新本区，时间按美东解析。')
    return result
  }
  if (o.alpacaScan) return scanAlpaca(result, o)
  if (hasAlpaca(o)) {
    notes.push('已配置 Alpaca，按需刷新本区。仅覆盖 IEX 单场所成交。')
    return result
  }
  if (o.eodBulk && personalEod(o) && o.full) {
    notes.push(
      '已授权 EODHD 全美批量收盘。每个交易日一次请求消耗 100 额度，仅在本机网关当前进程内复用。',
    )
    o.publish?.({ ...result, partial: true, notes: [...notes, '正在核对交易日和批量收盘。'] })
    try {
      const rows = await eodBulk(result.items, o)
      notes.push(
        'EODHD 美股日终批量数据 ' +
          rows[0].timestamp.slice(0, 10) +
          '，匹配 ' +
          rows.length +
          ' 项。日期以 UTC 零时编码。此响应无昨收和涨跌幅。',
      )
      return merge(result, rows, 'EODHD 交易日收盘')
    } catch {
      o.signal?.throwIfAborted()
      return {
        ...result,
        partial: true,
        notes: [
          ...notes,
          '批量收盘价未能获取。请核对授权、交易日和额度。已发出的同日请求不自动重试，不逐股付费补查。',
        ],
      }
    }
  }
  if (personalEod(o) && o.full) {
    notes.push('已配置 EODHD 个人授权，按需刷新本区，按证券数计算接口用量。')
    return result
  }
  notes.push('EODHD 公开延迟样本与日线限 AAPL、AMZN、TSLA 和 VTI。其他参考价按单项日期查看。')
  try {
    const rows = await eodQuotes(result.items, o)
    if (rows.length < publicUS.size) notes.push('部分公开样本当前缺少报价。')
    result = merge(result, rows, 'EODHD 公开样本')
  } catch {
    o.signal?.throwIfAborted()
    result = { ...result, partial: true, notes: [...notes, 'EODHD 公开样本暂不可用。'] }
  }
  return { publicBook: { ...result, referenceBars: true, refreshSymbols: [...publicUS] } }
}
async function quotes(items: WorldItem[], o: WorldOptions) {
  const unique = [...new Map(items.filter(plain).map((item) => [item.id, item])).values()]
  if (!unique.length) return []
  if (o.parquetSample) return (await sampleQuotes(unique, o)).rows
  if (o.eastmoney) return eastUS(unique, o)
  if (o.tencent) return tencentUS(unique, o)
  if (hasAlpaca(o) || o.alpacaScan) return alpacaQuotes(unique, o)
  return eodQuotes(unique, o)
}
async function history(item: WorldItem, o: WorldOptions) {
  if (!plain(item)) throw new ProviderError('unsupported')
  if (o.marketHistory) return marketHistory(item, o)
  if (o.parquetSample) throw new ProviderError('unconfigured')
  if (o.eastmoney) return eastUSHistory(item, o)
  if (hasAlpaca(o) || o.alpacaScan) return alpacaHistory(item, o)
  if (item.quote?.source === usDailySource) return usDailyHistory(item, o)
  if (!o.tencent && !(personalEod(o) && o.full) && supportsReferenceBars(item))
    return dojoHistory(item, o)
  return eodHistory(item, o)
}
export const usProvider: WorldProvider = { book, quotes, history }
