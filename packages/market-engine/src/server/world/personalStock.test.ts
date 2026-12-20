import { describe, it, expect, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { PersonalQuotes } from './personalStock'
const now = Date.parse('2026-12-20T01:00Z')
const keys = { us: 'synthetic-us', eod: 'synthetic-hk', hkVendor: 'eodhd' }
const us: WorldItem = {
  name: '示例',
  kind: 'stock',
  symbol: 'TEST',
  ref: 'TEST',
  id: 'NYSE:stock:TEST:USD',
  exchange: 'NYSE',
  market: 'US',
  currency: 'USD',
  sector: '金融',
  category: '股票',
}
const hk: WorldItem = {
  ...us,
  symbol: '0090.HK',
  isin: 'HK0000000123',
  ref: '00090',
  id: 'HKEX:stock:0090.HK:HKD',
  exchange: 'HKEX',
  market: 'HK',
  currency: 'HKD',
}
const tick = {
  c: 101,
  o: 99,
  h: 102,
  l: 97,
  dp: 1,
  pc: 100,
  t: Date.parse('2026-12-18T21:00Z') / 1000,
}
const bar = {
  close: 100,
  adjusted_close: 50,
  open: 99,
  high: 101,
  low: 97,
  date: '2026-12-18',
  volume: 1234,
}
const respond = (data: unknown) => vi.fn<typeof fetch>(async () => Response.json(data))
const get = (i: WorldItem, data: unknown, at = now) =>
  new PersonalQuotes().read(i, keys, respond(data), at)
describe('逐股个人来源', () => {
  it('不将样本、空密钥或额外市场配置成个人来源', () => {
    const p = new PersonalQuotes()
    expect(p.provider('US', { ...keys, us: ' ' })).toBeUndefined()
    expect(p.provider('HK', { ...keys, eod: ' DEMO ' })).toBeUndefined()
    expect(p.provider('HK', { ...keys, hkVendor: 'tushare' })).toBeUndefined()
    expect(p.provider('CN', keys)).toBeUndefined()
  })
  it('美股代码只进入固定站点，密钥仅入请求头，保留秒级时间并说明快照延迟', async () => {
    const request = respond(tick)
    const row = await new PersonalQuotes().read(us, keys, request, now)
    const [url, init] = request.mock.calls[0]
    expect(url).toBe('https://finnhub.io/api/v1/quote?symbol=TEST')
    expect(init).toMatchObject({ redirect: 'error', headers: { 'X-Finnhub-Token': keys.us } })
    expect(row).toMatchObject({
      id: us.id,
      price: 101,
      mode: 'delayed',
      source: 'Finnhub · 单股快照',
      timestamp: '2026-12-18T21:00:00.000Z',
    })
    expect(row.change).toBeCloseTo(1)
    expect(row.volume).toBeUndefined()
  })
  it.each([
    { o: 96 },
    { l: 103 },
    { h: 100 },
    { t: tick.t - 86400 },
    { t: tick.t + 3600 },
    { t: tick.t + 60 * 60 * 24 },
    { symbol: 'OTHER' },
    { currency: 'HKD' },
    { dp: 99 },
    { d: -1 },
    { volume: 0 },
    { v: -1 },
    { code: 'BAD' },
    { pc: 0 },
    { c: 0 },
    { halted: true },
    { t: tick.t - 7 * 3600 },
    { error: 'denied' },
  ])('拒绝美股错日、越界、冲突身份或交易时段 %j', async (fields) => {
    await expect(get(us, { ...tick, ...fields })).rejects.toMatchObject({ code: 'offline' })
  })
  it('仅使用指定日港股未复权收盘，忽略复权价及未确定单位的成交量', async () => {
    const request = respond([bar])
    expect(await new PersonalQuotes().read(hk, keys, request, now)).toEqual({
      id: hk.id,
      mode: 'delayed',
      price: 100,
      source: 'EODHD · 单股收盘',
      timestamp: '2026-12-18T00:00:00.000Z',
    })
    const [url, init] = request.mock.calls[0]
    const u = new URL(String(url))
    expect(u.pathname).toBe('/api/eod/0090.HK')
    expect([u.searchParams.get('from'), u.searchParams.get('to')]).toEqual([bar.date, bar.date])
    expect(init?.redirect).toBe('error')
  })
  it.each([
    { date: '2026-12-17' },
    { code: '0700.HK' },
    { volume: 0 },
    { volume: 0.5 },
    { open: -1 },
    { currency: 'CNY' },
    { close: 120 },
    { stale: true },
  ])('剔除港股零成交或错误收盘 %j', async (fields) => {
    await expect(get(hk, [{ ...bar, ...fields }])).rejects.toMatchObject({ code: 'offline' })
  })
  it('拒绝重复的收盘、盘中日线、错误柜台、非普通股或前端构造的请求', async () => {
    await expect(get(hk, [bar, bar])).rejects.toMatchObject({ code: 'offline' })
    const req = respond([bar])
    const p = new PersonalQuotes()
    await expect(p.read(hk, keys, req, Date.parse('2026-12-18T02:00Z'))).rejects.toMatchObject({
      code: 'offline',
    })
    const bad: WorldItem[] = [
      { ...hk, ref: '00091' },
      {
        ...hk,
        hkIndication: { date: bar.date, basis: 'noVolume', source: 'AlphaDojo', price: 100 },
      },
      { ...us, ref: 'BAD' },
      { ...us, id: 'other' },
      { ...us, kind: 'etf' },
      { ...us, currency: 'HKD' },
      { ...hk, currency: 'CNY', id: 'HKEX:stock:80990.HK:CNY', symbol: '80990.HK', ref: '80990' },
    ]
    bad.push({ ...us, usGap: { source: 'AlphaDojo', reason: 'noVolume', date: bar.date } })
    for (const i of bad)
      await expect(p.read(i, keys, req, now)).rejects.toMatchObject({ code: 'unsupported' })
    expect(req).not.toHaveBeenCalled()
  })
  it('遇到配额耗尽遵守来源冷却，不泄漏上游响应，不自动切换其他密钥', async () => {
    const req = vi.fn<typeof fetch>(
      async () => new Response(keys.eod, { status: 429, headers: { 'Retry-After': '300' } }),
    )
    const p = new PersonalQuotes()
    await expect(p.read(hk, keys, req, now)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 300000,
    })
    await expect(p.read(hk, keys, req, now + 5000)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 295000,
    })
    expect(req).toHaveBeenCalledTimes(1)
    const error = await new PersonalQuotes()
      .read(
        hk,
        keys,
        async () => {
          throw Error(keys.eod)
        },
        now,
      )
      .catch((e) => e)
    expect(String(error)).not.toContain(keys.eod)
  })
})

