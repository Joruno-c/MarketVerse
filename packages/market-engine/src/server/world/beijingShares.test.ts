import { describe, it, expect, vi } from 'vitest'
import { calendarListing } from '@marketverse/shared'
import { beijingTushare } from './asiaTushare'
import type { WorldOptions } from './types'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))

type Row = Record<string, unknown>
type Call = {
  api_name: 'stock_basic' | 'daily' | 'daily_basic'
  token: string
  params: Record<string, string>
  fields: string
}
const now = Date.parse('2026-12-14T14:00:00+08:00')
const day = '20261211'
const code = '920000'
const symbol = code + '.BJ'
const profile = {
  ts_code: symbol,
  symbol: code,
  name: '北方测试',
  industry: '机械',
  exchange: 'BSE',
  list_status: 'L',
  list_date: '20220110',
  market: '北交所',
  curr_type: 'CNY',
  delist_date: null,
}
const price = {
  ts_code: symbol,
  trade_date: day,
  close: 10,
  pre_close: 9,
  change: 1,
  pct_chg: 11.1111,
  vol: 12.35,
  amount: 12.2265,
  open: 9.8,
  high: 10.3,
  low: 9.5,
}
const basic = {
  ts_code: symbol,
  trade_date: day,
  close: 10,
  total_share: 12345.6789,
  total_mv: 123456.789,
}
function sample() {
  const calls: Call[] = []
  const rows: Record<Call['api_name'], Row[]> = {
    stock_basic: [{ ...profile }],
    daily: [{ ...price }],
    daily_basic: [{ ...basic }],
  }
  let status = 'ok'
  const request = vi.fn<typeof fetch>(async (url, init) => {
    const b: Call = JSON.parse(String(init?.body))
    calls.push(b)
    if (url !== 'https://api.tushare.pro/' || init?.method !== 'POST' || init.redirect !== 'error')
      throw Error('transport')
    const fields = b.fields.split(',').reverse()
    const items = rows[b.api_name].map((r) => fields.map((k) => r[k]))
    if (status === 'badlisting' && b.api_name === 'stock_basic') items.push(['malformed'])
    if (status === 'baddaily' && b.api_name === 'daily') items.push(['malformed'])
    if (b.api_name === 'daily_basic') {
      if (status === 'permission') return Response.json({ code: -2001, msg: 'untrusted message' })
      if (status === 'offline') throw Error('untrusted message')
      if (status === 'malformed') items.push(['malformed'])
      if (status === 'missing') fields.pop()
      if (status === 'duplicate') fields[1] = fields[0]
      if (status === 'abort') controller.abort()
    }
    return Response.json({ code: 0, data: { fields, items } })
  })
  const controller = new AbortController()
  const load = (options: Partial<WorldOptions> = {}) =>
    beijingTushare(
      {
        now,
        request,
        hk: 'fixture',
        tushareWorld: true,
        tushareBJShares: true,
        signal: controller.signal,
        ...options,
      },
      () => '工业',
    )
  return {
    calls,
    load,
    rows,
    status: (mode: string) => {
      status = mode
    },
  }
}
describe('北交所 Tushare 可选总股本', () => {
  it('必须单独启用，不改变原有两次请求，不传证券、用户名或持仓参数', async () => {
    const t = sample()
    await expect(t.load({ tushareWorld: false })).rejects.toThrow('unconfigured')
    await expect(t.load({ hk: ' ' })).rejects.toThrow('unconfigured')
    expect(t.calls).toHaveLength(0)
    const original = await t.load({ tushareBJShares: undefined })
    expect(t.calls).toHaveLength(2)
    expect(t.calls[0].fields).not.toContain('curr_type')
    expect(t.calls[1].fields).not.toContain('vol')
    const initial = original.items.get(code)!
    expect(initial.referenceShares).toBeUndefined()
    const result = await t.load()
    expect(t.calls.slice(2).map((c) => c.api_name)).toEqual(['stock_basic', 'daily', 'daily_basic'])
    expect(t.calls.slice(2).map((c) => c.params)).toEqual([
      { exchange: 'BSE', list_status: 'L' },
      { trade_date: day },
      { trade_date: day },
    ])
    expect(t.calls[4].fields).toBe('ts_code,trade_date,close,total_share,total_mv')
    const item = result.items.get(code)!
    expect(item).toEqual({
      ...initial,
      referenceShares: { source: 'Tushare', date: '2026-12-11', count: 123456789 },
    })
    expect(item.quote?.timestamp).toBe('2026-12-11T07:00:00.000Z')
    expect(item.quote?.marketCap).toBeUndefined()
    expect(item.quote?.volume).toBeUndefined()
    expect(calendarListing(item, 'public')).toBe(false)
    expect(result.shareNote).toContain('核实 1 项')
    expect(JSON.stringify([...result.items.values(), result.shareNote])).not.toContain('fixture')
    const other = sample()
    await other.load({ eastmoney: true })
    expect(other.calls.some((c) => c.api_name === 'daily_basic')).toBe(false)
  })
  it('北京时间 17 时才核对同一交易日的数据，不把上一日股本挂到当日行情上', async () => {
    const t = sample()
    for (const table of ['daily', 'daily_basic'] as const) t.rows[table][0].trade_date = '20261214'
    const at = Date.parse('2026-12-14T17:00:00+08:00')
    const waiting = await t.load({ now: at - 1 })
    expect(waiting.priced).toBe(1)
    expect(waiting.shareNote).toContain('17 时')
    expect(t.calls).toHaveLength(2)
    expect((await t.load({ now: at })).items.get(code)?.referenceShares?.date).toBe('2026-12-14')
    expect(t.calls.at(-1)?.params).toEqual({ trade_date: '20261214' })
    const unknown = sample()
    await unknown.load({ now: Date.parse('2100-01-01') })
    expect(unknown.calls).toHaveLength(1)
  })
  it('同日同请求通道及凭据复用，切换账号或交易日后重新核对全部表', async () => {
    const t = sample()
    const results = await Promise.all([t.load(), t.load(), t.load()])
    expect(results.map((r) => r.items.get(code)?.referenceShares?.count)).toEqual([
      123456789, 123456789, 123456789,
    ])
    expect(t.calls.filter((c) => c.api_name === 'daily_basic')).toHaveLength(1)
    t.rows.daily_basic[0].close = 9
    expect((await t.load({ hk: 'other' })).items.get(code)?.referenceShares).toBeUndefined()
    expect(t.calls.filter((c) => c.api_name === 'daily_basic')).toHaveLength(2)
    for (const table of ['daily', 'daily_basic'] as const) t.rows[table][0].trade_date = '20261214'
    t.rows.daily_basic[0].close = 10
    expect(
      (await t.load({ hk: 'other', now: now + 86400000 })).items.get(code)?.referenceShares?.date,
    ).toBe('2026-12-14')
    expect(t.calls.filter((c) => c.api_name === 'daily_basic')).toHaveLength(3)
  })
  it('拒绝任何身份矛盾、非正常上市或无可验证成交的股票，未核及时不扣每日指标调用', async () => {
    for (const field of [
      { market: '主板' },
      { curr_type: 'USD' },
      { exchange: 'SSE' },
      { list_date: '20261214' },
      { list_status: 'P' },
      { delist_date: '20261206' },
      { ts_code: '920000.SH' },
      { symbol: '920001' },
    ]) {
      const t = sample()
      Object.assign(t.rows.stock_basic[0], field)
      await t.load().catch(() => undefined)
      expect(t.calls.some((c) => c.api_name === 'daily_basic')).toBe(false)
    }
    for (const field of [
      { ts_code: '920000.SZ' },
      { trade_date: '20261210' },
      { amount: 1 },
      { vol: 0 },
      { vol: 5.555 },
      { low: 15 },
      { open: 20 },
      { high: 9 },
      { pre_close: 0 },
      { change: 1.05 },
      { pct_chg: 11.13 },
      { close: 0 },
      { close: 10.001 },
    ]) {
      const t = sample()
      Object.assign(t.rows.daily[0], field)
      await t.load()
      expect(t.calls).toHaveLength(2)
    }
    for (const mode of ['baddaily', 'badlisting']) {
      const t = sample()
      t.status(mode)
      expect((await t.load()).priced).toBe(1)
      expect(t.calls).toHaveLength(2)
    }
  })
  it('缺总股本、数量不能精确换算为整数股、金额偏差超过五角、同日不同价时不猜测', async () => {
    for (const diff of [
      { ts_code: '920000.SZ' },
      { ts_code: '920001.BJ' },
      { trade_date: '20261212' },
      { total_share: null },
      { total_share: 0 },
      { total_share: '12345.6789' },
      { total_share: 12345.67891 },
      { total_share: 1e13 },
      { total_mv: null },
      { total_mv: 123456.7891 },
      { total_mv: 123456.7889 },
      { close: 10.01, total_mv: 123580.2458 },
    ]) {
      const t = sample()
      Object.assign(t.rows.daily_basic[0], diff)
      const result = await t.load()
      expect(result.priced).toBe(1)
      expect(result.items.get(code)?.referenceShares).toBeUndefined()
    }
    for (const total_mv of [123580.2458, 123580.2457]) {
      const t = sample()
      Object.assign(t.rows.daily[0], { close: 10.01, change: 1.01, pct_chg: 11.2222 })
      Object.assign(t.rows.daily_basic[0], { close: 10.01, total_mv })
      expect((await t.load()).items.get(code)?.referenceShares?.count).toBe(
        total_mv === 123580.2458 ? 123456789 : undefined,
      )
    }
  })
  it('重复、截断与错误字段不污染原来的市场数据，不在错误中返回供应商原文', async () => {
    for (const table of ['stock_basic', 'daily', 'daily_basic'] as const) {
      const t = sample()
      t.rows[table].push({ ...t.rows[table][0], trade_date: '20261210', list_status: 'P' })
      expect((await t.load()).items.get(code)?.referenceShares).toBeUndefined()
      const limit = sample()
      limit.rows[table].push(...Array.from({ length: 5999 }, () => ({ ts_code: '000001.SZ' })))
      expect((await limit.load()).items.get(code)?.referenceShares).toBeUndefined()
      expect(limit.calls.length).toBe(table === 'daily_basic' ? 3 : 2)
    }
    for (const mode of ['permission', 'offline', 'missing', 'duplicate', 'malformed']) {
      const t = sample()
      t.status(mode)
      const result = await t.load()
      expect(result.priced).toBe(1)
      expect(result.shareNote).toContain('暂不可用')
      expect(result.shareNote).not.toContain('untrusted')
      await t.load()
      expect(t.calls.filter((c) => c.api_name === 'daily_basic')).toHaveLength(1)
      t.status('ok')
      expect(
        (await t.load({ now: now + 15 * 60000 })).items.get(code)?.referenceShares?.count,
      ).toBe(123456789)
    }
  })
  it('读指标时取消，不发布读到一半的记录', async () => {
    const t = sample()
    t.status('abort')
    await expect(t.load()).rejects.toMatchObject({ name: 'AbortError' })
  })
})
