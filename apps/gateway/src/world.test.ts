import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  DividendCalendar,
  Market,
  RealRow,
  WorldBook,
  WorldHistory,
  WorldItem,
  WorldSource,
} from '@marketverse/shared'
import { ProviderError } from '@marketverse/market-engine'
import {
  ashareQuote,
  referenceQuote,
  ashareGroup,
  cryptoVenues,
  dividendCalendar,
  filingReports,
  marketCalendars,
  shanghaiBondBook,
  shenzhenBondBook,
  krakenHistory,
  type WorldOptions,
  type WorldProvider,
} from '@marketverse/market-engine/server'
import { readExchangeFiles, readLocalFile } from './exchangeFiles'
import { Feeds } from './feeds'
import { createLocalApi } from './local'
import { World } from './world'

// Exercise the real request handler in memory. Never create a listener, open
// a file, access a configured provider or look up the developer's environment.
vi.mock('./feeds', () => ({
  config: () => {
    throw new Error('Tests must supply explicit options')
  },
  Feeds: class {
    close() {}
  },
}))
vi.mock('./exchangeFiles', () => ({ readLocalFile: vi.fn(), readExchangeFiles: vi.fn() }))
vi.mock('@marketverse/market-engine/server', async (load) => ({
  ...(await load<typeof import('@marketverse/market-engine/server')>()),
  ashareQuote: vi.fn(),
  referenceQuote: vi.fn(),
  ashareGroup: vi.fn(),
  cryptoVenues: vi.fn(),
  krakenHistory: vi.fn(),
  dividendCalendar: vi.fn(),
  filingReports: vi.fn(),
  marketCalendars: vi.fn(),
  shanghaiBondBook: vi.fn(),
  shenzhenBondBook: vi.fn(),
}))

const start = Date.parse('2026-12-11T21:00:00Z')
const neverFetch = vi.fn<typeof fetch>(async () => {
  throw new Error('Unexpected network access')
})
const stop: Array<() => void> = []
const stockRequest = vi.mocked(ashareQuote)
const readQuotes = vi.mocked(readLocalFile)
const readHK = vi.mocked(readExchangeFiles)
type Options = NonNullable<ConstructorParameters<typeof World>[0]>
const options: Options = {
  diagnostics: false,
  hkLiveEnabled: false,
  hkOpenD: false,
  hkLiveKey: '',
  us: '',
  eod: '',
  hk: '',
  hkVendor: 'tushare',
  full: false,
  eodBulk: false,
  hkEodBulk: false,
  alpacaScan: false,
  alpacaKey: '',
  alpacaSecret: '',
  etnet: false,
  secAgent: '',
  corporateEod: false,
  corporateFile: '',
  eastmoney: false,
  tencent: false,
  hkex: false,
  files: { listing: '', main: '', gem: '' },
  quotesFile: '',
  tushareHKWorld: false,
  tushareWorld: false,
  tushareBJShares: false,
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(start)
  stockRequest.mockReset()
  vi.mocked(ashareGroup).mockReset()
  vi.mocked(referenceQuote).mockReset()
  vi.mocked(cryptoVenues).mockReset()
  vi.mocked(dividendCalendar).mockReset()
  vi.mocked(filingReports).mockReset()
  vi.mocked(marketCalendars).mockReset()
  vi.mocked(shanghaiBondBook).mockReset()
  vi.mocked(shenzhenBondBook).mockReset()
  readQuotes.mockReset()
  readHK.mockReset().mockResolvedValue(undefined)
  neverFetch.mockClear()
  vi.stubGlobal('fetch', neverFetch)
})
afterEach(() => {
  for (const close of stop.splice(0)) close()
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  expect(neverFetch).not.toHaveBeenCalled()
})
const advance = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
const clock = (ms = Date.now()) => new Date(ms).toISOString()
function quote(id: string, price = 10): RealRow {
  return { id, price, source: '合成测试', mode: 'delayed', timestamp: clock() }
}
function asset(symbol: string, price?: number): WorldItem {
  const id = 'NASDAQ:stock:' + symbol + ':USD'
  return {
    id,
    symbol,
    ref: symbol,
    name: '样例' + symbol,
    market: 'US',
    exchange: 'NASDAQ',
    kind: 'stock',
    category: '股票',
    currency: 'USD',
    sector: '金融',
    ...(price === undefined ? {} : { quote: quote(id, price) }),
  }
}
function book(items: WorldItem[], market: Market = 'US'): WorldBook {
  return { market, source: '合成目录', asOf: clock(), notes: [], items }
}
function history(): WorldHistory {
  return {
    source: '合成历史',
    daily: true,
    points: [
      { time: 1, value: 10 },
      { time: 2, value: 11 },
    ],
  }
}
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((ok, no) => {
    resolve = ok
    reject = no
  })
  return { promise, resolve, reject }
}
function setup(
  overrides: Partial<WorldProvider> = {},
  settings: Partial<Options> = {},
  request: typeof fetch = neverFetch,
) {
  const provider: WorldProvider = {
    book: async () => book([asset('AAA', 10), asset('BBB')]),
    quotes: async (items) => items.map((i) => quote(i.id)),
    history: async () => history(),
    ...overrides,
  }
  const world = new World({ ...options, ...settings }, request, {
    US: provider,
    HK: provider,
    CN: provider,
    CRYPTO: provider,
  })
  const api = createLocalApi(new Feeds(options, neverFetch), world)
  stop.push(api.close)
  async function call(
    url: string,
    headers: Record<string, string | undefined> = {},
    method = 'GET',
  ) {
    const host = '127.0.0.1:12345'
    const req = {
      url,
      method,
      socket: { localPort: 12345 },
      headers: {
        host,
        origin: 'http://' + host,
        'x-marketverse': '1',
        'sec-fetch-site': 'same-origin',
        ...headers,
      },
    } as unknown as IncomingMessage
    let status = 0,
      text = ''
    const sent: Record<string, string> = {}
    const res = {
      setHeader: (k: string, v: string) => {
        sent[k] = v
      },
      writeHead: (code: number, h: Record<string, string>) => {
        status = code
        Object.assign(sent, h)
      },
      end: (body: string) => {
        text = body
      },
    } as unknown as ServerResponse
    await api.handle(req, res)
    return { status, headers: sent, text, body: JSON.parse(text) as Record<string, unknown> }
  }
  async function opened(mode: WorldSource = 'public', market: Market = 'US') {
    world.board(market, mode)
    await advance()
    return world.board(market, mode)
  }
  return { world, call, opened, close: api.close }
}

describe('聚合项目的独立交易对快照', () => {
  const id = 'COINLORE:crypto:C718:USD'
  const url = '/api/world/CRYPTO/venues?mode=public&ids=' + encodeURIComponent(id)
  const sample: WorldItem = {
    id,
    kind: 'crypto',
    currency: 'USD',
    market: 'CRYPTO',
    ref: '718',
    exchange: 'COINLORE',
    symbol: 'ABC',
    name: '合成项目',
    category: '加密资产',
    sector: '其他加密资产',
  }
  it('先开主目录再单独请求，不查持仓、不回填缺价，同一项目五分钟共用结果', async () => {
    const result = { id, checkedAt: clock(), markets: [] }
    const run = vi.mocked(cryptoVenues).mockResolvedValue(result)
    const { call, opened, world } = setup(
      { book: async () => book([sample], 'CRYPTO') },
      { eod: 'synthetic' },
    )
    expect((await call(url)).status).not.toBe(200)
    await opened('public', 'CRYPTO')
    for (const wrong of [
      url.replace('CRYPTO', 'US'),
      url.replace('public', 'kraken'),
      url.replace('public', 'paprika'),
      url.replace('718', '123'),
      url + ',' + encodeURIComponent(id),
    ])
      expect((await call(wrong)).status).not.toBe(200)
    expect(run).not.toHaveBeenCalled()
    const both = await Promise.all([call(url), call(url)])
    for (const read of both) expect(read).toMatchObject({ status: 200, body: result })
    expect(run).toHaveBeenCalledTimes(1)
    expect(run.mock.calls[0][1]).not.toHaveProperty('eod')
    expect(world.board('CRYPTO', 'public').priced).toBe(0)
    await advance(300001)
    expect((await call(url)).status).toBe(200)
    expect(run).toHaveBeenCalledTimes(2)
  })
  it('拒绝其他项目的回复', async () => {
    const { call, opened } = setup({ book: async () => book([sample], 'CRYPTO') })
    vi.mocked(cryptoVenues).mockResolvedValue({
      id: 'COINLORE:crypto:C719:USD',
      checkedAt: clock(),
      markets: [],
    })
    await opened('public', 'CRYPTO')
    const reply = await call(url)
    expect(reply.status).toBe(503)
    expect(reply.text).not.toContain('719')
  })
})

