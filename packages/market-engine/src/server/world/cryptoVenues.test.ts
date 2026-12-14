import { describe, expect, it, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { cryptoVenues } from './cryptoVenues'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const time = '2026-12-14T12:10:03Z'
const now = Date.parse(time) + 300000
const item: WorldItem = {
  id: 'COINLORE:crypto:C90:USD',
  ref: '90',
  symbol: 'BTC',
  name: 'Bitcoin',
  exchange: 'COINLORE',
  kind: 'crypto',
  market: 'CRYPTO',
  currency: 'USD',
  category: '加密资产',
  sector: '其他加密资产',
}
const info = {
  coin_id: '90',
  symbol: 'BTC',
  liquidity: { rating: 'high', active_exchanges: 66, active_pairs: 171 },
  data_quality: { status: 'warning', is_stale: false },
}
const status = (data: unknown = info, data_as_of = time) =>
  Response.json({ data, meta: { data_as_of } })
const pair = {
  name: 'Websea',
  base: 'BTC',
  quote: 'USDT',
  price: '46810.5',
  price_usd: '46873.00604494',
  volume_usd: '2272262714.0405564',
  time,
}
const venues = (data: unknown = [pair], coin_id = '90') =>
  Response.json({ data, meta: { coin_id } })
const responses = (a = status(), b = venues()) =>
  vi.fn<typeof fetch>().mockResolvedValueOnce(a).mockResolvedValueOnce(b)
const old = '2026-11-17T16:40:03Z'

describe('CoinLore 单项流动性与交易所', () => {
  it('只使用目录原编号请求两个端点，按美元交易量排列，保留原计价和各自时间', async () => {
    const request = responses(
      status(),
      venues([
        { ...pair, quote: 'ETH', volume_usd: '0' },
        pair,
        { ...pair, quote: 'USD', volume_usd: null },
      ]),
    )
    const report = await cryptoVenues(item, { request, now })
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      'https://api.coinlore.net/api/v2/coin/liquidity/?id=90',
      'https://api.coinlore.net/api/v2/coin/markets/?id=90',
    ])
    expect(report.id).toBe(item.id)
    expect(report.quality).toEqual({
      asOf: new Date(time).toISOString(),
      status: 'warning',
      stale: false,
      level: 'high',
      exchanges: 66,
      pairs: 171,
    })
    expect(report.markets?.map((m) => m.quote)).toEqual(['USDT', 'ETH', 'USD'])
    expect(report.markets?.[0]).toEqual({
      name: 'Websea',
      quote: 'USDT',
      price: 46810.5,
      usd: 46873.00604494,
      volumeUsd: 2272262714.0405564,
      time: new Date(time).toISOString(),
    })
    expect(report.markets?.[2]).not.toHaveProperty('volumeUsd')
  })
  it('拒绝伪造、异源、非规范项目编号', async () => {
    const request = vi.fn<typeof fetch>()
    for (const change of [
      { ref: '91' },
      { ref: '090', id: 'COINLORE:crypto:C090:USD' },
      { ref: '90&x=1' },
      { exchange: 'OTHER' },
      { symbol: ' BTC' },
    ]) {
      await expect(cryptoVenues({ ...item, ...change }, { request, now })).rejects.toMatchObject({
        code: 'unsupported',
      })
    }
    expect(request).not.toHaveBeenCalled()
  })
  it('同码不同项目及不同基础币均不接纳', async () => {
    for (const data of [
      { ...info, coin_id: '91' },
      { ...info, symbol: 'BCH' },
    ]) {
      await expect(
        cryptoVenues(item, { request: responses(status(data), venues([pair], '91')), now }),
      ).rejects.toMatchObject({ code: 'offline' })
    }
  })
  it('过期或供应商警告过期的资料只保留状态和日期，交易对另行校验', async () => {
    for (const a of [
      status(info, old),
      status({ ...info, data_quality: { is_stale: true, status: 'warning' } }),
      status({ ...info, data_quality: { status: 'stale', is_stale: false } }),
    ]) {
      const r = await cryptoVenues(item, { request: responses(a), now })
      expect(r.quality?.stale).toBe(true)
      expect(Object.keys(r.quality ?? {}).sort()).toEqual(['asOf', 'stale', 'status'])
      expect(r.markets).toHaveLength(1)
    }
  })
  it('C2827 不把陈旧的零计数和异常响应体当成已确认的零市场', async () => {
    const stox = {
      ...item,
      id: 'COINLORE:crypto:C2827:USD',
      ref: '2827',
      symbol: 'STX',
      name: 'Stox',
    }
    const request = responses(
      status(
        {
          coin_id: '2827',
          symbol: 'STX',
          liquidity: { rating: 'none', active_pairs: 0, active_exchanges: 0 },
          data_quality: { status: 'stale', is_stale: true },
        },
        old,
      ),
      Response.json({ error: 'unavailable', data: [], meta: { coin_id: '2827' } }),
    )
    expect(await cryptoVenues(stox, { now, request })).toEqual({
      id: stox.id,
      checkedAt: expect.any(String),
      quality: { status: 'stale', stale: true, asOf: new Date(old).toISOString() },
    })
  })
  it('数量矛盾、缺失及异常评级均不构造零值', async () => {
    for (const liquidity of [
      { active_pairs: 1, active_exchanges: 2 },
      { rating: 'xyz', active_pairs: -1, active_exchanges: 2.5 },
      null,
    ]) {
      const r = await cryptoVenues(item, {
        request: responses(status({ ...info, liquidity }), venues([])),
        now,
      })
      expect(r.quality).toEqual({
        asOf: new Date(time).toISOString(),
        status: 'warning',
        stale: false,
      })
      expect(r.markets).toEqual([])
    }
  })
  it('剔除无效时间、同币对和异常数值，不能核实整页时不声称零市场', async () => {
    const bad = [
      { base: 'btc' },
      { coin_id: '91' },
      { quote: 'btc' },
      { quote: 'US DT' },
      { price: '0' },
      { price_usd: '-1' },
      { price_usd: 'Infinity' },
      { name: '<b>' },
      { time: old },
      { time: '2026-12-15T11:00:00Z' },
      { time: null },
    ]
    const r = await cryptoVenues(item, {
      now,
      request: responses(status(), venues(bad.map((x) => ({ ...pair, ...x })))),
    })
    expect(r.markets).toBeUndefined()
  })
  it('端点独立降级，按成交额截断至五十项', async () => {
    const many = Array.from({ length: 55 }, (_, i) => ({
      ...pair,
      name: 'V' + i,
      volume_usd: String(i),
    }))
    const r = await cryptoVenues(item, {
      now,
      request: responses(new Response(null, { status: 404 }), venues(many)),
    })
    expect(r.quality).toBeUndefined()
    expect(r.markets).toHaveLength(50)
    expect(r.markets?.[49].name).toBe('V5')
    const failed = responses(new Response(null, { status: 500 }), new Response('bad'))
    await expect(cryptoVenues(item, { now, request: failed })).rejects.toMatchObject({
      code: 'offline',
    })
  })
  it('取消第一项后停止', async () => {
    const controller = new AbortController()
    const request = vi.fn<typeof fetch>().mockImplementation(async () => {
      controller.abort()
      return status()
    })
    await expect(
      cryptoVenues(item, { now, request, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('第二项限流仍保留成功资料，同源冷却期停止请求', async () => {
    const request = responses(status(), new Response(null, { status: 429 }))
    const r = await cryptoVenues(item, { request, now })
    expect(r.quality?.pairs).toBe(171)
    expect(r.markets).toBeUndefined()
    await expect(cryptoVenues(item, { request, now })).rejects.toMatchObject({ code: 'throttled' })
    expect(request).toHaveBeenCalledTimes(2)
  })
})
