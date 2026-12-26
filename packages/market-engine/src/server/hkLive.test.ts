import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HkLive, hkPilotListings, type HkTransport } from './hkLive'
import type { FeedEvent } from './feedEvent'

const open = Date.parse('2026-12-14T01:30:00Z')
const listing = hkPilotListings.find((q) => q.symbol === '0700.HK')!
const identity = { symbol: '0700.HK', market: 'HK', kind: 'stock', currency: 'HKD' }
const trade = {
  type: 'trade',
  ...identity,
  time: open + 100,
  tradeId: 'test1',
  price: 100,
  size: 4,
  unit: 'shares',
}
function fixture(complete = true, lot?: number) {
  let now = open
  const close = vi.fn()
  const unsubscribe = vi.fn()
  const events: FeedEvent[] = []
  const connections: ((frame: unknown) => void)[] = []
  const connect = vi.fn<HkTransport>((send) => {
    connections.push(send)
    return {
      subscribe(symbols) {
        expect(symbols).toEqual(['0700.HK'])
        send({ type: 'subscribed', ...identity, complete })
      },
      close,
      unsubscribe,
    }
  })
  const feed = new HkLive(connect, () => now, [{ ...listing, lot }])
  feed.observer = (event) => events.push(event)
  function at(time: number) {
    while (now + 10000 < time) {
      now += 10000
      connections.at(-1)?.({ type: 'heartbeat' })
    }
    now = time
  }
  return {
    feed,
    at,
    connections,
    close,
    connect,
    unsubscribe,
    events,
    set: (t: number) => {
      now = t
    },
    send: (v: unknown) => connections.at(-1)!(v),
  }
}
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())
it('无正式协议拒绝启动，柜台按真实完整 ID 唯一匹配，不能改写白名单', async () => {
  expect(hkPilotListings).toHaveLength(5)
  await expect(new HkLive().read()).rejects.toMatchObject({ code: 'unsupported' })
  const connect = vi.fn<HkTransport>()
  for (const listings of [
    [listing, listing],
    [{ ...listing, currency: 'CNY' }],
    [{ ...listing, symbol: '700.HK' }],
    [{ ...listing, id: 'another' }],
  ])
    expect(() => new HkLive(connect, Date.now, listings)).toThrow('unsupported')
  expect(connect).not.toHaveBeenCalled()
})
it('只有订阅后的有效港元成交进入价格和完整分钟，处理重放、同毫秒不同成交、迟到和撤销', async () => {
  const { feed, at, send, events } = fixture(true, 100)
  expect(await feed.read()).toEqual([])
  at(open + 3000)
  for (const bad of [
    { kind: 'etf' },
    { market: 'CN' },
    { currency: 'CNY' },
    { price: NaN },
    { time: open + 4000 },
    { tradeId: '' },
    { symbol: '700.HK' },
  ])
    send({ ...trade, ...bad })
  expect(await feed.read()).toEqual([])
  send(trade)
  send({ ...trade, tradeId: 'test2', unit: 'lots', price: 102 })
  send(trade)
  send({ ...trade, tradeId: 'test3', time: open + 10, price: 90 })
  at(open + 61999)
  expect((await feed.read())[0].minutes).toBeUndefined()
  at(open + 62000)
  expect(await feed.read()).toMatchObject([
    {
      id: listing.id,
      price: 102,
      source: 'HK · 授权成交',
      minutes: { unit: 'shares', basis: 'raw', current: { volume: 408, start: open, revision: 3 } },
    },
  ])
  expect(events.filter((e) => e.kind === 'duplicate')).toHaveLength(1)
  send({ ...identity, type: 'cancel', time: trade.time, tradeId: 'test1' })
  expect((await feed.read())[0].price).toBe(102)
  expect((await feed.read())[0].invalidMinute).toBe(open)
  expect((await feed.read())[0].minutes).toBeUndefined()
  feed.close()
})
it('未知手数、缺数量和未确认完整覆盖均不伪造股数', async () => {
  for (const [complete, props] of [
    [true, { unit: 'lots' }],
    [true, { size: NaN }],
    [true, { size: 0 }],
    [false, {}],
    [true, { unit: 'unknown' }],
  ] as const) {
    const { feed, at, send } = fixture(complete)
    await feed.read()
    at(open + 100)
    send({ ...trade, ...props })
    at(open + 62000)
    const [q] = await feed.read()
    expect(q.price).toBe(100)
    expect(q.minutes).toBeUndefined()
    expect(q.volume).toBeUndefined()
    expect(q.recent).toBeUndefined()
    feed.close()
  }
})
it('断线后重订，拒绝旧代次，缺口分钟与更正失效，限流退避，关闭无残留', async () => {
  const f = fixture()
  await f.feed.read()
  const old = f.connections[0]
  f.set(open + 16000)
  await expect(f.feed.read()).rejects.toMatchObject({ code: 'offline', retryAfterMs: 3000 })
  expect(f.unsubscribe).toHaveBeenCalledTimes(1)
  f.set(open + 19000)
  await f.feed.read()
  old({ ...trade, time: open + 19000 })
  expect(await f.feed.read()).toEqual([])
  f.send({ ...trade, time: open + 19000 })
  f.at(open + 62000)
  expect((await f.feed.read())[0].minutes).toBeUndefined()
  f.send({ ...trade, time: open + 61000, tradeId: 'b' })
  f.send({ ...identity, type: 'correction', time: open + 61000, tradeId: 'b' })
  expect(await f.feed.read()).toEqual([])
  f.send({ ...trade, time: open + 61000, tradeId: 'b' })
  f.send({ ...trade, time: open + 60000, tradeId: 'late' })
  f.at(open + 122000)
  expect(await f.feed.read()).toEqual([])
  f.send({ ...trade, time: open + 121000, tradeId: 'fresh', price: 110 })
  expect((await f.feed.read())[0].price).toBe(110)
  expect((await f.feed.read())[0].invalidMinute).toBe(open + 60000)
  expect((await f.feed.read())[0].minutes).toBeUndefined()
  expect((await f.feed.read())[0].recent).toBeUndefined()
  f.send({ type: 'throttled', retryAfterMs: 90000 })
  await expect(f.feed.read()).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 90000 })
  f.set(open + 211999)
  await expect(f.feed.read()).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 1 })
  f.set(open + 212000)
  expect(await f.feed.read()).toEqual([])
  expect(f.connect).toHaveBeenCalledTimes(3)
  f.feed.close()
  expect(f.close).toHaveBeenCalledTimes(3)
  expect(vi.getTimerCount()).toBe(0)
})
it.each([
  '2026-12-14T01:25',
  '2026-12-14T04:00',
  '2026-12-14T08:01',
  '2026-12-14T08:09',
  '2026-12-24T04:02',
  '2026-12-24T05:20',
  '2026-12-25T02:00',
])('%s UTC 竞价、午休、随机或半日休市期间拒绝成交', async (date) => {
  const f = fixture()
  const time = Date.parse(date + ':00Z')
  f.set(time)
  await f.feed.read()
  f.send({ ...trade, time })
  expect(await f.feed.read()).toEqual([])
  f.feed.close()
})
it('订阅被拒的柜台清空，未关闭的空闲连接也自动释放', async () => {
  const f = fixture()
  await f.feed.read()
  f.send({ type: 'denied', ...identity })
  await expect(f.feed.read()).rejects.toMatchObject({ code: 'unconfigured' })
  f.feed.close()
  const idle = fixture()
  await idle.feed.read()
  idle.set(open + 30000)
  await vi.advanceTimersByTimeAsync(30000)
  expect(idle.close).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})
