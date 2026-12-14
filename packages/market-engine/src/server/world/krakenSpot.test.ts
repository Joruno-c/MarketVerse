import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { KrakenSpotBoard } from './krakenSpot'

const start = Date.parse('2026-12-14T03:18:01.123Z')
const listing = (base: string, status = 'online') => ({
  base,
  status,
  quote: 'USD',
  symbol: base + '/USD',
})
const asset = (id: string, status = 'enabled') => ({ id, status, class: 'currency' })
const tick = {
  symbol: 'BTC/USD',
  last: 103.1,
  low: 93,
  high: 105,
  volume: 10.5,
  vwap: 99.3,
  trades: 132,
  change: 3.1,
  change_pct: 3.1,
  timestamp: '2026-12-14T03:18:01.123457Z',
}
const id = 'KRAKEN:crypto:BTC:USD'
class Socket {
  sends: { params: { channel: string; symbol?: string[] } }[] = []
  close = vi.fn()
  send = (v: string) => this.sends.push(JSON.parse(v))
  onmessage?: (ev: { data: string }) => void
  onopen?: () => void
  onclose?: () => void
  event = (channel: string, data: unknown, type = 'update') =>
    this.onmessage?.({ data: JSON.stringify({ channel, data, type }) })
  instruments = (
    pairs: ReturnType<typeof listing>[],
    assets = [asset('USD'), ...pairs.map((p) => asset(p.base))],
  ) => {
    this.event('instrument', { pairs, assets }, 'snapshot')
  }
}
let sockets: Socket[]
let board: KrakenSpotBoard
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(start)
  sockets = []
  board = new KrakenSpotBoard(() => {
    const socket = new Socket()
    sockets.push(socket)
    return socket as unknown as WebSocket
  })
})
afterEach(() => {
  board.close()
  vi.useRealTimers()
})
function open() {
  const first = board.board()
  const s = sockets.at(-1)!
  s.onopen?.()
  expect(first).toMatchObject({ loading: true, stream: 'connecting', count: 0, priced: 0 })
  expect(s.sends[0].params).toEqual({
    channel: 'instrument',
    snapshot: true,
    include_tokenized_assets: false,
  })
  return s
}

