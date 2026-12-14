import { describe, it, expect, vi } from 'vitest'
import type { WorldBook, WorldItem } from '@marketverse/shared'
import { cryptoProvider as provider } from './crypto'
import { cryptoSector } from './cryptoSectors'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))

const synced = '2026-12-13T15:00:00Z',
  now = Date.parse(synced)
const raw = (id: number) => ({
  id: String(id),
  symbol: 'AAA',
  name: 'Token ' + id,
  nameid: 'token-' + id,
  price_usd: '0.000012',
  percent_change_24h: '-5',
  volume_24h_usd: '42',
  market_cap_usd: '1000',
  sector_ids: ['ai-agents'],
})
const page = (
  data: unknown[],
  start = 0,
  next_start: number | null = null,
  total = data.length,
  synced_at = synced,
) => Response.json({ data, meta: { synced_at, start, next_start, total } })
const item = (id: number): WorldItem => ({
  id: 'COINLORE:crypto:C' + id + ':USD',
  ref: String(id),
  name: 'Token ' + id,
  symbol: 'AAA',
  market: 'CRYPTO',
  exchange: 'COINLORE',
  kind: 'crypto',
  currency: 'USD',
  category: '加密资产',
  sector: '智能计算',
})
describe('CoinLore v2 全球聚合', () => {
  it('同码项目按原编号保留供应量和目录时点，缺报价也不推算价格或市值', async () => {
    const asOf = new Date(now).toISOString()
    const next = new Date(now + 60_000).toISOString()
    const one = {
      ...raw(1),
      circulating_supply: '9007199254740993.0100',
      total_supply: '1.888e+18',
      max_supply: '123456789012345678901234567890123456',
      market_cap_usd: null,
    }
    const two = { ...raw(2), price_usd: null, csupply: '1e-24', tsupply: '0.00002100', msupply: 10 }
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page([one], 0, 1, 2))
      .mockResolvedValueOnce(page([two], 1, null, 2, next))
      .mockResolvedValueOnce(page([{ ...one, circulating_supply: '999' }], 0, null, 1, next))
    const book = await provider.book({ request, now })
    const [a, b] = book.items
    expect(request).toHaveBeenCalledTimes(2)
    expect(a.cryptoSupply).toEqual({
      asOf,
      circulating: '9007199254740993.01',
      total: '1888000000000000000',
      max: one.max_supply,
    })
    expect(b.cryptoSupply).toEqual({
      asOf: next,
      circulating: '0.' + '0'.repeat(23) + '1',
      total: '0.000021',
      max: '10',
    })
    expect(a.quote?.marketCap).toBeUndefined()
    expect(b.quote).toBeUndefined()
    expect(a.sector).toBe('智能计算')
    const tick = await provider.quotes!([a], { request, now: now + 60_000 })
    expect(tick[0].timestamp).toBe(next)
    expect(tick[0]).not.toHaveProperty('cryptoSupply')
    expect(a.cryptoSupply?.circulating).toBe('9007199254740993.01')
    expect(a.cryptoSupply?.asOf).toBe(asOf)
    expect(request).toHaveBeenCalledTimes(3)
  })
  it('零与缺项不代表数量或无上限，等值别名可核对，冲突及错误格式一概弃用', async () => {
    const asOf = new Date(now).toISOString()
    const bad: unknown[] = [
      -1,
      0.15,
      Number.MAX_SAFE_INTEGER + 1,
      true,
      [],
      {},
      '',
      'Infinity',
      '01',
      '2,000',
      '1e-25',
      '1e36',
      '1e004',
      '1e1e2',
      '1.2.3',
      '+5',
      '-5',
      ' 9',
      '1'.repeat(85),
      '<b>44</b>',
    ]
    const changes = [
      { circulating_supply: '0', total_supply: '123.400', max_supply: null, tsupply: '1.234e2' },
      { circulating_supply: null, csupply: 2, max_supply: '2' },
      { circulating_supply: '0', total_supply: '0', max_supply: 0 },
      { circulating_supply: '123', csupply: '124' },
      { total_supply: '123', tsupply: '124' },
      { max_supply: '123', msupply: '124' },
      { circulating_supply: '9007199254740993', total_supply: '9007199254740992' },
      { total_supply: '11.000000000000000000000001', max_supply: '11' },
      { circulating_supply: '11.91', max_supply: '11.909' },
      { total_supply: '991', max_supply: '99.999' },
      ...bad.map((value) => ({ total_supply: value, max_supply: '100' })),
    ]
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page(changes.map((x, i) => ({ ...raw(i + 1), ...x }))))
    const { items } = await provider.book({ request, now })
    expect(items[0].cryptoSupply).toEqual({ asOf, total: '123.4' })
    expect(items[1].cryptoSupply).toEqual({ asOf, circulating: '2', max: '2' })
    expect(items.slice(2).every((row) => row.cryptoSupply === undefined)).toBe(true)
    expect(items.every((row) => row.quote?.marketCap === 1000)).toBe(true)
  })
  it('重复的目录编号撤下供应量，不改已发布页或报价择新规则', async () => {
    const first = { ...raw(1), total_supply: '100' }
    const later = new Date(now + 30_000).toISOString()
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page([first], 0, 1, 2))
      .mockResolvedValueOnce(
        page(
          [{ ...first, name: 'Other coin', price_usd: '2.22', total_supply: '99' }],
          1,
          null,
          2,
          later,
        ),
      )
    const early: WorldBook[] = []
    const book = await provider.book({ request, now, publish: (value) => early.push(value) })
    expect(book.partial).toBe(true)
    expect(early[0].items[0].cryptoSupply?.total).toBe('100')
    expect(book.items[0].cryptoSupply).toBeUndefined()
    expect(book.items[0].quote?.price).toBe(2.22)
  })
  it('follows the cursor past 100 with distinct provider IDs for duplicate symbols, and publishes progress', async () => {
    const request = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input))
      expect(url.origin).toBe('https://api.coinlore.net')
      expect(url.pathname).toBe('/api/v2/screener/')
      expect(url.searchParams.get('limit')).toBe('100')
      return url.searchParams.get('start') === '0'
        ? page(
            Array.from({ length: 100 }, (_, i) => raw(i + 1)),
            0,
            100,
            101,
          )
        : page([raw(101)], 100, null, 101)
    })
    const early: WorldBook[] = []
    const book = await provider.book({ request, now, publish: (b) => early.push(b) })
    expect(early[0].items).toHaveLength(100)
    expect(early[0].partial).toBe(true)
    expect(book.items).toHaveLength(101)
    expect(book.partial).toBe(false)
    expect(new Set(book.items.map((q) => q.id)).size).toBe(101)
    expect(book.items[0].quote).toMatchObject({
      price: 0.000012,
      mode: 'delayed',
      turnover24h: 42,
      change: -5,
      marketCap: 1000,
    })
    expect(book.items[0].quote?.volume).toBeUndefined()
    expect(book.items[0].sector).toBe('智能计算')
    expect(book.items.at(-1)?.id).toBe(item(101).id)
  })
  it('marks live ranking churn, discards invalid IDs and does not invent activity', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page([raw(4)], 0, 1, 3))
      .mockResolvedValueOnce(
        page([raw(4), { ...raw(2), id: '../x' }, { ...raw(6), price_usd: '0' }], 1, null, 4),
      )
    const book = await provider.book({ request, now })
    expect(book.partial).toBe(true)
    expect(book.items.map((x) => x.ref)).toEqual(['4', '6'])
    expect(book.items[1].quote).toBeUndefined()
  })
  it('stops and resumes at a validated offset after a tab closes', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page([raw(1)], 0, 1, 2))
      .mockResolvedValueOnce(page([raw(2)], 1, null, 2))
    const c = new AbortController()
    await expect(
      provider.book({ request, now, signal: c.signal, publish: () => c.abort() }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(request).toHaveBeenCalledTimes(1)
    const book = await provider.book({ request, now: now + 61000 })
    expect(book.items).toHaveLength(2)
    expect(String(request.mock.calls[1][0])).toContain('start=1')
  })
  it('keeps completed pages on failure, expires recovery state, rejects cursor loops', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page([raw(1)], 0, 1, 2))
      .mockRejectedValueOnce(new Error('private'))
      .mockResolvedValueOnce(page([raw(3)]))
      .mockResolvedValueOnce(page([raw(1)], 0, 0, 3))
    const partial = await provider.book({ request, now })
    expect(partial.partial).toBe(true)
    expect(JSON.stringify(partial.notes)).not.toContain('private')
    const fresh = await provider.book({ request, now: now + 16 * 60_000 })
    expect(fresh.items.map((x) => x.ref)).toEqual(['3'])
    await expect(provider.book({ request, now })).rejects.toMatchObject({ code: 'offline' })
  })
  it('rejects stale and future sync times, untrusted prices and forged IDs', async () => {
    const request = vi.fn<typeof fetch>()
    for (const at of ['2026-12-11T00:00:00Z', '2026-12-14T00:00:00Z', 'bad']) {
      request.mockResolvedValueOnce(page([{ ...raw(1), total_supply: '120' }], 0, null, 1, at))
      const book = await provider.book({ request, now })
      expect(book.items[0].quote).toBeUndefined()
      expect(book.items[0].cryptoSupply).toBeUndefined()
    }
    request.mockResolvedValueOnce(
      page([
        { ...raw(1), price_usd: 'Infinity' },
        { ...raw(2), price_usd: '-3' },
      ]),
    )
    expect((await provider.book({ request, now })).items.every((x) => !x.quote)).toBe(true)
    expect(await provider.quotes!([{ ...item(1), ref: '99' }], { request, now })).toEqual([])
    expect(request).toHaveBeenCalledTimes(4)
  })
  it('refreshes in batches of 100, filtering symbol and ID mismatches', async () => {
    const request = vi.fn<typeof fetch>(async (input) => {
      const ids = new URL(String(input)).searchParams.get('id')!.split(',')
      if (ids.length === 100) return page(ids.map(Number).map(raw))
      return page([{ ...raw(101), symbol: 'DIFFERENT' }, raw(999)])
    })
    const batch = Array.from({ length: 102 }, (_, i) => item(i + 1))
    const rows = await provider.quotes!([...batch, item(2)], { request, now })
    expect(rows).toHaveLength(100)
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('retains only closed UTC days for the selected coin and sorts ascending', async () => {
    const close = (day: string) => ({ time: day + 'T00:00:00Z', close: '2.5' })
    const data = ['2026-12-13', '2026-12-12', '2026-12-11', '2025-10-01', '2026-02-30'].map(close)
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ meta: { coin_id: '90', interval: '1d' }, data }))
      .mockResolvedValueOnce(Response.json({ meta: { coin_id: '80', interval: '1d' }, data }))
    const h = await provider.history!(item(90), { request, now })
    expect(h.points.map((p) => new Date(p.time * 1000).toISOString().slice(0, 10))).toEqual([
      '2026-12-11',
      '2026-12-12',
    ])
    await expect(provider.history!(item(90), { request, now })).rejects.toMatchObject({
      code: 'offline',
    })
  })
  it('keeps independent grouping labels and source tags', () => {
    const btc = { ref: '90', symbol: 'BTC', name: 'Bitcoin', slug: 'bitcoin' }
    const other = { ref: '77', symbol: 'AAA', name: 'Other', slug: 'other' }
    expect(cryptoSector(btc, ['payments'])).toEqual({
      sector: '主流资产',
      industry: '项目归类 · payments',
    })
    expect(
      cryptoSector(other, ['exchange-based-tokens', 'exchange-based-tokens', '<invalid>']),
    ).toEqual({ sector: '交易平台', industry: 'exchange based tokens' })
    expect(cryptoSector(other, null).sector).toBe('其他加密资产')
  })
  it('requires the exact CoinLore identity and never guesses a peg by price, name or symbol', () => {
    const usdc = { ref: '33285', symbol: 'USDC', name: 'USD Coin', slug: 'usd-coin' }
    expect(cryptoSector(usdc, []).sector).toBe('稳定币')
    for (const change of [{ ref: '99' }, { symbol: 'usdc' }, { slug: 'usd-coin-copy' }]) {
      expect(cryptoSector({ ...usdc, ...change }, []).sector).toBe('其他加密资产')
    }
    expect(
      cryptoSector({ ref: '67711', symbol: 'USD1', slug: 'psyche', name: 'Psyche' }, []).sector,
    ).toBe('其他加密资产')
    expect(
      cryptoSector({ ref: '164809', symbol: 'BFUSD', slug: 'bfusd', name: 'BFUSD' }, []).sector,
    ).toBe('金融服务')
    expect(
      cryptoSector(
        { ref: '985888', symbol: 'WBTC', slug: 'wrapped-bitcoin', name: 'Wrapped Bitcoin' },
        [],
      ).sector,
    ).toBe('其他加密资产')
  })
  it('uses source tags before lexical hints and includes the deciding tag within the four displayed', () => {
    const asset = { ref: '77101', symbol: 'ZEN', name: 'Zen Finance', slug: 'zen-finance' }
    for (const [tag, sector] of [
      ['drugs-and-healthcare', '医疗健康'],
      ['education', '教育公益'],
      ['charity', '教育公益'],
      ['energy-and-utilities', '能源环保'],
      ['legal', '商业服务'],
      ['dao', '社区治理'],
      ['premine', '其他加密资产'],
      ['feeless', '其他加密资产'],
      ['unknown-tag', '其他加密资产'],
    ])
      expect(cryptoSector(asset, [tag]).sector).toBe(sector)
    const classified = cryptoSector(asset, ['governance', 'dao', 'premine', 'web3', 'layer-2'])
    expect(classified.sector).toBe('扩容网络')
    expect(classified.industry).toBe('layer 2 · governance · dao · premine')
  })
  it('only exposes whole words on matching names and slugs as explicitly tentative topics', () => {
    const asset = { ref: '77101', symbol: 'ZEN', name: 'Zen Finance', slug: 'zen-finance' }
    expect(cryptoSector(asset, [])).toEqual({ sector: '金融服务', industry: '名称主题 · finance' })
    expect(cryptoSector({ ...asset, name: 'Wrapped Zen', slug: 'wrapped-zen' }, [])).toEqual({
      sector: '封装与桥接',
      industry: '名称主题 · wrapped',
    })
    for (const bad of [
      { name: 'Other Finance' },
      { slug: 'zen-financial' },
      { name: 'Train', slug: 'train' },
      { name: 'Finance', slug: 'finance' },
      { name: 'Zen AI Gaming', slug: 'zen-ai-gaming' },
      { name: 'USD Stablecoin', slug: 'usd-stablecoin' },
      { name: 'New Network', slug: 'new-network' },
      { name: 'Booster.Finance', slug: 'booster-finance-copy' },
    ])
      expect(cryptoSector({ ...asset, ...bad }, []).sector).toBe('其他加密资产')
    for (const invalid of [null, undefined, 'finance', ['<bad>']])
      expect(cryptoSector(asset, invalid).sector).toBe('其他加密资产')
  })
  it('marks tentative classifications without moving quotes between identical tickers or changing IDs', async () => {
    const rows = [
      {
        ...raw(42227),
        symbol: 'PAXG',
        name: 'PAX Gold',
        nameid: 'pax-gold',
        sector_ids: [],
        price_usd: '3000',
      },
      {
        ...raw(44111),
        symbol: 'PAXG',
        name: 'PAX Gold',
        nameid: 'pax-gold',
        sector_ids: [],
        price_usd: '0.1',
      },
      {
        ...raw(44112),
        symbol: 'PAXG',
        name: 'Field DAO',
        nameid: 'field-dao',
        sector_ids: [],
        price_usd: '0.01',
      },
    ]
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(page(rows))
    const book = await provider.book({ request, now })
    expect(request).toHaveBeenCalledTimes(1)
    expect(book.items.map((x) => [x.ref, x.sector, x.quote?.price])).toEqual([
      ['42227', '链上资产', 3000],
      ['44111', '其他加密资产', 0.1],
      ['44112', '社区治理', 0.01],
    ])
    expect(book.notes.join('')).toContain('「名称主题」的 1 项')
  })
})