it.each(['cancel', 'correction'])(
  '%s 撤回最新价，拒绝原成交重放、同刻和更旧报价，保留分钟作废证据',
  async (type) => {
    const f = fixture()
    await f.feed.read()
    f.at(open + 1000)
    f.send({ ...trade, time: open + 80, tradeId: 'earlier', price: 88 })
    f.send(trade)
    f.at(open + 62000)
    expect(await f.feed.read()).toMatchObject([{ price: 100, minutes: { current: { volume: 8 } } }])
    f.send({ ...identity, type, time: trade.time, tradeId: trade.tradeId })
    expect(await f.feed.read()).toEqual([])
    f.send(trade)
    f.send({ ...trade, tradeId: 'late', time: open + 90, price: 92 })
    f.send({ ...trade, tradeId: 'tie', price: 93 })
    f.send({ ...trade, time: open + 61000, price: 108 })
    expect(await f.feed.read()).toEqual([])
    f.send({ ...trade, time: open + 61000, price: 110, tradeId: 'replacement' })
    const [row] = await f.feed.read()
    expect(row.price).toBe(110)
    expect(row.invalidMinute).toBe(open)
    expect(row.minutes).toBeUndefined()
    expect(row.recent).toBeUndefined()
    f.at(open + 122000)
    expect(await f.feed.read()).toMatchObject([
      { price: 110, minutes: { current: { volume: 4, start: open + 60000 } } },
    ])
    f.feed.close()
  },
)
it('先撤后到和同标识冲突不入价，撤销记忆跨同日重订，次日可复用标识', async () => {
  const f = fixture()
  await f.feed.read()
  f.at(open + 200)
  f.send({ ...identity, type: 'cancel', time: trade.time, tradeId: trade.tradeId })
  f.send(trade)
  expect(await f.feed.read()).toEqual([])
  const second = { ...trade, tradeId: 'second' }
  f.send(second)
  f.send({ ...second, price: 120 })
  expect(await f.feed.read()).toEqual([])
  f.feed.close()
  f.set(open + 60000)
  await f.feed.read()
  f.at(open + 60001)
  f.send({ ...trade, time: open + 60001 })
  f.send({ ...second, time: open + 60001 })
  expect(await f.feed.read()).toEqual([])
  f.send({ ...trade, time: open + 60001, tradeId: 'allowed' })
  expect(await f.feed.read()).toHaveLength(1)
  f.feed.close()
  const tomorrow = open + 86400000
  f.set(tomorrow)
  await f.feed.read()
  f.send({ ...trade, time: tomorrow, price: 111 })
  f.send({ ...identity, type: 'cancel', time: trade.time, tradeId: trade.tradeId })
  expect(await f.feed.read()).toMatchObject([{ price: 111 }])
  f.feed.close()
})
it('超过重建窗口的修订清除最新价，盘中重新覆盖才恢复分钟', async () => {
  const f = fixture()
  await f.feed.read()
  f.at(open + 100)
  f.send(trade)
  f.at(open + 122000)
  f.send({ ...identity, type: 'correction', time: trade.time, tradeId: trade.tradeId })
  expect(await f.feed.read()).toEqual([])
  expect(f.events.some((e) => e.kind === 'gap')).toBe(true)
  f.send({ ...trade, time: open + 121000 })
  expect(await f.feed.read()).toEqual([])
  f.send({ ...trade, time: open + 122000, tradeId: 'fresh' })
  f.at(open + 182000)
  const [row] = await f.feed.read()
  expect(row.price).toBe(100)
  expect(row.minutes).toBeUndefined()
  expect(row.recent).toBeUndefined()
  f.feed.close()
})
it('午休拒绝迟到成交，午后不沿用上午的价格或失效成交标识', async () => {
  const f = fixture(false)
  const noon = Date.parse('2026-12-14T04:00:00Z')
  const reopen = noon + 3600000
  f.set(noon - 1000)
  await f.feed.read()
  f.send({ ...trade, time: noon - 1000 })
  expect(await f.feed.read()).toHaveLength(1)
  f.at(noon)
  f.send({ ...trade, time: noon - 500, tradeId: 'lunch' })
  expect(await f.feed.read()).toEqual([])
  expect(f.events.at(-1)?.kind).toBe('reject')
  f.send({ ...identity, type: 'cancel', time: noon - 1000, tradeId: trade.tradeId })
  f.at(reopen)
  expect(await f.feed.read()).toEqual([])
  f.send({ ...trade, time: reopen })
  expect(await f.feed.read()).toEqual([])
  f.send({ ...trade, time: reopen, tradeId: 'pm', price: 125 })
  expect(await f.feed.read()).toMatchObject([{ price: 125 }])
  f.feed.close()
})
it('连续订阅跨日不展示前日现价，也不让前一交易日的修订撤销今日同号成交', async () => {
  const f = fixture()
  await f.feed.read()
  f.at(trade.time)
  f.send(trade)
  expect(await f.feed.read()).toMatchObject([{ price: 100 }])
  const tomorrow = trade.time + 86400000
  f.at(tomorrow)
  expect(await f.feed.read()).toEqual([])
  f.send({ ...trade, time: tomorrow, price: 121 })
  f.send({ ...identity, type: 'correction', tradeId: trade.tradeId, time: trade.time })
  expect(await f.feed.read()).toMatchObject([{ price: 121 }])
  f.feed.close()
})
