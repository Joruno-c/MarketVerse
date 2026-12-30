import { demoSource, hkLiveQuote, quotes } from '@marketverse/market-engine'
import { topCompanies } from '@marketverse/city-engine/rankings'
import { matchesInstrument } from '@marketverse/shared'
import type { Quote, RealPoint } from '@marketverse/shared'
import {
  cachedBars,
  cachedHistory,
  historyPath,
  stockDaySource,
  stockHistoryStatus,
} from './ChartData'
import { hkVendorFor } from './hkQuotes'
import {
  aggregate,
  analyse,
  dailySamples,
  demoDaily,
  sampleTime,
  sessionSamples,
  zoneLabel,
  type Analysis,
  type Overlay,
  type Period,
  type Subplot,
} from './proChartData'

// A cache identity, not a copy of the price history. It cannot be serialized
// into a prompt. A response replaced or expired since viewing must be reopened.
const tokens = new WeakMap<RealPoint[], symbol>()
export function historyToken(points?: RealPoint[]) {
  if (!points) return null
  const prior = tokens.get(points)
  if (prior) return prior
  const token = Symbol()
  tokens.set(points, token)
  return token
}

export type ChartFocus = {
  id: string
  source: string
  mode: Quote['mode']
  splitFactor?: number
  period: Period
  cursor?: number
  overlay?: Overlay
  subplot?: Subplot
  cache?: symbol | null
}

type Options = { real: boolean; frozen: boolean; observations: RealPoint[]; focus?: ChartFocus }
type Figure = { label: string; value: string; end: string }
// Two observations in the same order as the original evidence. Everything
// is formatted once. Neither the renderer nor the model recomputes figures.
export type PricePair = {
  text: string
  title: string
  rows: [Figure[], Figure[]]
  result: string
  delta?: string
  caution: string
}
function pair(
  title: string,
  rows: PricePair['rows'],
  result: string,
  delta?: string,
  caution = '',
): PricePair {
  const text =
    title +
    rows
      .flat()
      .map(({ label, value, end }) => label + value + end)
      .join('') +
    result +
    caution
  return { text, title, rows, result, delta, caution }
}
type MarketBrief = {
  facts: string[]
  comparisons?: PricePair[]
  period?: Period
  points: number
  cursor?: string
  last?: string
  gap?: string
}
const names = { intraday: '分时', day: '日 K', week: '周 K', month: '月 K' }
const exchanges = { US: '美股', HK: '港股', CN: 'A 股', CRYPTO: '加密资产' }
const digits = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
  useGrouping: false,
})
// Match the plot's readout for very small prices without loading the chart
// renderer into Dottie. Keep machine-readable figures free of comma groups.
const precise = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 10,
  useGrouping: false,
})
function price(v: number) {
  if (Math.abs(v) >= 1e15) return v.toExponential(6)
  if (!v || Math.abs(v) >= 1) return digits.format(v)
  if (Math.abs(v) < 1e-9) return v.toPrecision(4)
  return precise.format(Number(v.toPrecision(6)))
}
const percent = (v: number) => (v > 0 ? '+' : '') + v.toFixed(2) + '%'
const known = (v?: number): v is number => v !== undefined && Number.isFinite(v)

// The only strings used in the model input are local labels, normalized
// timestamps and fields from the built-in listings. Do not forward gateway
// or imported names, notes, user-entered text or arbitrary source identifiers.
type Label = Pick<Quote, 'name' | 'symbol' | 'market' | 'sector' | 'currency'>
function trustedLabel(q: Quote): Label | undefined {
  const fixed = quotes.find((item) => item.id === q.id)
  if (
    fixed &&
    fixed.kind === q.kind &&
    (fixed.exchange === q.exchange ||
      (q.market === 'CRYPTO' && q.mode === 'live' && q.exchange === 'KRAKEN'))
  )
    return fixed
  if (
    !q.worldQuote ||
    !stockDaySource(q.source) ||
    q.kind !== 'stock' ||
    !matchesInstrument({ ...q, kind: 'stock' })
  )
    return
  const item = topCompanies.find(
    ([code, venue, , , , , , , kind]) =>
      code === q.symbol && venue === q.exchange && kind === 'stock',
  )
  if (!item) return
  const [symbol, exchange, sector, , , , name] = item
  const market =
    exchange === 'HKEX' ? 'HK' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CN' : 'US'
  const currency = market === 'HK' ? 'HKD' : market === 'CN' ? 'CNY' : 'USD'
  return { name, symbol, sector, market, currency }
}

