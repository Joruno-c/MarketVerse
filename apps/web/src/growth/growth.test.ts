import { expect, it, vi } from 'vitest'
import { quotes, activityFor } from '@marketverse/market-engine'
import { anchorKey, readAnchor, writeAnchor } from '@marketverse/storage'
import { GrowthBook, evolve } from './store'
import { adjust, labPoint, initialSim, starting, splitDemo } from './labModel'
const q = quotes[0]
function single() {
  return new GrowthBook(true).update([q], {}, 0).views.get(q.id)!
}
it('同一起始体量的四栋示范楼覆盖全部组合，活动变化不影响高度和装饰', () => {
  const [a, b, c, d] = Array.from({ length: 4 }, (_, i) =>
    labPoint(i, starting(i), initialSim, false),
  )
  expect(a.tower.height).toBeGreaterThan(c.tower.height)
  expect(a.tower.height).toEqual(b.tower.height)
  expect(c.tower.height).toEqual(d.tower.height)
  expect(a.busy).toEqual(c.busy)
  expect(b.busy).toEqual(d.busy)
  expect(a.busy).toBeGreaterThan(b.busy)
  expect(a.info.samples).toBe(20)
  expect(c.goal.luxury).toBe(d.goal.luxury)
  expect(a.goal.luxury).toBeGreaterThan(c.goal.luxury)
  expect(labPoint(0, adjust(starting(0), { rvol: 0 }), initialSim, false).busy).toBe(0)
})
it('前 500 栋的地块与编号均唯一，新增楼宇不挪动原楼', () => {
  const all = Array.from(
    { length: 500 },
    (_, i) => labPoint(i, starting(i), initialSim, false).tower,
  )
  expect(new Set(all.map((t) => t.id)).size).toBe(500)
  expect(new Set(all.map((t) => t.x + ',' + t.z)).size).toBe(500)
})
it('一拆二前后，市场可比价、个人持仓价值均一致，重复事件幂等', () => {
  const before = starting(0)
  const after = splitDemo(before)
  expect(after).toMatchObject({ price: 58, quantity: 200 })
  expect(splitDemo(after)).toEqual(after)
  for (const holding of [false, true]) {
    const a = labPoint(0, before, initialSim, holding)
    const b = labPoint(0, after, initialSim, holding)
    expect(a.amount).toEqual(b.amount)
    expect(a.tower.height).toEqual(b.tower.height)
  }
  const h = labPoint(0, after, initialSim, true)
  expect(labPoint(0, after, initialSim, true, 1).tower.height).toEqual(h.tower.height)
  expect(labPoint(0, adjust(after, { fx: 2 }), initialSim, true).amount).toEqual(h.amount * 2)
})
it('历史高点包含第一笔和此后的最高观测，其他楼涨价不影响基准', () => {
  const v = single()
  expect(v.layers.drawdown?.fromPeak).toBe(0)
  const book = new GrowthBook(true)
  book.update([q, quotes[1]], {}, 0)
  expect(book.update([q, { ...quotes[1], price: 1e6 }], {}, 5000).views.get(q.id)!.height).toEqual(
    v.height,
  )
  const peak = { ...q, price: 200 }
  const high = evolve(v.anchor, peak, activityFor(peak))!
  const fall = evolve(high.anchor, q, v.info)!
  expect(fall.layers.drawdown?.fromPeak).toBeCloseTo(q.price / 200 - 1)
  expect(fall.goal.height).toBeCloseTo(v.height)
})
it('没有可信报价时只冻结目标，恢复后从原基准重新计算', () => {
  const v = single()
  const quote = { ...q, price: 1 }
  for (const patch of [
    { connection: 'Offline' },
    { connection: 'Reconnecting' },
    { marketStatus: 'Halted' },
    { marketStatus: 'Closed' },
    { priceQuality: 'Missing' },
  ] as const) {
    const result = evolve(v.anchor, quote, { ...v.info, ...patch })!
    expect(result.goal.height).toEqual(v.height)
    expect(result.anchor).toEqual(v.anchor)
  }
  for (const price of [NaN, Infinity, 0, -1])
    expect(evolve(v.anchor, { ...q, price }, v.info)!.goal.height).toEqual(v.height)
  const missing = evolve(v.anchor, { ...q, price: 170 }, { ...v.info, volumeQuality: 'Missing' })!
  expect(missing.goal.height).toBeLessThan(v.height)
})
it('同一快照其他标的正常时，单只缺报不会被误报为断线或沿用上次分钟量', () => {
  const book = new GrowthBook(true)
  const first = book.update([q], {}, 0).views.get(q.id)!
  const partial = book.update(
    [q, quotes[1]],
    {
      US: { connection: 'Connected', rows: [quotes[1]], frozen: [q] },
    },
    10,
  )
  const absent = partial.views.get(q.id)!
  expect(absent.info).toMatchObject({
    connection: 'Connected',
    priceQuality: 'Stale',
    volumeQuality: 'Missing',
    samples: 0,
  })
  expect(absent.info.rvol).toBeUndefined()
  expect(absent.height).toEqual(first.height)
  expect(absent.busy).toEqual(first.busy)
  expect(partial.views.get(quotes[1].id)!.frozen).toBeUndefined()
})
it('股票跨日无拆股口径时需确认，同一事件再次到达不能再次乘倍数', () => {
  const v = single()
  const r = { ...v.anchor, basis: 'reviewed' as const }
  const next = {
    ...q,
    mode: 'live' as const,
    timestamp: '2026-12-14T15:00:00.000Z',
    price: q.price / 2,
  }
  const info = activityFor(next, { now: Date.parse(next.timestamp) })
  expect(evolve(r, next, info)?.needsReview).toBe(true)
  const confirmed = evolve(r, next, info, { ratio: 2 })!
  expect(confirmed.goal.height).toEqual(v.height)
  expect(evolve(confirmed.anchor, next, info, { ratio: 2 })?.anchor).toEqual(confirmed.anchor)
  expect(evolve({ ...r, basis: 'split' }, { ...next, splitFactor: 2 }, info)?.goal.height).toEqual(
    v.height,
  )
})
it('成长基准读写校验拒绝无效高度、跨资产复用和并发覆盖', () => {
  const v = single()
  const data = new Map<string, string>()
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, x: string) => {
      data.set(k, x)
    },
  }
  const r = v.anchor
  const saved = writeAnchor(r, { raw: null }, storage)
  expect(readAnchor(r, storage).record).toEqual(r)
  const other = { ...r, id: 'X' }
  storage.setItem(anchorKey(other), saved.raw!)
  expect(readAnchor(other, storage).error).toBeTruthy()
  expect(writeAnchor({ ...r, start: { ...r.start, price: -1 } }, saved, storage).error).toBeTruthy()
  expect(writeAnchor(r, { raw: null }, storage).error).toBeTruthy()
  vi.stubGlobal('window', { localStorage: storage })
  try {
    const view = new GrowthBook()
      .update([q], {}, 0, { id: q.id, action: 'observe' })
      .views.get(q.id)!
    const again = new GrowthBook().update([q], {}, 1).views.get(q.id)!
    expect(again.point).toEqual(view.point)
    expect(again.anchor.start).toEqual(r.start)
    expect(again.growthReturn).toBe(0)
  } finally {
    vi.unstubAllGlobals()
  }
})

