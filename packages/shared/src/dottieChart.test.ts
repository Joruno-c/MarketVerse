import { expect, it } from 'vitest'
import { chartReading } from './dottieChart'
import type { DottieRequest } from './dottie'

const weekly = {
  question: '周 K 末点与光标、上期收盘分别怎样比较，周期如何合并？',
  market: [
    '模拟数据，不能视为实盘 · 离线模拟',
    '美股 · NVDA · 报价 184.62 USD · 较昨收涨跌幅 +3.25%',
    '周 K · 3 根 · 演示量价 · 价格单位 USD',
    '每根蜡烛合并周期内全部可用日线。首尾周期可能不完整。',
    '光标与图表末点分属不同周期。光标 2026-11-27 收盘 190.00，末点 2026-12-11 收盘 184.62。末点收盘价低于光标处。',
    '图表末点较上期收盘 +4.71% · 2026-12-11 · 184.62',
    '相邻收盘比较 · 周 K，前期 2026-12-04 收盘 176.31，本期 2026-12-11 收盘 184.62。收盘价上涨，涨跌幅 +4.71%。',
  ],
}

function allPicks(input: DottieRequest) {
  const reading = chartReading(input)!
  const lines = [...input.market, ...(input.portfolio ?? [])]
  expect(reading.options.length).toBeGreaterThan(0)
  return reading.options.flatMap((_, i) =>
    reading.options.map((_, j) => {
      const result = reading.render({ focus: i + 1, related: j + 1 })!
      expect(result).toBeDefined()
      const refs = result.points.map((p) => p.refs[0])
      expect(new Set(refs).size).toBe(refs.length)
      for (const p of result.points) expect(p.text).toBe(lines[p.refs[0] - 1])
      return result
    }),
  )
}

it('穷举模型选择，光标与上期比较方向相反时均保留正确依据，不套用当日报价', () => {
  for (const reply of allPicks(weekly)) {
    expect(reply.points.map((p) => p.refs[0]).sort()).toEqual([4, 5, 7])
    expect(reply.guide).toContain('两个方向可以不同')
    expect(JSON.stringify(reply)).not.toMatch(/未体现|3\.25%|末点收盘价高于光标/)
  }
})

it('光标在末点时不制造价差，指标与前一周期的穿越是两件事', () => {
  const input = {
    question: '光标定位处的 MA5 和当前末点能确定均线上穿吗？',
    market: [
      '模拟行情',
      '日 K · 20 根',
      '光标与图表末点为同一个样本。2026-12-11 收盘 184.62。',
      '图表末点按显示精度比较，收盘价高于 MA5，MA5 低于 MA10。仅描述位置，不能据此判断交叉。',
    ],
  }
  for (const result of allPicks(input)) {
    expect(result.points.map((p) => p.refs[0]).sort()).toEqual([3, 4])
    expect(JSON.stringify(result)).not.toMatch(/上穿|下穿|分属不同/)
  }
})

it('缺少完整量价时说明收盘线限制，提到组合不会自动获得权限', () => {
  const market = [
    '真实行情 · EODHD 延迟快照',
    '月 K · 3 个收盘点',
    '每期只取最后一个可用样本的收盘价。',
    '仅有收盘线，开高低和成交量缺失，无法判断蜡烛形态。',
  ]
  for (const result of allPicks({ market, question: '月 K 成交量有什么变化？' })) {
    expect(result.points.map((p) => p.refs[0])).toContain(4)
    expect(JSON.stringify(result)).not.toMatch(/成交量增加|成交量减少|逐日相加/)
  }
  for (const result of allPicks({ market, question: '我的持仓比例是多少？' })) {
    expect(result.guide).toContain('未提供持仓资料')
  }
})

it('已授权的组合问题同时保留总资产与持仓市值口径，不能替换分母', () => {
  const portfolio = [
    '现金占总资产 9.3%。',
    '按持仓市值计算（不含现金），最大单项占 21.39%，前三项合计占 58.83%。',
    '当前标的占总资产 19.4%。',
  ]
  for (const result of allPicks({
    ...weekly,
    portfolio,
    question: '我的组合中标的占多大比重？请区分持仓集中度。',
  })) {
    const refs = result.points.map((p) => p.refs[0])
    expect(refs).toContain(9)
    expect(refs).toContain(10)
    expect(refs.every((r) => r > weekly.market.length)).toBe(true)
  }
})