describe('美元现货目录与其他市场隔离', () => {
  it('只允许当前连接的美元对读日线，多个请求共享同一答复，断线撤销缓存权限', async () => {
    const sockets: FakeSocket[] = []
    class FakeSocket {
      constructor() {
        sockets.push(this)
      }
      onmessage?: (ev: { data: string }) => void
      onclose?: () => void
      onopen?: () => void
      send = vi.fn()
      close = vi.fn()
    }
    vi.stubGlobal('WebSocket', FakeSocket)
    const { call } = setup()
    const boardURL = '/api/world/CRYPTO/board?mode=kraken&since=0'
    const url = '/api/world/CRYPTO/history?mode=kraken&ids=KRAKEN%3Acrypto%3ABTC%3AUSD'
    expect((await call(boardURL.replace('CRYPTO', 'CN'))).status).not.toBe(200)
    expect((await call(url)).status).not.toBe(200)
    expect(sockets).toHaveLength(0)
    const first = await call(boardURL)
    expect(first.body.stream).toBe('connecting')
    const socket = sockets[0]
    socket!.onopen?.()
    const send = (channel: string, data: unknown) =>
      socket!.onmessage?.({ data: JSON.stringify({ channel, type: 'snapshot', data }) })
    send('instrument', {
      assets: ['USD', 'BTC'].map((id) => ({ id, class: 'currency', status: 'enabled' })),
      pairs: [{ symbol: 'BTC/USD', base: 'BTC', quote: 'USD', status: 'online' }],
    })
    send('ticker', [
      {
        symbol: 'BTC/USD',
        last: 3,
        low: 2,
        high: 4,
        trades: 2,
        volume: 3,
        vwap: 3,
        timestamp: new Date(start).toISOString(),
      },
    ])
    expect((await call(boardURL)).body).toMatchObject({ stream: 'live', priced: 1, count: 1 })
    for (const other of [
      url.replace('BTC', 'ETH'),
      url.replace('history', 'quotes'),
      url.replace('history', 'stock'),
      url.replace('CRYPTO', 'HK'),
      url.replace('KRAKEN', 'COINLORE'),
      url.replace('USD', 'CNY'),
    ])
      expect((await call(other)).status).not.toBe(200)
    const provider = vi.mocked(krakenHistory)
    expect(provider).not.toHaveBeenCalled()
    provider.mockResolvedValue(history())
    expect((await call(url)).status).toBe(200)
    expect((await call(url)).status).toBe(200)
    expect(provider).toHaveBeenCalledTimes(1)
    expect(provider.mock.calls[0][0]).toMatchObject({ ref: 'BTC/USD', exchange: 'KRAKEN' })
    expect(provider.mock.calls[0][1]).toStrictEqual({
      now: start,
      request: neverFetch,
      publish: undefined,
    })
    socket!.onclose?.()
    expect((await call(url)).status).not.toBe(200)
    expect(provider).toHaveBeenCalledTimes(1)
    expect(neverFetch).not.toHaveBeenCalled()
  })
})

