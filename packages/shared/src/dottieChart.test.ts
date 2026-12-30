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

it('前收未核实，只允许谈明确的图表末点。核对盘中报价时不沿用历史截止日期', () => {
  const note = '日线数据有缺口。2026-12-17 收盘未核实，图表截至 2026-12-16。盘中参考单独显示。'
  const market = [
    '真实行情 · AShareAPI 盘中日线',
    '美股 · MSFT · 报价 102.00 USD',
    note,
    '日 K · 2 根 · 复权口径未列，只比较已结束的交易日 · 价格单位 USD',
    '图表末点较上期收盘 -0.48% · 2026-12-16 · 103.00',
    '相邻收盘比较 · 日 K，前期 2026-12-15 收盘 103.50，本期 2026-12-16 收盘 103.00。收盘价下跌，涨跌幅 -0.48%。',
  ]
  for (const question of [
    '昨收是多少',
    '昨天的收盘价上涨了吗',
    '上一交易日的股价',
    '2026-12-17 涨了多少',
    '今天的收盘价',
    '前收高吗？',
  ]) {
    for (const reply of allPicks({ market, question })) {
      expect(
        reply.points.map((p) => p.text),
        question,
      ).toEqual([note])
      expect(reply.guide, question).toContain('不能用更早的收盘价')
    }
  }
  for (const reply of allPicks({ market, question: '最后一个收盘价比前一天上涨了还是下跌了？' })) {
    expect(reply.overview).toContain('截至 2026-12-16')
    expect(reply.points[0].text).toContain('收盘价下跌')
  }
  for (const reply of allPicks({ market, question: '现在的股价多少？' })) {
    expect(reply.overview).not.toContain('截至')
    expect(reply.points[0].text).toContain('报价 102.00')
  }
})

it('穷举模型选择，光标与上期比较方向相反时均保留正确依据，不套用当日报价', () => {
  for (const reply of allPicks(weekly)) {
    expect(reply.points.map((p) => p.refs[0]).sort()).toEqual([4, 5, 7])
    expect(reply.guide).toContain('两个方向可以不同')
    expect(JSON.stringify(reply)).not.toMatch(/未体现|3\.25%|末点收盘价高于光标/)
  }
})

it('口语合成、汇总或拼周线只解释当前周期，不夹带光标和涨跌', () => {
  for (const question of [
    '不要分析涨跌，单说一根周 K 怎么合成。',
    '不看涨跌，只说周 K 怎么汇总',
    '别看均线，单说日线如何拼成周 K？',
    '周线怎么算的',
    '日 K 是怎么合成周线的',
    '周线怎么算，别看我的持仓',
    '拿日线怎么拼出一根周线？',
    '别看持仓，只要说说周线怎么算',
    '别讲涨跌，只告诉我一周的日线怎么变成周 K？',
    '拿日线拼周线，首周完整吗？',
  ]) {
    const reading = chartReading({ ...weekly, question })!
    expect(reading.focusLabel, question).toBe('周期怎样合并')
    for (const answer of allPicks({ ...weekly, question }))
      expect(
        answer.points.map((p) => p.refs[0]),
        question,
      ).toEqual([4])
  }
  for (const question of ['别讲周 K 怎么合成，只说上期到末点的涨幅。', '周 K 的涨跌幅怎么算的？']) {
    for (const answer of allPicks({ ...weekly, question })) {
      expect(answer.points[0].refs, question).toEqual([7])
      expect(answer.points.flatMap((p) => p.refs)).not.toContain(4)
    }
  }
})
it('明确的目标周期必须和图表一致，日线可以是合并输入，均线不能被当成日线', () => {
  for (const question of [
    '别说涨跌，我只想知道月线是怎么构成的？',
    '日线如何合成月 K？',
    '月 K 和周 K 的统计有区别吗？',
    '分时和周 K 怎么合并？',
  ]) {
    for (const answer of allPicks({ ...weekly, question })) {
      expect(
        answer.points.map((p) => p.refs[0]),
        question,
      ).toEqual([3])
      expect(answer.guide).toContain('切换')
    }
  }
  const monthly = {
    question: '把日线拼成月线？',
    market: weekly.market.map((l) => l.replaceAll('周 K', '月 K')),
  }
  expect(allPicks(monthly)[0].points[0].refs).toEqual([4])
  for (const question of ['周 K 上的五日线位置', '周 K 下十日线在哪里', '看周 K 上的 5 日线']) {
    const reading = chartReading({ ...weekly, question })!
    expect(reading.focusLabel).not.toBe('图表范围')
  }
})