function provider(q: Quote) {
  if (q.mode === 'demo') return q.source === demoSource ? '离线模拟' : undefined
  if (q.mode === 'live') {
    if (hkLiveQuote(q)) return '港股授权成交'
    if (q.market === 'US' && q.source === 'Finnhub') return 'Finnhub 实时成交'
    if (q.market === 'CRYPTO' && q.source === 'Kraken') return 'Kraken 实时成交'
  }
  if (q.mode === 'delayed' && q.market !== 'CRYPTO') {
    if (
      q.worldQuote &&
      q.kind === 'stock' &&
      stockDaySource(q.source) &&
      /^\d{4}-\d\d-\d\dT00:00:00\.000Z$/.test(q.timestamp)
    )
      return q.source.includes('盘中') ? 'AShareAPI 盘中参考（未收盘）' : 'AShareAPI 交易日日线'
    if (hkVendorFor(q) === 'tushare') return 'Tushare 港股日终'
    if (q.source === 'EODHD · 延迟') return 'EODHD 延迟快照'
    if (q.market === 'US' && q.source === 'EODHD · 公开样本') return 'EODHD 公开延迟样本'
  }
}

function quotation(q: Quote, listing: Label, source: string, when: number) {
  const iso = new Date(when).toISOString()
  const onlyDate = hkVendorFor(q) === 'tushare' || stockDaySource(q.source)
  const stamp = onlyDate
    ? '交易日 ' + iso.slice(0, 10)
    : iso.slice(0, 19).replace('T', ' ') + ' UTC'
  const demo = q.mode === 'demo'
  const crypto = q.market === 'CRYPTO' && !demo
  const facts = [
    [demo ? '模拟数据，不能视为实盘' : '真实行情', source, stamp].join(' · '),
    [
      exchanges[q.market],
      listing.symbol + ' ' + listing.name,
      listing.sector,
      '报价 ' + price(q.price) + ' ' + listing.currency,
      (crypto ? '滚动 24 小时' : '较昨收') +
        '涨跌幅' +
        (known(q.change) ? ' ' + percent(q.change) : '缺失'),
    ].join(' · '),
  ]
  if (!demo) {
    const minutes = Math.floor((Date.now() - when) / 60000)
    const elapsed = onlyDate || minutes < 1 ? '' : '报价距今 ' + minutes + ' 分钟。'
    facts.push(
      stockDaySource(q.source)
        ? '报价只有交易日期，未提供成交时分。盘中参考不计入已收盘日线。'
        : elapsed + '报价只代表所示时点，休市和延迟均可能导致时间差。',
    )
  }
  const extras: string[] = []
  if (known(q.marketCap) && q.marketCap > 0)
    extras.push('市值 ' + q.marketCap + ' ' + listing.currency)
  if (known(q.volume) && q.volume >= 0)
    extras.push(
      (crypto ? '滚动 24 小时量' : demo ? '模拟成交量' : '日累计量') +
        ' ' +
        q.volume +
        (listing.market === 'CRYPTO' ? ' ' + listing.symbol : '（来源单位）'),
    )
  if (crypto && known(q.vwap24h) && q.vwap24h > 0)
    extras.push('滚动 24 小时 VWAP ' + price(q.vwap24h) + ' ' + listing.currency)
  if (extras.length) facts.push(extras.join(' · '))
  return facts
}