describe('世界目录的版本与心跳', () => {
  it('publishes only changed rows, resets on removals, and recovers unknown cursors', async () => {
    const task = deferred<WorldBook>()
    let send!: (b: WorldBook) => void
    const provider = vi.fn<WorldProvider['book']>(async (o) => {
      send = o.publish!
      return task.promise
    })
    const { world } = setup({ book: provider })
    const first = world.board('US', 'public')
    expect(first).toMatchObject({ loading: true, count: 0, reset: true, items: [] })
    world.board('US', 'public')
    await advance()
    expect(provider).toHaveBeenCalledTimes(1)
    const a = asset('AAA', 10),
      b = asset('BBB')
    send(book([a, b]))
    const initial = world.board('US', 'public', first.cursor)
    expect(initial).toMatchObject({
      count: 2,
      priced: 1,
      classified: 2,
      reset: false,
      loading: true,
    })
    expect(initial.items).toEqual([a, b])
    expect(world.board('US', 'public', initial.cursor).items).toEqual([])
    const revised = asset('BBB', 14)
    send(book([{ ...a }, revised]))
    const delta = world.board('US', 'public', initial.cursor)
    expect(delta.items).toEqual([revised])
    expect(delta.cursor).toBeGreaterThan(initial.cursor)
    const corrected = asset('BBB', 15)
    send(book([{ ...a }, corrected]))
    expect(world.board('US', 'public', delta.cursor).items).toEqual([corrected])
    send(book([a, asset('CCC')]))
    expect(world.board('US', 'public', delta.cursor)).toMatchObject({
      reset: true,
      count: 2,
      items: [a, asset('CCC')],
    })
    task.resolve(book([a]))
    await advance()
    const end = world.board('US', 'public', Number.MAX_SAFE_INTEGER)
    expect(end).toMatchObject({ loading: false, reset: true, count: 1, priced: 1, items: [a] })
    expect(world.board('US', 'public', end.cursor)).toMatchObject({ reset: false, items: [] })
  })
  it('deduplicates identities, excludes other markets and counts only valid prices and real classifications', async () => {
    const prices = [NaN, 0, -1, Infinity].map((x, i) => asset('BAD' + i, x))
    const invalid = [
      { timestamp: 'bad' },
      { timestamp: clock(start + 60001) },
      { id: 'wrong' },
      { source: '' },
    ].map((bad, i) => {
      const item = asset('X' + i, 2)
      return { ...item, quote: { ...item.quote!, ...bad } }
    })
    const raw = [
      asset('ABC', 5),
      asset('ABC', 8),
      { ...asset('DEF', 7), market: 'CN' as const },
      { ...asset('TOO'), id: 'x'.repeat(141) },
      { ...asset('EMPTY'), symbol: '' },
      ...prices,
      ...invalid,
      ...['待分类', '未知', '其他加密资产', '未分类'].map((sector, i) => ({
        ...asset('N' + i),
        sector,
      })),
    ]
    const { opened } = setup({ book: async () => book(raw) })
    const b = await opened()
    expect(b).toMatchObject({ count: 13, priced: 1, classified: 9 })
    expect(b.items.filter((x) => x.quote)).toEqual([asset('ABC', 5)])
  })
  it('isolates source choices, including the US opt-in sample and incompatible markets', async () => {
    const run = vi.fn<WorldProvider['book']>(async () => book([asset('AAA')]))
    const { opened, world } = setup({ book: run }, { eod: 'synthetic', full: true })
    expect((await opened()).paid).toBe(true)
    expect((await opened('sample')).paid).toBeUndefined()
    expect((await opened('east')).paid).toBeUndefined()
    expect(run.mock.calls.map(([o]) => [o.eastmoney, o.parquetSample, o.marketHistory])).toEqual([
      [false, false, false],
      [false, true, true],
      [true, false, false],
    ])
    expect(() => world.board('HK', 'sample')).toThrow('unsupported')
    expect(() => world.board('CRYPTO', 'east')).toThrow('unsupported')
    expect(run).toHaveBeenCalledTimes(3)
  })
  it('requires canonical UTC timestamps and nonblank provenance for both boards and refreshed rows', async () => {
    const samples = [
      { source: ' \t ' },
      { timestamp: '2026-02-30T12:00:00Z' },
      { timestamp: '2026-12-01' },
      { timestamp: '2026-12-10T17:00:00-04:00' },
      { timestamp: '2026-12-10T24:00:00Z' },
      { timestamp: '2026-12-11T20:59:59Z' },
      { timestamp: '2026-12-11T20:59:59.123Z' },
    ]
    const rows = samples.map((patch, index) => {
      const item = asset('UTC' + index, 5)
      return { ...item, quote: { ...item.quote!, ...patch } }
    })
    const { world, opened } = setup({
      book: async () => book(rows),
      quotes: async () => rows.map((i) => i.quote),
    })
    const batch = await opened()
    expect(batch.priced).toBe(2)
    expect(batch.items.filter((x) => x.quote).map((x) => x.symbol)).toEqual(['UTC5', 'UTC6'])
    expect(
      await world.detail(
        'US',
        'public',
        'quotes',
        rows.map((i) => i.id),
      ),
    ).toEqual(rows.slice(-2).map((x) => x.quote))
  })
  it('keeps a visible first batch on interruption, expires it, and suppresses raw errors', async () => {
    const run = vi
      .fn<WorldProvider['book']>()
      .mockImplementationOnce(async (o) => {
        o.publish!(book([asset('AAA', 2)]))
        throw new Error('secret-provider-text')
      })
      .mockResolvedValueOnce(book([asset('BBB')]))
    const { opened, world } = setup({ book: run })
    const first = await opened()
    expect(first).toMatchObject({ partial: true, loading: false, count: 1, priced: 1 })
    expect(JSON.stringify(first)).not.toContain('secret-provider-text')
    await advance(60001)
    expect(world.board('US', 'public', first.cursor)).toMatchObject({
      loading: true,
      reset: true,
      count: 0,
    })
    await advance()
    expect(world.board('US', 'public').items[0].symbol).toBe('BBB')
  })
  it('stops a long scan when polling ceases, ignores late publications and aborts on close', async () => {
    const slow = deferred<WorldBook>()
    const run = vi.fn<WorldProvider['book']>(async () => slow.promise)
    const { world, close } = setup({ book: run })
    world.board('US', 'public')
    await advance()
    const old = run.mock.calls[0][0]
    old.publish!(book([asset('AAA')]))
    await advance(35000)
    world.board('US', 'public')
    await advance(40000)
    expect(old.signal?.aborted).toBe(false)
    await advance(5000)
    expect(old.signal?.aborted).toBe(true)
    expect(world.board('US', 'public')).toMatchObject({ count: 0, loading: true })
    await advance()
    old.publish!(book([asset('STALE')]))
    expect(world.board('US', 'public').items).toEqual([])
    expect(run).toHaveBeenCalledTimes(2)
    close()
    expect(run.mock.calls[1][0].signal?.aborted).toBe(true)
    slow.resolve(book([asset('LATE')]))
    await advance()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('expires a completed snapshot and blocks details until the replacement is ready', async () => {
    const run = vi.fn<WorldProvider['book']>(async () => book([asset('AAA')]))
    const { world, opened } = setup({ book: run })
    const b = await opened()
    await advance(15 * 60_000 + 1)
    await expect(world.detail('US', 'public', 'history', [asset('AAA').id])).rejects.toThrow(
      'unsupported',
    )
    expect(world.board('US', 'public', b.cursor)).toMatchObject({ loading: true, reset: true })
    await advance()
    expect(run).toHaveBeenCalledTimes(2)
    expect(run.mock.calls[0][0].signal?.aborted).toBe(true)
  })
})

describe('单项与批量查询', () => {
  it('invalidates cached details on an ISIN change and a later catalogue reset even if a ticker survives', async () => {
    const stage = deferred<WorldBook>()
    let send!: (data: WorldBook) => void
    const q = { ...asset('REUSED'), isin: 'US0000000001' },
      other = asset('OTHER')
    const replacement = { ...q, isin: 'US0000000002' }
    let price = 10
    const load = vi.fn<NonNullable<WorldProvider['quotes']>>(async (values) =>
      values.map((i) => quote(i.id, price)),
    )
    const series = vi.fn<NonNullable<WorldProvider['history']>>(async () => history())
    stockRequest.mockImplementation(async (i) => ({
      quote: quote(i.id, price),
      history: history(),
      day: '2026-12-11',
    }))
    const { opened, world } = setup({
      book: async (o) => {
        send = o.publish!
        send(book([q, other]))
        return stage.promise
      },
      quotes: load,
      history: series,
    })
    await opened()
    const current = () => world.detail('US', 'public', 'quotes', [q.id])
    const daily = () => world.detail('US', 'public', 'history', [q.id])
    const snapshot = () => world.detail('US', 'public', 'stock', [q.id])
    expect(await current()).toEqual([quote(q.id, 10)])
    expect(await snapshot()).toMatchObject({ quote: { price: 10 } })
    await daily()
    price = 20
    send(book([replacement, other]))
    expect(await current()).toEqual([quote(q.id, 20)])
    expect(await snapshot()).toMatchObject({ quote: { price: 20 } })
    await daily()
    price = 30
    stage.resolve(book([replacement]))
    await advance()
    expect(await current()).toEqual([quote(q.id, 30)])
    await daily()
    expect(load).toHaveBeenCalledTimes(3)
    expect(series).toHaveBeenCalledTimes(3)
    expect(stockRequest).toHaveBeenCalledTimes(2)
  })
  it('coalesces concurrent requests and separates quote, history and source cache durations', async () => {
    const task = deferred<RealRow[]>()
    const quotes = vi
      .fn<NonNullable<WorldProvider['quotes']>>()
      .mockImplementationOnce(() => task.promise)
      .mockImplementation(async (values) => values.map((x) => quote(x.id, 20)))
    const series = vi.fn<NonNullable<WorldProvider['history']>>(async () => history())
    const { opened, world } = setup({ quotes, history: series })
    const b = await opened()
    const id = b.items[0].id
    const a = world.detail('US', 'public', 'quotes', [id])
    const duplicate = world.detail('US', 'public', 'quotes', [id])
    expect(quotes).toHaveBeenCalledTimes(1)
    expect(quotes.mock.calls[0][1].publish).toBeUndefined()
    task.resolve([quote('unrequested'), quote(id, 0), quote(id, 12)])
    expect(await a).toEqual([quote(id, 12)])
    expect(await duplicate).toEqual(await a)
    await world.detail('US', 'public', 'history', [id])
    await opened('sample')
    await world.detail('US', 'sample', 'quotes', [id])
    expect(quotes).toHaveBeenCalledTimes(2)
    await advance(60001)
    await world.detail('US', 'public', 'quotes', [id])
    await world.detail('US', 'public', 'history', [id])
    expect(quotes).toHaveBeenCalledTimes(3)
    expect(series).toHaveBeenCalledTimes(1)
  })
  it('rejects unknown, repeated and oversized IDs without asking the provider', async () => {
    const quotes = vi.fn<NonNullable<WorldProvider['quotes']>>(async () => [])
    const { opened, world } = setup({ quotes })
    const id = asset('AAA').id
    await expect(world.detail('US', 'public', 'quotes', [id])).rejects.toThrow('unsupported')
    await opened()
    for (const ids of [
      [],
      ['missing'],
      [id, id],
      Array.from({ length: 101 }, (_, i) => String(i)),
    ]) {
      await expect(world.detail('US', 'public', 'quotes', ids)).rejects.toThrow('unsupported')
    }
    await expect(world.detail('US', 'public', 'history', [id, asset('BBB').id])).rejects.toThrow(
      'unsupported',
    )
    await expect(world.detail('US', 'east', 'quotes', [id])).rejects.toThrow('unsupported')
    expect(quotes).not.toHaveBeenCalled()
    await expect(world.detail('US', 'public', 'quotes', [id])).rejects.toThrow('offline')
  })
  it('limits unique reads in a sliding minute without debiting cache hits', async () => {
    const assets = Array.from({ length: 37 }, (_, i) => asset('S' + i))
    const quotes = vi.fn<NonNullable<WorldProvider['quotes']>>(async (rows) =>
      rows.map((r) => quote(r.id)),
    )
    const { world, opened } = setup({ book: async () => book(assets), quotes })
    await opened()
    const read = (i: number) => world.detail('US', 'public', 'quotes', [assets[i].id])
    for (let i = 0; i < 36; i++) await read(i)
    await read(0)
    await expect(read(36)).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 60000 })
    expect(quotes).toHaveBeenCalledTimes(36)
    await advance(60001)
    await read(36)
    expect(quotes).toHaveBeenCalledTimes(37)
  })
  it('respects provider backoff and reports the delay to the local caller', async () => {
    const read = vi
      .fn<NonNullable<WorldProvider['history']>>()
      .mockRejectedValueOnce(new ProviderError('throttled', 61001))
      .mockResolvedValueOnce(history())
    const { opened, call } = setup({ history: read })
    await opened()
    const endpoint = '/api/world/US/history?mode=public&ids=' + encodeURIComponent(asset('AAA').id)
    const result = await call(endpoint)
    expect(result.status).toBe(429)
    expect(result.headers['Retry-After']).toBe('62')
    expect(result.body).toMatchObject({ code: 'throttled', retryAfterMs: 61001 })
    await advance(60000)
    expect(await call(endpoint)).toMatchObject({
      status: 429,
      headers: { 'Retry-After': '2' },
      body: { code: 'throttled', retryAfterMs: 1001 },
    })
    expect(read).toHaveBeenCalledTimes(1)
    await advance(1002)
    expect((await call(endpoint)).status).toBe(200)
    expect(read).toHaveBeenCalledTimes(2)
  })
  it('accepts only an eligible stock and shares the single-stock result across compatible source views', async () => {
    const a = asset('AAA')
    const etf = { ...asset('FUND'), kind: 'etf' as const, id: 'NASDAQ:etf:FUND:USD' }
    const { opened, call } = setup({ book: async () => book([a, etf]) })
    await opened()
    await opened('sample')
    stockRequest.mockResolvedValue({ quote: quote(a.id, 8), history: history(), day: '2026-12-11' })
    const url = (mode: string, id: string) =>
      '/api/world/US/stock?mode=' + mode + '&ids=' + encodeURIComponent(id)
    expect((await call(url('public', etf.id))).status).toBe(503)
    expect(stockRequest).not.toHaveBeenCalled()
    const result = await call(url('public', a.id))
    expect(result.body).toMatchObject({ quote: { price: 8, id: a.id }, day: '2026-12-11' })
    await call(url('sample', a.id))
    expect(stockRequest).toHaveBeenCalledTimes(1)
    await advance(300001)
    stockRequest.mockResolvedValueOnce({
      quote: quote('WRONG'),
      history: history(),
      day: '2026-12-11',
    })
    expect((await call(url('public', a.id))).body).toMatchObject({ code: 'offline' })
  })
})