it('全市场版图同日随新价成长，跨日未核实拆股时只重建临时基准，个人成长记录不变', () => {
  const book = new GrowthBook('atlas'),
    saved = new GrowthBook(true)
  const ticker = {
    ...q,
    price: 100,
    source: '本机文件 · 示例',
    marketCap: NaN,
    mode: 'delayed' as const,
    marketStatus: 'Open' as const,
    splitFactor: undefined,
  }
  const feeds = { US: { connection: 'Connected' as const, rows: [] } }
  vi.useFakeTimers()
  try {
    const step = (iso: string, price: number) => {
      vi.setSystemTime(Date.parse(iso) + 1000)
      const row = { ...ticker, price, timestamp: iso }
      return [book, saved].map((b) => b.update([row], feeds, Date.now()).views.get(q.id)!)
    }
    const [a] = step('2026-12-10T15:01:00Z', 100)
    const [b] = step('2026-12-10T15:02:00Z', 105)
    expect(b.height).toBeGreaterThan(a.height)
    const [c, d] = step('2026-12-11T15:01:00Z', 52.5)
    expect(c.anchor.start.price).toBe(52.5)
    expect(c.needsReview).toBe(false)
    expect(c.growthReturn).toBeCloseTo(0)
    expect(d.needsReview).toBe(true)
    expect(d.anchor.start.price).toBe(100)
  } finally {
    vi.useRealTimers()
  }
})

it('同一楼只加仓不会改变市场楼，价格与相对成交量分别影响目标', () => {
  const point = (price: number, rvol: number, quantity = 100) =>
    labPoint(0, adjust(starting(0), { price, rvol, quantity }), initialSim, false)
  for (const price of [84, 116]) {
    const a = point(price, 4.6)
    const b = point(price, 0.25)
    expect(a.goal).toEqual(b.goal)
    expect(a.tower.height / a.baseHeight).toBeCloseTo((price / 100) ** 2, 8)
    expect(a.busy).toBeCloseTo(0.96, 2)
    expect(b.busy).toBeCloseTo(0.12, 2)
    expect(point(price, 0.25, 200).goal).toEqual(b.goal)
  }
})

it.each(['全部缺报', '单股缺报', '切换来源'])('%s 会中止升档等待，锚点与原档位不变', (gap) => {
  const book = new GrowthBook(true)
  const before = book.update([q], {}, 0).views.get(q.id)!
  const rising = { ...q, price: q.price * 2 }
  const proposal = book.update([rising], {}, 1).views.get(q.id)!
  expect(proposal.since).toBe(1)
  const other =
    gap === '全部缺报' ? [] : [gap === '单股缺报' ? quotes[1] : { ...q, source: '其他模拟源' }]
  book.update(other, {}, 4100)
  const resumed = book.update([rising], {}, 7000).views.get(q.id)!
  expect(resumed.point).toEqual(proposal.point)
  expect(resumed.grade).toBe(before.grade)
  expect(resumed.since).toBe(7000)
  expect(book.update([rising], {}, 11999).views.get(q.id)!.grade).toBe(before.grade)
  expect(book.update([rising], {}, 12000).views.get(q.id)!.grade).toBe(4)
})

it('同批其他楼离场不重置仍在观察的升档计时', () => {
  const book = new GrowthBook(true)
  book.update([q, quotes[1]], {}, 0)
  const rising = { ...q, price: q.price * 2 }
  book.update([rising, quotes[1]], {}, 1)
  expect(book.update([rising], {}, 4800).views.get(q.id)!.since).toBe(1)
  expect(book.update([rising], {}, 5001).views.get(q.id)!.grade).toBe(4)
})
