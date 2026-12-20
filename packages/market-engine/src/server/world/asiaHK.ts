import type { RealRow, WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { hkList, hkFile, hkCloseDay, localClose } from './hkex'
import { hkCompanies, type cniReport } from './asiaIndustry'
import { hongKongTushare } from './asiaTushare'
import { loadHkReferences } from './asiaReference'
import { eodBulk } from './usQuotes'
import { dojoDates, dojoQuotes } from './dojo'
import { applyHkDojo } from './hkDojo'
import { addHkDualCounters } from './hkCounters'
import { attachMappedHkStocks } from './hkIdentity'
import { reconcileHkCloses } from './hkReconciled'
import type { WorldOptions } from './types'

/** Distinct sources with independent rights. Default metadata requests never
 * contact HKEX. Supplying personal files does not enable any website access. */
export async function loadHk(
  o: WorldOptions,
  items: Map<string, WorldItem>,
  sources: Set<string>,
  notes: string[],
  publish: (status: string) => void,
  fine: (item: WorldItem) => WorldItem,
  report?: () => ReturnType<typeof cniReport>,
) {
  let partial = false
  const native = (!!o.hkex && !o.eastmoney) || !!o.hkLocal
  if (native) {
    try {
      const list = await hkList(o)
      for (const [code, item] of list) items.set(code, fine(item))
      sources.add(o.hkLocal ? '本机证券名单' : '港交所')
    } catch {
      o.signal?.throwIfAborted()
      partial = true
      notes.push(
        o.hkLocal ? '本机名单日期或格式不符合要求，未读取本机报价表。' : '授权证券名单不可用。',
      )
    }
  }
  if (!items.size) {
    sources.add('FinanceDatabase')
    const reserved = new Set<string>()
    const equities = await hkCompanies(o, false, reserved)
    for (const [code, item] of equities) items.set(code, fine({ ...item }))
    publish('已读取港股公司目录，正在核对场内 ETF。')
    const equityCodes = new Set(reserved)
    let funds: ReadonlyMap<string, WorldItem> | undefined
    const fundCodes = new Set<string>()
    try {
      const listed = await hkCompanies(o, true, fundCodes)
      for (const code of fundCodes) reserved.add(code)
      for (const [code, item] of listed) if (!items.has(code)) items.set(code, fine({ ...item }))
      funds = listed
    } catch {
      o.signal?.throwIfAborted()
      partial = true
      notes.push('开放 ETF 名单暂不可用。')
    }
    notes.push(
      'FinanceDatabase 公开公司及基金目录可能滞后于上市或退市变动。已核对的每日杠杆、反向产品及香港存托凭证仅供查阅。其他证券需配置有权使用的名单。',
    )
    if (!o.eastmoney && !native && o.tushareHKWorld) {
      publish('正在核对已授权的港股日线收盘。')
      try {
        const result = await hongKongTushare(items, o)
        sources.add('Tushare')
        notes.push('Tushare 港元股票收盘截至 ' + result.date + '，匹配 ' + result.priced + ' 项。')
        if (result.partial) {
          partial = true
          notes.push('港股当日行情缺失或达到单次上限。')
        }
      } catch {
        o.signal?.throwIfAborted()
        partial = true
        notes.push('Tushare 港股日线不可用，请核对独立权限和交易日。')
      }
    } else if (!o.eastmoney && !native && o.hkEodBulk) {
      notes.push(
        '已选择 EODHD 香港批量收盘。每个交易日一次请求消耗 100 额度，仅在本机网关当前进程内复用。',
      )
      publish('正在核对交易日和批量收盘。')
      try {
        const rows = await eodBulk([...items.values()], o, 'HK')
        merge(rows)
        sources.add('EODHD')
        notes.push(
          'EODHD 港元股票及 ETF 收盘截至 ' +
            rows[0].timestamp.slice(0, 10) +
            '，匹配 ' +
            rows.length +
            ' 项。日期以 UTC 零时编码。此响应无昨收和涨跌幅。',
        )
      } catch {
        o.signal?.throwIfAborted()
        partial = true
        notes.push(
          '港股批量收盘不可用，请核对 EODHD_FULL_MARKET、凭据、交易日和额度。已发出的同日请求不自动重试，不逐股付费补查。',
        )
      }
    } else if (!o.eastmoney && !native) {
      publish('正在核对 AlphaDojo 公开交易日参考价、交易币种和公司名称。')
      try {
        const [data, classification] = await Promise.all([
          dojoQuotes(o),
          report?.().catch(() => undefined),
        ])
        o.signal?.throwIfAborted()
        const latest = dojoDates('HK', o.now)[0]
        const result = applyHkDojo(
          items,
          data,
          classification,
          funds && latest
            ? { reserved, latest, equities, fundCodes, funds, equityCodes }
            : undefined,
        )
        if (result.priced) {
          sources.add('AlphaDojo')
          if (funds && latest) publish('已载入港股行情，正在核对未匹配的股票名称和挂牌身份。')
          const mapping =
            funds && latest
              ? attachMappedHkStocks(items, data, equities, fundCodes, latest, o).catch(() => ({
                  count: 0,
                  checked: 0,
                  incomplete: true,
                }))
              : undefined
          const dual = latest && funds ? addHkDualCounters(items, data, latest, reserved) : 0
          if (dual) {
            result.priced += dual
            notes.push(
              '依据港交所双柜台名单，逐一核对发行人、两种货币的成交和同日股数，补充 ' +
                dual +
                ' 个人民币股票柜台。原币价格独立，两柜台的股本和市值不可相加。',
            )
          }
          if (result.outsideRange) {
            publish('已载入港股行情，正在用日线核对价格越界的股票。')
            try {
              const details = { nominal: 0, historical: 0 }
              const restored = await reconcileHkCloses(items, data, o, details)
              if (restored) {
                result.priced += restored
                result.outsideRange -= restored
              }
              if (restored > details.nominal)
                notes.push(
                  '另有 ' +
                    (restored - details.nominal) +
                    ' 只港元股票的快照价格超出快照区间，已用同日独立日线核对收盘、前收与成交量额。',
                )
              if (details.nominal)
                notes.push(
                  details.nominal +
                    ' 只港元股票的名义收市参考价在成交区间外。已逐日核对 AlphaDojo 快照和日线，仅展示交易日和收市参考价，不作实际成交或官方报价。',
                )
              if (details.historical)
                notes.push(
                  '另用同一批日线确认 ' +
                    details.historical +
                    ' 只零成交股票的历史成交，仅供查阅。',
                )
            } catch {
              o.signal?.throwIfAborted()
              notes.push('港股独立日线暂不可用，越界的快照价格不计入行情。')
            }
          }
          const checked = await mapping
          o.signal?.throwIfAborted()
          if (checked?.count) {
            sources.add('OpenFIGI')
            result.priced += checked.count
            if (!result.dates.includes(latest)) result.dates.push(latest)
            notes.push(
              'OpenFIGI 按公开目录 ISIN 核对港元普通股柜台和发行人名称，补充 ' +
                checked.count +
                ' 项同日 AlphaDojo 参考价。',
            )
          }
          if (checked?.incomplete)
            notes.push('OpenFIGI 未完成全部身份核验。未核实的股票留在目录中，不补报价。')
          if (result.renamed)
            notes.push(
              '经发行人更名公告、两份目录唯一域名及新旧名称核对，补充 ' +
                result.renamed +
                ' 只港元股票参考价。',
            )
          if (result.daily)
            notes.push(
              '核对发行人、标的、方向、每日目标和港元柜台后，匹配 ' +
                result.daily +
                ' 只每日杠杆或反向产品。倍数上限与固定目标分开标注，每日目标不代表多日累计回报。',
            )
          if (result.disclosed)
            notes.push(
              '另核对发行人披露、证券识别码、上市日、主档长短名及当日量价，补充 ' +
                result.disclosed +
                ' 只港元 H 股参考价。',
            )
          if (result.supplementalFunds)
            notes.push(
              '另经基金品牌、产品名、交易柜台和当日成交核验，补充 ' +
                result.supplementalFunds +
                ' 只港元 ETF 参考价。',
            )
          if (result.supplemental)
            notes.push(
              '其中 ' +
                result.supplemental +
                ' 只港元股票经两份目录的唯一英文简称或域名与名称特征交叉核对，并复核成交表中文简称及量价。',
            )
          if (result.archivedStocks)
            notes.push(
              '本批尚无最新交易日的港股记录。另有 ' +
                result.archivedStocks +
                ' 项仅列上个交易日的历史参考股本和异常提示，不补报价或估值。',
            )
          if (result.noVolume || result.outsideRange)
            notes.push(
              '另有 ' +
                result.noVolume +
                ' 项成交量为零、' +
                result.outsideRange +
                ' 项来源价格在当日高低价之外。仅列原始字段供核对，仍计入缺价，不用于楼高或估值。',
            )
          if (result.added)
            notes.push(
              '另按国证香港代码、完整中文简称和最近交易日港元主柜台资料补入 ' +
                result.added +
                ' 只股票。',
            )
          if (result.trusts || result.funds)
            notes.push(
              '已分别核对各币种柜台。匹配的参考价含 ' +
                result.funds +
                ' 只 ETF 和 ' +
                result.trusts +
                ' 只 REIT，REIT 仅供查阅。ETF、REIT 和每日杠杆或反向产品的数量单位未核实，已隐藏快照成交量和成交额。',
            )
          notes.push(
            'AlphaDojo 交易日参考价 ' +
              result.dates.join('、') +
              '，匹配 ' +
              result.priced +
              ' 项，补充 ' +
              result.classified +
              ' 项细分行业。日期按 UTC 零时编码，实际采价时刻及复权方法未明，不代表实时或官方收市价。',
          )
          return partial
        }
      } catch {
        o.signal?.throwIfAborted()
      }
      partial = true
      notes.push('AlphaDojo 暂无可核实的交易日参考价，改查公开基金持仓表。')
      publish('正在核对公开基金持仓表中的港元参考市价。')
      const refs = await loadHkReferences(items, o)
      partial = partial || refs.partial
      if (refs.priced) {
        sources.add('Global X')
        notes.push(
          'Global X 基金持仓表披露的港元参考市价，日期 ' +
            refs.dates.join('、') +
            '，覆盖 ' +
            refs.priced +
            ' 项。时间按当日收市标记，实际采价时刻未提供。仅限个人参考，非实时或官方收市价。',
        )
      } else
        notes.push('公开基金持仓参考价暂不可用。收盘价可通过本机授权文件或获准的行情来源加载。')
    }
    return partial
  }
  publish('已读取证券名单，正在核对主板和创业板每日收市价。')
  const last = hkCloseDay(o.now)
  if (!last) {
    notes.push('交易日历暂不支持这个日期，仅展示目录。')
    return true
  }
  const suspended = new Set<string>()
  function merge(rows: RealRow[]) {
    for (const quote of rows) {
      const code = quote.id.split(':')[2].split('.')[0].padStart(5, '0')
      const item = items.get(code)
      if (item?.id === quote.id) items.set(code, { ...item, quote })
    }
  }
  if (o.hkLocal) {
    let date: string | undefined
    for (const gem of [false, true]) {
      const raw = gem ? o.hkLocal.gem : o.hkLocal.main
      const board = gem ? '创业板' : '主板'
      if (!raw) {
        notes.push('未配置本机' + board + '收盘文件。')
        continue
      }
      try {
        const parsed = localClose(raw, gem, items, o.now, suspended)
        if (date && date !== parsed.date) throw new ProviderError('offline')
        date = parsed.date
        merge(parsed.quotes.map((q) => ({ ...q, source: '本机文件 · 港交所每日报价表' })))
      } catch {
        partial = true
        notes.push('本机' + board + '文件未通过日期或格式核对。')
      }
    }
    if (date)
      notes.push(
        '本机收盘价截至 ' + date + '。' + (date !== last ? '文件滞后于最近已收盘交易日。' : ''),
      )
  } else {
    const results = await Promise.allSettled([
      hkFile(last, false, items, o, suspended),
      hkFile(last, true, items, o, suspended),
    ])
    o.signal?.throwIfAborted()
    for (const [i, result] of results.entries()) {
      if (result.status === 'fulfilled') merge(result.value)
      else {
        partial = true
        notes.push((i ? '创业板' : '主板') + '每日报价表暂不可用。')
      }
    }
    notes.push(
      '港交所收市数据按 ' + last + ' 交易日标注。停牌、未上市及无有效收市价的证券可能缺报。',
    )
  }
  for (const code of suspended) {
    const item = items.get(code)
    if (item && !item.quote) items.set(code, { ...item, note: '每日报价表标注暂停交易' })
  }
  return partial
}