describe('本机 HTTP 路径及文件模式', () => {
  it('checks request origin, method, route and exact parameters before loading any data', async () => {
    const provider = vi.fn<WorldProvider['book']>(async () => book([asset('AAA')]))
    const { call } = setup({ book: provider })
    const url = '/api/world/US/board?mode=public&since=0'
    for (const headers of [
      { host: 'example.invalid' },
      { origin: 'https://elsewhere.invalid' },
      { 'x-marketverse': '0' },
      { 'sec-fetch-site': 'cross-site' },
    ]) {
      expect((await call(url, headers)).status).toBe(403)
    }
    expect((await call(url, {}, 'POST')).status).toBe(405)
    for (const bad of [
      url + '&extra=x',
      url.replace('US', 'EU'),
      url.replace('since=0', 'ids=foo'),
      url.replace('board', 'history'),
      url.replace('public', 'other'),
      url.replace('since=0', 'since=-1'),
    ]) {
      expect((await call(bad)).status).toBe(404)
    }
    expect(provider).not.toHaveBeenCalled()
    const res = await call(url)
    expect(res.status).toBe(200)
    expect(res.headers).toMatchObject({
      'Cache-Control': 'no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
    })
    await advance()
    const current = await call(url)
    expect(current.body).toMatchObject({ count: 1, loading: false })
    expect((await call(url.slice(0, -1) + current.body.cursor)).body).toMatchObject({
      items: [],
      reset: false,
    })
    expect(
      (await call('/api/world/US/quotes?mode=public&ids=' + encodeURIComponent(asset('AAA').id)))
        .body,
    ).toEqual([quote(asset('AAA').id)])
  })
  it('never returns raw exceptions or passes a malformed identifier to a remote provider', async () => {
    const bad = vi
      .fn<WorldProvider['book']>()
      .mockRejectedValue(new Error('sensitive-path TOKEN=abc'))
    const { call } = setup({ book: bad })
    const url = '/api/world/US/board?mode=public&since=0'
    await call(url)
    await advance()
    const result = await call(url)
    expect(result.status).toBe(503)
    expect(result.body).toMatchObject({ code: 'offline' })
    expect(result.text).not.toContain('sensitive-path')
    expect((await call('/api/world/US/history?mode=public&ids=%ZZ')).status).toBeGreaterThanOrEqual(
      400,
    )
    expect((await call('/api/corporate/US/not-a-known-id?east=1')).status).toBe(503)
  })
  it('propagates explicitly configured local exchange bytes only to Hong Kong', async () => {
    const hkLocal = { listing: Uint8Array.of(1, 2), main: Uint8Array.of(3, 4), gem: undefined }
    readHK.mockResolvedValueOnce(hkLocal)
    const hk = { ...asset('AAA'), market: 'HK' as const }
    const run = vi.fn<WorldProvider['book']>(async (o: WorldOptions) =>
      o.hkLocal ? book([hk], 'HK') : book([asset('AAA')]),
    )
    const { opened } = setup(
      { book: run },
      { files: { listing: 'test-list', main: 'test-main', gem: '' } },
    )
    await opened('public', 'US')
    expect(readHK).not.toHaveBeenCalled()
    const batch = await opened('public', 'HK')
    expect(batch.count).toBe(1)
    expect(run.mock.calls[1][0].hkLocal).toEqual(hkLocal)
    expect(JSON.stringify(batch)).not.toContain('test-list')
  })
  it('reads only the configured CSV, caches one minute and blocks every remote detail operation', async () => {
    const provider = vi.fn<WorldProvider['book']>()
    const { world, opened, call } = setup(
      { book: provider },
      { quotesFile: 'fixture-only.csv', full: true, eod: 'unused', eastmoney: true },
    )
    const header =
      'market,assetId,symbol,name,board,category,sector,industry,isin,price,changePct,volume,turnover,marketCap,timestamp,source'
    const csv = (price: number) =>
      new TextEncoder().encode(
        header +
          '\nUS,NASDAQ:stock:AAA:USD,AAA,测试公司,主板,股票,信息技术,软件,,' +
          price +
          ',1,100,1000,100000,' +
          clock() +
          ',合成报价',
      )
    readQuotes.mockResolvedValueOnce(csv(11)).mockResolvedValueOnce(csv(12))
    const first = await opened('file')
    expect(first).toMatchObject({
      count: 1,
      priced: 1,
      canRefresh: false,
      canHistory: false,
      items: [{ quote: { price: 11 } }],
    })
    expect(first.paid).toBeUndefined()
    expect(readQuotes).toHaveBeenCalledWith('fixture-only.csv', 64000000)
    for (const kind of ['stock', 'history', 'quotes']) {
      const url = '/api/world/US/' + kind + '?mode=file&ids=' + encodeURIComponent(asset('AAA').id)
      expect((await call(url)).status).toBe(503)
    }
    expect((await call('/api/world/US/board?mode=file&since=0&path=other.csv')).status).toBe(404)
    const filing = '/api/corporate/US/' + encodeURIComponent(asset('AAA').id)
    const local = await call(filing + '?local=1')
    expect(local.status).toBe(200)
    expect(local.body).toMatchObject({ id: asset('AAA').id, localFile: 'disabled', dividends: [] })
    expect((await call(filing + '?east=1&local=1')).status).toBe(404)
    expect((await call('/api/corporate/US/not-in-file?local=1')).status).toBe(503)
    world.board('US', 'file')
    expect(readQuotes).toHaveBeenCalledTimes(1)
    await advance(60000)
    expect((await opened('file')).items[0].quote?.price).toBe(12)
    expect(readQuotes).toHaveBeenCalledTimes(2)
    expect(provider).not.toHaveBeenCalled()
    expect(stockRequest).not.toHaveBeenCalled()
    expect(readHK).not.toHaveBeenCalled()
  })
  it('reports absent, unreadable and malformed quote files with a safe diagnostic and no provider fallback', async () => {
    const load = vi.fn<WorldProvider['book']>()
    const url = '/api/world/HK/board?mode=file&since=0'
    readQuotes
      .mockRejectedValueOnce(new Error('secret path'))
      .mockResolvedValueOnce(new TextEncoder().encode('broken header'))
    for (const quotesFile of ['', 'secret-file-1', 'secret-file-2']) {
      const { call } = setup({ book: load }, { quotesFile })
      await call(url)
      await advance()
      const result = await call(url)
      expect(result.status).toBe(422)
      expect(result.text).not.toContain('secret')
      expect(result.body).toMatchObject({ code: 'unsupported' })
    }
    expect(load).not.toHaveBeenCalled()
    expect(readQuotes).toHaveBeenCalledTimes(2)
    expect(readHK).not.toHaveBeenCalled()
  })
})

