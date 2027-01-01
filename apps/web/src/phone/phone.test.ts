import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stockQueryCode, referenceSymbols, referenceCode } from '@marketverse/market-engine/public'
import { quoteFor } from '@marketverse/market-engine'
import { classified, type StockSnapshot } from '@marketverse/shared'
import {
  cachedHistory,
  historyPath,
  cachedBars,
  loadHistory,
  rememberStockDays,
  stockChartSeries,
  stockHistoryStatus,
} from '../ChartData'
import { marketBrief } from '../dottieMarket'
import { aggregate, dailySamples, sessionSamples } from '../proChartData'
import { PhoneQuotes } from './gateway'
import { adjacentClose } from './comparison'
import { fixedRoute, StockBudget } from './requests'
import { mobileRoutes, phoneListings, phonePairs } from './listings'

const at = Date.parse('2026-12-18T21:30:00Z')
const apple = 'NASDAQ:stock:AAPL:USD'
const tencent = 'HKEX:stock:0700.HK:HKD'
const cn = 'SSE:stock:600519.SH:CNY'
function stock(m: string, id: string) {
  return '/api/world/' + m + '/stock?mode=public&ids=' + encodeURIComponent(id)
}
const packet = {
  ok: true,
  endpoint: 'quote',
  data: ['18', '17', '16', '15'].map((dt, i) => ({
    date: '2026-12-' + dt,
    open: 105,
    high: 113,
    low: 95,
    last: 108.62 - i * 0.5,
    volume: 120,
    amount: 1260000,
  })),
}
function mockStorage() {
  const db = new Map<string, string>()
  return {
    getItem: (key: string) => db.get(key) ?? null,
    setItem: (key: string, value: string) => db.set(key, value),
    db,
  }
}

