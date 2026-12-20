import { supportsReferenceBars, issuerBusiness, hkRestrictedCounter } from '@marketverse/shared'
import { dojoHistory } from './dojoHistory'
import {
  attachBeijingReferences,
  beijingHistory,
  priorXdHistory,
  recoverMainland,
} from './beijingReference'
import { beijingCapital } from './beijingCapital'
import { mainlandMapBonds } from './mainlandBonds'
import { MainlandPrevious } from './mainlandPrevious'
import { ShanghaiXd } from './mainlandXd'
import { attachCNReferences } from './referenceListings'
import { dojoQuotes } from './dojo'
import type { RealRow, WorldBook, WorldItem, WorldHistory } from '@marketverse/shared'
import type { WorldOptions, WorldProvider } from './types'
import { hkAlias } from './hkex'
import { loadHk } from './asiaHK'
import { hkCloseSource, hkReconciledHistory } from './hkReconciled'
import { applyHkBusinesses } from './hkReports'
import { applyIndustries, cniReport, hkCompanies } from './asiaIndustry'
import { beijingTushare } from './asiaTushare'
import { cnInfo, shenzhenShanghai, mainlandAsset, mainlandReits, type Venue } from './mainland'
import { eastPages, eastQuotes, eastMissing } from './eastmoney'
import { ProviderError } from '../../provider'
import { quotes } from '../../demo'
import { worldJson, record } from './usTransport'

type Market = 'HK' | 'CN'
type Raw = Record<string, unknown>
const counterparts = new Map(quotes.map((q) => [q.id, q]))
const groups: [RegExp, string][] = [
  [/医疗|生物|药|医院|保健|医用|醫|藥/, '医疗健康'],
  [/银行|銀行|保险|保險|证券|證券|期货|金融|投资|信托|支付/, '金融'],
  [/信息|光学|电子|软件|计算机|硬件|半导体|电脑|芯片|高科技|IT服务|元器件|元件/, '信息技术'],
  [/通讯|通信|电信|游戏|影视|文化|出版|媒体|传媒|互联网|广告|電訊/, '通信服务'],
  [/房地产|房地產|物业|地产|园区开发|不动产|物業/, '房地产'],
  [/电池|风电|光伏|新能源|储能/, '新能源'],
  [/水务|环保|水利|电力|供气|燃气|公用|废物|电网|清洁能源|電力/, '公用事业'],
  [/石油|油气|天然气|煤|能源|燃料|石化/, '能源'],
  [
    /金属|钢|有色|化工|化学|塑料|橡胶|纤维|玻璃|水泥|建材|纸业|采矿|矿业|黄金|材料|包装|造纸|矿物制品|染料涂料/,
    '原材料',
  ],
  [/食品|农|酒|饮料|乳|粮|种植|养殖|烟草|饲料|日用|商超|农业|林业|渔业|畜牧|调味/, '必选消费'],
  [/汽车|摩托|汽車/, '汽车'],
  [
    /消费|零售|贸易|旅游|家电|家用电器|文教休闲|纺织|服饰|服装|酒店|餐饮|家居|教育|电商|文娱|体育|美容|珠宝|百货/,
    '可选消费',
  ],
  [
    /建筑|基建|运输|物流|航|铁路|机械|设备|军工|工程|港口|公路|船|工业|综合|制造|自动化|交运|仪器|电器仪表|通用|专用|轨道/,
    '工业',
  ],
]
export function asiaSector(industry: string) {
  return groups.find(([regex]) => regex.test(industry))?.[1] ?? '待分类'
}
function fine(item: WorldItem, industry?: string): WorldItem {
  const twin = counterparts.get(item.id)
  if (twin && item.market === 'HK' && !item.alias)
    item = { ...item, alias: twin.name, sector: twin.sector }
  if (item.industry) return item
  if (
    industry &&
    item.kind === 'stock' &&
    !/主板|创业板|科创板|北交所|沪深京|未分类|未知|其他$/.test(industry)
  )
    return { ...item, industry, sector: twin?.sector ?? asiaSector(industry) }
  if (twin) return { ...item, sector: twin.sector }
  return item
}
function flag(raw: unknown) {
  return typeof raw === 'string' &&
    raw.length < 90 &&
    !/^[\s-]*$/.test(raw) &&
    !/[\p{Cc}\p{Cf}]/u.test(raw)
    ? raw.trim()
    : undefined
}
function finite(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER
}
export function eastAsiaQuote(item: WorldItem, row: Raw, now: number): RealRow | undefined {
  if (item.market === 'HK' && hkRestrictedCounter(item)) return
  if (item.market === 'CN' && item.kind === 'security') return
  if (
    item.market === 'HK' ? item.currency !== 'HKD' : item.market !== 'CN' || item.currency !== 'CNY'
  )
    return
  const price = row.f2,
    seconds = row.f124
  if (!finite(price) || price <= 0 || !finite(seconds) || !Number.isSafeInteger(seconds)) return
  const at = seconds * 1000
  if (at > now + 60000 || at < now - 14 * 86400000) return
  const session = new Date(at + 8 * 3600000).toISOString().slice(0, 10).replaceAll('-', '')
  if (row.f297 !== undefined && row.f297 !== '-' && String(row.f297) !== session) return
  const volume = row.f5,
    marketCap = row.f20
  return {
    id: item.id,
    price,
    mode: 'delayed',
    source: '东方财富 · 延迟快照',
    timestamp: new Date(at).toISOString(),
    change: finite(row.f3) && row.f3 > -100 ? row.f3 : undefined,
    absoluteChange: finite(row.f4) ? row.f4 : undefined,
    marketCap: finite(marketCap) && marketCap > 0 ? marketCap : undefined,
    // Mainland f5 is rounded in lots. Do not multiply it to invent a share count.
    volume:
      item.market === 'HK' && finite(volume) && Number.isSafeInteger(volume) && volume >= 0
        ? volume
        : undefined,
  }
}

