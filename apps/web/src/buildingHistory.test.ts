import { expect, test } from 'vitest'
import { marketLayout, target } from '@marketverse/city-engine'
import { quotes } from '@marketverse/market-engine'
import { labelOrder, labelTier } from '../../../packages/city-engine/src/labels'
import { demoDaily } from './proChartData'
import { breadthLight, directions } from './breadth'
import { buildingFrames, parseCloses } from './buildingHistory'
import { volumeBand } from './volumeBand'

const q = quotes.find((x) => x.symbol === 'NVDA')!
const source = marketLayout([q])[0]

test('样本日线与 K 线共用收盘，回放时不借用当前量价和等级', () => {
  const daily = demoDaily(q)
  const copy = structuredClone(daily)
  const rows = buildingFrames(daily, { ...source, activity: 5, peak: 20, busy: 1, level: 7 })
  expect(rows.length).toEqual(daily.length)
  expect(rows[0]).toMatchObject({
    growth: 0,
    pullback: 0,
    tower: { height: 6.5, changeMissing: true, activity: 0 },
  })
  expect(rows[0].tower.level).toBeUndefined()
  expect(rows[0].tower.busy).toBeUndefined()
  expect(rows[0].tower.peak).toBeUndefined()
  expect(rows.at(-1)?.value).toBe(q.price)
  expect(daily).toEqual(copy)
  expect(rows.map((r) => r.value)).toEqual(daily.map((x) => x.value))
  expect(buildingFrames(daily.slice(0, 36), source)).toEqual(rows.slice(0, 36))
})

test('回放严格逐日取历史峰值，不把楼高上下限当成收益率，装修仅看近 20 个样本', () => {
  const prices = [10, 40, 1, ...Array<number>(28).fill(25), 5]
  const points = prices.map((value, i) => ({ time: 1700000000 + i * 86400, value }))
  const rows = buildingFrames(points, source)
  expect(rows[1].growth).toBe(3)
  expect(rows[1].tower.height).toBeCloseTo(11.7)
  expect(rows[2].pullback).toBeCloseTo(-0.975)
  expect(rows[2].tower.height).toBeCloseTo(3.9)
  expect(rows[2].tower.change).toBeCloseTo(-97.5)
  expect(rows[18].tower.luxury).toBe(0.5)
  for (let i = 19; i < rows.length; i++) {
    const sum = prices.slice(i - 19, i + 1).reduce((n, v) => n + target(v, 10, 6.5, 1)!.luxury, 0)
    expect(rows[i].tower.luxury).toBeCloseTo(sum / 20)
  }
  expect(buildingFrames([...points].reverse(), source)).toEqual([])
  expect(buildingFrames([{ time: 0, value: 0 }], source)).toEqual([])
})

test('日线导入检查表头、日期、顺序、正价格和上限', () => {
  const csv = '\ufeff日期,收盘价\r\n2016-02-29,0.25\r\n2020-02-29,7.5\r\n'
  expect(parseCloses(csv).map((p) => p.value)).toEqual([0.25, 7.5])
  for (const bad of [
    '2019-02-29,5',
    '2018-01-01,1',
    '2017-01-01,1',
    '2999-01-01,2',
    '2019-01-01,0',
    '2019-01-01,NaN',
    '2019-01-01,1,a',
    '2019-01-01,-5',
    '2019-01-01,=2+2',
  ]) {
    expect(() => parseCloses('date,close\n2018-01-01,5\n' + bad)).toThrow('第 3 行')
  }
  expect(() => parseCloses('date,high\n2018-01-01,5\n2019-01-01,2')).toThrow('表头')
  expect(() => parseCloses('date,close\n' + '2020-01-01,1\n'.repeat(5001))).toThrow('5000')
})

test('报价层级依镜头变换，优先级依次为选中、自选、街区中心', () => {
  expect([0.66, 0.67, 0.88, 0.89, 1.41, 1.42].map(labelTier)).toEqual([
    'district',
    'symbol',
    'symbol',
    'market',
    'market',
    'quote',
  ])
  const rows = marketLayout(quotes.slice(0, 48))
  expect(labelOrder(rows, rows[40].id, [rows[47].id]).slice(0, 3)).toEqual([
    rows[40],
    rows[47],
    rows[0],
  ])
})

test('街区氛围与市场宽度采用相同可用样本，量能缺失与低量分开处理', () => {
  const rows = [1, 2, -3, 0, NaN].map((change) => ({ ...q, change }))
  expect(directions(rows)).toEqual({ up: 2, down: 1, flat: 1, known: 4 })
  expect(breadthLight(rows)).toBe(0.25)
  expect(breadthLight(rows.slice(-1))).toBe(0)
  expect([NaN, -1, 0, 0.5, 1, 2, 3, 5, 7].map(volumeBand)).toEqual([
    '样本不足',
    '样本不足',
    '非常冷清',
    '较为安静',
    '正常活跃',
    '明显活跃',
    '高度活跃',
    '异常活跃',
    '异常活跃',
  ])
})

test('历史任意跳转取相同收盘和滚动装修，不读取未来数据', () => {
  const daily = demoDaily(q)
  const replay = buildingFrames(daily, source)
  for (const i of [19, 5, 32, 18, 30, 19])
    expect(buildingFrames(daily.slice(0, i + 1), source).at(-1)).toEqual(replay[i])
})