function measures(p: Analysis, session: boolean) {
  const fields: [string, number | undefined][] = session
    ? [['样本算术均价', p.average]]
    : [
        ['MA5', p.ma5],
        ['MA10', p.ma10],
        ['MA20', p.ma20],
        ['BOLL 上轨', p.upper],
        ['下轨', p.lower],
      ]
  fields.push(['MACD 柱', p.macd], ['DIF', p.dif], ['DEA', p.dea], ['RSI14', p.rsi])
  return fields.flatMap(([k, v]) => (known(v) ? [k + ' ' + price(v)] : [])).join('，')
}

function pointText(p: Analysis, zone?: Quote['market']) {
  const bar = p.bar
  const fields = bar
    ? [
        '开 ' + price(bar.open),
        '高 ' + price(bar.high),
        '低 ' + price(bar.low),
        '收 ' + price(bar.close),
      ]
    : [(zone ? '价 ' : '收 ') + price(p.value)]
  if (known(p.volume)) fields.push('量 ' + p.volume)
  return sampleTime(p.time, zone) + ' ' + fields.join('，')
}

function relativeChange(row: Analysis, base: Analysis | undefined) {
  if (!base) return
  const delta = (row.value / base.value - 1) * 100
  if (known(delta)) return percent(delta)
}

function change(rows: Analysis[], i: number, session: boolean) {
  const delta = relativeChange(rows[i], session ? rows[0] : rows[i - 1])
  return delta ? (session ? '较首个观测点 ' : '较上期收盘 ') + delta : ''
}

// Compare the same rounded values the user can verify in this brief. Two
// indistinguishable prices should not turn into a claim about direction.
function position(value: number, base: number) {
  const a = Number(price(value))
  const b = Number(price(base))
  return a > b ? '高于' : a < b ? '低于' : '等于'
}

function cursorComparison(cursor: Analysis, end: Analysis, zone?: Quote['market']) {
  const label = zone ? '价格' : '收盘'
  const mark = (row: Analysis) => `${sampleTime(row.time, zone)} ${label} ${price(row.value)}`
  if (cursor === end) return '光标与图表末点为同一个样本。' + mark(end) + '。'
  const relation = position(end.value, cursor.value)
  const comparison =
    relation === '等于' && cursor.value !== end.value
      ? '两处价格按显示精度相同。'
      : '末点' + (zone ? '价格' : '收盘价') + relation + '光标处。'
  const span = zone ? '时点' : '周期'
  return `光标与图表末点分属不同${span}。光标 ${mark(cursor)}，末点 ${mark(end)}。${comparison}`
}

function priceMovement(previous: Analysis, last: Analysis, label: '收盘价' | '价格') {
  const move = position(last.value, previous.value)
  const direction =
    move === '高于'
      ? '上涨'
      : move === '低于'
        ? '下跌'
        : last.value === previous.value
          ? '持平'
          : '按显示精度相同'
  const delta = relativeChange(last, previous)
  let suffix = delta ? '，涨跌幅 ' + delta + '。' : '。'
  if (delta && previous.value !== last.value) {
    if (move === '等于') suffix = '，按原始' + label + '计算的涨跌幅 ' + delta + '。'
    else if (/^[+-]0\.00%$/.test(delta)) suffix = '，涨跌幅保留两位小数后为 ' + delta + '。'
  }
  return { direction, suffix, delta }
}

// Compare adjacent displayed candles, never an older cursor observation or
// the quote. A weekly or monthly bar may cover only part of its period.
function closeComparison(previous: Analysis, last: Analysis, period: Exclude<Period, 'intraday'>) {
  const priorDate = sampleTime(previous.time)
  const date = sampleTime(last.time)
  const { direction: close, suffix, delta } = priceMovement(previous, last, '收盘价')
  const a = last.bar
  const b = previous.bar
  if (period === 'day' && a && b && known(a.volume) && known(b.volume)) {
    const volume = a.volume > b.volume ? '增加' : a.volume < b.volume ? '减少' : '持平'
    return pair(
      `末根日 K 较前一根，收盘价${close}，成交量${volume}。`,
      [
        [
          { label: '前一根收盘 ', value: price(b.close), end: '，' },
          { label: '成交量 ', value: String(b.volume), end: '。' },
        ],
        [
          { label: '末根收盘 ', value: price(a.close), end: '，' },
          { label: '成交量 ', value: String(a.volume), end: '。' },
        ],
      ],
      `从 ${priorDate} 到 ${date}${suffix}`,
      delta,
    )
  }
  const label = names[period] + (last.bar ? '' : '（仅有收盘线）')
  return pair(
    `相邻收盘比较 · ${label}，`,
    [
      [
        { label: '前期 ', value: priorDate, end: ' ' },
        { label: '收盘 ', value: price(previous.value), end: '，' },
      ],
      [
        { label: '本期 ', value: date, end: ' ' },
        { label: '收盘 ', value: price(last.value), end: '。' },
      ],
    ],
    `收盘价${close}${suffix}`,
    delta,
  )
}

