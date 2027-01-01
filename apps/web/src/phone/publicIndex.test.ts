import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PhoneDirectories, directoryPage, receiptValid } from './publicIndex'
import { PhoneQuotes } from './gateway'
const at = Date.parse('2026-12-18T21:30:00Z')
const head =
  'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares'
const row = (s: string, name: string) =>
  'Y|' + s + '|' + name + ' Common Stock|Q|Q|N|100|N|N||' + s + '|N'
const file = [
  head,
  row('AAPL', 'Apple'),
  row('TSM', 'Example'),
  ...Array.from({ length: 2100 }, (_, i) => row('XV' + i, i === 7 ? 'North Gate' : 'Example ' + i)),
  'File Creation Time: 1218202616:15|||||||||||',
].join('\r\n')
const hk = [
  'symbol,name,summary,currency,sector,industry_group,industry,exchange,mic,market,country,state,city,zipcode,website,market_cap,isin,cusip,figi,composite_figi,shareclass_figi,cik,lei,delisted',
  ...Array.from({ length: 580 }, (_, i) => {
    const values = Array<string>(24).fill('')
    Object.assign(values, {
      0: String(11500 + i) + '.HK',
      1: 'Company ' + i,
      3: 'HKD',
      7: 'HKG',
      8: 'XHKG',
      23: 'False',
    })
    return values.join(',')
  }),
].join('\n')
const cn = JSON.stringify({
  stockList: Array.from({ length: 2700 }, (_, i) => ({
    code: String(925000 + i),
    zwjc: i === 2 ? '山河示例' : '股票' + i,
    category: 'A股',
  })),
})
const packet = {
  ok: true,
  endpoint: 'quote',
  data: ['18', '17', '16', '15'].map((date, i) => ({
    date: '2026-12-' + date,
    open: 105,
    high: 113,
    low: 95,
    last: 108.62 - i * 0.5,
    volume: 120,
    amount: 1260000,
  })),
}
const signal = new AbortController().signal
const price = async () => ({ raw: packet, end: Date.now() })
const http = vi.fn<typeof fetch>()