it('分红日历只允许公开目录中已核验的单个沪深或港股，自动合并相同请求', async () => {
  const hk: WorldItem = {
    ...asset('0700.HK'),
    market: 'HK',
    id: 'HKEX:stock:0700.HK:HKD',
    exchange: 'HKEX',
    currency: 'HKD',
    referenceShares: { date: '2026-12-11', count: 1000, source: 'AlphaDojo' },
  }
  const other: WorldItem = {
    ...hk,
    id: 'HKEX:stock:0005.HK:HKD',
    symbol: '0005.HK',
    referenceShares: undefined,
  }
  const url = (id = hk.id, mode = 'public') =>
    '/api/world/HK/calendar?mode=' + mode + '&ids=' + encodeURIComponent(id)
  const reply = {
    id: hk.id,
    referenceDate: '2026-12-11',
    checkedAt: clock(),
    source: {
      provider: 'AlphaDojo · 分红日历',
      href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
    },
    reminders: [],
  }
  const fn = vi.mocked(dividendCalendar)
  fn.mockResolvedValue(reply)
  const { opened, call } = setup({ book: async () => book([hk, other], 'HK') })
  expect((await call(url())).status).not.toBe(200)
  await opened('public', 'HK')
  await opened('east', 'HK')
  for (const target of [
    url(hk.id, 'east'),
    url(hk.id, 'file'),
    url(other.id),
    url(hk.id + ',' + other.id),
    url('UNKNOWN'),
  ])
    expect((await call(target)).status).not.toBe(200)
  expect(fn).not.toHaveBeenCalled()
  const pages = await Promise.all([call(url()), call(url())])
  for (const p of pages) expect(p.body).toEqual(reply)
  expect(fn).toHaveBeenCalledTimes(1)
  expect(fn.mock.calls[0][1].request).toBe(neverFetch)
  expect(fn.mock.calls[0][0].id).toBe(hk.id)
})

it('沪市债券目录只查独立公开表，缺价保留且禁止报价、个股、日历和历史二次请求', async () => {
  const id = 'SSE:security:110099.SH:CNY'
  const bond: WorldItem = {
    id,
    symbol: '110099.SH',
    kind: 'security',
    market: 'CN',
    currency: 'CNY',
    exchange: 'SSE',
    category: '可转债',
    sector: '可转债',
    name: '示例转债',
  }
  const fn = vi.mocked(shanghaiBondBook)
  fn.mockResolvedValueOnce(book([bond], 'CN'))
  const provider = vi.fn<WorldProvider['book']>(async () => book([bond], 'CN'))
  const { world, opened, call } = setup(
    { book: provider },
    { quotesFile: 'fixture.csv', eod: 'unused', full: true, eastmoney: true },
  )
  for (const m of ['HK', 'US', 'CRYPTO'] as const)
    expect(() => world.board(m, 'bonds')).toThrow('unsupported')
  expect((await call('/api/world/CN/board?mode=bonds&since=0')).status).toBe(200)
  const b = await opened('bonds', 'CN')
  expect(b).toMatchObject({
    count: 1,
    priced: 0,
    canRefresh: false,
    canHistory: false,
    items: [bond],
  })
  expect(b.paid).toBeUndefined()
  expect(fn).toHaveBeenCalledOnce()
  expect(Object.keys(fn.mock.calls[0][0]).sort()).toEqual(['now', 'request', 'signal'])
  expect(provider).not.toHaveBeenCalled()
  for (const mode of ['bonds', 'public', 'east'] as const) {
    if (mode !== 'bonds') await opened(mode, 'CN')
    for (const type of ['stock', 'quotes', 'history', 'calendar']) {
      expect(
        (await call('/api/world/CN/' + type + '?mode=' + mode + '&ids=' + encodeURIComponent(id)))
          .status,
      ).toBe(503)
    }
  }
  expect(stockRequest).not.toHaveBeenCalled()
  expect(dividendCalendar).not.toHaveBeenCalled()
  expect(readQuotes).not.toHaveBeenCalled()
})

it('深市现券只接受深市来源，沪深六位代码相同仍隔离，拒绝读取其他市场和单只持仓', async () => {
  const bond: WorldItem = {
    market: 'CN',
    id: 'SZSE:security:110099.SZ:CNY',
    kind: 'security',
    symbol: '110099.SZ',
    name: '模拟深市',
    exchange: 'SZSE',
    currency: 'CNY',
    category: '公司及企业债',
    sector: '公司及企业债',
  }
  const sh: WorldItem = {
    ...bond,
    id: 'SSE:security:110099.SH:CNY',
    symbol: '110099.SH',
    exchange: 'SSE',
    name: '模拟沪市',
  }
  const fn = vi.mocked(shenzhenBondBook)
  fn.mockResolvedValueOnce(book([bond], 'CN')).mockResolvedValueOnce(book([sh], 'CN'))
  vi.mocked(shanghaiBondBook).mockResolvedValueOnce(book([sh], 'CN'))
  const { world, opened, call } = setup({}, { full: true, eod: 'unused', eastmoney: true })
  expect(() => world.board('US', 'szbonds')).toThrow('unsupported')
  expect((await call('/api/world/CN/board?mode=szbonds&since=0')).status).toBe(200)
  expect(await opened('szbonds', 'CN')).toMatchObject({
    items: [bond],
    canRefresh: false,
    canHistory: false,
  })
  expect(await opened('bonds', 'CN')).toMatchObject({ items: [sh] })
  expect(Object.keys(fn.mock.calls[0][0]).sort()).toEqual(['now', 'request', 'signal'])
  for (const type of ['stock', 'quotes', 'history', 'calendar'])
    expect(
      (await call('/api/world/CN/' + type + '?mode=szbonds&ids=' + encodeURIComponent(bond.id)))
        .status,
    ).toBe(503)
  await expect(setup().opened('szbonds', 'CN')).rejects.toThrow('unsupported')
  expect(stockRequest).not.toHaveBeenCalled()
  expect(dividendCalendar).not.toHaveBeenCalled()
})

it('财报按公开美股目录版本合并，拒绝跨市场、过期版本和单项私有查询', async () => {
  const security = asset('XAAA')
  const fund = { ...asset('FUN'), alias: '基金 ETF' }
  const reply = {
    periodMonth: '2026-06',
    filed: '2026-07-30',
    form: '10-Q' as const,
    cik: '9876543',
    accession: '0009876543-26-000045',
    issued: 13124567,
    outstanding: 12124567,
    issuer: 'Example Sample Inc.',
    quarter: '2026q3',
    id: security.id,
  }
  const fn = vi.mocked(filingReports)
  fn.mockResolvedValue([reply])
  const { opened, call } = setup({ book: async () => book([security, fund]) })
  const base = '/api/world/US/filings?mode=public&since='
  expect((await call(base + '1')).status).not.toBe(200)
  const { cursor } = await opened()
  const url = base + cursor
  for (const value of [
    base + (cursor - 1),
    base + (cursor + 1),
    url.replace('/US/', '/HK/'),
    url.replace('public', 'file'),
    url.replace('public', 'sample'),
    url.replace('since', 'ids'),
  ])
    expect((await call(value)).status).not.toBe(200)
  expect(fn).not.toHaveBeenCalled()
  for (const page of await Promise.all([call(url), call(url)]))
    expect(page.body).toEqual({ cursor, rows: [reply] })
  expect(fn).toHaveBeenCalledTimes(1)
  expect(fn.mock.calls[0][1].request).toBe(neverFetch)
  expect(fn.mock.calls[0][0]).toEqual([security, fund])
  vi.advanceTimersByTime(16 * 60_000)
  expect((await call(url)).status).not.toBe(200)
})
it('不接受目录外或重复的财报，可重新载入', async () => {
  const item = asset('XAAA')
  const extra = asset('XYYY')
  const mock = { id: extra.id } as import('@marketverse/shared').FilingCapitalReport
  vi.mocked(filingReports)
    .mockResolvedValueOnce([mock])
    .mockResolvedValueOnce([
      { ...mock, id: item.id },
      { ...mock, id: item.id },
    ])
    .mockResolvedValueOnce([])
  const { opened, call } = setup({ book: async () => book([item]) })
  const { cursor } = await opened()
  const url = '/api/world/US/filings?mode=public&since=' + cursor
  expect((await call(url)).status).toBe(503)
  expect((await call(url)).status).toBe(503)
  expect((await call(url)).body).toEqual({ cursor, rows: [] })
})