// A price observation can be a delayed snapshot or a completed minute's
// close. Adjacent points need not be one minute apart. Compare volumes only
// when both minute bars are known and consecutive, never with a daily total.
function intradayVolume(q: Quote, rows: Analysis[], cursor?: Analysis) {
  const label = '分时成交量 · '
  if (q.mode === 'demo') {
    const selected = cursor && cursor !== rows.at(-1) ? `光标处 ${cursor.volume}。` : ''
    return (
      label +
      `模拟成交量按样本分配。前一观测点 ${rows.at(-2)!.volume}，末点 ${rows.at(-1)!.volume}。` +
      selected
    )
  }
  const reported = rows.filter((row): row is Analysis & { volume: number } => known(row.volume))
  const end = reported.at(-1)
  if (!end) return label + '没有可核对的完整分钟量。缺报不计为零。'
  const previous = reported.at(-2)
  const unit = q.market === 'CRYPTO' ? q.symbol : '股'
  const mark = (p: Analysis) => `${sampleTime(p.time, q.market)} 量 ${p.volume} ${unit}`
  let fact = label + `${zoneLabel[q.market]}，按完整分钟起点标注。`
  if (previous && previous.time + 60 === end.time) {
    const change =
      end.volume > previous.volume ? '增加' : end.volume < previous.volume ? '减少' : '持平'
    fact += `${mark(previous)}，${mark(end)}，成交量${change}。`
  } else {
    fact += `${mark(end)}，缺少前一分钟量，无法比较增减。`
  }
  if (cursor && cursor !== rows.at(-1)) {
    fact += known(cursor.volume) ? `光标处 ${mark(cursor)}。` : '光标处缺少完整分钟量。'
  }
  return fact + '末点尚无完整分钟量，缺报不计为零。'
}

function intradayFacts(q: Quote, rows: Analysis[], zone: Quote['market'], index: number) {
  const end = rows.at(-1)!
  const cursor = rows[index]
  const mark = (p: Analysis) => `${sampleTime(p.time, zone)} 价 ${price(p.value)}`
  const compare = (base: Analysis, first: boolean) => {
    const title = first ? '分时首尾比较' : '分时相邻比较'
    const label = first ? '首个观测点' : '前一观测点'
    const { direction, suffix, delta } = priceMovement(base, end, '价格')
    const span = first ? '' : `标注时间相隔 ${end.time - base.time} 秒，间隔内可能缺报。`
    return pair(
      `${title} · ${zoneLabel[zone]} · ${q.currency}，`,
      [
        [
          { label: label + ' ', value: sampleTime(base.time, zone), end: ' ' },
          { label: '价 ', value: price(base.value), end: '，' },
        ],
        [
          { label: '末点 ', value: sampleTime(end.time, zone), end: ' ' },
          { label: '价 ', value: price(end.value), end: '。' },
        ],
      ],
      `末点较${label}${direction}${suffix}`,
      delta,
      span,
    )
  }
  // The overlay is cumulative at each point. A cursor early in the session
  // must never see the final average or a rolling 24-hour weighted price.
  const average = (point: Analysis, count: number) => {
    const title = point === end ? '分时均价' : '分时光标均价'
    const where = point === end ? '末点' : '光标处'
    const prefix = `${title} · ${zoneLabel[zone]}，${where} ${mark(point)} ${q.currency}，`
    if (!known(point.average)) return prefix + '无法计算样本算术均价。'
    return (
      prefix +
      `截至此处 ${count} 个点的样本算术均价 ${price(point.average)}。` +
      `按显示精度，价格${position(point.value, point.average)}样本算术均价。`
    )
  }
  const vwap =
    q.source === 'Kraken' && known(q.vwap24h) && q.vwap24h > 0
      ? `滚动 24 小时 VWAP ${price(q.vwap24h)} ${q.currency}。按显示精度，末点价格 ${price(end.value)} ${position(end.value, q.vwap24h)}该加权均价。`
      : '当前快照未提供成交量加权均价。'
  return {
    pairs: [compare(rows[0], true), compare(rows.at(-2)!, false)],
    extras: [
      average(end, rows.length),
      ...(cursor && cursor !== end ? [average(cursor, index + 1)] : []),
      '分时 VWAP · ' + vwap + '图中均价线按样本等权计算。',
      intradayVolume(q, rows, cursor),
    ],
  }
}