describe('手机公开目录的用户主动读取与临时查询', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at)
    http.mockReset().mockImplementation(async () => new Response(file))
    vi.stubGlobal('fetch', http)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  it('不向目录服务器发送输入词，保留本地精确匹配，过滤精选代码和存托证券', async () => {
    const fetchPrice = vi.fn(price)
    const api = new PhoneDirectories(fetchPrice)
    expect(http).not.toHaveBeenCalled()
    const [a, b] = await Promise.all([api.open('US', signal), api.open('US', signal)])
    expect(a).toBe(b)
    expect(a.rows).toHaveLength(2100)
    expect(http).toHaveBeenCalledExactlyOnceWith(
      '/__feed/catalog/US',
      expect.objectContaining({
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        redirect: 'error',
      }),
    )
    for (const key of [' xV7 ', 'USXV7', 'ｘｖ７', 'north-gate']) {
      expect(directoryPage(a, key)[0]?.item.symbol).toBe('XV7')
    }
    for (const key of ['AAPL', 'TSM', 'legitimate missing', '<img>'])
      expect(directoryPage(a, key)).toHaveLength(0)
    expect(directoryPage(a, '')).toBe(a.rows)
    expect(Object.isFrozen(a.rows)).toBe(true)
    expect(Object.isFrozen(a.rows[0].item)).toBe(true)
    expect(fetchPrice).not.toHaveBeenCalled()
    const id = a.rows[0].item.id
    await expect(api.quote({ ...a }, id, signal)).rejects.toMatchObject({ code: 'unsupported' })
    await expect(api.quote(a, id.replace('NASDAQ', 'NYSE'), signal)).rejects.toMatchObject({
      code: 'unsupported',
    })
    for (const bad of ['NASDAQ:stock:AAPL:USD', id + ',' + id, id + '/../ecb']) {
      await expect(api.quote(a, bad, signal)).rejects.toMatchObject({ code: 'unsupported' })
    }
    expect(fetchPrice).not.toHaveBeenCalled()
  })
  it('港元和北交所匹配只查询原柜台，错误交易所、货币或回显不填价', async () => {
    http
      .mockImplementationOnce(async () => new Response(hk))
      .mockImplementationOnce(async () => new Response(cn))
    const get = vi.fn(price)
    const api = new PhoneDirectories(get)
    const h = await api.open('HK', signal)
    const c = await api.open('CN', signal)
    const hit = directoryPage(h, '11501')[0]
    expect(directoryPage(h, 'hk11501')[0]).toBe(hit)
    expect(directoryPage(h, '11501.hk')[0]).toBe(hit)
    const cnHit = directoryPage(c, '山河')[0]
    expect(directoryPage(c, '925002')[0]).toBe(cnHit)
    await expect(api.quote(c, hit.item.id, signal)).rejects.toMatchObject({ code: 'unsupported' })
    get.mockResolvedValueOnce({ raw: { ...packet, ...{ currency: 'CNY' } }, end: at })
    await expect(api.quote(h, hit.item.id, signal)).rejects.toMatchObject({ code: 'offline' })
    get.mockResolvedValueOnce({ raw: { ...packet, ...{ symbol: 'sh925002' } }, end: at })
    await expect(api.quote(c, cnHit.item.id, signal)).rejects.toMatchObject({ code: 'offline' })
    expect((await api.quote(h, hit.item.id, signal)).result.quote.price).toBe(108.62)
    expect((await api.quote(c, cnHit.item.id, signal)).result.quote.price).toBe(108.62)
    expect(get).toHaveBeenCalledWith('HK', 'counter/hk11501', expect.any(AbortSignal), at, 1)
    expect(get).toHaveBeenCalledWith('CN', 'counter/bj925002', expect.any(AbortSignal), at, 1)
  })
  it('合并查询只消耗一次，扩展与精选共用限额但互不改写价格、图表或覆盖率', async () => {
    const store = new Map<string, string>()
    const api = new PhoneQuotes({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    })
    const a = await api.browse('US', signal)
    const id = a.rows[0].item.id
    http.mockImplementation(async () => Response.json(packet))
    const [r, t] = await Promise.all([api.counter(a, id, signal), api.counter(a, id, signal)])
    expect(r).toBe(t)
    expect(r.result.quote.price).toBe(108.62)
    expect(r.result.history.points).toHaveLength(4)
    expect(api.board('US', -1, at).priced).toBe(0)
    await expect(api.stock('US', id, signal)).rejects.toMatchObject({ code: 'unsupported' })
    await api.stock('US', 'NASDAQ:stock:AAPL:USD', signal)
    expect(api.board('US', -1, at).priced).toBe(1)
    await expect(api.counter(a, a.rows[1].item.id, signal)).rejects.toMatchObject({
      code: 'throttled',
    })
    expect(http.mock.calls.map(([path]) => path)).toEqual([
      '/__feed/catalog/US',
      '/__feed/counter/usXV0',
      '/__feed/stock/usAAPL',
    ])
    expect(JSON.stringify([...store])).not.toMatch(/XV0|AAPL|Example|108\.62/)
  })
  it('对短读、空文件、非 UTF-8 和错误分片不接受部分结果；尊重限流提示', async () => {
    const api = new PhoneDirectories(price)
    for (const res of [
      new Response(file, { status: 206 }),
      new Response(file, { headers: { 'Content-Range': 'bytes 0-9/100' } }),
      new Response(file, { headers: { 'Content-Length': '9000000' } }),
      new Response(file, { headers: { 'Content-Length': '5' } }),
      new Response(new Uint8Array([0xff])),
      new Response(''),
      new Response(
        [head, row('X', 'X'), 'File Creation Time: 1218202616:15|||||||||||'].join('\n'),
      ),
      new Response(null, { status: 502 }),
    ]) {
      http.mockResolvedValueOnce(res)
      await expect(api.open('US', signal)).rejects.toBeDefined()
    }
    http.mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { 'Retry-After': '93' } }),
    )
    await expect(api.open('US', signal)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 93000,
    })
    const count = http.mock.calls.length
    vi.setSystemTime(at + 92999)
    await expect(api.open('US', signal)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 1,
    })
    expect(http).toHaveBeenCalledTimes(count)
    vi.setSystemTime(at + 93000)
    expect((await api.open('US', signal)).rows).toHaveLength(2100)
  })
  it('本地日线最多保留一分钟，目录十五分钟，时钟倒退不复用', async () => {
    const get = vi.fn(price),
      api = new PhoneDirectories(get)
    const a = await api.open('US', signal)
    const id = a.rows[0].item.id
    const r = await api.quote(a, id, signal)
    vi.setSystemTime(at + 59999)
    expect(await api.quote(a, id, signal)).toBe(r)
    expect(receiptValid('US', r, at - 1)).toBe(false)
    vi.setSystemTime(at + 60000)
    expect(receiptValid('US', r, Date.now())).toBe(false)
    expect(await api.quote(a, id, signal)).not.toBe(r)
    vi.setSystemTime(at + 899999)
    expect(await api.open('US', signal)).toBe(a)
    vi.setSystemTime(at + 900000)
    await expect(api.quote(a, id, signal)).rejects.toMatchObject({ code: 'unsupported' })
    expect(await api.open('US', signal)).not.toBe(a)
    vi.setSystemTime(at)
    await expect(api.quote(a, id, signal)).rejects.toMatchObject({ code: 'unsupported' })
    expect(get).toHaveBeenCalledTimes(2)
  })
  it('目录读取和单股查询可分别撤销；跨市场时段或跨目录的迟到结果作废', async () => {
    const get = vi.fn(price)
    const api = new PhoneDirectories(get)
    const closed = new AbortController()
    const task = api.open('US', closed.signal)
    closed.abort()
    await expect(task).rejects.toMatchObject({ name: 'AbortError' })
    const a = await api.open('US', signal)
    const id = a.rows[0].item.id
    const one = new AbortController()
    const p = api.quote(a, id, one.signal),
      q = api.quote(a, id, signal)
    one.abort()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
    expect((await q).result.quote.price).toBe(108.62)
    vi.setSystemTime(at + 61_000)
    get.mockResolvedValueOnce({ raw: packet, end: at + 900000 })
    await expect(api.quote(a, id, signal)).rejects.toMatchObject({ code: 'offline' })
    expect(get).toHaveBeenCalledTimes(2)
  })
})