function cnVenue(code: string): Venue {
  return code.startsWith('92') ? 'bj' : code.startsWith('6') || code.startsWith('5') ? 'sh' : 'sz'
}
const hkFilter = 'm:128+t:3,m:128+t:4,m:128+t:1,m:128+t:2'
const cnEquities = 'm:1+t:2,m:1+t:23,m:0+t:6,m:0+t:80,m:0+t:81+s:2048'
const etfFilter = 'b:MK0021,b:MK0022,b:MK0023,b:MK0024'
function eastRow(m: Market, items: Map<string, WorldItem>, row: Raw, now: number, fund: boolean) {
  const code = flag(row.f12),
    name = flag(row.f14)
  if (!code || !name) return
  let item = items.get(code)
  if (m === 'HK') {
    // The HKEX list defines the active counters and their trading currencies.
    if (
      !item ||
      hkRestrictedCounter(item) ||
      !/^\d{5}$/.test(code) ||
      ![116, 128].includes(Number(row.f13))
    )
      return
  } else {
    const venue = cnVenue(code)
    if (item?.kind === 'security') return
    if (!/^\d{6}$/.test(code) || Number(row.f13) !== (venue === 'sh' ? 1 : 0)) return
    if (!item) {
      // Scanners can retain delisted and historical symbols. Only add rows
      // outside exchange lists when the quote has an actual positive price.
      if (
        !finite(row.f2) ||
        row.f2 <= 0 ||
        !finite(row.f124) ||
        row.f124 * 1000 < now - 14 * 86400000
      )
        return
      item = mainlandAsset(venue, code, name, fund)
    }
    if (!item || (fund && item.kind === 'stock')) return
  }
  const stock = fine(
    { ...item, alias: m === 'HK' && !item.alias ? hkAlias(name) : item.alias },
    flag(row.f100),
  )
  const quote = eastAsiaQuote(stock, row, now)
  if (!quote && !items.has(code)) return
  if (quote && (!stock.quote || Date.parse(quote.timestamp) >= Date.parse(stock.quote.timestamp))) {
    if (
      stock.quote &&
      m === 'CN' &&
      stock.quote.timestamp.slice(0, 10) === quote.timestamp.slice(0, 10) &&
      stock.quote.price === quote.price
    ) {
      // A batch update time is not necessarily the same observation. Keep
      // the native quantity only if the timestamps really coincide.
      if (stock.quote.timestamp === quote.timestamp) quote.volume = stock.quote.volume
    }
    stock.quote = quote
    delete stock.note
  }
  items.set(code, stock)
}

