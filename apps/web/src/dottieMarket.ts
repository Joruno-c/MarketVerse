import { demoSource, quotes } from '@marketverse/market-engine'
import type { Quote, RealPoint } from '@marketverse/shared'
import { cachedBars, cachedHistory, historyPath } from './ChartData'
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
type MarketBrief = {
  facts: string[]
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
const price = (v: number) =>
  Math.abs(v) >= 1e15
    ? v.toExponential(6)
    : Math.abs(v) >= 1 || !v
      ? digits.format(v)
      : String(Number(v.toPrecision(6)))
const percent = (v: number) => (v > 0 ? '+' : '') + v.toFixed(2) + '%'
const known = (v?: number): v is number => v !== undefined && Number.isFinite(v)

// The only strings used in the model input are local labels, normalized
// timestamps and fields from the built-in listings. Do not forward gateway
// or imported names, notes, user-entered text or arbitrary source identifiers.
function provider(q: Quote) {
  if (q.mode === 'demo') return q.source === demoSource ? '离线模拟' : undefined
  if (q.mode === 'live') {
    if (q.market === 'US' && q.source === 'Finnhub') return 'Finnhub 实时成交'
    if (q.market === 'CRYPTO' && q.source === 'Kraken') return 'Kraken 实时成交'
  }
  if (q.mode === 'delayed' && q.market !== 'CRYPTO') {
    if (hkVendorFor(q) === 'tushare') return 'Tushare 港股日终'
    if (q.source === 'EODHD · 延迟') return 'EODHD 延迟快照'
    if (q.market === 'US' && q.source === 'EODHD · 公开样本') return 'EODHD 公开延迟样本'
  }
}

function quotation(q: Quote, listing: Quote, source: string, when: number) {
  const iso = new Date(when).toISOString()
  const stamp =
    hkVendorFor(q) === 'tushare'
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
    const elapsed =
      hkVendorFor(q) === 'tushare' || minutes < 1 ? '' : '报价距今 ' + minutes + ' 分钟。'
    facts.push(elapsed + '报价只代表所示时点，休市和延迟均可能导致时间差。')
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

function change(rows: Analysis[], i: number, session: boolean) {
  const base = session ? rows[0] : rows[i - 1]
  if (!base) return ''
  const delta = (rows[i].value / base.value - 1) * 100
  if (!known(delta)) return ''
  return (session ? '较首个观测点 ' : '较上期收盘 ') + percent(delta)
}

// Compare the same rounded values the user can verify in this brief. Two
// indistinguishable prices should not turn into a claim about direction.
function position(value: number, base: number) {
  const a = Number(price(value))
  const b = Number(price(base))
  return a > b ? '高于' : a < b ? '低于' : '等于'
}

function comparisons(rows: Analysis[], period: Period) {
  const last = rows[rows.length - 1]
  const previous = rows[rows.length - 2]
  const facts: string[] = []
  // Session points have irregular coverage. Weekly/monthly totals may
  // include only part of the period. Neither can stand in for daily bars.
  if (period === 'day' && last.bar && previous.bar) {
    const a = last.bar
    const b = previous.bar
    const move = Number(price(a.close)) - Number(price(b.close))
    const close =
      move > 0 ? '上涨' : move < 0 ? '下跌' : a.close === b.close ? '持平' : '按显示精度相同'
    const volume = a.volume > b.volume ? '增加' : a.volume < b.volume ? '减少' : '持平'
    facts.push(
      `末根日 K 较前一根，收盘价${close}，成交量${volume}。` +
        `前一根收盘 ${price(b.close)}，成交量 ${b.volume}。末根收盘 ${price(a.close)}，成交量 ${a.volume}。`,
    )
  }
  const fields: string[] = []
  if (period === 'intraday') {
    if (known(last.average))
      fields.push('价格' + position(last.value, last.average) + '样本算术均价')
  } else if (known(last.ma5)) {
    fields.push('收盘价' + position(last.value, last.ma5) + ' MA5')
    if (known(last.ma10)) {
      fields.push('MA5 ' + position(last.ma5, last.ma10) + ' MA10')
      if (known(last.ma20)) fields.push('MA10 ' + position(last.ma10, last.ma20) + ' MA20')
    }
  }
  if (known(last.dif) && known(last.dea))
    fields.push('MACD 的 DIF ' + position(last.dif, last.dea) + ' DEA')
  if (fields.length)
    facts.push(
      '图表末点按显示精度比较，' +
        fields.join('，') +
        '。仅描述位置，不能据此判断支撑、阻力、交叉或预测涨跌。',
    )
  return facts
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
  const listing = quotes.find((item) => item.id === q.id)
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
  const period = focus?.period ?? (!real || raw || vendor === 'tushare' ? 'day' : 'intraday')
  const session = period === 'intraday'
  const noChart = (reason: string): MarketBrief => ({
    facts: [...quoteFacts, names[period] + ' · ' + reason],
    period,
    points: 0,
  })
  if (!session && real && focus?.cache !== undefined && focus.cache !== historyToken(raw))
    return noChart('图表缓存已过期或变更，请在专业图表中重新检查更新。')
  const historyHint =
    q.source === 'Finnhub'
      ? '该来源未接入日线。'
      : '尚未加载有效日线，可在专业图表中点「加载日线」。'
  if (!session && real && !raw) return noChart(historyHint)
  if (session && vendor === 'tushare') return noChart('日终来源没有盘中样本。')
  if (!real && (!known(q.change) || q.change <= -100 || !known(q.volume)))
    return noChart('模拟样本不完整。')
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
          (row.bar.volume < 0 ||
            ![row.bar.open, row.bar.high, row.bar.low, row.bar.close, row.bar.volume].every(
              known,
            ))),
    )
  )
    return noChart('图表量价存在无效值。')
  const zone = session ? (real ? q.market : 'CRYPTO') : undefined
  const unit = session ? '个点' : rows[0].bar ? '根' : '个收盘点'
  const basis = zone
    ? zoneLabel[zone] + '，仅按实际样本顺序，间隔可能缺报'
    : !real
      ? '演示量价'
      : crypto
        ? 'UTC 已结束的交易日'
        : '未复权，拆股和除息可能造成跳空'
  const facts = [...quoteFacts]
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
        ? '每根蜡烛合并周期内全部可用日线，取首日开盘、期间最高最低、末日收盘，成交量逐日相加。累计量不作整期增减比较。'
        : '每期只取最后一个可用样本的收盘价。') +
        '日期标注该期最后一个样本日，首尾周期可能不完整。',
    )
  if (!session && !rows[0].bar) facts.push('仅有收盘线，开高低和成交量缺失，无法判断蜡烛形态。')
  if (!session && rows[0].bar && raw && bars && bars.length < raw.length)
    facts.push('日线数据有缺口，仅分析末段完整量价。')
  if (session && real)
    facts.push('分时均价为样本算术均值。仅完整分钟提供分钟量，按分钟开始时间标注，缺报不计为零。')
  if (session && !real) facts.push('模拟时钟，成交量按样本分配。')
  const cursor = focus?.cursor
  const index = cursor === undefined ? -1 : rows.findIndex((row) => row.time === cursor)
  const last = rows.length - 1
  const mark = (row: Analysis) => sampleTime(row.time, zone) + ' · ' + price(row.value)
  const cursorText = index >= 0 ? mark(rows[index]) : undefined
  const lastText = mark(rows[last])
  if (index >= 0)
    facts.push(
      ['最近光标定位', pointText(rows[index], zone), change(rows, index, session)]
        .filter(Boolean)
        .join(' · '),
    )
  else if (cursor !== undefined) facts.push('定位点不在当前样本中，已忽略。')
  if (index >= 0 && index !== last) facts.push('定位点指标 · ' + measures(rows[index], session))
  facts.push(
    '图表末点' +
      change(rows, last, session) +
      ' · ' +
      lastText +
      ' · ' +
      measures(rows[last], session),
  )
  const dayDelta = (rows[last].value / rows[last - 1].value - 1) * 100
  const gap =
    real &&
    period === 'day' &&
    known(q.change) &&
    known(dayDelta) &&
    percent(q.change) !== percent(dayDelta)
      ? (crypto ? '滚动涨跌幅 ' : '报价涨跌幅 ') +
        percent(q.change) +
        '，日 K 末点较前收 ' +
        percent(dayDelta) +
        '。两者不同，请分别核对时间和比较基准。'
      : undefined
  if (gap) facts.push(gap)
  facts.push(...comparisons(rows, period))
  // The complete lines normally fit easily. Drop whole records rather than
  // cutting a price in half if an unusual provider sends very long decimals.
  for (let n = Math.min(rows.length, 5); n > 0; n--) {
    const lines = [...facts, ...recentText(rows.slice(-n), unit, zone)]
    if (lines.join('\n').length <= 1600)
      return { facts: lines, period, points: rows.length, cursor: cursorText, last: lastText, gap }
  }
  return noChart('图表数值超过摘要长度限制，请查看原图。')
}