function indicatorComparison(row: Analysis, session: boolean, label: '图表末点' | '定位点') {
  const fields: string[] = []
  if (!session && known(row.ma5)) {
    fields.push('收盘价' + position(row.value, row.ma5) + ' MA5')
    if (known(row.ma10)) {
      fields.push('MA5 ' + position(row.ma5, row.ma10) + ' MA10')
      if (known(row.ma20)) {
        fields.push('MA10 ' + position(row.ma10, row.ma20) + ' MA20')
        fields.push('MA5 ' + position(row.ma5, row.ma20) + ' MA20')
      }
      // Mixed orderings cannot be inferred from the adjacent pairs above.
      fields.push('收盘价' + position(row.value, row.ma10) + ' MA10')
      if (known(row.ma20)) fields.push('收盘价' + position(row.value, row.ma20) + ' MA20')
    }
  }
  if (known(row.dif) && known(row.dea))
    fields.push('MACD 的 DIF ' + position(row.dif, row.dea) + ' DEA')
  if (!session && !known(row.ma5)) fields.push('可用样本不足，暂无收盘均线')
  if (!fields.length) return
  if (session) return label + '按显示精度比较，' + fields.join('，') + '。仅说明位置。'
  return (
    label +
    '按显示精度比较，' +
    fields.join('，') +
    '。仅描述位置，不能据此判断支撑、阻力、交叉或预测涨跌。'
  )
}

function recentText(rows: Analysis[], unit: string, zone?: Quote['market']) {
  const delta = (rows[rows.length - 1].value / rows[0].value - 1) * 100
  return [
    '最近 ' +
      rows.length +
      ' ' +
      unit +
      '按时间先后排列' +
      (rows.length > 1 && known(delta) ? '，首尾价格变动 ' + percent(delta) : ''),
    ...rows.map((row) => pointText(row, zone)),
  ]
}

/** Read-only context for Dottie. Never fetch history, extend the lifetime of a quote,
 * reuse an old selection for a different asset, or fill a missing candle. */
