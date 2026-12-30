import type { Market, Quote } from '@marketverse/shared'
import { referenceCode } from '@marketverse/market-engine'
import type { Topic } from './dottieGuide'
import { groupMatches, namedListings } from './landmarkGuide'
import { rankLanding } from './world/landmarkRank'

export type SearchListing = { market: Exclude<Market, 'CRYPTO'>; id: string; symbol: string }
export type Listing = ReturnType<typeof namedListings>['hits'][number]
export type GroupSearch = { market: SearchListing['market']; group: Listing[] }
export type GuideSearch = SearchListing | GroupSearch
export type QuoteRequest = {
  group?: SearchListing['market']
  choices: Listing[]
  message?: string
  real: boolean
}
const refine = '请补充市场和完整代码，例如「港股 0700.HK 的 K 线」。也可以在行情表搜索公司名。'

export function openGuide(input: string) {
  const text = input.normalize('NFKC').replace(/[\s，。？！?!]/g, '')
  if (
    /^(?:(?:可以|能否|能不能)?(?:请|麻烦)?(?:帮我|带我|给我)?(?:打开|看看|查看|进入|找到|找一下|开始|继续|重看|回到|显示|怎么打开|在哪看)?)?(?:操作索引|功能索引)(?:在哪里|在哪|怎么打开|吗)?$/.test(
      text,
    )
  )
    return 'index'
  if (
    /^(?:请|麻烦)?(?:帮我|带我|给我)?(?:打开|进入|开始|继续|重看|回到|显示)?(?:三步上手|新手教程|上手指引|新手引导)(?:在哪里|在哪|怎么打开|吗)?$/.test(
      text,
    )
  )
    return 'tour'
}

function normalize(input: string) {
  return (
    input
      .normalize('NFKC')
      .toUpperCase()
      // Avoid interpreting an indicator (MA), a keyboard key or a computer
      // name as a stock. Retain class suffixes in BRK.B and PBR.A.
      .replace(/(?:日|周|月|年)?K\s*(?:线|图)|(?:日|周|月|年)\s*K\b/g, ' ')
      .replace(
        /\b(?:MACD|MA\d+|BOLL|RSI\d*|KDJ|EMA\d*|ANDROID|MAC(?:OS)?|WINDOWS|IPAD|IPHONE|IOS|LINUX|PC|MARKETVERSE|DOTTIE|WATCH|INTRADAY|WEB|ETF|USD|HKD|CNY)\b/g,
        ' ',
      )
      .replace(/\bMA\b(?=\s*(?:指标|均线|线|怎么|是什么))/g, ' ')
      .replace(/(?:手机|这个|本地)\s*APP\b|\bAPP\s*(?:里|上|中)/g, ' ')
      .replace(/苹果(?:手机|电脑|平板)/g, ' ')
      .replace(/(^|[^.A-Z0-9])HK[.: ]?(\d{1,5})\b/g, '$1$2.HK')
      .replace(/\b(SH|SZ|BJ)[.: ]?(\d{6})\b/g, '$2.$1')
      .replace(/\bUS[.: ](?=[A-Z])/g, '美股 ')
      .replace(/纳斯达克(?:市场|交易所)|纽交所/g, '美股')
  )
}

