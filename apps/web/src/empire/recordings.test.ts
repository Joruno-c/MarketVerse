import { expect, it } from 'vitest'
import { fx, quotes } from '@marketverse/market-engine'
import { buildHistory, snapshotMetrics, summarize } from '@marketverse/portfolio-engine'
import { parseBackup, serialize, snapshotSummary } from '@marketverse/storage'
import type { FxSnapshot, Quote } from '@marketverse/shared'
import { designCity, example, newCity, planCity, transaction } from './model'
import { captureSnapshot, seedExample } from './recordings'

const asset = (symbol: string) => quotes.find((q) => q.symbol === symbol)!
const btc = asset('BTC')
const nvda = asset('NVDA')
const hk = asset('0700.HK')
const cn = asset('600519.SH')
const at = '2025-06-03T03:00:00Z'
const conversion: FxSnapshot = {
  rates: { USD: 1, CNY: 0.14, HKD: 0.125 },
  asOf: '2025-06-02',
  source: '测试参考汇率',
}

it('录制时只保存用到的报价和汇率，区分真实延迟行情与模拟行情', () => {
  const city = newCity('跨币种', '0')
  city.transactions.push({ ...transaction('set', '80', hk, '2', '0.12'), timestamp: at })
  const q: Quote = {
    ...hk,
    mode: 'delayed',
    price: 90,
    timestamp: '2025-06-03T02:45:00Z',
    source: '测试延迟行情',
    change: NaN,
    rvol: NaN,
  }
  const summary = summarize(city, [q, nvda], conversion.rates)
  const shot = captureSnapshot(city, summary, conversion.rates, true, conversion, at)
  expect(shot).toMatchObject({
    at,
    size: 1,
    total: 22.5,
    mode: 'market',
    fxDate: conversion.asOf,
    fxSource: conversion.source,
  })
  expect(shot.marks).toEqual([
    { id: q.id, price: 90, source: q.source, mode: 'delayed', timestamp: q.timestamp },
  ])
  expect(shot.rates).toEqual({ USD: 1, HKD: 0.125 })
  q.price = 99999
  const saved = parseBackup(serialize({ ...city, snapshots: [shot] }), quotes, fx)
  expect(snapshotSummary(saved, saved.snapshots![0], quotes)).toMatchObject({
    total: 22.5,
    holdings: [{ quote: { price: 90, mode: 'delayed' } }],
  })
  const demo = captureSnapshot(city, summarize(city, quotes, fx), fx, false, conversion)
  expect(demo.mode).toBe('demo')
  expect(demo.marks[0]).toMatchObject({ change: hk.change, rvol: hk.rvol, mode: 'demo' })
  expect(demo).not.toHaveProperty('fxSource')
  expect(demo).not.toHaveProperty('fxDate')
})

it('新城市从空城开始，现金与美元资产无需外部汇率', () => {
  const p = newCity('起点', '0')
  expect(p.snapshots).toBeUndefined()
  const take = () => captureSnapshot(p, summarize(p, quotes, fx), fx, false)
  expect(take()).toMatchObject({ size: 0, total: 0, rates: { USD: 1 }, marks: [], layout: {} })
  p.transactions.push(transaction('deposit', '100'))
  const cash = captureSnapshot(p, summarize(p, [], fx), fx, true, conversion)
  expect(cash).toMatchObject({ total: 100, size: 1, marks: [], rates: { USD: 1 } })
  expect(Object.keys(cash.layout)).toEqual(['cash'])
  expect(cash).not.toHaveProperty('fxDate')
  expect(cash).not.toHaveProperty('fxSource')
  p.transactions.push(transaction('set', '50', btc))
  expect(take().rates).toEqual({ USD: 1 })
  p.transactions.push(transaction('set', '100', cn, '1', '0.14'))
  expect(take().rates).toEqual({ USD: 1, CNY: fx.CNY })
  expect(p.snapshots).toBeUndefined()
})

