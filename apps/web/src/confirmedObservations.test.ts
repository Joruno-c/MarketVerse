import { expect, it } from 'vitest'
import { chartReading } from '@marketverse/shared'
import { confirmedObservations } from './confirmedObservations'

const market = [
  '模拟数据，不能视为实盘 · 离线模拟',
  '美股 · NVDA · 报价 110.00 USD · 较昨收涨跌幅 -4.00%',
  '分时 · 3 个点 · 纽约时间',
  '分时首尾比较 · 首个观测点 100.00，末点 110.00。末点较首个观测点上涨，涨跌幅 +10.00%。',
  '分时相邻比较 · 前一观测点 120.00，末点 110.00。末点较前一观测点下跌，涨跌幅 -8.33%。',
  '分时均价 · 末点 110.00，样本算术均价 110.00。按显示精度，价格等于样本算术均价。',
]
const request = { market, question: '末点相对首个观测点、前一个观测点各涨跌多少？' }
const fixed = chartReading(request)!

it('模型未返回时只展示问到的原句和对应依据，不猜摘要、均价、建议或回答用时', () => {
  const quick = confirmedObservations(fixed, request)!
  expect(fixed.options.map((x) => x.ref)).toEqual([4, 5])
  expect(quick).toEqual({
    label: fixed.focusLabels.join('、'),
    points: [
      { text: market[3], refs: [4] },
      { text: market[4], refs: [5] },
    ],
  })
  for (const [i] of fixed.options.entries()) {
    const answer = fixed.render({ focus: 1, related: i + 1 })
    expect(answer?.points.slice(0, quick.points.length)).toEqual(quick.points)
  }
})

it('等模型选重点、核实组合或澄清问题之前都不预报，也不把直查当成待解读', () => {
  const ranking = { market, question: '各个采样值平均起来是多少？' }
  const plan = chartReading(ranking)!
  expect(plan.focusLabel).toBeUndefined()
  expect(confirmedObservations(plan, ranking)).toBeUndefined()
  expect(
    confirmedObservations(fixed, { ...request, portfolio: ['个人组合（模拟估值）共 4 项持仓。'] }),
  ).toBeUndefined()
  expect(confirmedObservations({ ...fixed, clarification: '请明确重点' }, request)).toBeUndefined()
  expect(confirmedObservations({ ...fixed, direct: true }, request)).toBeUndefined()
})

it('数字相同但涨跌结论不同、编号错位或任一候选会影响原句时，隐藏全部预览', () => {
  const swapped = market.map((x) => x.replace('下跌', '上涨'))
  const renderVariant: typeof fixed.render = (pick) => {
    const answer = fixed.render(pick)!
    return pick.focus === 2 && pick.related === 1
      ? { ...answer, points: answer.points.slice().reverse() }
      : answer
  }
  expect(confirmedObservations({ ...fixed, render: renderVariant }, request)).toBeUndefined()
  expect(confirmedObservations(fixed, { ...request, market: swapped })).toBeUndefined()
  expect(
    confirmedObservations({ ...fixed, options: [...fixed.options].reverse() }, request),
  ).toBeUndefined()
  for (const ref of [0, 6, 8]) {
    const render: typeof fixed.render = (pick) => {
      const answer = fixed.render(pick)!
      if (pick.related === fixed.options.length)
        return { ...answer, points: [{ text: market[3], refs: [ref] }, ...answer.points.slice(1)] }
      return answer
    }
    expect(confirmedObservations({ ...fixed, render }, request)).toBeUndefined()
  }
})