export async function asiaBook(m: Market, o: WorldOptions): Promise<WorldBook> {
  const notes: string[] = [],
    sources = new Set<string>()
  const began = Date.now()
  const now = () => o.now + Date.now() - began
  const items = new Map<string, WorldItem>()
  const failedVenues = new Set<Venue>()
  const previous = m === 'CN' && !o.eastmoney ? new MainlandPrevious() : undefined
  const xd = m === 'CN' && !o.eastmoney ? new ShanghaiXd() : undefined
  let referenceData: Awaited<ReturnType<typeof dojoQuotes>> | undefined
  let capital: Promise<Awaited<ReturnType<typeof beijingCapital>> | undefined> | undefined
  let partial = false
  const view = (status?: string): WorldBook => ({
    market: m,
    source: [...sources].join(' · '),
    referenceBars: !o.eastmoney && (m === 'CN' || sources.has('AlphaDojo')),
    asOf: new Date(o.now).toISOString(),
    items: [...items.values()],
    notes: status ? [...notes, status] : [...notes],
    partial: partial || !!status,
  })
  const publish = (status: string) => {
    if (items.size) o.publish?.(view(status))
  }
  let classification: ReturnType<typeof cniReport> | undefined
  const report = () => (classification ??= cniReport(o))
  if (m === 'HK') {
    partial = await loadHk(o, items, sources, notes, publish, fine, report)
  } else {
    const missing: Venue[] = ['bj']
    const connected = new Set<'sh' | 'sz'>()
    const docs = [
      ['sh', false],
      ['sz', false],
      ['sh', true],
      ['sz', true],
    ] as const
    for (const [venue, fund] of docs) {
      o.signal?.throwIfAborted()
      try {
        const rows = await shenzhenShanghai(venue, fund, { ...o, now: now() }, previous, xd)
        sources.add('上交所')
        connected.add(venue)
        for (const item of rows) items.set(item.symbol.slice(0, 6), fine(item))
        publish('正在核对沪深京股票、场内基金和交易板块。')
      } catch {
        o.signal?.throwIfAborted()
        partial = true
        if (!fund) {
          missing.push(venue)
          failedVenues.add(venue)
        }
        notes.push(
          (venue === 'sh' ? '沪市' : '深市') + (fund ? '场内基金' : '股票') + '快照暂不可用。',
        )
      }
    }
    notes.push(
      '沪深快照按交易所批次时间标记。场内基金按品种标记和代码段识别，仅申赎基金不显示交易价格。',
    )
    const bShares = [...items.values()].filter((i) => i.category === 'B 股')
    if (bShares.length)
      notes.push(
        '另有 ' + bShares.length + ' 项只读 B 股。沪市为美元，深市为港元，不换算为人民币。',
      )
    // Confirm the venue through its ordinary exchange feed first. A fallback
    // directory or a third-party quote cannot activate either REIT request.
    for (const venue of connected) {
      o.signal?.throwIfAborted()
      const label = (venue === 'sh' ? '沪市' : '深市') + '公募 REIT'
      publish('正在核对' + label + ' 专用列表。')
      try {
        const { entries, rejected } = await mainlandReits(venue, { ...o, now: now() })
        let added = 0,
          priced = 0
        for (const [code, item] of entries) {
          if (items.has(code)) continue
          items.set(code, item)
          added++
          if (item.quote) priced++
        }
        const skipped = entries.size - added + rejected
        if (skipped) partial = true
        notes.push(
          label +
            ' 新增 ' +
            added +
            ' 项只读条目，其中 ' +
            priced +
            ' 项有报价。' +
            (skipped ? skipped + ' 条重复或身份未核实，已跳过。' : ''),
        )
      } catch {
        o.signal?.throwIfAborted()
        partial = true
        notes.push(label + ' 快照暂不可用，保留已载入的其他证券。')
      }
    }
    for (const venue of connected) {
      o.signal?.throwIfAborted()
      const label = venue === 'sh' ? '沪市债券' : '深市可转债'
      publish('正在核对' + label + '的上市状态及成交价。')
      try {
        const batch = await mainlandMapBonds(venue, { ...o, now: now() })
        // Six-digit Shanghai bond codes can be identical to Shenzhen equity,
        // convertible or fund codes. Only use the full identity for bonds.
        for (const item of batch.items) items.set(item.id, item)
        if (batch.partial) partial = true
        notes.push(
          label +
            ' 新增 ' +
            batch.items.length +
            ' 项只读条目，每百元面额人民币报价。' +
            (venue === 'sh' ? '普通债券仅显示本批次有可核实成交价的品种。' : '') +
            (batch.partial ? '部分记录身份未核实。' : ''),
        )
      } catch {
        o.signal?.throwIfAborted()
        partial = true
        notes.push(label + '快照暂不可用，保留其他证券。')
      }
    }
    if (o.tushareWorld && !o.eastmoney) {
      try {
        const bj = await beijingTushare(o, asiaSector)
        sources.add('Tushare')
        for (const [code, item] of bj.items) items.set(code, fine(item))
        missing.splice(missing.indexOf('bj'), 1)
        notes.push(
          'Tushare 北交所在市名单 ' +
            bj.items.size +
            ' 项。' +
            (bj.date
              ? bj.date + ' 匹配未复权收盘 ' + bj.priced + ' 项，停牌或缺报保留目录。'
              : '当年日历未核实，暂不读取日线。'),
        )
        if (bj.shareNote) notes.push(bj.shareNote)
        if (bj.partial) {
          partial = true
          notes.push('北交所日线暂不可用或达到单次数据上限。')
        }
      } catch {
        o.signal?.throwIfAborted()
        partial = true
        notes.push('Tushare 北交所名单不可用，改查巨潮目录。请核实密钥与授权。')
      }
    }
    if (missing.length) {
      try {
        const extra = await cnInfo(o, missing)
        sources.add('巨潮资讯')
        for (const item of extra)
          if (!items.has(item.symbol.slice(0, 6))) items.set(item.symbol.slice(0, 6), fine(item))
        notes.push('巨潮公司列表可能含历史代码及上市前公司，交易状态需另核。')
        if (missing.includes('bj') && !o.eastmoney)
          notes.push('北交所证券由巨潮提供目录，价格另按交易日核对。')
      } catch {
        o.signal?.throwIfAborted()
        partial = true
        notes.push('巨潮资讯公司列表暂不可用。')
        if (missing.includes('bj')) failedVenues.add('bj')
      }
    }
  }
  publish('正在将股票代码、公司名称和证券识别码与公开行业分类对照。')
  const reports = await Promise.allSettled([
    report(),
    m === 'HK' ? hkCompanies(o) : Promise.resolve(undefined),
  ])
  o.signal?.throwIfAborted()
  const cni = reports[0].status === 'fulfilled' ? reports[0].value : undefined
  const hk = reports[1].status === 'fulfilled' ? reports[1].value : undefined
  if (m === 'CN' && !o.eastmoney && !o.tushareWorld && failedVenues.size) {
    publish('正在核对缺失市场的在市名单和交易日收盘。')
    try {
      const fallback = await recoverMainland(items, o, failedVenues, cni)
      if (fallback.count || fallback.added || fallback.removed) {
        sources.add('MoneyTree')
        notes.push(
          'MoneyTree ' +
            fallback.date +
            ' 与巨潮或国证核对，补充 ' +
            fallback.added +
            ' 个目录条目、' +
            fallback.count +
            ' 项沪深未复权参考收盘。' +
            (fallback.removed ? '另排除 ' + fallback.removed + ' 个已核实退市的历史代码。' : ''),
        )
      }
    } catch {
      o.signal?.throwIfAborted()
      notes.push('MoneyTree 备用在市名单或收盘未能核实，保留其他来源。')
    }
  }
  const { cniCount, hkCount } = applyIndustries(items, cni, hk)
  if (cni)
    notes.push(
      '国证行业分类（' +
        cni.date +
        '）核对 ' +
        cniCount +
        ' 项，按本机个人查阅使用。行业大类为项目分组。',
    )
  else notes.push('国证行业分类暂不可用，未核实的股票保留待分类。')
  if (m === 'HK')
    notes.push(
      hk
        ? '另按交易代码、货币和 ISIN 匹配 FinanceDatabase 行业 ' + hkCount + ' 项。'
        : 'FinanceDatabase 香港行业暂不可用。',
    )
  if (
    m === 'CN' &&
    !o.eastmoney &&
    !o.tushareWorld &&
    [...items.values()].some((i) => i.exchange === 'BSE' && !i.quote)
  ) {
    publish('正在核对北交所在市证券与最近收盘价。')
    try {
      const listings = new Map<string, string>()
      const bj = await attachBeijingReferences(items, o, asiaSector, listings)
      if (bj.count) capital = beijingCapital(o, listings).catch(() => undefined)
      if (bj.count || bj.classified || bj.archived) sources.add('MoneyTree')
      if (bj.archiveDate) {
        partial = true
        notes.push(
          'MoneyTree 北交所在市名单截至 ' +
            bj.archiveDate +
            '，暂未核实 ' +
            bj.date +
            ' 收盘。上个交易日有 ' +
            bj.archived +
            ' 项历史收盘可查，另为 ' +
            bj.classified +
            ' 家公司补充细分行业。历史收盘不计入报价覆盖和持仓估值。',
        )
      } else
        notes.push(
          'MoneyTree 北交所 ' +
            bj.date +
            ' 未复权日线 ' +
            bj.count +
            ' 项，另补 ' +
            bj.classified +
            ' 个细分行业。' +
            bj.unmatched +
            ' 项未核实，仅显示目录。',
        )
    } catch {
      o.signal?.throwIfAborted()
      partial = true
      notes.push('北交所交易日参考价暂不可用，保留巨潮目录。')
    }
  }
  // Tushare's mainland opt-in covers Beijing alone. Independent Shanghai
  // and Shenzhen references stay available even if that provider fails.
  if (
    m === 'CN' &&
    !o.eastmoney &&
    [...items.values()].some(
      (item) =>
        item.kind === 'stock' &&
        item.exchange !== 'BSE' &&
        (!item.industry || !item.quote || !item.referenceShares),
    )
  ) {
    publish('正在核对沪深股本参考数、交易日和行业。')
    try {
      const data = await dojoQuotes(o)
      const { count, classified, dates } = attachCNReferences(items, data, o.now)
      referenceData = data
      const restored = xd?.apply(items, data, cni, now())
      if (restored)
        notes.push(
          '按沪市扩展简称、上市日、国证行业和上个交易日主档核实 ' +
            restored +
            ' 项 XD 股票，保留原名和行情。',
        )
      const confirmed = previous?.apply(items, data, now())
      if (confirmed)
        notes.push(
          '盘前核对 ' +
            confirmed +
            ' 只沪深股票的上个交易日价格。上交所快照与 AlphaDojo 价格一致，复权方式未列。仅供查阅，不作当前报价。',
        )
      const shares = [...items.values()].filter(
        (i) => i.referenceShares?.source === 'AlphaDojo',
      ).length
      if (count || classified || shares) {
        sources.add('AlphaDojo')
        notes.push(
          'AlphaDojo 补充 ' +
            classified +
            ' 项股票行业和 ' +
            shares +
            ' 项市值口径参考股本。' +
            (count
              ? '沪深行情源中断的市场另按巨潮目录核对 ' +
                count +
                ' 项参考报价（' +
                dates.join('、') +
                '），复权方式未列。'
              : ''),
        )
      }
    } catch {
      o.signal?.throwIfAborted()
      notes.push('沪深补充行业与备用快照暂不可用，保留已核实资料。')
    }
  }
  if (o.eastmoney) {
    publish('正在对照行业分类和最新快照。')
    const hkReported = new Set<string>()
    for (const filter of m === 'HK' ? [hkFilter] : [cnEquities, etfFilter]) {
      try {
        for await (const { rows, page, pages } of eastPages(filter, o)) {
          for (const row of rows) {
            if (m === 'HK' && typeof row.f12 === 'string' && [116, 128].includes(Number(row.f13)))
              hkReported.add(row.f12)
            eastRow(m, items, row, now(), filter === etfFilter)
          }
          sources.add('东方财富')
          if (page === 1 || page % 5 === 0)
            publish(
              '核对' +
                (filter === etfFilter ? '基金' : '证券') +
                '行业与快照 · ' +
                page +
                '/' +
                pages +
                ' 页',
            )
        }
        if (m === 'CN' && filter === cnEquities) {
          const count = await completeBeijing(items, o, now)
          notes.push('北交所扩展快照匹配 ' + count + ' 项。未返回有效行情的条目保留目录。')
        }
        if (m === 'HK') {
          const count = await completeHongKong(items, hkReported, o, now, publish)
          notes.push(
            '分页后按每批最多 100 只核对未列出的港元股票和 ETF，另匹配 ' +
              count +
              ' 项。缺报、停牌和其他币种不补价。',
          )
        }
      } catch {
        o.signal?.throwIfAborted()
        partial = true
        notes.push('扩展行情未完整返回，仅保留已核实的证券。')
        break
      }
    }
  }
  if (!items.size) throw new ProviderError('offline')
  if (m === 'HK') {
    const canClassify = !o.eastmoney && !o.hkex && !o.hkLocal && !o.hkEodBulk && !o.tushareHKWorld
    const { supplemented, regrouped, temporary } = applyHkBusinesses(items, o.now, canClassify)
    if (temporary)
      notes.push(
        '另有 ' +
          temporary +
          ' 项位于港交所临时柜台代码区间，保留原编号仅供查阅，不推断当前发行人。',
      )
    if (supplemented)
      notes.push(
        '按公司披露的主营业务补充 ' +
          supplemented +
          ' 项行业细分' +
          (regrouped ? '，其中 ' + regrouped + ' 项同时调整项目行业大类' : '') +
          '。详情可查阅原文。',
      )
  }
  if (m === 'CN' && !o.eastmoney) {
    let supplemented = 0
    for (const [code, item] of items) {
      if (item.kind !== 'stock' || item.industry || item.sector !== '待分类') continue
      const business = issuerBusiness(item)
      if (!business) continue
      items.set(code, {
        ...item,
        industryFromIssuer: true,
        sector: business.sector,
        industry: business.industry,
      })
      supplemented++
    }
    if (supplemented)
      notes.push('另按公司披露的主营业务整理 ' + supplemented + ' 个条目的行业，详情可核对原文。')
    const verified = referenceData && xd?.applyShares(items, referenceData, cni, now())
    if (verified)
      notes.push(
        '另按交易所扩展简称、上市日与连续三日主档核对 ' +
          verified +
          ' 项 AlphaDojo 市值口径参考股本，保留交易所原价。',
      )
  }
  if (capital) {
    publish('正在核对北交所股票列表的总股本与流通股本。')
    const apply = await capital
    o.signal?.throwIfAborted()
    const attached = apply?.(items, now())
    if (attached) {
      sources.add('北交所')
      notes.push(
        '北交所股票列表与同日成交、上市日匹配 ' +
          attached +
          ' 项，提供总股本和流通股本，仅供查阅。',
      )
    } else notes.push('北交所同日股本未能核实，保留已有行情。')
  }
  if (!o.eastmoney) notes.push('交易所未提供细分行业的项目按可核实的分类和品种展示。')
  return view()
}

