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

test('Dottie 区分看更多股票、隐私和财务分析，回答本身不启动联网', () => {
  for (const q of [
    '在手机上怎么查精选以外的股票？',
    '怎么查公开目录？',
    '搜不到股票代码怎么办？',
    '如何扩大搜索？',
    '股票不在精选怎么办？',
  ]) {
    expect(matchTopic(q), q).toBe('directory')
    expect(operationTopic(q), q).toBe('directory')
  }
  expect(matchTopic('查公开目录会上传我的搜索词吗')).toBe('privacy')
  expect(matchTopic('精选以外的股票买哪一只')).toBe('safety')
  expect(operationTopic('分析精选以外的股票为什么跌了')).toBeUndefined()
  expect(operationTopic('不要扩大搜索')).toBeUndefined()
  for (const c of [
    context,
    { ...context, real: true, market: 'CRYPTO' as const },
    { ...context, real: true, empire: true },
  ]) {
    expect(explain('directory', c).link).toBeUndefined()
  }
  const reply = explain('directory', { ...context, real: true })
  expect(reply.link?.[0]).toBe('table')
  expect(reply.text).toContain('清除筛选')
})
test('每条推荐问题都可输入并得到对应指南', () => {
  for (const id of Object.keys(topics) as Topic[]) {
    expect(matchTopic(topics[id]), topics[id]).toBe(id)
    expect(explain(id, context).text.length).toBeGreaterThan(10)
  }
})

test('特写指引区分楼顶、全城移动和行情分析，动作由用户决定', () => {
  for (const text of [
    '怎么放大看楼顶？',
    '手机怎么看特写？',
    '怎么打开建筑特写',
    '切到基座',
    '屋顶在哪看',
  ]) {
    expect(matchTopic(text), text).toBe('closeup')
  }
  expect(operationTopic('手机上怎么放大看楼顶')).toBe('closeup')
  expect(operationTopic('不要打开建筑特写')).toBeUndefined()
  expect(operationTopic('怎么打开建筑特写，顺便分析这只股票')).toBeUndefined()
  expect(matchTopic('楼顶的灯能预测涨跌吗')).toBe('safety')
  expect(matchTopic('其他大楼挡住我看行情')).toBe('focus')
  expect(explain('closeup', context).text).toContain('不改变街区')
})

test('把图鉴建筑用于街区与查看原型、调整流畅度分别指引，不改变用户偏好', () => {
  for (const text of [
    '怎么把实景取材用到我的帝国？',
    '怎么把图鉴里的大楼带回街区？',
    '怎么打开街区优先实景取材？',
    '怎么关掉实景建筑？',
  ]) {
    expect(operationTopic(text), text).toBe('street')
    expect(explain(matchTopic(text), context)).toMatchObject({
      text: expect.stringContaining('街区优先实景取材'),
      link: ['settings', '打开显示设置'],
    })
  }
  for (const text of ['怎么把这里的楼换回业务意象？', '我不想用实景取材了', '我想恢复原来的造型'])
    expect(matchTopic(text), text).toBe('street')
  expect(operationTopic('我不想用实景取材了')).toBeUndefined()
  expect(matchTopic('英伟达的总部在哪')).toBe('landmarks')
  expect(matchTopic('画面不流畅怎么办')).toBe('settings')
  expect(matchTopic('实景楼的持仓会不会上传')).toBe('privacy')
})

test('港股推送、实际选中行和只收到连接确认的情况分别解释', () => {
  const hk = quotes.find((t) => t.symbol === '0700.HK')!
  expect(hk.market).toBe('HK')
  expect(matchTopic('港股实时行情在哪')).toBe('hkStream')
  expect(matchTopic('OpenD 怎么看')).toBe('hkStream')
  expect(operationTopic('港股现在是实时行情吗？')).toBe('hkStream')
  expect(explain('hkStream', context).text).toContain('模拟行情')
  const active: Context = { ...context, market: 'HK', real: true, hkVendor: 'live', q: undefined }
  const unset = explain('hkStream', active)
  expect(unset.text).toContain('连接成功不代表已有成交')
  expect(unset.text).not.toContain('本次会话收到的港元成交')
  expect(unset.link?.[0]).toBe('status')
  const tick = { ...hk, mode: 'live' as const, source: 'HK · 授权成交' }
  expect(explain('hkStream', { ...active, q: tick }).text).toContain(
    '0700.HK 显示本次会话收到的港元成交',
  )
  for (const ctx of [
    { ...active, q: { ...tick, currency: 'CNY' as const } },
    { ...active, q: tick, frozen: true },
    { ...active, q: { ...tick, source: '其他来源' } },
    { ...active, q: tick, market: 'US' as const },
  ]) {
    expect(explain('hkStream', ctx).text).not.toContain('本次会话收到的港元成交')
  }
  const snapshot = { ...hk, mode: 'delayed' as const, source: 'EODHD · 延迟' }
  const info = explain('hkStream', { ...active, q: snapshot })
  expect(info.text).toContain('EODHD 延迟报价')
  expect(info.text).toContain('已选择港股推送试点')
  expect(
    explain('hkStream', {
      ...active,
      q: { ...snapshot, source: 'Tushare · 港股日终' },
      hkVendor: 'tushare',
    }).text,
  ).toContain('日终收盘')
})