it('示例独立生成一组能离线恢复的模拟快照，不改写原流水或原始行情', () => {
  const base = example(quotes)
  const before = structuredClone(base)
  const first = structuredClone(nvda)
  const seeded = seedExample(base, quotes)
  expect(base).toEqual(before)
  expect(nvda).toEqual(first)
  expect(seeded.transactions).toEqual(base.transactions)
  expect(new Set(base.transactions.map((tx) => tx.timestamp)).size).toBe(base.transactions.length)
  const p = parseBackup(serialize(seeded), quotes, fx)
  const shots = p.snapshots!
  expect(shots.length).toBeGreaterThan(2)
  let time = Date.parse(base.transactions.at(-1)!.timestamp)
  for (const shot of shots) {
    expect(shot.mode).toBe('demo')
    expect(shot.size).toBe(p.transactions.length)
    expect(Date.parse(shot.at)).toBeGreaterThan(time)
    expect(Date.parse(shot.at)).toBeLessThan(Date.now())
    time = Date.parse(shot.at)
    expect(shot.marks).toHaveLength(7)
    for (const mark of shot.marks) {
      expect(mark).toMatchObject({ timestamp: shot.at, mode: 'demo' })
      expect(mark.source).toContain('模拟')
    }
    expect(snapshotSummary(p, shot, quotes).total).toBe(shot.total)
  }
  expect(shots.at(-1)!.total).toBe(summarize(base, quotes, fx).total)
  expect(snapshotMetrics(shots, p.transactions)?.drawdownPct).toBeLessThan(0)
})

it('自定义地块和等级门槛在录制后独立保存，其他建筑避开预留位置', () => {
  const p = newCity('布局', '100')
  p.manual = true
  p.layout = { cash: { x: 0, z: 0 }, [nvda.id]: { x: -1, z: -1 }, [hk.id]: { x: 0, z: 1 } }
  p.transactions.push(transaction('set', '100', nvda), transaction('set', '100', btc))
  const summary = summarize(p, quotes, fx)
  const towers = designCity(p, summary, false)
  const shot = captureSnapshot(p, summary, fx, false)
  const plan = planCity(p)
  expect(shot.layout).not.toHaveProperty(hk.id)
  expect(shot.layout[nvda.id]).toEqual(p.layout[nvda.id])
  expect(new Set(Object.values(plan).map((g) => g.x + ',' + g.z)).size).toBe(4)
  expect(Object.keys(shot.layout)).toHaveLength(3)
  p.layout[nvda.id].x = 5
  p.thresholds[0] = 1
  expect(shot.layout[nvda.id].x).toBe(-1)
  expect(shot.thresholds[0]).not.toBe(1)
  const restored = { ...p, layout: shot.layout, thresholds: shot.thresholds, manual: true }
  expect(designCity(restored, summary, false)).toEqual(towers)
})

it('自动布局中清仓移除原楼，重新建仓后在同一地块按新成本生长', () => {
  const p = newCity('重建', '0')
  p.transactions.push(
    transaction('set', '100', nvda),
    transaction('sell', '120', nvda),
    transaction('set', '200', btc),
    transaction('set', '2000', nvda),
  )
  const history = buildHistory(p, quotes)
  const plan = planCity(p)
  const towers = (i: number) => designCity(p, history.at(i), false, plan)
  expect(towers(0)).toHaveLength(0)
  expect(towers(2).map((t) => t.id)).toEqual(['cash'])
  expect(towers(3).map((t) => t.id)).toEqual([btc.id, 'cash'])
  const original = towers(1)[0]
  const rebuilt = towers(4).find((t) => t.id === nvda.id)!
  expect(original).toMatchObject({ id: nvda.id, changeMissing: true, change: 0 })
  expect(rebuilt).toMatchObject({ x: original.x, z: original.z })
  expect(rebuilt.height).toBeGreaterThan(original.height)
  expect(plan[btc.id]).not.toEqual(plan[nvda.id])
  expect(planCity(p)).toEqual(plan)
})