it('量柱缺失仍可比较相邻收盘，询问放量时每种模型选择都先给出限制', () => {
  for (const frame of ['日 K', '周 K', '月 K']) {
    const warning = frame + ' 成交量 · 相邻两期成交量未全部核实，无法比较放量或缩量。'
    const market = [
      '真实行情 · AShareAPI',
      frame + ' · 3 根',
      '日线数据有缺口，仅分析末段可核实的价格。',
      warning,
      weekly.market[6].replace('周 K', frame),
    ]
    for (const question of ['是不是缩量？', '末根放量了吗？', '成交量和收盘价怎么变的？']) {
      for (const result of allPicks({ market, question })) {
        expect(result.points[0].text).toBe(warning)
        expect(JSON.stringify(result)).not.toMatch(/成交量增加|成交量减少|分时成交量|成交量持平/)
      }
    }
    for (const result of allPicks({ market, question: '别看成交量，只看相邻收盘涨跌' })) {
      expect(result.points[0].text).toContain('收盘价上涨')
      expect(JSON.stringify(result)).not.toContain('成交量')
    }
  }
})

it('按指定均线或 MACD 关系摘录摘要，不让模型的附带选项换掉核对提醒', () => {
  const market = [
    '模拟行情',
    '日 K · 30 根',
    '图表末点收盘价 35.00，MA5 36.00，MA10 37.00，MA20 34.00。',
    '图表末点按显示精度比较，收盘价低于 MA5，MA5 低于 MA10，MA10 高于 MA20，MA5 高于 MA20，收盘价低于 MA10，收盘价高于 MA20，MACD 的 DIF 等于 DEA。仅描述位置。',
    '定位点读数 · 收盘 34.00。',
    '定位点按显示精度比较，收盘价高于 MA5，MA5 高于 MA10。仅描述位置。',
    '光标与图表末点分属不同周期。光标 2026-12-02 收盘 34.00，末点 2026-12-11 收盘 35.00。末点收盘价高于光标处。',
  ]
  for (const [question, lead] of [
    ['你别不看日 K 的均线，能说清 MA5 和 MA10 的顺序吗？', 'MA5 低于 MA10'],
    ['MA10 比 MA5 高吗？', 'MA5 低于 MA10'],
    ['五日均线和十日均线谁高？', 'MA5 低于 MA10'],
    ['收盘和二十日均线比呢？', '收盘价高于 MA20'],
    ['收盘站上 ma 10 了吗？', '收盘价低于 MA10'],
    ['ＭＡ２０ 和 ＭＡ５ 呢？', 'MA5 高于 MA20'],
    ['DIF 和 DEA 谁在上面？', 'MACD 的 DIF 等于 DEA'],
    ['MACD 怎么看？', 'MACD 的 DIF 等于 DEA'],
    ['光标那天 MA5 和 MA10 哪个更高？', 'MA5 高于 MA10'],
  ]) {
    const cursor = question.startsWith('光标')
    for (const answer of allPicks({ market, question })) {
      expect(answer.overview, question).toBe('模拟行情 · 日 K · ' + lead)
      expect(answer.points[0].refs, question).toEqual([cursor ? 6 : 4])
      expect(answer.points[0].text).toContain(lead)
      expect(answer.guide).toContain(cursor ? '光标处' : '排列')
    }
  }
  for (const question of ['MA50 比 MA5 高吗？', '我想看 MA200', '光标的 MA10 和 MA20 比呢？']) {
    for (const answer of allPicks({ market, question })) {
      expect(answer.guide, question).toContain('没有直接列出')
      expect(answer.overview).not.toMatch(/高于|低于/)
    }
  }
  for (const answer of allPicks({ market, question: '五周均线和十周均线比怎样？' })) {
    expect(answer.guide).toContain('周期')
    expect(answer.points[0].refs).toEqual([2])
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
it.each([
  ['不是不想看均价，别讲成交量', 'mean'],
  ['我并非不想知道均价，顺便看看量能', 'mean volume'],
  ['我没说不看现金，再看持仓集中度', 'cash concentration'],
  ['不是不想不看均价，只聊成交量', 'volume'],
  ['我并不是不关心现金，先别聊行业', 'cash'],
  ['我不是说不要看均价，成交量先放一边', 'mean'],
  ['别不看行业也别忘了持仓集中度', 'sector concentration'],
  ['不要忽略分时成交量，也别漏了均价', 'volume mean'],
  ['别把均价落下，成交量也说一下', 'mean volume'],
  ['不要只看均价，还要说说成交量', 'mean volume'],
  ['别光说成交量，均价呢', 'volume mean'],
  ['不要光看均价，最想知道成交量', 'volume mean'],
  ['不光关心现金占比，还想知道持仓有多集中', 'cash concentration'],
  ['能不能别光说行业，现金也别漏了', 'sector cash'],
  ['你别再讲均价和行业，先讲成交量', 'volume'],
  ['别拿昨收来比，我想知道分时最后两个点差多少，再看看末点在均价上方还是下方。', 'step mean'],
  ['先说现金……算了，改看持仓有多集中，顺便说说哪个行业占比最高。', 'concentration sector'],
  ['先说成交量，再看均价，最后说现金占比', 'volume mean cash'],
  ['现金和行业都先不看，我就想知道最近两点差多少', 'step'],
  ['持仓有多集中先放一边，现金占比呢', 'cash'],
  ['先不看均价只看成交量', 'volume'],
  ['先别看报价和均价先看成交量', 'volume'],
  ['先不讲组合，均价和分钟量怎么样', 'mean volume'],
  ['别看持仓，不是，还是先说现金占比', 'cash'],
  ['不是均价是成交量', 'volume'],
  ['没让你说昨收我是想知道最近两个点', 'step'],
  ['我可没说不要看均价', 'mean'],
  ['不用看上涨还是下跌，量有没有比前一分钟大？', 'volume'],
  ['昨收先不比，图里从头到尾涨了多少？', 'session'],
  ['按昨收算今天涨了多少？不看分时！', 'quote'],
  ['价格难道不是没跌破均价吗', 'mean'],
  ['这个价格是不是没高于均价', 'mean'],
  ['别看整个分时，我只想知道最后两个点怎么走的。', 'step'],
  ['除了均价，成交量也说一下', 'mean volume'],
  ['除了均价其它都不用讲', 'mean'],
  ['只想知道光标处当时的均价，别说现在的均价。', 'cursorMean'],
  ['光标这里的均价和现在的均价，帮我对比一下。', 'cursorMean mean'],
  ['我用鼠标指着的这个点比最后一个点高吗？', 'timeCursor'],
  ['我说的均价不是VWAP，是每个点同样权重的那条线。', 'mean'],
  ['不要成交量加权均价，只问普通均价', 'mean'],
  ['不要看成交量，只看加权均价', 'vwap'],
  ['我想知道这只股多少钱一股，别讲别的。', 'quote'],
  ['我就看现在的价格。', 'quote'],
  ['不算现金，这只股票占了多少', 'stockShare'],
  ['别说总资产，我问的是这只在持仓里的比例。', 'stockShare'],
  ['先说下最大的三个持仓合计占多少，不用说行业。', 'concentration'],
  ['我有多少股不用说，只告诉我持仓加起来占总资产多少。', 'invested'],
  ['我不看持仓明细，只想知道持仓集中度。', 'concentration'],
  ['这只票占我的全部持仓市值多少？', 'stockShare'],
  ['只看我全部持仓占总资产的比例，不看这只股票。', 'invested'],
  ['这只占多少，哪个行业最多', 'weight sector'],
  ['先说现金占比，再讲总仓位，最后讲这只占我的总资产多少', 'cash invested weight'],
  ['算上现金和不算现金，这只股各占多少？', 'weight stockShare'],
  ['手上的现金、持仓市值以及组合总值各是多少，别只讲比例。', 'scope'],
])('口语、改口与比较口径 · %s', (question, topics) => {
  const request = { question, market: timeSeries, portfolio, previous: '行业占比？' }
  const plan = chartReading(request)!
  expect(plan.clarification).toBeUndefined()
  const keys = topics.split(' ')
  expect(plan.options.map((c) => c.topic)).toEqual(keys)
  expect(plan.focusLabels).toEqual(plan.options.map((c) => c.label))
  for (const reply of allPicks(request))
    expect(reply.points.map((p) => p.refs[0])).toEqual(plan.options.map((c) => c.ref))
})
it.each([
  '只看均价，又不要看均价',
  '现金先别说，行业也不用说。',
  '先不看现金，也别谈行业',
  '分时先别讲，持仓也别讲。',
  '刚才那个不要了',
  '先不看均价，别再说成交量了',
  '均价别提了，成交量暂时也不用讲',
  '除了均价都可以',
  '先看现金，再看仓位，算了都不看了。',
  '均价也别说了。',
  '算了，不问了',
  '现金和行业都先不看，均价呢……算了',
  '我不是不想不看均价',
])('排除项不能借上文或任意模型编号恢复 · %s', (question) => {
  const plan = chartReading({ market: timeSeries, portfolio, question, previous: '现金占比？' })!
  expect(plan.clarification).toBeTruthy()
  expect(plan.focusLabels).toEqual([])
  expect(plan.options).toEqual([])
  expect(plan.render({ focus: 1, related: 1 })).toBeUndefined()
})
it.each([
  ['这只股占总资产的多少？', '那要是去掉现金呢？', 'stockShare'],
  ['这只占持仓市值多少？', '那算上现金呢？', 'weight'],
  ['当前价格比均价高还是低？', '那光标这里呢？', 'cursorMean'],
  ['我不是不看成交量，算了，改说均价', '再具体一点呢？', 'mean'],
])('省略追问只沿用主题，按新比较基准取证 · %s / %s', (previous, question, expected) => {
  const plan = chartReading({ market: timeSeries, portfolio, question, previous })!
  expect(plan.options[0]?.topic).toBe(expected)
  expect(plan.inheritsTopic).toBe(expected === 'mean')
  const next = chartReading({
    market: timeSeries,
    portfolio,
    question: '再详细一点呢？',
    previous: plan.followUpQuestion,
  })!
  expect(next.options[0]?.topic).toBe(expected)
  const withoutConsent = chartReading({ market: timeSeries, question, previous })!
  expect(withoutConsent.options.every((c) => c.ref <= timeSeries.length)).toBe(true)
})
it('同一否定结构在五个不同主题上应一致，不能依赖题目原文', () => {
  for (const [name, topic] of [
    ['现金占比', 'cash'],
    ['持仓集中度', 'concentration'],
    ['成交量', 'volume'],
    ['分时均价', 'mean'],
    ['最近两点', 'step'],
  ]) {
    for (const positive of [
      '我不是不想看',
      '我没说不看',
      '并非不关心',
      '不能不看',
      '别忘了看',
      '不要忽略',
      '可不可以帮我看',
      '请别跳过',
      '不要漏掉',
      '我没有说不想看',
    ]) {
      const question = positive + name + '，至于行业就先别说了'
      const plan = chartReading({ market: timeSeries, portfolio, question })!
      expect(
        plan.options.map((c) => c.topic),
        question,
      ).toEqual([topic])
    }
    for (const negative of [
      '我不想再看',
      '别再说',
      '不要谈',
      '我不是说不要跳过',
      '先别提',
      '忽略',
      '先别再分析',
    ]) {
      const question = negative + name + '，这回只看行业'
      const plan = chartReading({ market: timeSeries, portfolio, question, previous: name })!
      expect(
        plan.options.map((c) => c.topic),
        question,
      ).toEqual(['sector'])
      expect(
        chartReading({ market: timeSeries, portfolio, question: negative + name, previous: name })!
          .clarification,
        question,
      ).toBeTruthy()
    }
  }
})
it('不引用已排除的光标均价', () => {
  const plan = chartReading({
    market: timeSeries,
    portfolio,
    question: '别讲光标处的均价，末点在均价上方吗？',
  })!
  expect(plan.options.map((c) => c.topic)).toEqual(['mean'])
})