test('换机安装、城市备份和成交数据操作各走各的入口', () => {
  expect(operationTopic('苹果手机怎样安装？')).toBe('install')
  expect(operationTopic('我如何备份自己的城市？')).toBe('backup')
  expect(operationTopic('在手机上怎么打开K线')).toBe('chart')
  expect(operationTopic('怎么在 Mac 上安装本机模型')).toBe('assistant')
  expect(operationTopic('怎么用本机核对？')).toBe('assistant')
  expect(operationTopic('本机核对如何用')).toBe('assistant')
  expect(operationTopic('怎样在手机用本机核对')).toBe('assistant')
  expect(operationTopic('用本机核对，前一个点跌了多少？')).toBeUndefined()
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
    expect(next.text).toContain('开高低收齐全就能看蜡烛')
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
  for (const prompt of [
    '如何按楼找公司？',
    '建筑图册在哪里？',
    '手机上怎样按外观找公司',
    '怎么打开建筑图册？',
    '如何按图找楼？',
  ])
    expect(operationTopic(prompt)).toBe('landmarks')
  for (const prompt of ['我不想打开建筑图册', '分析一下建筑图册里的走势', '别告诉我如何按楼找公司'])
    expect(operationTopic(prompt)).toBeUndefined()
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

test('多股查价与多股对比分开，引导不打开模拟行情或组合', () => {
  for (const q of [
    '怎么一次查几只股票',
    '多股查价在哪',
    '手机上怎么同时查两只股票',
    'AShareAPI 在哪用',
    '怎样粘贴多行股票代码查价？',
    '股票代码能从表格粘贴吗',
    '怎么一次输入多个代码',
  ])
    expect(operationTopic(q), q).toBe('groupQuote')
  for (const q of ['多股对比', '比较两只股票涨幅', '一次对比几只股票'])
    expect(matchTopic(q)).toBe('compare')
  expect(operationTopic('不要批量查询股票，分析一下日线')).toBeUndefined()
  expect(operationTopic('不要粘贴股票代码')).toBeUndefined()
  expect(operationTopic('粘贴股票代码后怎么分析分时走势')).toBeUndefined()
  expect(operationTopic('如何导入持仓表格')).not.toBe('groupQuote')
  expect(explain('groupQuote', context).link).toBeUndefined()
  expect(explain('groupQuote', { ...context, real: true, empire: true }).link).toBeUndefined()
  expect(explain('groupQuote', { ...context, real: true, market: 'CRYPTO' }).link).toBeUndefined()
  const reply = explain('groupQuote', { ...context, real: true })
  expect(reply.link?.[0]).toBe('table')
  expect(reply.text).toContain('2 至 5 只')
  expect(reply.text).toContain('本机核对')
  expect(reply.text).toContain('再点「查询」')
  expect(reply.text).toContain('可能延迟')
  expect(reply.text).toContain('5 分钟')
  expect(reply.text).toContain('共用每日条数')
})

test('给出转屏和模型预读指引，不吞掉正常分析或替用户改配置', () => {
  for (const question of [
    '怎么横屏看图？',
    '手机怎么放大 K 线？',
    '分时图怎么转屏？',
    '怎样逐根看图',
  ]) {
    expect(matchTopic(question)).toBe('plotControls')
    expect(operationTopic(question)).toBe('plotControls')
  }
  expect(explain('plotControls', context).text).toContain('End')
  for (const question of [
    'Dottie 首次回答慢怎么办',
    'Intel Mac 怎么提前校验模型',
    '本地模型怎么预读',
  ]) {
    expect(matchTopic(question)).toBe('firstAnswer')
    expect(operationTopic(question)).toBe('firstAnswer')
  }
  expect(explain('firstAnswer', context).text).toContain('默认关闭')
  expect(explain('firstAnswer', context).link).toBeUndefined()
  expect(matchTopic('第一次怎么用 Dottie')).toBe('start')
  expect(operationTopic('不要提前校验模型')).toBeUndefined()
  expect(operationTopic('横屏看图，分析前一根 K 线的涨跌')).toBeUndefined()
  expect(operationTopic('模型首次回答的成交量对不对？')).toBeUndefined()
  expect(matchTopic('怎么放大看楼顶')).toBe('closeup')
})