/** The HK screener and quote endpoints use distinct market codes. Only send
 * unreported counters from the public directory, never a watchlist. */
export async function completeHongKong(
  items: Map<string, WorldItem>,
  reported: Set<string>,
  o: WorldOptions,
  now: () => number,
  publish: (status: string) => void,
) {
  if (!o.eastmoney) throw new ProviderError('unconfigured')
  const ids: string[] = []
  for (const [code, item] of items) {
    if (
      item.market !== 'HK' ||
      item.exchange !== 'HKEX' ||
      item.currency !== 'HKD' ||
      (item.kind !== 'stock' && item.kind !== 'etf') ||
      hkRestrictedCounter(item) ||
      !/^\d{5}$/.test(code) ||
      item.ref !== code ||
      item.symbol.split('.')[0].padStart(5, '0') !== code ||
      item.quote ||
      reported.has(code)
    )
      continue
    ids.push('116.' + code)
  }
  if (ids.length)
    publish(
      '目录另有 ' +
        ids.length +
        ' 只港元股票和 ETF 待核对，最多 ' +
        Math.ceil(ids.length / 100) +
        ' 批。',
    )
  let count = 0
  for await (const { rows, batch, batches } of eastMissing(ids, o)) {
    for (const row of rows) {
      eastRow('HK', items, row, now(), false)
      if (typeof row.f12 === 'string' && items.get(row.f12)?.quote) count++
    }
    if (batch === 1 || batch % 5 === 0)
      publish('补查 ' + batch + ' / ' + batches + ' 批，已补充 ' + count + ' 项报价。')
  }
  return count
}