// Only parse explicit price requests. Keep comparison, recommendation,
// privacy, portfolio and chart questions on their original paths.
function groupRequest(
  input: string,
  real: boolean,
  rows: readonly Quote[],
): QuoteRequest | undefined {
  const text = input.normalize('NFKC').toUpperCase().trim()
  if (text.length > 180) return
  const match =
    /^(?:请|麻烦|可以|能不能|怎么|如何)?(?:帮我|给我|替我)?\s*(?:(美股|港股|A\s*股)\s*)?(?:多股查价|(?:一次|一起|同时|批量)?(?:查一下|查一查|查询|查下|查|看看|看一下)(?:报价|股价|行情)?)\s*[:：]?\s*(?:(美股|港股|A\s*股)(?:的)?\s*)?(.+?)(?:的)?(?:股票行情|股价行情|股价|价格|报价|行情|日线参考价)?(?:吧|吗)?[?。!]*$/u.exec(
      text,
    )
  if (!match) return
  const venue = (s?: string) => (s === '美股' ? 'US' : s === '港股' ? 'HK' : s ? 'CN' : undefined)
  const target = venue(match[1] || match[2])
  const parts = match[3].trim().split(/\s*(?:以及|还有|加上|[,、;和与])\s*|\s+/u)
  if (parts.length < 2 || !parts.every(Boolean)) return
  const refuse = (message: string) => ({ choices: [], message, real })
  if (match[1] && match[2] && venue(match[1]) !== venue(match[2]))
    return refuse('请只指定一个市场。多股查价不能混用不同市场。')
  if (parts.length > 5) return refuse('单次可查同一市场的 2 至 5 只股票。请分批提问。')
  const choices: Listing[] = []
  let group: QuoteRequest['group'] = target
  for (const [index, token] of parts.entries()) {
    const matches = groupMatches(token, target, rows)
    const subject = '第 ' + (index + 1) + ' 项'
    if (matches.length !== 1)
      return refuse(
        subject +
          (matches.length ? '对应多个挂牌。' : '未在本机索引中找到。') +
          '请指定市场和完整代码，或在行情表逐只核对。',
      )
    const [item] = matches
    if (item.kind !== 'stock' || item.market === 'CRYPTO')
      return refuse(subject + '不支持多股查价。请只选择可查询的股票。')
    if (group && item.market !== group) return refuse('这几只股票分属不同市场，请按市场分开查询。')
    if (choices.some((c) => c.id === item.id))
      return refuse(subject + '重复了。请只保留一次 ' + item.symbol + '。')
    group = item.market
    choices.push(item)
  }
  return { choices, group, real }
}

export function quoteRequest(
  input: string,
  topic: Topic | undefined,
  real: boolean,
  active: readonly Quote[],
): QuoteRequest | undefined {
  if (topic && !['groupQuote', 'table', 'chart', 'intraday', 'watch'].includes(topic)) return
  const rows = active.filter((q) => (real ? q.mode !== 'demo' : q.mode === 'demo'))
  if (!topic || topic === 'table' || topic === 'groupQuote') {
    const group = groupRequest(input, real, rows)
    if (group || topic === 'groupQuote') return group
  }
  return individualListing(input, real, rows)
}

function individualListing(
  input: string,
  real: boolean,
  rows: readonly Quote[],
): QuoteRequest | undefined {
  const text = normalize(input)
  const { hits, parts, selected, named } = namedListings(text, rows)
  const looksNamed =
    named ||
    selected.length > 0 ||
    [...parts].some((t) => /[A-Z]|\d{4}/.test(t)) ||
    /(?:公司|控股|集团|股份|银行|科技|证券|网络|电子|汽车|航空|医药|能源|材料|物流|工业|半导体|保险|电力|地产|食品|药业|石油|资源)(?:的|股价|股票|行情|走势|分时|自选|\s|$)/.test(
      text,
    )
  if (!hits.length && !looksNamed) return
  if (
    /别(?:带|看|去|打开|选|查)|不(?:要|想|是|看|查|选|打开)|排除|除(?:去|了)|并非|不用/.test(text)
  )
    return { choices: [], real, message: '我还不能确定要看哪只。请只发想查看的股票代码和操作。' }
  if (!hits.length || hits.length > 5)
    return {
      choices: [],
      real,
      message: (hits.length ? '找到了多个可能的挂牌。' : '未能确认这只证券。') + refine,
    }
  // Discard all quote values and raw input. A later refresh may remove a
  // row, change the feed or remove a stale quote before the user clicks.
  return {
    real,
    choices: hits.map(({ market, id, exchange, currency, kind, symbol, name }) => ({
      market,
      id,
      exchange,
      currency,
      kind,
      symbol,
      name,
    })),
  }
}

export function currentQuote(item: Listing, real: boolean, active: readonly Quote[]) {
  return active.find(
    (q) =>
      q.id === item.id &&
      q.symbol === item.symbol &&
      q.market === item.market &&
      q.currency === item.currency &&
      q.kind === item.kind &&
      q.exchange === item.exchange &&
      (real ? q.mode === 'delayed' || q.mode === 'live' : q.mode === 'demo'),
  )
}

