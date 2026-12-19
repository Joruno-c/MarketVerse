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
  ).toBeUndefined()
})
