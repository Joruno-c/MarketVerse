import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import {
  FutuReader,
  packet,
  parseTrades,
  securities,
  verifyStocks,
  verifySubscriptions,
} from './futuWire'

const now = Date.parse('2026-12-14T02:00:00.123Z')
const symbols = new Set(['0700.HK'])
const security = { market: 1 as const, code: '00700' }
const print = {
  sequence: '7490500033117159426',
  price: 555.5,
  volume: '100',
  type: 1,
  time: '2026-12-14 10:00:00.123',
  timestamp: now / 1000,
  pushDataType: 1,
}
const trade = (patch: Record<string, unknown>) =>
  parseTrades({ security, tickerList: [{ ...print, ...patch }] }, symbols, now - 10, now)

test('44 字节小端头和正文摘要独立核对，拆包与粘包无损读取十进制逐笔号', () => {
  const bytes = packet(3011, 456, { retType: 0, s2c: print })
  expect(bytes.subarray(0, 12).toString('hex')).toBe('4654c30b00000100c8010000')
  const body = bytes.subarray(44)
  expect(bytes.readUInt32LE(12)).toBe(body.length)
  expect(bytes.subarray(16, 36)).toEqual(createHash('sha1').update(body).digest())
  expect(bytes.subarray(36, 44)).toEqual(Buffer.alloc(8))
  // Some peers emit int64 as a JSON number. The exact decimal must survive.
  const raw = Buffer.from(body.toString().replace('"' + print.sequence + '"', print.sequence))
  const numeric = Buffer.concat([bytes.subarray(0, 44), raw])
  numeric.writeUInt32LE(raw.length, 12)
  createHash('sha1').update(raw).digest().copy(numeric, 16)
  const reader = new FutuReader()
  const rows: unknown[] = []
  const collect = (id: number, serial: number, value: unknown) => rows.push({ id, serial, value })
  for (const byte of bytes) reader.push(Buffer.from([byte]), collect)
  reader.push(Buffer.concat([bytes, numeric]), collect)
  expect(rows).toEqual(Array(3).fill({ id: 3011, serial: 456, value: { retType: 0, s2c: print } }))
})
test('非 JSON、错误版本、过大包、非 UTF-8 和错摘要均不能解码', () => {
  const bytes = packet(1001, 1, { retType: 0 })
  for (const offset of [0, 1, 6, 7, 15, 16, 35, 45]) {
    const invalid = Buffer.from(bytes)
    invalid[offset] ^= 1
    expect(() => new FutuReader().push(invalid, () => {})).toThrow()
  }
  bytes[47] = 255
  createHash('sha1').update(bytes.subarray(44)).digest().copy(bytes, 16)
  expect(() => new FutuReader().push(bytes, () => {})).toThrow()
})
test('港元正股固定对照，静态资料及本连接订阅均需逐一命中', () => {
  const requested = securities(['0700.HK', '0005.HK', '9988.HK', '1211.HK', '1299.HK'])
  expect(requested.map((row) => row.code)).toEqual(['00700', '00005', '09988', '01211', '01299'])
  for (const list of [[], ['700.HK'], ['80700.HK'], ['0700.HK', '0700.HK'], ['HK.00700']])
    expect(() => securities(list)).toThrow()
  const stocks = (patch: Record<string, unknown>) =>
    verifyStocks(
      {
        staticInfoList: requested.map((security) => ({
          basic: { security, secType: 3, lotSize: 100, exchType: 1, ...patch },
        })),
      },
      requested,
    )
  expect(stocks({})).toBe(true)
  for (const patch of [
    { delisting: true },
    { currency: 'CNY' },
    { secType: 5 },
    { exchType: 2 },
    { security },
  ])
    expect(stocks(patch)).toBe(false)
  const check = (list: typeof requested, own = true) =>
    verifySubscriptions(
      {
        remainQuota: 0,
        totalUsedQuota: 5,
        connSubInfoList: [
          {
            isOwnConnData: own,
            subInfoList: [{ subType: 4, securityList: list }],
          },
        ],
      },
      requested,
    )
  expect(check([...requested].reverse())).toBe(true)
  expect(check(requested, false)).toBe(false)
  expect(check(requested.slice(1))).toBe(false)
  expect(check([security, ...requested.slice(0, 4)])).toBe(false)
})
test('仅限同柜台新鲜自动成交，拒绝缓存、失联回补、延迟、竞价、错时区、精度损失及未知类型', () => {
  expect(trade({})).toEqual([
    {
      type: 'trade',
      tradeId: print.sequence,
      symbol: '0700.HK',
      price: 555.5,
      time: now,
      market: 'HK',
      currency: 'HKD',
      kind: 'stock',
      unit: 'shares',
      size: 100,
    },
  ])
  expect(trade({ type: 4, time: '2026-12-14 10:00:00:123' })).toHaveLength(1)
  for (const patch of [
    { pushDataType: undefined },
    { pushDataType: 2 },
    { pushDataType: 3 },
    { pushDataType: 0 },
    { type: 14 },
    { type: 7 },
    { type: 2 },
    { type: 0 },
    { type: undefined },
    { currency: 'CNY' },
    { sequence: 0 },
    { sequence: '1.5' },
    { sequence: '-1' },
    { sequence: '9223372036854775808' },
    { sequence: Number(print.sequence) },
    { timestamp: now },
    { timestamp: undefined },
    { timestamp: now / 1000 + 1 },
    { time: '2026-12-14 02:00:00.123' },
    { time: '2026-12-14 10:00:00.124' },
    { price: 0 },
    { price: NaN },
    { hpVolume: 50 },
    { volume: '0' },
    { volume: 1e13 },
  ])
    expect(trade(patch)).toEqual([])
  for (const stock of [
    { market: 1, code: '700' },
    { market: 1, code: '80700' },
    { market: 11, code: '00700' },
    { market: 1, code: '00005' },
  ])
    expect(parseTrades({ security: stock, tickerList: [print] }, symbols, now, now)).toEqual([])
  const push = { security, tickerList: [print] }
  expect(parseTrades(push, symbols, now - 1, now + 5001)).toEqual([])
  expect(parseTrades(push, symbols, now + 1, now + 2)).toEqual([])
})