describe('港股按已配置的 EODHD 账户主动查单股盘中快照', () => {
  const at = Date.parse('2026-12-18T02:10Z')
  const raw = {
    code: '0090.HK',
    open: 100,
    low: 98,
    high: 103,
    close: 102,
    volume: 99,
    timestamp: (at - 3000) / 1000,
  }
  it('只发送已核实的港元柜台，盘中不读取收盘日线', async () => {
    const req = respond(raw)
    const value = await new PersonalQuotes().read(hk, keys, req, at, true)
    expect(value).toEqual({
      id: hk.id,
      mode: 'delayed',
      price: 102,
      source: 'EODHD · 港股延迟快照',
      timestamp: '2026-12-18T02:09:57.000Z',
    })
    expect(new URL(String(req.mock.calls[0][0])).pathname).toBe('/api/real-time/0090.HK')
    expect(req).toHaveBeenCalledOnce()
  })
  it.each([
    { code: '9000.HK' },
    { currency: 'CNY' },
    { volume: 0 },
    { timestamp: (at - 86400000) / 1000 },
    { timestamp: at / 1000 + 5 },
    { stale: true },
    { close: 104 },
  ])('拒绝错单、错日和异常价 %j', async (overrides) => {
    await expect(
      new PersonalQuotes().read(hk, keys, respond({ ...raw, ...overrides }), at, true),
    ).rejects.toMatchObject({ code: 'offline' })
  })
})