it('公开目录过滤法币、非美元柜台、重复代码与暂停状态，按需向所有窗口合并推送', () => {
  const s = open()
  const pairs = [
    listing('BTC'),
    listing('EUR'),
    listing('GBP'),
    listing('AUD'),
    listing('ETH', 'post_only'),
    listing('QQ'),
    listing('QQ'),
    listing('SOL'),
    listing('DOGE'),
    { ...listing('LTC'), symbol: 'LTC/EUR', quote: 'EUR' },
    listing('../ABC'),
  ]
  s.instruments(pairs, [...pairs.map((x) => asset(x.base)), asset('USD'), asset('SOL', 'disabled')])
  expect(s.sends[1].params.symbol).toEqual(['BTC/USD', 'DOGE/USD'])
  const first = board.board()
  expect(first.count).toBe(5)
  expect(board.listing('KRAKEN:crypto:ETH:USD')).toBeUndefined()
  s.event(
    'ticker',
    [tick, { ...tick, symbol: 'EUR/USD' }, { ...tick, symbol: 'DOGE/USD' }],
    'snapshot',
  )
  const delta = board.board(first.cursor)
  expect(delta).toMatchObject({
    stream: 'live',
    loading: false,
    priced: 2,
    count: 5,
    partial: false,
    reset: false,
  })
  expect(delta.items).toHaveLength(2)
  expect(board.board(first.cursor)).toEqual(delta)
  expect(board.board(delta.cursor).items).toEqual([])
  expect(board.listing(id)?.item.quote).toMatchObject({
    price: 103.1,
    id,
    volume: 10.5,
    turnover24h: 99.3 * 10.5,
    change: 3.1,
    mode: 'live',
  })
  expect(sockets).toHaveLength(1)
  expect(s.sends).toHaveLength(2)
})
it('不沿用过期、越界、无成交和错配价格，乱序的微秒更新不倒退', () => {
  const s = open()
  s.instruments([listing('BTC')])
  for (const patch of [
    { last: 120 },
    { vwap: 0 },
    { trades: 0 },
    { volume: 0 },
    { volume: -1 },
    { symbol: 'XBT/USD' },
    { timestamp: '2026-12-13T03:18:01.123Z' },
    { timestamp: '2026-12-14T03:19:30Z' },
  ]) {
    s.event('ticker', [{ ...tick, ...patch }])
    expect(board.board().priced).toBe(0)
  }
  s.event('ticker', [tick, { ...tick, last: 100, timestamp: '2026-12-14T03:18:01.123456Z' }])
  expect(board.listing(id)?.item.quote?.price).toBe(103.1)
  s.event('ticker', [{ ...tick, last: 100, timestamp: '2026-12-14T03:18:01.123458Z' }])
  expect(board.listing(id)?.item.quote?.change).toBeUndefined()
  expect(board.listing(id)?.item.quote?.price).toBe(100)
})
it('交易状态改变时撤回现价和历史权限，新增正常柜台才加入订阅', () => {
  const s = open()
  s.instruments([listing('BTC')])
  s.event('ticker', [tick])
  const cursor = board.board().cursor
  s.event('instrument', {
    pairs: [listing('BTC', 'cancel_only'), listing('ETH')],
    assets: [asset('ETH')],
  })
  s.event('ticker', [tick])
  vi.advanceTimersByTime(500)
  expect(s.sends[2].params.symbol).toEqual(['ETH/USD'])
  const changed = board.board(cursor)
  expect(changed.items).toHaveLength(2)
  expect(changed.priced).toBe(0)
  expect(board.listing(id)).toBeUndefined()
  expect(changed.items.find((i) => i.id === id)?.board).toBe('仅限撤单')
  s.event('instrument', { pairs: [listing('BTC')] })
  expect(board.listing(id)?.item.quote).toBeUndefined()
  s.event('ticker', [tick])
  expect(board.board().priced).toBe(1)
  s.event('instrument', { assets: [asset('BTC', 'disabled')] })
  expect(board.board().priced).toBe(0)
})
it('分批订阅并在断线后清除所有报价，旧连接不能恢复价格，最后一个页面离开后关闭', () => {
  const s = open()
  s.instruments([listing('BTC'), ...Array.from({ length: 125 }, (_, i) => listing('T' + i))])
  expect(s.sends[1].params.symbol).toHaveLength(60)
  vi.advanceTimersByTime(1000)
  expect(s.sends.slice(1).map((v) => v.params.symbol?.length)).toEqual([60, 60, 6])
  s.event('ticker', [tick])
  const first = board.board()
  s.onclose?.()
  expect(board.board(first.cursor)).toMatchObject({
    stream: 'retrying',
    reset: true,
    priced: 0,
    count: 0,
    items: [],
  })
  vi.advanceTimersByTime(5001)
  const other = open()
  other.instruments([listing('BTC')])
  s.event('ticker', [tick])
  expect(board.board(first.cursor).priced).toBe(0)
  other.event('ticker', [tick])
  expect(board.board(first.cursor).priced).toBe(1)
  vi.advanceTimersByTime(11000)
  other.event('heartbeat', [])
  vi.advanceTimersByTime(9500)
  expect(other.close).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})
it('未收到心跳时停止推送，睡眠后不得读取上个时段的缓存', () => {
  const s = open()
  s.instruments([listing('BTC')])
  s.event('ticker', [tick])
  const cursor = board.board().cursor
  vi.setSystemTime(start + 15_001)
  s.event('ticker', [tick])
  expect(s.close).toHaveBeenCalledOnce()
  expect(board.board(cursor)).toMatchObject({ reset: true, stream: 'retrying', items: [] })
  expect(board.listing(id)).toBeUndefined()
})
