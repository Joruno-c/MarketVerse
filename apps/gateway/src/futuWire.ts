import { createHash } from 'node:crypto'
import { hkTradeSegment } from '@marketverse/market-engine'
import { hkPilotListings } from '@marketverse/market-engine/server'
import { z } from 'zod'

// APIProtoHeader and Qot_Common.proto in futu-api 10.14.7408.
// https://openapi.futunn.com/futu-api-doc/ftapi/protocol.html
const headerSize = 44
const maxBody = 256 * 1024
const utf8 = new TextDecoder('utf-8', { fatal: true })
const digest = (data: Buffer) => createHash('sha1').update(data).digest()
export function packet(id: number, serial: number, value: unknown) {
  const body = Buffer.from(JSON.stringify(value))
  if (body.length > maxBody) throw Error('行情包过大')
  const header = Buffer.alloc(headerSize)
  header.write('FT')
  header.writeUInt32LE(id, 2)
  header[6] = 1 // ProtoFmt_Json
  header.writeUInt32LE(serial, 8)
  header.writeUInt32LE(body.length, 12)
  digest(body).copy(header, 16)
  return Buffer.concat([header, body])
}

// Preserve the raw decimal lexeme when a peer sends an int64 as a JSON
// number instead of the usual string. Older runtimes reject lossy values.
function decode(body: Buffer): unknown {
  return JSON.parse(
    utf8.decode(body),
    (key: string, value: unknown, context?: { source?: string }) => {
      if (key === 'sequence' && typeof value === 'number') return context?.source ?? value
      return value
    },
  )
}
export class FutuReader {
  private header = Buffer.alloc(headerSize)
  private body?: Buffer
  private offset = 0
  // One bounded partial frame, including for arbitrarily fragmented input.
  push(bytes: Buffer, onPacket: (id: number, serial: number, value: unknown) => void) {
    let pos = 0
    while (pos < bytes.length) {
      const dest = this.body ?? this.header
      const n = bytes.copy(dest, this.offset, pos, pos + dest.length - this.offset)
      pos += n
      this.offset += n
      if (this.offset !== dest.length) continue
      this.offset = 0
      const h = this.header
      if (!this.body) {
        const len = h.readUInt32LE(12)
        if (h[0] !== 70 || h[1] !== 84 || h[6] !== 1 || h[7] !== 0 || len < 2 || len > maxBody)
          throw Error('不支持的 OpenD 帧')
        this.body = Buffer.alloc(len)
        continue
      }
      this.body = undefined
      if (!digest(dest).equals(h.subarray(16, 36))) throw Error('OpenD 帧校验失败')
      onPacket(h.readUInt32LE(2), h.readUInt32LE(8), decode(dest))
    }
  }
}