export function lookupRoute(item: Listing, real: boolean) {
  if (item.kind === 'stock' && item.market !== 'CRYPTO' && real)
    return {
      table: { market: item.market, id: item.id, symbol: item.symbol },
      label: '在行情表核对挂牌',
      detail: '本页没有这只股票可用的新报价。请打开行情表核对公司和交易所，再选择查价。',
    }
  if (rankLanding(item.id, item.market)) {
    if (item.kind === 'security') {
      const canRead = referenceCode(item.id) === 'us' + item.symbol
      return {
        tower: true,
        label: canRead ? '去图鉴查参考价' : '查看建筑图鉴',
        detail: canRead
          ? '这是一条只读挂牌。进入图鉴点「查挂牌参考价」，可核对美元报价和日期。参考价不计入持仓。'
          : '这条挂牌仅供参观，目前没有可核对的行情。',
      }
    }
    return {
      tower: true,
      label: '在图鉴中定位',
      detail: '离线模拟里没有这只股票。可先看历史街区，再从图鉴进入真实行情表。',
    }
  }
  return { label: '', detail: '当前没有可用的报价。请在相应市场的行情表中核对完整代码。' }
}

// Use this only for the security picker. The privacy, trading and interpretation
// checks all receive the complete question, including any excluded phrases.
function analysisNames(question: string, rows: readonly Quote[]) {
  const text = question
    .normalize('NFKC')
    .toUpperCase()
    .replace(
      /\b(?:MACD|BOLL|RSI\d*|MA\d+|VWAP)\b|\b[VW][ -]*[形型]|[12]\d{3}[-/年]\d{1,2}(?:[-/月]\d{1,2}日?)?/g,
      ' ',
    )
  const clauses = text.split(/[,;。!?\n]/).map((part) => part.trim())
  const active = clauses.filter((clause, i) => {
    // Only skip a standalone, explicitly excluded security followed by
    // a correction. "不是不看 AAPL" still refers to AAPL.
    if (!/^(?:只看|改看|改问|就看|我问的是)/.test(clauses[i + 1] ?? '')) return true
    const excluded = clause.match(/^(?:先|暂时)?(?:别看|别讲|别聊|不要看|不看|忽略)\s*(.+)$/)
    return (
      !excluded ||
      !rows.some(
        (row) => row.symbol.toUpperCase() === excluded[1] || row.name.toUpperCase() === excluded[1],
      )
    )
  })
  return active.join(' ').replace(/\bMA\b(?!\s*的(?:股价|行情|走势|日线|分时|K线))/g, ' ')
}

// Never let the chart of the currently selected ticker answer a question
// about a different counter. The only shortcut offers an explicit choice.
// The original question always goes through the normal safety checks first.
export function analysisTarget(
  question: string,
  q: Quote | undefined,
  real: boolean,
  rows: readonly Quote[],
) {
  const subject = analysisNames(question, rows)
    .replace(
      /\b(?:TTM|PE|PB|EPS|RO[AE]|EBITDA|ATR|OBV|VOL|DIF|DEA|OHLCV?|CPU|GPU|AI|ETF|IPO|D[0-9]|Q[1-4]|T[+-]\d+|HH|MM|UTC|CAGR|YOY|MOM|PCT|USD|RMB|HKD|CNY)\b/g,
      ' ',
    )
    .replace(/(?:^|[^\d])\d+(?:\.\d+)?(?:元|点|%|倍|万|亿|手|股|日|年|月|分钟)/g, (s) =>
      s.replace(/[\d.]+/g, ''),
    )
  const text = normalize(subject)
  const { hits, parts, named, selected } = namedListings(text, rows)
  if (hits.length === 1 && q && currentQuote(hits[0], real, [q])) return
  if (!hits.length) {
    const wrongMarket = !!q && selected.length > 0 && !selected.includes(q.market)
    const explicitCode = [...parts].some((t) =>
      /^(?:[A-Z]{2,10}(?:\.[A-Z]+)?|[0-9]{4,6}\.(?:HK|SH|SZ|BJ)|[0-9]{6})$/.test(t),
    )
    if (
      named ||
      wrongMarket ||
      explicitCode ||
      /(?:公司|控股|集团|科技|药业|能源|汽车|银行)(?:的|股价|分时|走势|K线)/.test(text)
    )
      return { message: '无法确认问题中的证券。请核对市场和代码，或用「这只股票」指代当前选择。' }
    return
  }
  const request = individualListing(
    subject,
    real,
    rows.filter((q) => (real ? q.mode !== 'demo' : q.mode === 'demo')),
  )
  const reason =
    hits.length === 1
      ? '问题提到了 ' + hits[0].symbol + '，请先切换解读证券。'
      : '问题涉及多个挂牌，请先明确市场和代码。每次只能核对一只证券的图表。'
  return { message: reason, request: request?.choices.length ? request : undefined }
}