describe('CoinLore 美元日线', () => {
  const bar = (day: number, p: Record<string, unknown> = {}) => ({
    time: '2026-12-' + String(day).padStart(2, '0') + 'T00:00:00Z',
    open: '0.000000019',
    low: '0.000000011',
    high: '0.000000021',
    close: '0.000000017',
    volume: '33.7114',
    ...p,
  })
  function requestFor(data: unknown[], coin_id = '11') {
    return vi.fn<typeof fetch>(async () =>
      Response.json({ meta: { interval: '1d', coin_id }, data }),
    )
  }
  it('使用已结束的 UTC 日和项目编号，美元金额可报零，仅一次请求', async () => {
    const request = requestFor([bar(13), bar(12, { volume: '0' }), bar(11), bar(10)])
    const h = await provider.history!(item(11), { request, now })
    expect(request).toHaveBeenCalledTimes(1)
    expect(new URL(String(request.mock.calls[0][0])).searchParams.get('coin')).toBe('11')
    expect(h.bars).toHaveLength(3)
    expect(h.bars?.at(-1)).toMatchObject({
      time: Date.parse('2026-12-12') / 1000,
      volume: 0,
      open: 1.9e-8,
    })
    expect(h.bars?.map((b) => ({ time: b.time, value: b.close }))).toEqual(h.points)
  })
  it('断日或错误字段不跨越，已知收盘价保留在折线', async () => {
    for (const patch of [
      { open: 0 },
      { low: 0.7 },
      { high: 0.000000017 },
      { volume: -1 },
      { volume: null },
      { time: '2026-12-10xT00:00:00Z' },
    ]) {
      const request = requestFor([bar(12), bar(11), bar(10, patch), bar(9)])
      const h = await provider.history!(item(11), { request, now })
      expect(h.bars).toHaveLength(2)
      expect(h.points).toHaveLength('time' in patch ? 3 : 4)
    }
    const past = await provider.history!(item(11), { request: requestFor([bar(3), bar(2)]), now })
    expect(past.bars).toBeUndefined()
    expect(past.points).toHaveLength(2)
  })
  it('拒绝错币、重复日和未来数据，不能拼成两日时不画', async () => {
    for (const request of [
      requestFor([bar(12), bar(11)], '12'),
      requestFor([bar(12), bar(11), bar(11, { close: null })]),
      requestFor([bar(15), bar(13), bar(12)]),
    ])
      await expect(provider.history!(item(11), { request, now })).rejects.toThrow()
  })
})