export function marketBrief(
  q: Quote | undefined,
  { real, frozen, observations, focus }: Options,
): MarketBrief {
  const unavailable = (reason: string): MarketBrief => ({
    facts: [(real ? '真实行情' : '模拟行情') + ' · ' + reason + '，没有可供分析的有效报价或图表。'],
    points: 0,
  })
  if (frozen) return unavailable('报价已失效或暂时中断')
  if (!q) return unavailable('当前没有选中可用证券')
  const source = provider(q)
  const listing = trustedLabel(q)
  const when = Date.parse(q.timestamp)
  if (
    !source ||
    !listing ||
    (q.mode === 'demo') === real ||
    q.market !== listing.market ||
    q.symbol !== listing.symbol ||
    q.currency !== listing.currency ||
    !known(q.price) ||
    q.price <= 0 ||
    !known(when) ||
    (real && when > Date.now() + 60000)
  )
    return unavailable('报价身份、模式或时间无法核实')
  if (
    focus &&
    (q.id !== focus.id ||
      q.source !== focus.source ||
      q.mode !== focus.mode ||
      q.splitFactor !== focus.splitFactor ||
      !Object.hasOwn(names, focus.period))
  )
    return unavailable('图表和当前报价不匹配，请重新选择证券')

  const quoteFacts = quotation(q, listing, source, when)
  const crypto = q.market === 'CRYPTO'
  const vendor = hkVendorFor(q)
  const path =
    real && q.source !== 'Finnhub' && focus?.period !== 'intraday' ? historyPath(q, '1Y') : ''
  const raw = path ? cachedHistory(path, vendor) : undefined
  const days = stockDaySource(q.source)
  const period =
    focus?.period ?? (!real || raw || vendor === 'tushare' || days ? 'day' : 'intraday')
  const session = period === 'intraday'
  const noChart = (reason: string): MarketBrief => ({
    facts: [...quoteFacts, names[period] + ' · ' + reason],
    period,
    points: 0,
  })
  if (!session && real && focus?.cache !== undefined && focus.cache !== historyToken(raw))
    return noChart('图表缓存已过期或变更，请在专业图表中重新检查更新。')
  const historyHint = days
    ? '配套日线不足或已过期，请重新查报价。'
    : q.source === 'Finnhub' || vendor === 'live'
      ? '该来源未接入日线。'
      : '尚未加载有效日线，可在专业图表中点「加载日线」。'
  if (!session && real && !raw) return noChart(historyHint)
  if (session && days) return noChart('只有交易日标签，不能判断分时走势。')
  if (session && vendor === 'tushare') return noChart('日终来源没有盘中样本。')
  if (!real && (!known(q.change) || q.change <= -100 || !known(q.volume) || q.volume < 0))
    return noChart('模拟样本不完整。')
  const status = days && !session ? stockHistoryStatus(q.market, q, raw) : undefined
  if (status?.separated) return noChart(status.note)
  const bars = raw && cachedBars(path, raw, vendor)
  const samples = session
    ? sessionSamples(q, observations)
    : raw
      ? dailySamples(raw, bars, crypto)
      : demoDaily(q)
  const rows = analyse(aggregate(samples, period))
  if (rows.length < 2)
    return noChart(
      session
        ? '同日有效观测不足两个，不能判断分时走势。' + (!focus ? historyHint : '')
        : '有效样本不足两个，不能判断走势。',
    )
  if (
    rows.some(
      (row) =>
        !known(row.value) ||
        row.value <= 0 ||
        (row.bar &&
          ((row.bar.volume !== undefined && (!known(row.bar.volume) || row.bar.volume < 0)) ||
            ![row.bar.open, row.bar.high, row.bar.low, row.bar.close].every(known))),
    )
  )
    return noChart('图表量价存在无效值。')
  const zone = session ? (real ? q.market : 'CRYPTO') : undefined
  const unit = session ? '个点' : rows[0].bar ? '根' : '个收盘点'
  const basis = zone
    ? real
      ? zoneLabel[zone] + '，仅按实际样本顺序，间隔可能缺报'
      : '模拟时钟 UTC，按样本顺序排列'
    : !real
      ? '演示量价'
      : crypto
        ? 'UTC 已结束的交易日'
        : days
          ? '复权口径未列，只比较已结束的交易日'
          : '未复权，拆股和除息可能造成跳空'
  const facts = [...quoteFacts]
  if (status) facts.push(status.note)
  facts.push(
    names[period] +
      ' · ' +
      rows.length +
      ' ' +
      unit +
      ' · ' +
      basis +
      ' · 价格单位 ' +
      listing.currency,
  )
  if (!focus && session) facts.push(historyHint + '仅分析本次会话分时。')
  if (focus) {
    const visible = [focus.overlay, focus.subplot].filter(
      (k) => k && ['MA', 'BOLL', '均价', 'MACD', 'RSI', '成交量'].includes(k),
    )
    if (visible.length) facts.push('所选指标 · ' + visible.join('、'))
  }
  if (period === 'week' || period === 'month')
    facts.push(
      (rows[0].bar
        ? rows.some((r) => r.volume === undefined)
          ? '每根蜡烛合并可用日线，取首日开盘、期间最高最低、末日收盘。成交量有缺口的周期不汇总，不作放量缩量判断。'
          : '每根蜡烛合并周期内全部可用日线，取首日开盘、期间最高最低、末日收盘，成交量逐日相加。累计量不作整期增减比较。'
        : '每期只取最后一个可用样本的收盘价。') +
        '日期标注该期最后一个样本日，首尾周期可能不完整。',
    )
  if (!session && !rows[0].bar) facts.push('仅有收盘线，开高低和成交量缺失，无法判断蜡烛形态。')
  if (!session && rows[0].bar && rows.some((row) => !known(row.volume))) {
    const missingAtEnd = rows.slice(-2).some((row) => !known(row.volume))
    facts.push(
      names[period] +
        ' 成交量 · ' +
        (missingAtEnd
          ? (period === 'day' ? '相邻两日' : '相邻两期') + '成交量未全部核实，无法比较放量或缩量。'
          : '部分成交量未核实。没有量柱的样本不能当成零成交。'),
    )
  }
  if (!session && rows[0].bar && raw && bars && bars.length < raw.length)
    facts.push(
      days ? '日线数据有缺口，仅分析末段可核实的价格。' : '日线数据有缺口，仅分析末段完整量价。',
    )
  const cursor = focus?.cursor
  const index = cursor === undefined ? -1 : rows.findIndex((row) => row.time === cursor)
  const last = rows.length - 1
  const mark = (row: Analysis) => sampleTime(row.time, zone) + ' · ' + price(row.value)
  const cursorText = index >= 0 ? mark(rows[index]) : undefined
  const lastText = mark(rows[last])
  if (index >= 0) {
    facts.push(
      ['最近光标定位', pointText(rows[index], zone), change(rows, index, session)]
        .filter(Boolean)
        .join(' · '),
      cursorComparison(rows[index], rows[last], zone),
    )
    if (index !== last) {
      facts.push('定位点指标 · ' + measures(rows[index], session))
      const comparison = indicatorComparison(rows[index], session, '定位点')
      if (comparison) facts.push(comparison)
    }
  } else if (cursor !== undefined) facts.push('定位点不在当前样本中，已忽略。')
  facts.push(
    '图表末点' +
      change(rows, last, session) +
      ' · ' +
      lastText +
      ' · ' +
      measures(rows[last], session),
  )
  const dayDelta = relativeChange(rows[last], rows[last - 1])
  const gap =
    status?.note ??
    (real && period === 'day' && known(q.change) && dayDelta && percent(q.change) !== dayDelta
      ? (crypto ? '滚动涨跌幅 ' : '报价涨跌幅 ') +
        percent(q.change) +
        '，日 K 末点较前收 ' +
        dayDelta +
        '。两者不同，请分别核对时间和比较基准。'
      : undefined)
  if (gap && !status) facts.push(gap)
  const comparisons: PricePair[] = []
  if (!session) {
    const adjacent = closeComparison(rows[last - 1], rows[last], period)
    comparisons.push(adjacent)
    facts.push(adjacent.text)
  } else if (zone) {
    const { pairs, extras } = intradayFacts(q, rows, zone, index)
    comparisons.push(...pairs)
    facts.push(...pairs.map((p) => p.text), ...extras)
  }
  const comparison = indicatorComparison(rows[last], session, '图表末点')
  if (comparison) facts.push(comparison)
  // The complete lines normally fit easily. Drop whole records rather than
  // cutting a price in half if an unusual provider sends very long decimals.
  for (let n = Math.min(rows.length, 5); n > 0; n--) {
    const lines = [...facts, ...recentText(rows.slice(-n), unit, zone)]
    if (lines.length <= 28 && lines.join('\n').length <= 1600)
      return {
        facts: lines,
        comparisons,
        period,
        points: rows.length,
        cursor: cursorText,
        last: lastText,
        gap,
      }
  }
  return noChart('图表数值超过摘要长度限制，请查看原图。')
}
