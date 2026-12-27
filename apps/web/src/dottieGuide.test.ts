import { test, expect } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import {
  explain,
  matchTopic,
  operationTopic,
  mentionedQuote,
  topics,
  type Context,
  type Topic,
} from './dottieGuide'
const context: Context = {
  market: 'US',
  q: quotes[0],
  real: false,
  frozen: false,
  empire: false,
  stars: 0,
}

test('每条推荐问题都可输入并得到对应指南', () => {
  for (const id of Object.keys(topics) as Topic[]) {
    expect(matchTopic(topics[id]), topics[id]).toBe(id)
    expect(explain(id, context).text.length).toBeGreaterThan(10)
  }
})

test('AI 标签只把明确的使用问题转给离线索引，不拦截行情分析与否定表达', () => {
  expect(operationTopic('市值前５００在哪里？')).toBe('landmarks')
  expect(operationTopic('如何设置到价提醒')).toBe('watch')
  expect(operationTopic('请问哪儿可以切换轻量模式？')).toBe('settings')
  for (const input of [
    '怎么判断末根 K 线的涨跌',
    '我的持仓在哪个行业更集中，帮我分析',
    '不是问怎么打开图表',
    '这个票买点在哪',
    '密钥在哪里保存',
  ]) {
    expect(operationTopic(input)).toBeUndefined()
  }
})
test('复合问题优先处理意图和风险，不能自由输入脚本或导航', () => {
  expect(matchTopic('怎么查看 Ｋ 线？')).toBe('chart')
  expect(matchTopic('这个股票要怎么设置到价提醒')).toBe('watch')
  expect(matchTopic('ETF 资金流从哪来')).toBe('flow')
  expect(matchTopic('推荐一只股票，给我看 K 线')).toBe('safety')
  expect(explain(matchTopic('https://example.org'), context).link?.[0]).toBe('help')
})
test('去往当前市场的明确匹配，多个候选与子串不得误选', () => {
  const us = quotes.filter((q) => q.market === 'US')
  for (const str of ['苹果的 K 线', '查看 aapl', '找ＡＡＰＬ'])
    expect(mentionedQuote(str, us)?.symbol).toBe('AAPL')
  for (const str of ['APPLE', 'AAPL和 NVDA', '0700.HK', 'VOLUME', 'aapl123'])
    expect(mentionedQuote(str, us)).toBeUndefined()
})
test('根据快照与报价来源解释分时缺失，隐私问题不链接到外部', () => {
  expect(explain('intraday', { ...context, real: true, frozen: true }).link?.[0]).toBe('status')
  expect(
    explain('intraday', { ...context, real: true, q: { ...quotes[0], source: 'Tushare' } })
      .link?.[0],
  ).toBe('chart')
  expect(explain('privacy', context).link).toBeUndefined()
})
