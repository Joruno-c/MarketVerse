import { expect, it } from 'vitest'
import { quotes, fx } from '@marketverse/market-engine'
import {
  buildHistory,
  leadingDistrict,
  snapshotPath,
  summarize,
} from '@marketverse/portfolio-engine'
import { newCity, transaction } from './model'
import { captureSnapshot } from './recordings'
import {
  annualReport,
  annualSpan,
  bookYear,
  milestones,
  privatePoster,
  records,
  yearAgo,
} from './annual'
import { posterData } from './yearPoster'
import { localDay } from './Timeline'

const apple = quotes.find((q) => q.symbol === 'AAPL')!
const nvidia = quotes.find((q) => q.symbol === 'NVDA')!
const time = (day: string) => new Date(day + 'T12:00:00').toISOString()

function scenario() {
  const city = newCity('保密金融城', '1000')
  city.transactions[0].timestamp = time('2023-10-10')
  city.transactions.push({
    ...transaction('buy', '100', apple, '3'),
    timestamp: time('2023-10-15'),
  })
  const snap = (day: string, price: number, real = false) => {
    const at = time(day)
    const summary = summarize(
      city,
      [{ ...apple, price, timestamp: at, mode: real ? 'live' : 'demo' }],
      fx,
    )
    return captureSnapshot(city, summary, fx, real, undefined, at)
  }
  city.snapshots = [
    snap('2023-12-31', 100),
    snap('2024-02-29', 120),
    snap('2024-06-15', 300, true),
    snap('2024-08-01', 60),
    snap('2024-12-31', 135),
  ]
  return { city, snap }
}

it('以当地跨年边界核对年度收益，两次均为同源，模拟和真实资料不可拼接', () => {
  const { city } = scenario()
  const points = records(city, 'demo')
  expect(points).toHaveLength(4)
  expect(annualSpan(points, 2022)).toBeUndefined()
  expect(annualSpan(points, 2023)).toEqual({ start: 0, end: 0 })
  expect(annualSpan(points, 2024)).toEqual({ start: 0, end: 3 })
  expect(yearAgo(points, 3)).toBe(0)
  const full = annualReport(city, 'demo', points, 0, 3)
  expect(full.founded).toBe('2023-10-10')
  expect(full.whole).toBe(true)
  expect(full.returnPct).toBe(10.5)
  expect(full.district?.pct).toBe(100)
  expect(full.fastest[0].quote.id).toBe(apple.id)
  const partial = annualReport(city, 'demo', points, 1, 3)
  expect(partial.whole).toBe(false)
  expect(partial.returnPct).toBe(4.25)
  const market = annualReport(city, 'market', records(city, 'market'), 0, 0)
  expect(market.last.total).toBe(1600)
  expect(market.returnPct).toBeUndefined()
  expect(market.first).toBeUndefined()
  expect(market.fastest).toHaveLength(0)
})

it('末点扩展至打开报告时的本机估值，不写入快照，不改历史估值', () => {
  const { city } = scenario(),
    before = structuredClone(city)
  const current = {
    mode: 'demo' as const,
    at: time('2025-02-28'),
    summary: summarize(city, [{ ...apple, price: 130 }], fx),
  }
  const points = records(city, 'demo', current)
  expect(points[4]).toMatchObject({ live: true, total: 1090 })
  expect(points[3].total).toBe(1105)
  expect(yearAgo(points, 4)).toBe(0)
  expect(records(city, 'market', current)).toHaveLength(1)
  expect(annualReport(city, 'demo', points, 0, 3).last).toBe(points[3])
  expect(city).toEqual(before)
})

it('最大回撤保留已结束区间的谷底，出金不产生回撤，入金不产生收益', () => {
  const { city, snap } = scenario()
  city.transactions.push({ ...transaction('withdrawal', '500'), timestamp: time('2025-02-01') })
  city.snapshots!.push(snap('2025-02-03', 135))
  city.transactions.push({ ...transaction('deposit', '700'), timestamp: time('2025-02-04') })
  city.snapshots!.push(snap('2025-02-05', 135), snap('2025-02-08', 135))
  const points = records(city, 'demo')
  expect(snapshotPath(points, city.transactions)).toMatchObject({
    current: { start: 5, returnPct: 0, drawdownPct: 0 },
    trough: { peak: 1, index: 2, pct: -16.98 },
  })
  expect(annualReport(city, 'demo', points, 0, 6).returnPct).toBeUndefined()
  const events = milestones(city, 'demo', points, buildHistory(city, quotes).steps)
  expect(events.find((x) => x.label === '第一次买入')?.target).toEqual({
    mode: 'book',
    eventId: city.transactions[1].id,
  })
  expect(events.find((x) => x.label === '首次估值盈利')?.at).toBe(time('2024-02-29'))
  expect(events.find((x) => x.label === '最大回撤')?.target).toEqual({
    mode: 'demo',
    at: time('2024-08-01'),
  })
  expect(events.find((x) => x.label === '总资产高点')?.at).toBe(time('2025-02-05'))
  expect(events.find((x) => x.label === '首次账面盈利')).toBeUndefined()
})