describe('按公开市场版本查询除息日历', () => {
  const read = vi.mocked(marketCalendars)
  const url = (market: Market, cursor: number) =>
    '/api/world/' + market + '/events?mode=public&since=' + cursor
  function listing(market: 'US' | 'HK' | 'CN'): WorldItem {
    const [exchange, symbol, currency, ref] =
      market === 'US'
        ? (['NASDAQ', 'XAAA', 'USD', 'XAAA'] as const)
        : market === 'HK'
          ? (['HKEX', '0314.HK', 'HKD', '00314'] as const)
          : (['SSE', '600314.SH', 'CNY', '1.600314'] as const)
    const id = exchange + ':stock:' + symbol + ':' + currency
    return {
      ...asset(symbol),
      id,
      market,
      exchange,
      currency,
      ref,
      quote: {
        ...quote(id),
        source: 'AlphaDojo · 交易日参考价',
        timestamp: '2026-12-11T00:00:00.000Z',
      },
      referenceShares: { date: '2026-12-11', count: 1000, source: 'AlphaDojo' },
    }
  }
  function calendar(item: WorldItem): DividendCalendar {
    return {
      id: item.id,
      referenceDate: item.referenceShares!.date,
      checkedAt: clock(),
      source: {
        provider: 'AlphaDojo · 分红日历',
        href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
      },
      reminders:
        item.market === 'CN'
          ? [{ exDate: '2026-09-24', recordDate: '2026-09-23', perUnit: '0.5', currency: 'CNY' }]
          : [{ exDate: '2026-09-24', payDate: '2026-10-08' }],
    }
  }
  it.each(['US', 'HK', 'CN'] as const)(
    '%s 只读当前目录，在查询中和完成后均复用同一批次',
    async (market) => {
      const item = listing(market)
      const task = deferred<DividendCalendar[]>()
      read.mockReturnValue(task.promise)
      const { opened, call } = setup({ book: async () => book([item], market) })
      const { cursor } = await opened('public', market)
      const endpoint = url(market, cursor)
      const pending = Promise.all([call(endpoint), call(endpoint)])
      await advance()
      expect(read).toHaveBeenCalledOnce()
      const [inputs, o] = read.mock.calls[0]
      expect(inputs).toEqual([item])
      expect(inputs[0].quote).toBe(item.quote)
      expect(o.request).toBe(neverFetch)
      expect(o.publish).toBeUndefined()
      const rows = [calendar(item)]
      task.resolve(rows)
      for (const response of [...(await pending), await call(endpoint)]) {
        expect(response.status).toBe(200)
        expect(response.headers['Cache-Control']).toBe('no-store')
        expect(response.body).toEqual({ cursor, rows })
      }
      expect(read).toHaveBeenCalledOnce()
      expect(dividendCalendar).not.toHaveBeenCalled()
    },
  )
  it('拒绝非公开来源、单只或私有列表、非法版本及不支持的市场', async () => {
    const item = listing('US')
    const { opened, call } = setup({ book: async () => book([item]) })
    expect((await call(url('US', 1))).status).toBe(503)
    const { cursor } = await opened()
    const endpoint = url('US', cursor)
    for (const mode of ['sample', 'file', 'east', 'bonds', 'szbonds']) {
      expect((await call(endpoint.replace('public', mode))).status).toBe(503)
    }
    for (const value of [
      url('US', cursor - 1),
      url('US', cursor + 1),
      url('US', 0),
      url('HK', cursor),
      url('CRYPTO', cursor),
      endpoint.replace('since=' + cursor, 'ids=' + encodeURIComponent(item.id)),
      endpoint + '&ids=' + encodeURIComponent(item.id),
      endpoint + '&since=' + cursor,
      endpoint + '.5',
    ])
      expect((await call(value)).status).not.toBe(200)
    expect((await call(endpoint, { 'x-marketverse': undefined })).status).toBe(403)
    expect((await call(endpoint, {}, 'POST')).status).toBe(405)
    await advance(16 * 60_000)
    expect((await call(endpoint)).body.code).toBe('unsupported')
    expect(read).not.toHaveBeenCalled()
    expect(readQuotes).not.toHaveBeenCalled()
  })
  it('目录尚在加载时拒绝查询，完成后拒绝旧游标和等待期间已过期的结果', async () => {
    const item = listing('US')
    const wait = deferred<WorldBook>()
    const replies = deferred<DividendCalendar[]>()
    read.mockReturnValue(replies.promise)
    const { opened, call, world } = setup({
      book: async (o) => {
        o.publish?.(book([item]))
        return wait.promise
      },
    })
    const before = await opened()
    expect(before).toMatchObject({ loading: true, count: 1 })
    expect((await call(url('US', before.cursor))).status).toBe(503)
    wait.resolve(book([item]))
    await advance()
    const { cursor } = world.board('US', 'public')
    expect(cursor).not.toBe(before.cursor)
    expect((await call(url('US', before.cursor))).status).toBe(503)
    expect(read).not.toHaveBeenCalled()
    const started = call(url('US', cursor))
    await advance(16 * 60_000)
    expect((await opened()).cursor).not.toBe(cursor)
    replies.resolve([calendar(item)])
    expect((await started).body.code).toBe('unsupported')
    expect(read).toHaveBeenCalledOnce()
  })
  it.each([
    ['US', '2026-12-12T05:00:00Z'],
    ['HK', '2026-12-11T16:00:00Z'],
    ['CN', '2026-12-11T16:00:00Z'],
  ] as const)('%s 以交易所当地午夜为界，不复用前一天的日历', async (market, midnight) => {
    vi.setSystemTime(Date.parse(midnight) - 500)
    const item = listing(market)
    const { opened, call } = setup({ book: async () => book([item], market) })
    const { cursor } = await opened('public', market)
    const api = url(market, cursor)
    read.mockImplementation(async () => [calendar(item)])
    const first = await call(api)
    expect(first.status).toBe(200)
    await advance(1000)
    const second = await call(api)
    expect(second.status).toBe(200)
    expect(second.body).not.toEqual(first.body)
    expect(read).toHaveBeenCalledTimes(2)
  })
  it('剔除跨证券或重复响应，并在上游失败后允许重新查询', async () => {
    const item = listing('US')
    const blocked = {
      ...asset('PREF'),
      usNonCommon: 'preferred' as const,
      referenceShares: item.referenceShares,
    }
    const row = calendar(item)
    const { opened, call } = setup({ book: async () => book([item, blocked]) })
    const { cursor } = await opened()
    const api = url('US', cursor)
    for (const rows of [
      [row, row],
      [{ ...row, id: asset('OTHER').id }],
      [{ ...row, id: blocked.id }],
      [calendar(listing('HK'))],
      [{ ...row, referenceDate: '2026-12-10' }],
      [{ ...row, reminders: [] }],
      [{ ...row, reminders: Array(21).fill(row.reminders[0]) }],
    ]) {
      read.mockResolvedValueOnce(rows)
      expect((await call(api)).body.code).toBe('offline')
    }
    read
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new ProviderError('throttled', 61500))
      .mockResolvedValueOnce([row])
    expect((await call(api)).body.code).toBe('unsupported')
    const limited = await call(api)
    expect(limited.status).toBe(429)
    expect(limited.headers['Retry-After']).toBe('62')
    expect((await call(api)).body).toEqual({ cursor, rows: [row] })
  })
  it.each(['preferred', 'structured', 'trust'] as const)(
    '美股 %s 不进入普通股公司、行情、财报和分红接口',
    async (usNonCommon) => {
      const item = { ...listing('US'), usNonCommon }
      const { opened, call } = setup({ book: async () => book([item]) })
      const { cursor } = await opened()
      const code = encodeURIComponent(item.id)
      for (const api of [
        '/api/corporate/US/' + code,
        '/api/world/US/stock?mode=public&ids=' + code,
        '/api/world/US/calendar?mode=public&ids=' + code,
        '/api/world/US/filings?mode=public&since=' + cursor,
        url('US', cursor),
      ])
        expect((await call(api)).body.code).toBe('unsupported')
      for (const fn of [read, dividendCalendar, stockRequest, filingReports])
        expect(fn).not.toHaveBeenCalled()
    },
  )
  it('同一旧代码出现新发行人名称后拒绝复用个股缓存或查阅公司资料', async () => {
    const stock = {
      ...listing('US'),
      symbol: 'NXTC',
      id: 'NASDAQ:stock:NXTC:USD',
      ref: 'NXTC',
      name: 'NextCure, Inc. - Common Stock',
    }
    const mixed = { ...stock, name: 'Avere Therapeutics, Inc. - Common Stock' }
    const { opened, call } = setup({ book: async (o) => book([o.parquetSample ? stock : mixed]) })
    await opened('sample')
    const code = encodeURIComponent(stock.id)
    stockRequest.mockResolvedValue({
      quote: quote(stock.id),
      day: '2026-12-11',
      history: history(),
    })
    expect((await call('/api/world/US/stock?mode=sample&ids=' + code)).status).toBe(200)
    const { cursor } = await opened()
    for (const api of [
      '/api/corporate/US/' + code,
      ...['calendar', 'stock', 'history', 'quotes'].map(
        (k) => '/api/world/US/' + k + '?mode=public&ids=' + code,
      ),
      '/api/world/US/filings?mode=public&since=' + cursor,
      url('US', cursor),
    ])
      expect((await call(api)).body.code, api).toBe('unsupported')
    expect(stockRequest).toHaveBeenCalledOnce()
    for (const fn of [read, dividendCalendar, filingReports]) expect(fn).not.toHaveBeenCalled()
  })
  it('复用同一证券的个股缓存前重新核验普通股资格', async () => {
    const stock = listing('US')
    const { opened, call } = setup({
      book: async (o) => book([o.parquetSample ? { ...stock, usNonCommon: 'structured' } : stock]),
    })
    await opened()
    await opened('sample')
    stockRequest.mockResolvedValue({
      quote: quote(stock.id),
      day: '2026-12-11',
      history: history(),
    })
    const endpoint = '/api/world/US/stock?mode=public&ids=' + encodeURIComponent(stock.id)
    expect((await call(endpoint)).status).toBe(200)
    expect((await call(endpoint.replace('public', 'sample'))).body.code).toBe('unsupported')
    expect(stockRequest).toHaveBeenCalledOnce()
  })
})