// The wire Security carries no currency. Only this exact mapping from
// HKD counters to HKEX Main Board stock codes is valid, never a numeric alias.
const codes = new Map([
  ['0700.HK', '00700'],
  ['9988.HK', '09988'],
  ['0005.HK', '00005'],
  ['1299.HK', '01299'],
  ['1211.HK', '01211'],
])
export function securities(symbols: readonly string[]) {
  if (!symbols.length || symbols.length > codes.size || new Set(symbols).size !== symbols.length)
    throw Error('柜台清单无效')
  return symbols.map((symbol) => {
    const code = codes.get(symbol)
    if (
      !code ||
      !hkPilotListings.some((q) => q.symbol === symbol && q.id === 'HKEX:stock:' + symbol + ':HKD')
    )
      throw Error('未核实的柜台')
    return { market: 1 as const, code }
  })
}
export const identity = (symbol: string) => ({
  symbol,
  kind: 'stock',
  market: 'HK',
  currency: 'HKD',
})
const security = z.object({
  market: z.literal(1),
  code: z.string().regex(/^\d{5}$/),
  currency: z.literal('HKD').optional(),
})
type Security = z.infer<typeof security>
function exact(list: Security[], wanted: Security[]) {
  const names = new Set(list.map((s) => s.code))
  return (
    list.length === wanted.length &&
    names.size === wanted.length &&
    wanted.every((s) => names.has(s.code))
  )
}
const basic = z.object({
  security,
  secType: z.literal(3),
  exchType: z.union([z.literal(1), z.literal(3)]),
  delisting: z.literal(false).optional(),
  currency: z.literal('HKD').optional(),
  lotSize: z.int().positive(),
})
const staticData = z.object({ staticInfoList: z.array(z.object({ basic })).max(5) })
export function verifyStocks(value: unknown, wanted: Security[]) {
  const result = staticData.safeParse(value)
  return (
    result.success &&
    exact(
      result.data.staticInfoList.map((r) => r.basic.security),
      wanted,
    )
  )
}
export const quota = z.object({
  remainQuota: z.int().nonnegative(),
  totalUsedQuota: z.int().nonnegative(),
})
const subscriptions = quota.extend({
  connSubInfoList: z
    .array(
      z.object({
        isOwnConnData: z.literal(true),
        subInfoList: z
          .array(z.object({ subType: z.literal(4), securityList: z.array(security).max(5) }))
          .length(1),
      }),
    )
    .length(1),
})
export function verifySubscriptions(value: unknown, wanted: Security[]) {
  const result = subscriptions.safeParse(value)
  return result.success && exact(result.data.connSubInfoList[0].subInfoList[0].securityList, wanted)
}
export const allowed = z.union([z.literal(2), z.literal(3), z.literal(4)]) // HK LV1, LV2, SF
const positiveLong = z
  .union([z.string().regex(/^[1-9]\d{0,18}$/), z.int().positive()])
  .transform(String)
  .refine((value) => value.length < 19 || value <= '9223372036854775807')
const ticker = z.object({
  sequence: positiveLong,
  pushDataType: z.literal(1), // no cache or disconnect backfill
  type: z.union([z.literal(1), z.literal(4)]), // automatic matches only
  time: z.string().max(23),
  timestamp: z.number().positive(),
  price: z.number().positive().max(1e9),
  volume: positiveLong,
  hpVolume: z.int().positive().optional(),
  currency: z.literal('HKD').optional(),
})
const push = z.object({
  security,
  currency: z.literal('HKD').optional(),
  tickerList: z.array(z.unknown()).max(1024),
})
export function parseTrades(
  value: unknown,
  selected: ReadonlySet<string>,
  from: number,
  now: number,
) {
  const result = push.safeParse(value)
  if (!result.success) return []
  const { security: stock, tickerList } = result.data
  const symbol = [...selected].find((s) => codes.get(s) === stock.code)
  if (!symbol) return []
  const segment = hkTradeSegment(now)
  if (segment === undefined) return []
  return tickerList.flatMap((raw) => {
    const parsed = ticker.safeParse(raw)
    if (!parsed.success) return []
    const t = parsed.data
    const size = Number(t.volume)
    if (size > 1e12 || (t.hpVolume !== undefined && size !== t.hpVolume)) return []
    const time = Math.round(t.timestamp * 1000)
    if (
      !Number.isSafeInteger(time) ||
      time < from ||
      time > now ||
      now - time > 5000 ||
      hkTradeSegment(time) !== segment
    )
      return []
    // The SDK exposes HK local text and Unix seconds. Check both without
    // falling back to the host's local timezone or guessing timestamp units.
    const local = new Date(time + 8 * 3600000).toISOString().slice(0, 23).replace('T', ' ')
    if (t.time !== local.slice(0, 19) && t.time !== local && t.time !== local.replace('.', ':'))
      return []
    return [
      {
        ...identity(symbol),
        type: 'trade',
        time,
        tradeId: t.sequence,
        price: t.price,
        size,
        unit: 'shares',
      },
    ]
  })
}