it('回看闰日的一年前使用二月末账本，保留原始成本，不套用现价', () => {
  const { city } = scenario()
  const history = buildHistory(city, quotes)
  expect(bookYear(city, history, time('2024-02-29'))).toBeUndefined()
  const pair = bookYear(city, history, time('2028-02-29'))!
  expect(localDay(pair[0].at)).toBe('2027-02-28')
  expect(pair[1].total).toBe(1000)
  expect(pair[1].summary.holdings[0].value).toBe(300)
})

it('海报按勾选独立裁剪金额、名称、百分比、楼高和收益，绘制入参不保留底层账本与标记', () => {
  const { city } = scenario()
  const report = annualReport(city, 'demo', records(city, 'demo'), 0, 3)
  const hidden = posterData(report, privatePoster)
  const printed = JSON.stringify(hidden)
  for (const field of [
    city.id,
    city.name,
    apple.name,
    apple.symbol,
    apple.sector,
    '$',
    '%',
    'tiers',
    '10.5',
    'assetId',
    'layout',
    ...city.transactions.map((t) => t.id),
  ])
    expect(printed).not.toContain(field)
  const totals = JSON.stringify(posterData(report, { ...privatePoster, money: true }))
  expect(totals).toContain('$1,105.00')
  expect(totals).not.toMatch(/%|tiers|AAPL/)
  const cityOnly = posterData(report, { ...privatePoster, city: true })
  expect(cityOnly.city).toBe(city.name)
  expect(cityOnly.founded).toBe('2023-10-10')
  expect(cityOnly.highest).toBe('楼宇 01')
  expect(cityOnly.district).toBe('匿名街区')
  const names = posterData(report, { ...privatePoster, names: true })
  expect(names.city).toBe('我的金融帝国')
  expect(names.founded).toBe('2023')
  expect(names.highest).toBe(apple.name)
  const shown = posterData(report, {
    city: true,
    names: true,
    weights: true,
    money: true,
    returns: true,
  })
  expect(shown).toMatchObject({
    city: city.name,
    highest: apple.name,
    result: '+10.50%',
    district: apple.sector + ' · 100.00%',
  })
  expect(shown.end.tiers).toEqual([6])
})

it('最大行业街区仅按非现金持仓的美元分计算，保留并列，未分类时不推断', () => {
  const { city } = scenario()
  const s = summarize(city, [apple], fx)
  const row = s.holdings[0]
  const holding = (sector: string, value: number) => ({
    ...row,
    value,
    quote: { ...nvidia, sector },
  })
  expect(
    leadingDistrict({
      ...s,
      holdings: [holding('甲', 0.1), holding('甲', 0.2), holding('乙', 0.3)],
    }),
  ).toEqual({ names: ['甲', '乙'], pct: 50 })
  expect(
    leadingDistrict({ ...s, holdings: [holding('未分类', 20), holding('乙', 30)] }),
  ).toBeUndefined()
})

it('年度存档点带本城和模式，临时终点不附存档身份，也不把汇率复制到年度摘要', () => {
  const { city } = scenario()
  const now = {
    mode: 'demo' as const,
    at: time('2025-02-01'),
    summary: summarize(city, [apple], fx),
  }
  const demo = records(city, 'demo', now),
    real = records(city, 'market')
  expect(demo[0].saved).toEqual({ city: city.id, mode: 'demo' })
  expect(real[0].saved).toEqual({ city: city.id, mode: 'market' })
  expect(demo[0]).not.toHaveProperty('rates')
  expect(demo.at(-1)?.saved).toBeUndefined()
  expect(demo.at(-1)?.live).toBe(true)
})