/** An authorised Eastmoney listing scan may omit Beijing symbols. Ask only
 * for eligible public codes still missing a price, at most 100 per request. */
export async function completeBeijing(
  items: Map<string, WorldItem>,
  o: WorldOptions,
  now: () => number,
) {
  if (!o.eastmoney) throw new ProviderError('unconfigured')
  const codes = [...items.entries()].filter(
    ([code, item]) =>
      /^92\d{4}$/.test(code) &&
      item.market === 'CN' &&
      item.exchange === 'BSE' &&
      item.symbol === code + '.BJ' &&
      item.kind === 'stock',
  )
  const missing = codes.filter(([, item]) => !item.quote).map(([code]) => code)
  for (let i = 0; i < missing.length; i += 100) {
    o.signal?.throwIfAborted()
    const batch = new Set(missing.slice(i, i + 100))
    const rows = await eastQuotes(
      [...batch].map((code) => '0.' + code),
      o,
    )
    for (const row of rows) {
      if (typeof row.f12 !== 'string' || !batch.has(row.f12) || Number(row.f13) !== 0) continue
      eastRow('CN', items, row, now(), false)
    }
  }
  return codes.filter(([code]) => items.get(code)?.quote).length
}

function secid(item: WorldItem) {
  if (item.market === 'HK' && hkRestrictedCounter(item)) throw new ProviderError('unsupported')
  if (item.market === 'CN' && item.kind === 'security') throw new ProviderError('unsupported')
  const code = item.symbol.split('.')[0]
  if (item.market === 'HK' && item.currency === 'HKD' && /^\d{4,5}$/.test(code))
    return '116.' + code.padStart(5, '0')
  if (item.market === 'CN' && /^\d{6}$/.test(code))
    return (item.exchange === 'SSE' ? '1.' : '0.') + code
  throw new ProviderError('unsupported')
}
async function refresh(items: WorldItem[], o: WorldOptions) {
  if (!o.eastmoney) throw new ProviderError('unconfigured')
  const index = new Map(
    items
      .filter((i) =>
        i.market === 'CN'
          ? i.kind !== 'security'
          : i.market !== 'HK' || (i.currency === 'HKD' && !hkRestrictedCounter(i)),
      )
      .map((i) => [secid(i), i]),
  )
  if (!index.size) return []
  const rows = await eastQuotes([...index.keys()], o)
  const out: RealRow[] = []
  for (const row of rows) {
    const item = index.get(String(row.f13) + '.' + row.f12)
    if (!item) continue
    const q = eastAsiaQuote(item, row, o.now)
    if (q) out.push(q)
  }
  return out
}
export async function asiaHistory(item: WorldItem, o: WorldOptions): Promise<WorldHistory> {
  if (item.market === 'HK' && hkRestrictedCounter(item)) throw new ProviderError('unsupported')
  if (item.market === 'HK' && item.quote?.source === hkCloseSource)
    return hkReconciledHistory(item, o)
  if (
    !o.eastmoney &&
    item.quote?.source === 'MoneyTree · 交易日参考价' &&
    supportsReferenceBars(item)
  )
    return beijingHistory(item, o)
  if (
    !o.eastmoney &&
    item.exchange === 'SSE' &&
    item.alias?.startsWith('XD') &&
    supportsReferenceBars(item)
  )
    return priorXdHistory(item, o)
  if (
    !o.eastmoney &&
    supportsReferenceBars(item) &&
    (item.market === 'CN'
      ? item.exchange !== 'BSE'
      : !o.tushareHKWorld && !o.hkex && !o.hkLocal && !o.hkEodBulk)
  )
    return dojoHistory(item, o)
  if (!o.eastmoney) throw new ProviderError('unconfigured')
  const uid = secid(item)
  const params = new URLSearchParams({
    secid: uid,
    klt: '101',
    fqt: '0',
    lmt: '260',
    beg: new Date(o.now - 365 * 86400_000).toISOString().slice(0, 10).replaceAll('-', ''),
    end: new Date(o.now).toISOString().slice(0, 10).replaceAll('-', ''),
    fields1: 'f1,f2,f3',
    fields2: 'f51,f52,f53',
  })
  const res = await worldJson(
    o,
    new URL('https://push2his.eastmoney.com/api/qt/stock/kline/get?' + params),
    { pace: 1500, maxBytes: 512 * 1024 },
  )
  if (!record(res) || res.rc !== 0 || !record(res.data)) throw new ProviderError('offline')
  const d = res.data
  if (
    String(d.market) + '.' + String(d.code) !== uid ||
    !Array.isArray(d.klines) ||
    d.klines.length > 260
  )
    throw new ProviderError('offline')
  const points: { time: number; value: number }[] = []
  for (const line of d.klines) {
    if (typeof line !== 'string') continue
    const [date, , raw] = line.split(',')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    const time = Date.parse(date + 'T00:00:00Z') / 1000
    const value = Number(raw)
    if (
      !Number.isFinite(time) ||
      new Date(time * 1000).toISOString().slice(0, 10) !== date ||
      !finite(value) ||
      value <= 0
    )
      continue
    if (
      time <= (points.at(-1)?.time ?? 0) ||
      time * 1000 < o.now - 366 * 86400_000 ||
      time * 1000 + 9 * 3600000 > o.now
    )
      continue
    points.push({ time, value })
  }
  if (!points.length) throw new ProviderError('offline')
  return { points, source: '东方财富 · 不复权日线', daily: true }
}
export const cnProvider: WorldProvider = {
  book: (o) => asiaBook('CN', o),
  quotes: refresh,
  history: asiaHistory,
}
export const hkProvider: WorldProvider = {
  book: (o) => asiaBook('HK', o),
  quotes: refresh,
  history: asiaHistory,
}
