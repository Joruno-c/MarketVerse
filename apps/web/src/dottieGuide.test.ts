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

test('换机安装、城市备份和成交数据操作各走各的入口', () => {
  expect(operationTopic('苹果手机怎样安装？')).toBe('install')
  expect(operationTopic('我如何备份自己的城市？')).toBe('backup')
  expect(operationTopic('在手机上怎么打开K线')).toBe('chart')
  expect(operationTopic('怎么在 Mac 上安装本机模型')).toBe('assistant')
  expect(operationTopic('不是问怎么升级电脑，我的盈利是多少')).toBeUndefined()
  expect(explain('backup', context).text).toContain('创建副本')
  expect(explain('install', context).text).toContain('个人签名')
})

test('日期、单点参考和会话逐笔不能提供同一组图表操作', () => {
  const live = (source: string) => ({
    ...context,
    real: true,
    q: { ...quotes[0], source, worldQuote: true as const, mode: 'delayed' as const },
  })
  const dates = live('AShareAPI · 盘中日线（仅日期）')
  for (const topic of ['intraday', 'chart'] as const) {
    const next = explain(topic, dates)
    expect(next.text).toContain('无法还原分时')
    expect(next.text).toContain('盘中参考价不计入')
    expect(next.link?.[0]).toBe('chart')
    expect(explain(topic, live('EODHD · 单股收盘')).link?.[0]).toBe('table')
    expect(explain(topic, live('AlphaDojo · 港股名义收市参考')).link?.[0]).toBe('table')
  }
  expect(explain('compare', dates).text).toContain('共同的已结束交易日')
  expect(explain('chart', live('Finnhub · 逐笔成交')).link?.[0]).toBe('intraday')
  expect(explain('chart', { ...dates, frozen: true }).link?.[0]).toBe('status')
})

test('AI 标签只把明确的使用问题转给离线索引，不拦截行情分析与否定表达', () => {
  expect(operationTopic('市值前５００在哪里？')).toBe('landmarks')
  expect(operationTopic('手机上怎么切换大楼的造型？')).toBe('landmarks')
  expect(operationTopic('实景取材在哪儿？')).toBe('landmarks')
  expect(operationTopic('不是问你如何切换业务意象，帮我分析最后一根K线')).toBeUndefined()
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