describe('个人补查只接受公开目录里的单个标的', () => {
  const id = asset('BBB').id
  const path = '/api/world/US/personal?mode=public&ids=' + encodeURIComponent(id)
  it('浏览目录零调用，主动点击复用同一快照，密钥不进入响应或普通单股路径', async () => {
    const request = vi.fn<typeof fetch>(async () =>
      Response.json({ c: 11, o: 10, h: 12, l: 9, pc: 10, dp: 10, t: start / 1000 }),
    )
    const { opened, call } = setup({}, { us: 'synthetic-test-only' }, request)
    const board = await opened()
    expect(board.personalQuote).toBe('Finnhub')
    expect(JSON.stringify(board)).not.toContain('synthetic-test-only')
    for (const url of [
      path.replace('public', 'sample'),
      path.replace('BBB', 'ZZZ'),
      path + ',' + encodeURIComponent(asset('AAA').id),
    ]) {
      expect((await call(url)).status).not.toBe(200)
    }
    expect(request).not.toHaveBeenCalled()
    const replies = await Promise.all([call(path), call(path)])
    for (const reply of replies) {
      expect(reply.status).toBe(200)
      expect(reply.body).toMatchObject({ id, price: 11, source: 'Finnhub · 单股快照' })
      expect(reply.text).not.toContain('synthetic-test-only')
    }
    expect(request).toHaveBeenCalledTimes(1)
    expect(stockRequest).not.toHaveBeenCalled()
  })
  it('分批加载未结束和同日零成交均不发出个人查价', async () => {
    const request = vi.fn<typeof fetch>()
    const done = deferred<WorldBook>()
    const { opened, call, world } = setup(
      {
        book: async (o) => {
          o.publish?.(book([asset('BBB')]))
          return done.promise
        },
      },
      { us: 'test' },
      request,
    )
    const first = await opened()
    expect(first.loading).toBe(true)
    expect(first.personalQuote).toBeUndefined()
    expect((await call(path)).status).not.toBe(200)
    done.resolve(
      book([
        { ...asset('BBB'), usGap: { source: 'AlphaDojo', reason: 'noVolume', date: '2026-12-11' } },
      ]),
    )
    await advance()
    expect(world.board('US', 'public').loading).toBe(false)
    expect((await call(path)).status).not.toBe(200)
    expect(request).not.toHaveBeenCalled()
  })
  it('没有个人授权不显示入口也不能通过请求强开', async () => {
    const { opened, call } = setup()
    expect((await opened()).personalQuote).toBeUndefined()
    expect((await call(path)).status).not.toBe(200)
  })
})

describe('按公开目录核验延迟快照和跟踪成交', () => {
  it('必须指定扩展方式和当前目录，整批只发出缺价代码，同一批在多个窗口间复用', async () => {
    const request = vi.fn<typeof fetch>(async () => new Response('v_pv_none="1";'))
    const { opened, call } = setup({}, {}, request)
    const board = await opened()
    const path = '/api/world/US/supplement?mode=tencent&since=' + board.cursor
    expect(request).not.toHaveBeenCalled()
    for (const bad of [
      path + '0',
      path + '&id=unlisted',
      path + '&id=BBB%2CAAA',
      path.replace('mode=tencent', 'mode=public'),
      path.replace('US', 'CN'),
    ]) {
      expect((await call(bad)).status).not.toBe(200)
    }
    expect(request).not.toHaveBeenCalled()
    const replies = await Promise.all([call(path), call(path)])
    for (const r of replies)
      expect(r.body).toMatchObject({
        cursor: board.cursor,
        day: '2026-12-11',
        attempted: 1,
        rows: [],
      })
    expect(request).toHaveBeenCalledOnce()
    expect(request.mock.calls[0][0]).toBe('https://qt.gtimg.cn/q=usBBB')
    expect((await call(path + '&id=' + encodeURIComponent(asset('AAA').id))).status).not.toBe(200)
  })
  it('路由接受编码后的完整证券编号，时段外仅回答休市且不打开行情连接', async () => {
    const request = vi.fn<typeof fetch>(async () => new Response('v_pv_none="1";'))
    const { opened, call } = setup({}, { us: 'synthetic-test-only' }, request)
    const board = await opened(),
      end = '&since=' + board.cursor + '&id=' + encodeURIComponent(asset('BBB').id)
    const feed = '/api/world/US/observe?mode=finnhub' + end
    const check = '/api/world/US/supplement?mode=tencent' + end
    expect((await call(feed)).body).toMatchObject({ cursor: board.cursor, open: false })
    expect(request).not.toHaveBeenCalled()
    expect((await call(check)).status).toBe(200)
    expect(request).toHaveBeenCalledOnce()
    expect(request.mock.calls[0][0]).toBe('https://qt.gtimg.cn/q=usBBB')
    for (const path of [feed, check]) {
      expect((await call(path.replace('BBB', 'BAD'))).status).not.toBe(200)
      expect((await call(path, { 'sec-fetch-site': 'cross-site' })).status).toBe(403)
    }
  })
  it('只有当前目录且在交易时段才订阅一个指定柜台，验证新成交时间和归属', async () => {
    vi.setSystemTime(start - 60000)
    const { world, opened } = setup({}, { us: 'synthetic-test-only' })
    const { cursor } = await opened()
    const id = asset('BBB').id
    const mark = { ...quote(id), mode: 'live' as const, source: 'Finnhub · 逐笔成交' }
    const observe = vi.fn(async () => mark)
    for (const key of [id + ',AAA', asset('CCC').id])
      await expect(world.observeUS(cursor, key, observe)).rejects.toMatchObject({
        code: 'unsupported',
      })
    await expect(world.observeUS(cursor + 1, id, observe)).rejects.toMatchObject({
      code: 'unsupported',
    })
    expect(observe).not.toHaveBeenCalled()
    expect(await world.observeUS(cursor, id, observe)).toMatchObject({ open: true, quote: mark })
    expect(observe).toHaveBeenCalledWith(expect.objectContaining({ id }))
    for (const bad of [
      { id: 'other' },
      { source: 'Finnhub' },
      { timestamp: clock(start - 90000) },
      { price: 0 },
    ])
      await expect(
        world.observeUS(cursor, id, async () => ({ ...mark, ...bad })),
      ).rejects.toMatchObject({ code: 'offline' })
    vi.setSystemTime(start + 1000)
    expect(await world.observeUS(cursor, id, observe)).toMatchObject({
      open: false,
      quote: undefined,
    })
    expect(observe).toHaveBeenCalledOnce()
  })
})