describe('手机公开行情', () => {
  const http = vi.fn<typeof fetch>()
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at)
    http.mockReset().mockImplementation(async () => Response.json(packet))
    vi.stubGlobal('fetch', http)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('只读挂牌保留股类、共用限流，每条报价只在图鉴内显示', async () => {
    const client = new PhoneQuotes(mockStorage())
    const signal = new AbortController().signal
    const ref = (id: string) => stock('US', id).replace('/stock?', '/reference?')
    const id = 'NYSE:security:PBR.A:USD'
    const path = ref(id)
    for (const bad of [
      ref('NYSE:security:PBR:USD'),
      ref('NYSE:security:TSM:HKD'),
      ref('NYSE:security:PBR-A:USD'),
      ref('NYSE:stock:PBR.A:USD'),
      ref('NASDAQ:security:TSM:USD'),
      ref(id + ',' + apple),
      stock('US', id),
      path.replace('public', 'sample'),
      path.replace('/US/', '/HK/'),
      path.replace('/reference?', '/history?'),
    ])
      expect((await client.read(bad, signal)).status, bad).toBe(404)
    expect(http).not.toHaveBeenCalled()
    http.mockImplementationOnce(async () =>
      Response.json({ ...packet, symbol: 'usPBR.A', currency: 'USD' }),
    )
    const results = await Promise.all([client.read(path, signal), client.read(path, signal)])
    for (const response of results)
      expect(await response.json()).toMatchObject({
        day: '2026-12-18',
        quote: { id, mode: 'delayed', price: 108.62 },
      })
    expect(http).toHaveBeenCalledTimes(1)
    expect(http.mock.calls[0][0]).toBe('/__feed/stock/usPBR.A')
    expect((await client.read(path, signal)).status).toBe(200)
    expect(client.board('US', 0, at).priced).toBe(0)
    expect(http).toHaveBeenCalledTimes(1)
    http.mockImplementationOnce(async () => Response.json({ ...packet, symbol: 'usTSM' }))
    expect((await client.read(ref('NYSE:security:EQNR:USD'), signal)).status).toBe(503)
    expect((await client.read(stock('US', apple), signal)).status).toBe(429)
    vi.setSystemTime(at + 61000)
    http.mockImplementationOnce(async () => Response.json({ ...packet, symbol: 'usPBR' }))
    expect((await client.read(path, signal)).status).toBe(503)
    expect(http).toHaveBeenCalledTimes(3)
  })
  it('图鉴的十条美元参考价严格解析为对应只读 ID', async () => {
    expect(referenceSymbols).toHaveLength(10)
    for (const symbol of referenceSymbols) {
      const id = 'NYSE:security:' + symbol + ':USD'
      const code = referenceCode(id)
      expect(code).toBe('us' + symbol)
      http.mockImplementationOnce(async () => Response.json({ ...packet, symbol: code }))
      const response = await new PhoneQuotes(mockStorage()).read(
        stock('US', id).replace('/stock?', '/reference?'),
        new AbortController().signal,
      )
      expect(await response.json()).toMatchObject({
        quote: { id, source: 'AShareAPI · 交易日日线（仅日期）' },
      })
    }
  })
  it('美股开市前的重复日期不覆盖最近收盘，开市后缓存自动失效', async () => {
    const now = Date.parse('2026-12-21T14:29:00Z')
    vi.setSystemTime(now)
    const client = new PhoneQuotes(mockStorage())
    const signal = new AbortController().signal
    const fresh = { ...packet.data[0], date: '2026-12-21' }
    http.mockImplementationOnce(async () =>
      Response.json({ ...packet, data: [fresh, ...packet.data] }),
    )
    const snap = await client.stock('US', apple, signal)
    expect(snap.day).toBe('2026-12-18')
    expect(snap.ignoredUnopened).toBe(true)
    expect(snap.history.priceBars).toHaveLength(4)
    expect(snap.history.points.at(-1)?.time).toBe(Date.parse(snap.day) / 1000)
    expect(client.board('US', -1, now).priced).toBe(1)
    vi.setSystemTime(now + 61000)
    expect(client.board('US', -1, now + 61000).priced).toBe(0)
    http.mockImplementationOnce(async () =>
      Response.json({ ...packet, data: [{ ...fresh, last: 110 }, ...packet.data] }),
    )
    const next = await client.stock('US', apple, signal)
    expect(next.ignoredUnopened).toBeUndefined()
    expect(next.day).toBe('2026-12-21')
    expect(next.quote.source).toContain('盘中')
    expect(next.history.points).toEqual(snap.history.points)
    expect(http).toHaveBeenCalledTimes(2)
  })

  it('合查按代码分组，图表和重叠查询复用已发包，单股读不到邻居报价', async () => {
    const db = mockStorage()
    const client = new PhoneQuotes(db)
    const second = 'NASDAQ:stock:MSFT:USD',
      third = 'NASDAQ:stock:NVDA:USD'
    const signal = new AbortController().signal
    const path = (...ids: string[]) =>
      '/api/world/US/stocks?mode=public&ids=' + encodeURIComponent(ids.join(','))
    http.mockImplementation(async (url) => {
      const data = String(url).includes('/stocks/')
        ? packet.data.flatMap((line) => [
            { ...line, symbol: 'usMSFT', last: 111 },
            { ...line, symbol: 'usAAPL' },
          ])
        : packet.data
      return Response.json({ ...packet, data })
    })
    const a = client.read(path(apple, second), signal)
    const b = client.stock('US', second, signal)
    const d = client.read(path(third, apple), signal)
    const first = await (await a).json()
    expect(first.results.map((x: StockSnapshot) => [x.quote.id, x.quote.price])).toEqual([
      [apple, 108.62],
      [second, 111],
    ])
    expect((await b).quote).toMatchObject({ id: second, price: 111 })
    const last = await (await d).json()
    expect(last.results.map((x: StockSnapshot) => x.quote.id)).toEqual([third, apple])
    expect(http.mock.calls.map((v) => v[0])).toEqual([
      '/__feed/stocks/usAAPL/usMSFT',
      '/__feed/stock/usNVDA',
    ])
    expect(client.board('US', 0, at).priced).toBe(3)
    expect((await client.read(path(second, third), signal)).ok).toBe(true)
    expect(JSON.parse(db.getItem('marketverse.public.quota.1')!)).toEqual({
      times: [at, at],
      rows: [8, 4],
      until: 0,
    })
    expect(http).toHaveBeenCalledTimes(2)
    expect((await client.read(stock('HK', tencent), signal)).status).toBe(429)
  })
  it('合查拒绝匿名路径、空项、重复项、不同市场、未知证券与单值，关闭窗口不能删掉仍在读取的同一证券', async () => {
    const client = new PhoneQuotes(mockStorage())
    const second = 'NASDAQ:stock:MSFT:USD'
    const signal = new AbortController().signal
    const path = (...ids: string[]) =>
      '/api/world/US/stocks?mode=public&ids=' + encodeURIComponent(ids.join(','))
    for (const invalid of [
      path(apple),
      path(apple, apple),
      path(apple, tencent),
      path(apple, cn),
      path(apple, 'usMSFT'),
      path(apple, '', second),
      path(apple, second, 'x', 'y', 'z', 'w'),
      path(apple, second) + '&token=no',
      path(apple, second).replace('%2C', ','),
    ])
      expect((await client.read(invalid, signal)).status).toBe(404)
    expect(http).not.toHaveBeenCalled()
    http.mockResolvedValueOnce(
      Response.json({
        ...packet,
        data: [
          { ...packet.data[0], symbol: 'usMSFT', open: '51' },
          { ...packet.data[0], symbol: 'usAAPL' },
        ],
      }),
    )
    const controller = new AbortController()
    const both = client.read(path(apple, second), controller.signal)
    const one = client.stock('US', apple, signal)
    const skipped = client.stock('US', second, signal)
    controller.abort()
    await expect(both).rejects.toMatchObject({ name: 'AbortError' })
    await expect(skipped).rejects.toMatchObject({ code: 'offline' })
    expect((await one).quote.id).toBe(apple)
    expect(client.board('US', 0, at).priced).toBe(1)
    expect(http).toHaveBeenCalledTimes(1)
  })
  it('合查拒绝跨收盘的整批价格，保留每项缺价原因，不额外重试', async () => {
    const client = new PhoneQuotes()
    const second = 'NASDAQ:stock:MSFT:USD'
    const path =
      '/api/world/US/stocks?mode=public&ids=' + encodeURIComponent([apple, second].join(','))
    const signal = new AbortController().signal
    const make = () =>
      Response.json({
        ...packet,
        data: [
          { ...packet.data[0], symbol: 'usMSFT', open: '51' },
          { ...packet.data[0], symbol: 'usAAPL' },
        ],
      })
    vi.setSystemTime(Date.parse('2026-12-18T20:59:59Z'))
    http
      .mockImplementationOnce(async () => {
        vi.setSystemTime(at)
        return make()
      })
      .mockResolvedValueOnce(make())
    expect((await client.read(path, signal)).status).toBe(503)
    expect(client.board('US', 0, at).priced).toBe(0)
    const res = await client.read(path, signal)
    expect(await res.json()).toMatchObject({
      results: [{ quote: { id: apple } }],
      gaps: [{ id: second, reason: 'range' }],
    })
    expect(http).toHaveBeenCalledTimes(2)
  })

  it('离线查目录，三个市场各至少 500 只，公开请求标识一一对应且不含模拟估值', async () => {
    const client = new PhoneQuotes()
    const routes = mobileRoutes()
    expect(phonePairs.size).toBe(48)
    expect(new Set(routes).size).toBe(routes.length)
    const regular = new Set(Array.from(phoneListings.values(), stockQueryCode))
    const extra = referenceSymbols.filter((symbol) => !regular.has('us' + symbol))
    expect(routes.length).toBe(phoneListings.size + phonePairs.size + 5 + extra.length)
    expect(routes.filter((r) => r.startsWith('catalog/'))).toEqual([
      'catalog/CN',
      'catalog/HK',
      'catalog/US',
    ])
    for (const symbol of referenceSymbols) {
      expect(routes).toContain('stock/us' + symbol)
      expect(phoneListings.has('NYSE:security:' + symbol + ':USD')).toBe(false)
    }
    for (const market of ['US', 'HK', 'CN'] as const) {
      const board = client.board(market, 0, at)
      expect(board.count).toBeGreaterThanOrEqual(500)
      expect(board.count).toBe(board.items.length)
      const expected = Array.from(phoneListings.values()).filter((i) => i.market === market)
      expect(board.items.map((i) => i.id)).toEqual(expected.map((i) => i.id))
      expect(board.classified).toBe(expected.filter(classified).length)
      expect(board.partial).toBe(true)
      expect(board.priced).toBe(0)
      expect(
        board.items.every(
          (q) =>
            !q.quote &&
            q.market === market &&
            q.kind === 'stock' &&
            !('price' in q) &&
            !('marketCap' in q),
        ),
      ).toBe(true)
      expect(client.board(market, board.cursor, at).items).toEqual([])
    }
    for (const item of phoneListings.values())
      expect(routes.includes('stock/' + stockQueryCode(item))).toBe(true)
    expect(http).not.toHaveBeenCalled()
  })

  it.each([
    ['US', apple, 'usAAPL'],
    ['HK', tencent, 'hk00700'],
    ['CN', cn, 'sh600519'],
  ])('查价只发送 %s 代码，本机复用日线，过期撤回', async (m, id, code) => {
    const market = m as 'US' | 'CN' | 'HK',
      client = new PhoneQuotes(),
      signal = new AbortController().signal
    const result = await client.read(stock(m, id), signal)
    expect(result.ok).toBe(true)
    const verified: StockSnapshot = await result.json()
    expect(verified.quote).toMatchObject({
      id,
      mode: 'delayed',
      price: 108.62,
      timestamp: '2026-12-18T00:00:00.000Z',
    })
    expect(http.mock.calls[0][0]).toBe('/__feed/stock/' + code)
    expect(http.mock.calls[0][1]).toMatchObject({
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      method: 'GET',
    })
    expect(http.mock.calls[0][1]?.body).toBeUndefined()
    const next = client.board(market, 0, at)
    expect(next.priced).toBe(1)
    expect(next.items.find((q) => q.id === id)?.quote).toEqual(verified.quote)
    expect((await client.read(stock(m, id), signal)).ok).toBe(true)
    const history = await client.read(stock(m, id).replace('/stock?', '/history?'), signal)
    expect(await history.json()).toEqual(verified.history)
    expect(http).toHaveBeenCalledTimes(1)
    const gone = client.board(market, next.cursor, at + 900000)
    expect(gone.reset).toBe(true)
    expect(gone.priced).toBe(0)
  })

  it('刷新未变的目录不重扫全市场。跨市场各自计价、到期，各会话的报价和结果行独立', async () => {
    const client = new PhoneQuotes()
    const signal = new AbortController().signal
    await client.stock('US', apple, signal)
    vi.setSystemTime(at + 30000)
    await client.stock('HK', tencent, signal)
    const first = client.board('US', 0, at + 30000)
    const other = client.board('HK', 0, at + 30000)
    expect(first.items.filter((q) => q.quote).map((q) => q.id)).toEqual([apple])
    expect(other.items.filter((q) => q.quote).map((q) => q.id)).toEqual([tencent])
    const copies = new PhoneQuotes().board('US', 0, at + 30000)
    expect(copies.priced).toBe(0)
    expect(copies.items[0]).not.toBe(first.items[0])
    const scan = vi.spyOn(phoneListings, 'values')
    try {
      for (const prev of [first, other]) {
        const m = prev === first ? 'US' : 'HK'
        expect(client.board(m, prev.cursor, at + 899999)).toMatchObject({
          count: prev.count,
          classified: prev.classified,
          priced: 1,
          reset: false,
          cursor: prev.cursor,
          items: [],
        })
      }
      expect(client.board('CN', 1, at + 899999)).toMatchObject({
        priced: 0,
        reset: false,
        items: [],
      })
      expect(client.board('US', first.cursor, at + 900000)).toMatchObject({
        reset: true,
        priced: 0,
      })
      expect(client.board('HK', other.cursor, at + 900000)).toMatchObject({
        reset: false,
        priced: 1,
      })
      expect(client.board('HK', other.cursor, at + 930000)).toMatchObject({
        reset: true,
        priced: 0,
      })
      expect(scan).not.toHaveBeenCalled()
    } finally {
      scan.mockRestore()
    }
    expect(http).toHaveBeenCalledTimes(2)
  })

  it('未收盘不进入 K 线，收盘后立即从目录撤下旧的盘中参考', async () => {
    const client = new PhoneQuotes(),
      time = Date.parse('2026-12-18T06:59Z')
    vi.setSystemTime(time)
    const data = await client.stock('CN', cn, new AbortController().signal)
    expect(data.quote.source).toContain('盘中')
    expect(data.history.bars?.length).toBe(3)
    const first = client.board('CN', 0, time)
    expect(first.priced).toBe(1)
    const closed = client.board('CN', first.cursor, time + 61000)
    expect(closed.reset).toBe(true)
    expect(closed.priced).toBe(0)
  })

  it('查询频率和限流跨市场、跨重开生效，仅保存请求时间、条数与退避', async () => {
    const db = mockStorage()
    const first = new PhoneQuotes(db)
    const signal = new AbortController().signal
    await first.read(stock('US', apple), signal)
    await first.read(stock('HK', tencent), signal)
    expect((await new PhoneQuotes(db).read(stock('CN', cn), signal)).status).toBe(429)
    expect(http).toHaveBeenCalledTimes(2)
    vi.setSystemTime(at + 60100)
    http.mockResolvedValueOnce(
      Response.json({}, { status: 429, headers: { 'Retry-After': '180' } }),
    )
    expect((await new PhoneQuotes(db).read(stock('CN', cn), signal)).status).toBe(429)
    vi.setSystemTime(at + 240099)
    expect((await new PhoneQuotes(db).read(stock('HK', tencent), signal)).status).toBe(429)
    expect(http).toHaveBeenCalledTimes(3)
    vi.setSystemTime(at + 240100)
    expect((await new PhoneQuotes(db).read(stock('CN', cn), signal)).ok).toBe(true)
    expect(db.db.size).toBe(1)
    expect(JSON.stringify([...db.db])).not.toMatch(/AAPL|0700|600519|108\.62|asset|symbol|price/)
  })

  it('两处同时查同一挂牌只占一次额度，一处退出仍允许另一处查看，目录只更新一次', async () => {
    const db = mockStorage()
    const client = new PhoneQuotes(db)
    const first = new AbortController(),
      second = new AbortController()
    const a = client.read(stock('HK', tencent), first.signal)
    const b = client.read(stock('HK', tencent), second.signal)
    await Promise.resolve()
    expect(http).toHaveBeenCalledTimes(1)
    first.abort()
    await expect(a).rejects.toMatchObject({ name: 'AbortError' })
    expect(http.mock.calls[0][1]?.signal?.aborted).toBe(false)
    expect((await b).ok).toBe(true)
    expect(client.board('HK', 0, at)).toMatchObject({ priced: 1, cursor: 2 })
    expect((await client.read(stock('US', apple), second.signal)).ok).toBe(true)
    expect((await client.read(stock('CN', cn), second.signal)).status).toBe(429)
    expect(http).toHaveBeenCalledTimes(2)
  })

  it('同一事件内取消不发请求，全员退出中止已发请求，旧响应不能删掉后来的请求或回填报价', async () => {
    const client = new PhoneQuotes(mockStorage()),
      path = stock('US', apple)
    const ctrl = new AbortController()
    const pre = client.read(path, ctrl.signal)
    ctrl.abort()
    await expect(pre).rejects.toMatchObject({ name: 'AbortError' })
    expect(http).not.toHaveBeenCalled()
    function pending() {
      let resolve!: (r: Response) => void
      const promise = new Promise<Response>((done) => {
        resolve = done
      })
      return { resolve, promise }
    }
    const late = pending(),
      fresh = pending()
    http.mockImplementationOnce(() => late.promise).mockImplementationOnce(() => fresh.promise)
    const one = new AbortController(),
      two = new AbortController(),
      last = new AbortController()
    const a = client.read(path, one.signal)
    const b = client.read(path, two.signal)
    await Promise.resolve()
    expect(http).toHaveBeenCalledTimes(1)
    one.abort()
    two.abort()
    expect(http.mock.calls[0][1]?.signal?.aborted).toBe(true)
    const c = client.read(path, last.signal)
    await expect(a).rejects.toMatchObject({ name: 'AbortError' })
    await expect(b).rejects.toMatchObject({ name: 'AbortError' })
    late.resolve(Response.json(packet))
    await new Promise<void>((done) => setTimeout(done, 0))
    expect(client.board('US', 0, at).priced).toBe(0)
    const d = client.read(path, last.signal)
    fresh.resolve(Response.json({ ...packet, data: packet.data.map((r) => ({ ...r, last: 111 })) }))
    for (const res of await Promise.all([c, d])) expect((await res.json()).quote.price).toBe(111)
    expect(client.board('US', 0, at)).toMatchObject({ priced: 1, cursor: 2 })
    expect(http).toHaveBeenCalledTimes(2)
  })

  it('并发查价共用来源等待时限，失败后到期可重查', async () => {
    const client = new PhoneQuotes(mockStorage())
    const signal = new AbortController().signal
    const ask = () => client.read(stock('CN', cn), signal)
    http.mockResolvedValueOnce(
      Response.json({}, { status: 429, headers: { 'Retry-After': '128' } }),
    )
    const failed = await Promise.all([ask(), ask(), ask()])
    expect(failed.map((r) => r.status)).toEqual([429, 429, 429])
    expect(http).toHaveBeenCalledTimes(1)
    vi.setSystemTime(at + 127999)
    expect((await ask()).status).toBe(429)
    vi.setSystemTime(at + 128000)
    expect((await ask()).ok).toBe(true)
    expect(http).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['US', apple, '2026-12-18T21:00:00Z'],
    ['HK', tencent, '2026-12-18T08:10:00Z'],
    ['CN', cn, '2026-12-18T07:00:00Z'],
    ['CN', cn, '2026-12-18T01:30:00Z'],
  ])('%s 的请求跨开盘或收盘边界 %s %s 时丢弃旧口径，重新取价才能写入', async (m, id, iso) => {
    const boundary = Date.parse(iso),
      market = m as 'US' | 'CN' | 'HK'
    vi.setSystemTime(boundary - 100)
    const client = new PhoneQuotes(mockStorage()),
      signal = new AbortController().signal
    http.mockImplementationOnce(async () => {
      vi.setSystemTime(boundary)
      return Response.json(packet)
    })
    expect((await client.read(stock(m, id), signal)).status).toBe(503)
    expect(client.board(market, 0, boundary)).toMatchObject({ priced: 0, cursor: 1 })
    const current = await client.read(stock(m, id), signal)
    expect(current.ok).toBe(true)
    expect((await current.json()).quote.source).toContain(
      iso.includes('T01:30') ? '盘中' : '交易日',
    )
    expect(http).toHaveBeenCalledTimes(2)
  })

  it('多次读取同一外汇源共享一次请求，取消与错误独立处理', async () => {
    const client = new PhoneQuotes(mockStorage()),
      ctrl = new AbortController()
    const path = '/api/markets/FX'
    http.mockResolvedValueOnce(new Response('', { status: 429, headers: { 'Retry-After': '45' } }))
    const [a, b] = await Promise.all([
      client.read(path, ctrl.signal),
      client.read(path, ctrl.signal),
    ])
    expect([a.status, b.status]).toEqual([429, 429])
    expect(http).toHaveBeenCalledTimes(1)
  })

  it('脚本单日额度与源端退避中较晚的一项生效', () => {
    const db = mockStorage()
    db.setItem(
      'marketverse.public.quota.1',
      JSON.stringify({
        times: Array.from({ length: 2000 }, (_, i) => at - 85_000_000 + i * 32000),
        until: 0,
      }),
    )
    const quota = new StockBudget(db)
    expect(() => quota.reserve(at, 1)).toThrow('throttled')
    quota.pause(at, 2000000)
    expect(() => quota.reserve(at + 1900000, 1)).toThrow('throttled')
    // 2,000,000 ms clears the source backoff but fewer than 30 rows have expired.
    expect(() => quota.reserve(at + 2000000, 1)).toThrow('throttled')
    quota.reserve(at + 2_328_000, 1)
  })

  it('错误证券、混币种、过期日线、取消查价均不进入目录', async () => {
    for (const raw of [
      { ...packet, symbol: 'usNVDA' },
      { ...packet, currency: 'EUR' },
      { ...packet, data: packet.data.slice(1) },
    ]) {
      const client = new PhoneQuotes()
      http.mockResolvedValueOnce(Response.json(raw))
      expect((await client.read(stock('US', apple), new AbortController().signal)).ok).toBe(false)
      expect(client.board('US', 0, at).priced).toBe(0)
    }
    const ctrl = new AbortController(),
      client = new PhoneQuotes()
    http.mockImplementationOnce(async () => {
      ctrl.abort()
      return Response.json(packet)
    })
    await expect(client.read(stock('US', apple), ctrl.signal)).rejects.toThrow()
    expect(client.board('US', 0, at).priced).toBe(0)
  })

  it('只允许固定行情查询，没有任意网络地址、个人额度或组合接口', async () => {
    const client = new PhoneQuotes()
    for (const path of [
      stock('US', tencent),
      stock('HK', apple),
      stock('US', apple + ',other'),
      stock('US', apple) + '&extra=x',
      stock('US', apple).replace('mode=public', 'mode=file'),
      '/api/world/US/personal?mode=public&ids=' + encodeURIComponent(apple),
      '/api/markets/US',
      '/api/dottie/ask',
      '/api/portfolio',
      'https://example.org/anything',
      '/api/history/CRYPTO/BTC/1Y',
    ]) {
      expect((await client.read(path, new AbortController().signal)).ok, path).toBe(false)
    }
    expect(http).not.toHaveBeenCalled()
    const safe =
      'https://api.kraken.com/0/public/OHLC?pair=BTCUSD&interval=5&since=' +
      Math.floor(at / 1000 - 3600)
    expect(fixedRoute(safe, at)).toMatch(/^ohlc\/BTC\/5\/\d{10}$/)
    for (const bad of [
      safe.replace('BTC', 'UNKNOWN'),
      safe.replace('BTCUSD', 'BTC%2FUSD'),
      safe + '&key=x',
      safe.replace('https:', 'http:'),
      safe.replace('api.kraken.com', 'other.invalid'),
      safe.replace('=5&', '=8&'),
    ])
      expect(() => fixedRoute(bad, at)).toThrow()
  })

  it.each([tencent, apple])('按价画日 K，成交量未证实时周月线和 Dottie 都不猜测 %s', async (id) => {
    const client = new PhoneQuotes(mockStorage())
    const item = phoneListings.get(id)!
    const value = await client.stock(id === apple ? 'US' : 'HK', id, new AbortController().signal)
    rememberStockDays(item, value)
    const q = { ...quoteFor({ ...item, quote: value.quote }), worldQuote: true as const }
    const path = historyPath(q, '1Y')
    const raw = cachedHistory(path)!
    const bars = cachedBars(path, raw)!
    expect(bars).toHaveLength(4)
    expect(bars.every((b) => !('volume' in b))).toBe(true)
    expect(sessionSamples(q, [])).toEqual([])
    const samples = dailySamples(raw, bars, false)
    for (const period of ['week', 'month'] as const) {
      const joined = aggregate(samples, period)
      expect(joined).toHaveLength(1)
      expect(joined[0].bar).toMatchObject({ open: 105, high: 113, low: 95, close: 108.62 })
      expect(joined[0].volume).toBeUndefined()
    }
    const view = marketBrief(q, { real: true, frozen: false, observations: [] })
    expect(view.points).toBe(4)
    const facts = view.facts.join(' ')
    expect(facts).toContain('108.62')
    expect(facts).toContain('无法比较放量或缩量')
    expect(facts).not.toMatch(
      /量 (?:0|120|12000)\b|成交量(?:增加|减少|持平)|无效值|undefined|NaN|仅有收盘/,
    )
    const injected = {
      ...value,
      history: { ...value.history, bars: bars.map((b) => ({ ...b, volume: 25 })) },
    }
    expect(stockChartSeries(item, injected)?.bars).toEqual(bars)
    for (const patch of [
      { volume: 0 },
      { volume: null },
      { open: 210 },
      { time: 1 },
      { close: 77 },
      { low: -1 },
      { high: Infinity },
    ]) {
      const altered = {
        ...value.history,
        priceBars: bars.map((b, i) => (i === 1 ? { ...b, ...patch } : b)),
      }
      expect(stockChartSeries(item, { ...value, history: altered })?.bars).toBeUndefined()
    }
    rememberStockDays(item, { ...value, history: { ...value.history, priceBars: undefined } })
    expect(cachedBars(path, raw)).toBeUndefined()
    expect(cachedBars(path, cachedHistory(path)!)).toBeUndefined()
    expect(http).toHaveBeenCalledTimes(1)
  })

  it('前收无效，盘中保留更早的连续日 K 和截止日期，收盘后不跨缺口报涨跌', async () => {
    const item = phoneListings.get(apple)!
    const data = packet.data.map((d, i) => (i === 1 ? { ...d, high: 101 } : d))
    http.mockImplementation(async () => Response.json({ ...packet, data }))
    const query = async (now: number) => {
      vi.setSystemTime(now)
      const value = await new PhoneQuotes(mockStorage()).stock(
        'US',
        apple,
        new AbortController().signal,
      )
      rememberStockDays(item, value)
      const q = { ...quoteFor({ ...item, quote: value.quote }), worldQuote: true as const }
      const raw = cachedHistory(historyPath(q, '1Y'))!
      return { q, raw, brief: marketBrief(q, { real: true, frozen: false, observations: [] }) }
    }
    const partial = await query(Date.parse('2026-12-18T16:00Z'))
    expect(partial.raw).toHaveLength(2)
    expect(partial.brief.points).toBe(2)
    expect(partial.brief.last).toContain('2026-12-16')
    expect(partial.brief.gap).toContain('2026-12-17 收盘未核实，图表截至 2026-12-16')
    expect(partial.brief.facts.filter((f) => f.startsWith('日线数据有缺口'))).toEqual([
      partial.brief.gap,
    ])
    expect(partial.brief.facts.join(' ')).toContain('收盘价上涨')
    expect(adjacentClose(partial.q, partial.raw)).toBeUndefined()
    const closed = await query(at)
    expect(closed.raw).toHaveLength(3)
    expect(adjacentClose(closed.q, closed.raw)).toBeUndefined()
    expect(closed.brief.points).toBe(0)
    expect(closed.brief.facts.join(' ')).toContain('末两点不能用于相邻交易日比较')
    expect(closed.brief.facts.join(' ')).not.toMatch(/收盘价上涨|较上期收盘/)
  })
  it('圣诞休市和周末视为闭市，港股半日市计入，时间按行情日期而非机器今天核对', () => {
    const rows = (...days: string[]) =>
      days.map((d) => ({ time: Date.parse('2026-12-' + d) / 1000 }))
    const partial = {
      source: 'AShareAPI · 盘中日线（仅日期）',
      timestamp: '2026-12-28T00:00:00.000Z',
    }
    for (const m of ['US', 'HK'] as const) {
      expect(stockHistoryStatus(m, partial, rows('23', '24'))).toBeUndefined()
      expect(stockHistoryStatus(m, partial, rows('22', '23'))?.note).toContain(
        '2026-12-24 收盘未核实',
      )
    }
    expect(stockHistoryStatus('CN', partial, rows('23', '24'))?.note).toContain(
      '2026-12-25 收盘未核实',
    )
    expect(stockHistoryStatus('CRYPTO', partial, rows('22', '23'))).toBeUndefined()
    expect(
      stockHistoryStatus('US', { ...partial, source: 'Finnhub' }, rows('22', '23')),
    ).toBeUndefined()
  })
  it('同一组收盘点可以有四根日 K 和两根量柱，周月缺一日就不报总量', async () => {
    const client = new PhoneQuotes(mockStorage())
    http.mockResolvedValueOnce(
      Response.json({
        ...packet,
        data: packet.data.map((r, i) => (i === 2 ? { ...r, amount: 12600 } : r)),
      }),
    )
    const item = phoneListings.get(cn)!
    const value = await client.stock('CN', cn, new AbortController().signal)
    const { points, bars } = stockChartSeries(item, value)!
    expect(bars?.map((b) => b.volume)).toEqual([undefined, undefined, 12000, 12000])
    const samples = dailySamples(points, bars, false)
    for (const period of ['week', 'month'] as const) {
      expect(aggregate(samples, period)[0].volume).toBeUndefined()
      expect(aggregate(samples.slice(-2), period)[0].volume).toBe(24000)
    }
    const conflicting = {
      ...value,
      history: {
        ...value.history,
        priceBars: value.history.priceBars?.map((b) => ({ ...b, open: 106 })),
      },
    }
    expect(stockChartSeries(item, conflicting)?.bars).toEqual(value.history.bars)
  })

  it('同源图表、Dottie 和街区按同一次报价核对，不读外部名称或拼接分时', async () => {
    const client = new PhoneQuotes(),
      signal = new AbortController().signal
    const item = phoneListings.get(cn)!
    const value = await client.stock('CN', cn, signal)
    rememberStockDays(item, value)
    const q = {
      ...quoteFor({ ...item, quote: value.quote }),
      worldQuote: true as const,
      name: '外部名称',
      sector: '外部行业',
    }
    const path = historyPath(q, '1Y')
    const raw = cachedHistory(path)!
    const change = adjacentClose(q, raw)
    expect(change?.start).toBe('2026-12-17')
    expect(change?.relative).toBeCloseTo((q.price / raw.at(-2)!.value - 1) * 100, 6)
    expect(adjacentClose({ ...q, price: 1 }, raw)).toBeUndefined()
    expect(adjacentClose({ ...q, source: 'AShareAPI · 盘中日线（仅日期）' }, raw)).toBeUndefined()
    expect(adjacentClose(q, raw.slice(-1))).toBeUndefined()
    expect(adjacentClose(q, [{ ...raw.at(-2)!, value: 0 }, raw.at(-1)!])).toBeUndefined()
    expect(adjacentClose(q, [...raw].reverse())).toBeUndefined()
    expect(raw.length).toBe(4)
    expect(cachedBars(path, raw)).toHaveLength(4)
    expect(sessionSamples(q, [{ time: at / 1000, value: 99 }])).toEqual([])
    const facts = marketBrief(q, { real: true, frozen: false, observations: [] }).facts.join(' ')
    expect(facts).toContain('AShareAPI 交易日日线')
    expect(facts).toContain('108.62')
    expect(facts).toContain('复权口径未列')
    expect(facts).not.toMatch(/外部名称|外部行业|报价距今|00:00:00/)
    const wrong = { ...q, symbol: '000001.SZ' }
    expect(marketBrief(wrong, { real: true, frozen: false, observations: [] }).points).toBe(0)
    expect(cachedHistory(historyPath({ ...q, price: 99 }, '1Y'))).toBeUndefined()
    vi.setSystemTime(at + 900001)
    await expect(loadHistory(path)).rejects.toThrow(/查报价/)
    expect(http).toHaveBeenCalledTimes(1)
  })
})