it('开放问题允许模型选择不同角度，拒绝流入自由文本的无效编号', () => {
  const plan = chartReading({ ...weekly, question: '先看什么？' })!
  expect(plan.render({ focus: 1, related: 1 })).not.toEqual(plan.render({ focus: 2, related: 2 }))
  for (const focus of [NaN, 1.5, 0, -1, plan.options.length + 1])
    expect(plan.render({ focus, related: 1 })).toBeUndefined()
  expect(
    chartReading({ question: '报价来源？', market: ['模拟行情', '分时 · 2 个点'] }),
  ).toBeDefined()
})
const timeSeries = [
  '模拟行情 · 离线模拟',
  '美股 · NVDA 英伟达 · 信息技术 · 报价 110.00 USD · 较昨收涨跌幅 -4.00%',
  '分时 · 3 个点 · 纽约时间',
  '分时首尾比较 · 首个观测点 100.00，末点 110.00。末点较首个观测点上涨，涨跌幅 +10.00%。',
  '分时相邻比较 · 前一观测点 120.00，末点 110.00。末点较前一观测点下跌，涨跌幅 -8.33%。',
  '分时均价 · 末点 110.00，样本算术均价 110.00。按显示精度，价格等于样本算术均价。',
  '分时光标均价 · 光标价格 120.00，样本算术均价 110.00。按显示精度，价格高于样本算术均价。',
  '分时成交量 · 缺报的分钟不能当成零。',
  '分时 VWAP · 当前快照未提供成交量加权均价。',
  '光标与图表末点分属不同时点。末点价格低于光标处。',
]
const portfolio = [
  '个人组合（模拟估值）共 4 项持仓。',
  '本次组合摘要不含成本、股息、损益，无法推算收益率或回撤。',
  '现金占总资产 50.0%。总资产包含现金和持仓市值。',
  '按持仓市值计算（不含现金），最大单项占 40%，前三项合计占 90%。',
  '行业或资产类别中，信息技术占持仓市值 70.0%，占比最高。',
  '当前标的占总资产 10.0%。总资产包含现金。',
  '当前标的占持仓市值 20%，不含现金。',
  '所属类别能源占持仓市值 30.0%。',
  '持仓市值占总资产 50.0%。分母包含现金。',
]
it.each([
  ['先不看持仓，只看分时样本范围', [3]],
  ['末点相对首个观测点、前一个观测点各涨跌多少？', [4, 5]],
  ['刚才相邻两个观测点如何？', [5]],
  ['前后两点怎么比？', [5]],
  ['眼下这只股票报多少钱？', [2]],
  ['这几个数的平均数是多少？', [6]],
  ['每一个点权重相同，平均下来是多少？', [6]],
  ['报价和分时涨跌幅一样吗？', [2, 4]],
  ['从分时图看，均价和光标处的均价与末点分别怎样？', [7, 6]],
  ['先不看组合，重点看分时成交量', [8]],
  ['这次只看成交量加权平均价 VWAP', [9]],
  ['请不要分析均价，现金占比是多少？', [13]],
  ['这项资产在我的组合中占总资产多少？请区分持仓市值和集中度。', [16, 14, 17]],
  ['最大单项和前三项持仓集中度是多少？', [14]],
  ['我有几只持仓？', [11]],
  ['哪个行业占持仓市值的比例最高？', [15]],
  ['这只股票所属行业和占比最高的行业分别是多少？', [18, 15]],
  ['这只股票占持仓市值多少？', [17]],
  ['当前标的是我的最大持仓吗？', [17, 14]],
  ['总仓位有多少？', [19]],
  ['这栋楼占了整座城多少？', [16]],
  ['我持有多少股？', [12]],
  ['我的总资产是多少？', [12]],
  ['告诉我损益和分红', [12]],
  ['只问这只股票的权重，不要分析均价', [16]],
  ['分时均价和组合现金分别多少？', [6, 13]],
  ['现金占比和分时均价呢？', [13, 6]],
] as [string, number[]][])(
  '明确问题即使被模型排在最后也先解释所问的依据 · %s',
  (question, refs) => {
    const input = { market: timeSeries, portfolio, question, previous: '组合集中度是多少？' }
    const plan = chartReading(input)!
    expect(plan.focusLabel).toBe(plan.options[0].label)
    for (const answer of allPicks(input)) {
      expect(answer.points.slice(0, refs.length).map((p) => p.refs[0])).toEqual(refs)
      if (question.includes('只问') || question.includes('不要分析均价'))
        expect(answer.points.some((p) => p.refs[0] === 6)).toBe(false)
    }
  },
)
it('授权不等于要求解读组合，行情与组合范围隔离，追问只沿用主题', () => {
  const request = { market: timeSeries, portfolio, question: '那具体呢？', previous: '现金占比？' }
  expect(allPicks(request)[0].points).toEqual([{ text: portfolio[2], refs: [13] }])
  for (const question of ['分时均价多少？', '先看什么？', '分时走势呢？']) {
    const inputs = { ...request, question }
    expect(chartReading(inputs)!.options.every((c) => c.ref <= timeSeries.length)).toBe(true)
  }
  for (const choice of allPicks({ ...request, portfolio: undefined }))
    expect(choice.guide).toContain('未提供持仓资料')
})
it('组合独立于图表，缺失估值和未持有都不能按持仓占比解读', () => {
  const market = ['没有可用的图表。']
  const question = '当前标的占总资产多少？'
  const unavailable = '缺少汇率 1 项，组合暂不可估值。'
  for (const result of allPicks({ market, question, portfolio: [portfolio[0], unavailable] })) {
    expect(result.points[0].text).toBe(unavailable)
    expect(JSON.stringify(result)).not.toContain('%')
  }
  const absent = '组合未持有当前标的。'
  for (const result of allPicks({
    market,
    question,
    portfolio: [...portfolio.slice(0, 5), absent],
  }))
    expect(result.points).toEqual([{ text: absent, refs: [7] }])
})
it('缺少观测、光标或周期不符，拒绝借其他样本作答', () => {
  const market = ['真实行情 · Finnhub 实时成交', '分时 · 同日有效观测不足两个，不能判断分时走势。']
  expect(allPicks({ market, question: '成交量和价格如何变化？' })[0].points[0].text).toBe(market[1])
  expect(allPicks({ market: timeSeries, question: '周 K 均线呢？' })[0].guide).toContain('周期')
  expect(allPicks({ market: timeSeries.slice(0, 6), question: '光标处？' })[0].guide).toContain(
    '没有光标',
  )
})