describe('只读美股挂牌参考价', () => {
  const id = 'NYSE:security:EQNR:USD'
  const item: WorldItem = {
    ...asset('EQNR'),
    id,
    name: 'Equinor ASA',
    exchange: 'NYSE',
    category: '其他挂牌证券',
    kind: 'security',
  }
  const path = '/api/world/US/reference?mode=public&ids=' + encodeURIComponent(id)
  const snap = {
    quote: {
      ...quote(id, 14),
      timestamp: '2026-12-11T00:00:00.000Z',
      source: 'AShareAPI · 交易日日线（仅日期）',
    },
    day: '2026-12-11',
    history: history(),
  }
  it('只接受当前公开目录的核对记录，复用请求且不能通过普通股票接口访问', async () => {
    const { call, opened } = setup({ book: async () => book([item]) })
    expect((await call(path)).status).not.toBe(200)
    await opened()
    for (const bad of [
      path.replace('reference', 'stock'),
      path.replace('reference', 'personal'),
      path.replace('reference', 'intraday'),
      path.replace('public', 'sample'),
      path.replace('public', 'east'),
      path.replace('security', 'stock'),
      path.replace('NYSE', 'NASDAQ'),
      path.replace('/US/', '/HK/'),
      path + ',' + encodeURIComponent(id),
    ])
      expect((await call(bad)).status, bad).not.toBe(200)
    expect(referenceQuote).not.toHaveBeenCalled()
    vi.mocked(referenceQuote).mockResolvedValue(snap)
    const replies = await Promise.all([call(path), call(path)])
    for (const r of replies)
      expect(r).toMatchObject({ status: 200, body: { day: snap.day, quote: { id, price: 14 } } })
    expect(referenceQuote).toHaveBeenCalledOnce()
    expect(ashareQuote).not.toHaveBeenCalled()
  })
  it('目录更换名称、市场、股类或同日冲突均不能外查', async () => {
    for (const changed of [
      { name: 'Equinor Other' },
      { symbol: 'EQN' },
      { ref: 'EQN' },
      { exchange: 'NASDAQ' },
      { kind: 'stock' as const },
      { currency: 'CNY' as const },
      { usGap: { date: snap.day, reason: 'conflict' as const, source: 'AlphaDojo' as const } },
    ]) {
      const { call, opened } = setup({ book: async () => book([{ ...item, ...changed }]) })
      await opened()
      expect((await call(path)).status).not.toBe(200)
    }
    expect(referenceQuote).not.toHaveBeenCalled()
  })
  it('回包更换 ID 或日期时保留缺价', async () => {
    for (const bad of [
      { ...snap, day: '2026-12-10' },
      { ...snap, quote: { ...snap.quote, id: 'NYSE:security:TSM:USD' } },
      { ...snap, quote: { ...snap.quote, mode: 'live' as const } },
      { ...snap, quote: { ...snap.quote, timestamp: '2026-12-10T00:00:00.000Z' } },
    ]) {
      const { call, opened } = setup({ book: async () => book([item]) })
      await opened()
      vi.mocked(referenceQuote).mockResolvedValueOnce(bad)
      expect((await call(path)).status).toBe(503)
    }
  })
})
describe('主动合查公开日线', () => {
  const a = asset('AAA'),
    b = asset('BBB')
  const route = (...ids: string[]) =>
    '/api/world/US/stocks?mode=public&ids=' + encodeURIComponent(ids.join(','))
  const snap = (id: string) => ({ quote: quote(id, 14), day: '2026-12-11', history: history() })
  it('只在已打开的同市场公开目录中按 ID 解析两至五只，不联系个人来源', async () => {
    const { call, opened } = setup({}, { us: 'synthetic-private' })
    const path = route(a.id, b.id)
    vi.mocked(ashareGroup).mockResolvedValue({ gaps: [], results: [snap(b.id), snap(a.id)] })
    expect((await call(path)).status).not.toBe(200)
    await opened()
    for (const invalid of [
      route(a.id),
      route(a.id, a.id),
      route(a.id, b.id, asset('CCC').id),
      route(a.id, b.id, 'x', 'y', 'z', 'w'),
      path.replace('public', 'east'),
      path.replace('stocks', 'stock'),
      path.replace('/US/', '/CRYPTO/'),
      path.replace('public', 'sample'),
    ]) {
      expect((await call(invalid)).status, invalid).not.toBe(200)
    }
    expect(ashareGroup).not.toHaveBeenCalled()
    const [first, second] = await Promise.all([call(path), call(path)])
    expect(first.status).toBe(200)
    expect(first.body).toEqual({ gaps: [], results: [snap(b.id), snap(a.id)] })
    expect(first.text).not.toContain('synthetic-private')
    expect(second.body).toEqual(first.body)
    expect(ashareGroup).toHaveBeenCalledTimes(1)
    expect(vi.mocked(ashareGroup).mock.calls[0][0].map((i) => i.id)).toEqual([a.id, b.id])
    expect(stockRequest).not.toHaveBeenCalled()
  })
  it('无权核验的柜台不会整组出站，未知或重复返回不能计作成功', async () => {
    const marked = { ...b, usNonCommon: 'preferred' as const }
    const blocked = setup({ book: async () => book([a, marked]) })
    await blocked.opened()
    const path = route(a.id, b.id)
    expect((await blocked.call(path)).status).not.toBe(200)
    expect(ashareGroup).not.toHaveBeenCalled()
    const { call, opened } = setup()
    await opened()
    vi.mocked(ashareGroup)
      .mockResolvedValueOnce({ gaps: [], results: [snap(a.id), snap(a.id)] })
      .mockResolvedValueOnce({ gaps: [], results: [snap(a.id), snap('wrong')] })
    expect((await call(path)).status).not.toBe(200)
    expect((await call(route(b.id, a.id))).status).not.toBe(200)
    expect(ashareGroup).toHaveBeenCalledTimes(2)
  })
  it('收盘前的缓存和在途单股均不当成收盘行情', async () => {
    vi.setSystemTime(start - 5000)
    const { call, opened } = setup()
    await opened()
    const path = route(a.id, b.id)
    const wait = deferred<ReturnType<typeof snap>>()
    stockRequest.mockReturnValueOnce(wait.promise)
    vi.mocked(ashareGroup).mockResolvedValue({ gaps: [], results: [snap(a.id), snap(b.id)] })
    expect((await call(path)).status).toBe(200)
    const single = call(route(a.id).replace('stocks', 'stock'))
    await advance(6000)
    wait.resolve(snap(a.id))
    expect((await single).status).not.toBe(200)
    expect((await call(path)).status).toBe(200)
    expect(ashareGroup).toHaveBeenCalledTimes(2)
  })
})
