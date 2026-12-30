import { analysisInputIssue, matchesInstrument, type Quote } from '@marketverse/shared'
import type { ChartFocus } from './dottieMarket'
import { operationTopic, type Topic } from './dottieGuide'
import { analysisTarget, currentQuote } from './guideQuote'

// The sheet can hand a draft to exactly one analysis session. The user
// still chooses whether to send. Store neither a quote nor any evidence.
export type GuideDraft = {
  question: string
  scope: string
  history?: ChartFocus['cache']
  period?: ChartFocus['period']
}
type Visit = {
  q?: Quote
  real: boolean
  frozen: boolean
  empire: boolean
  error?: string
  analysis: { chart?: ChartFocus }
}

function scope(view: Visit) {
  const { q, real, frozen, error, empire, analysis } = view
  if (!q || empire || error || frozen || !currentQuote(q, real, [q])) return
  const { kind, id, symbol, exchange, market, currency } = q
  if (kind !== 'stock' && kind !== 'etf' && kind !== 'crypto') return
  if (!matchesInstrument({ kind, id, symbol, exchange, market, currency })) return
  const chart = analysis.chart?.id === q.id ? analysis.chart : undefined
  if (
    chart &&
    (chart.source !== q.source || chart.mode !== q.mode || chart.splitFactor !== q.splitFactor)
  )
    return
  return {
    key: JSON.stringify([
      q.id,
      q.symbol,
      q.exchange,
      q.market,
      q.kind,
      q.currency,
      q.mode,
      q.source,
      q.splitFactor,
      chart?.period,
      chart?.cursor,
      chart?.overlay,
      chart?.subplot,
    ]),
    history: chart?.cache,
    period: chart?.period ?? (real ? undefined : ('day' as const)),
  }
}

export function sameView(draft: GuideDraft, view: Visit) {
  const current = scope(view)
  return !!current && current.key === draft.scope && current.history === draft.history
}

export function offerDraft(
  input: string,
  topic: Topic | undefined,
  view: Visit,
  rows: readonly Quote[],
): GuideDraft | undefined {
  const q = view.q
  const question = input.trim()
  if (
    !q ||
    (topic && !['chart', 'intraday', 'table'].includes(topic)) ||
    analysisInputIssue(input) ||
    operationTopic(input)
  )
    return
  const current = scope(view)
  if (!current) return
  const s = question.normalize('NFKC').replace(/\s/g, '').toUpperCase()
  // Navigation, attribution, speculative advice and private holdings don't
  // belong to a hand-off for the currently displayed security.
  if (
    /怎么(?:看|找|用|打开|查)|如何(?:看|用|设置)|为什么|入口|教程|切换|下载|哪只|哪个市场|查价|查报价|查行情|买|卖|推荐|预测|明天|明日|未来|能否|会不会|原因|消息|组合|持仓|仓位|资产|余额|成本|账[本户]|收益|隐私|现金|手机|电话|@|网址|[0-9]{7}/.test(
      s,
    )
  )
    return
  if (
    !/多少|几倍|涨[了跌没幅]?|跌|下行|上行|上升|下降|不同|变化|高[于了]|低[于了]|更[高低]|[放缩]量|[增减]少|增加|同向|一致|相反|高低|顺序|核对|解读|分析/.test(
      s,
    )
  )
    return
  if (
    !/这(?:只|个|根|张|段|条|里|次)|当前|图上|上[一个根]|前[一两]|末[根点]|最后|首尾|光标|开盘价|收盘价|最高价|最低价|成交量/.test(
      s,
    ) &&
    !s.includes(q.symbol.toUpperCase()) &&
    !(q.name && s.includes(q.name.toUpperCase()))
  )
    return
  const asked = (
    [
      ['day', /日[线K]|每天|逐日/],
      ['week', /周[线K]|每周/],
      ['month', /月[线K]|每月/],
      ['intraday', /分时|日内|分钟/],
    ] as const
  ).filter(([, re]) => re.test(s))
  if (asked.length > 1 || (asked.length && current.period !== asked[0][0])) return
  if (analysisTarget(question, q, view.real, rows)) return
  return { question, scope: current.key, history: current.history, period: current.period }
}
