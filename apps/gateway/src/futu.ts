import { randomUUID } from 'node:crypto'
import { createConnection, type Socket } from 'node:net'
import { hkTradeSegment } from '@marketverse/market-engine'
import type { HkTransport } from '@marketverse/market-engine/server'
import { z } from 'zod'
import {
  allowed,
  FutuReader,
  identity,
  packet,
  parseTrades,
  quota,
  securities,
  verifyStocks,
  verifySubscriptions,
} from './futuWire'

// Read-only allowlist from futu-api 10.14.7408, common/constant.py and
// common/pb/*.proto. No login, trade, unlock, subscribe-all or purchase API.
const init = 1001,
  state = 1002,
  notify = 1003,
  keepAlive = 1004,
  rights = 1005,
  sub = 3001,
  subInfo = 3003,
  ticker = 3011,
  stocks = 3202
const response = z.object({ retType: z.int(), s2c: z.unknown().optional() })
const welcome = z.object({
  serverVer: z.int().positive(),
  keepAliveInterval: z.int().positive().max(3600),
})
const permissions = z.object({ hkQotRight: allowed, isNeedAgreeDisclaimer: z.literal(false) })
const loggedIn = z.object({ qotLogined: z.literal(true) })
const status = loggedIn.extend({ marketHK: z.int() })
const pong = z.object({ time: z.union([z.string().regex(/^\d{10}$/), z.int().positive()]) })
const message = z.object({
  type: z.int(),
  connectStatus: z.unknown().optional(),
  qotRight: z.unknown().optional(),
})
const rightChange = z.object({ hkQotRight: allowed })
type Receive = Parameters<HkTransport>[0]

export function createFutuTransport(): HkTransport {
  return futuTransportForSocket(() =>
    createConnection({ host: '127.0.0.1', port: 11111, family: 4 }),
  )
}

// The test seam accepts a socket factory, never an address from settings,
// browser requests or the environment. HkLive owns all retry decisions.
export function futuTransportForSocket(
  connect: () => Socket,
  now: () => number = Date.now,
): HkTransport {
  let busy = false
  return (receive: Receive) => {
    const reader = new FutuReader()
    const selected = new Set<string>()
    let socket: Socket | undefined, timer: ReturnType<typeof setInterval> | undefined
    let closed = false,
      requested = false,
      confirmed = false
    let serial = 0,
      expected = 0,
      expectedSerial = 0,
      beatSerial = 0,
      beatAt = 0,
      interval = 0,
      since = 0
    let segment: number | undefined
    const send = (id: number, c2s: object) => {
      if (!socket?.writable || socket.writableLength > 65536 || serial >= 0xffffffff)
        throw Error('行情连接不可写')
      socket.write(packet(id, ++serial, { c2s }))
      return serial
    }
    const request = (id: number, c2s: object) => {
      expected = id
      expectedSerial = send(id, c2s)
    }
    const change = (symbols: readonly string[], on: boolean) => ({
      securityList: securities(symbols),
      subTypeList: [4],
      isSubOrUnSub: on,
      isRegOrUnRegPush: on,
      isFirstPush: false,
    })
    const release = (symbols: readonly string[]) => {
      if (!requested || !socket?.writable || !symbols.length) return
      // OpenD may defer releasing a short-lived subscription until the
      // minute is up. Never cancel other symbols or another connection.
      send(sub, change(symbols, false))
    }
    const close = () => {
      if (closed) return
      closed = true
      clearInterval(timer)
      if (!socket) return
      busy = false
      try {
        release([...selected])
        socket.destroySoon()
      } catch {
        socket.destroy()
      }
      selected.clear()
    }
    const fail = (type: 'denied' | 'disconnect' | 'throttled' = 'disconnect') => {
      if (closed) return
      const list = [...selected]
      close()
      if (type === 'denied') {
        for (const symbol of list) receive({ ...identity(symbol), type })
      } else if (type === 'throttled') receive({ type, retryAfterMs: 60000 })
      else receive({ type })
    }
    const beat = () => {
      const at = now()
      if (at < beatAt || hkTradeSegment(at) !== segment || at - beatAt > interval + 6000)
        return fail()
      if (!beatSerial && at - beatAt >= interval) {
        beatAt = at
        beatSerial = send(keepAlive, { time: String(Math.floor(at / 1000)) })
      }
    }
    const notice = (data: unknown) => {
      const n = message.parse(data)
      if (n.type === 4 && !rightChange.safeParse(n.qotRight).success) return fail('denied')
      if (n.type === 3 && !loggedIn.safeParse(n.connectStatus).success) return fail()
      if (n.type === 1) return fail()
    }
    function read(id: number, seq: number, raw: unknown) {
      if (closed) return
      const { retType, s2c } = response.parse(raw)
      if (id === notify || id === ticker) {
        if (retType !== 0) return fail()
        if (id === notify) return notice(s2c)
        if (!confirmed) return
        const at = now()
        if (segment !== hkTradeSegment(at)) return fail()
        for (const trade of parseTrades(s2c, selected, since, at)) {
          if (closed) break
          receive(trade)
        }
        return
      }
      if (id === keepAlive) {
        if (!beatSerial || seq !== beatSerial || retType !== 0) return fail()
        if (Math.abs(now() - Number(pong.parse(s2c).time) * 1000) > 15000) return fail()
        beatSerial = 0
        receive({ type: 'heartbeat' })
        return
      }
      if (id !== expected || seq !== expectedSerial || !expected) return fail()
      expected = 0
      if (retType !== 0)
        return fail(retType === -1 && (id === rights || id === sub) ? 'denied' : 'disconnect')
      const list = [...selected]
      switch (id) {
        case init: {
          const greeting = welcome.parse(s2c)
          interval = Math.min(8000, greeting.keepAliveInterval * 800)
          beatAt = now()
          timer = setInterval(() => {
            try {
              beat()
            } catch {
              fail()
            }
          }, 250)
          timer.unref()
          return request(state, { userID: '0' })
        }
        case state: {
          const result = status.safeParse(s2c)
          if (!result.success || result.data.marketHK !== (segment! % 2 === 0 ? 3 : 5))
            return fail()
          // UserInfoField_QotRight | UserInfoField_Disclaimer. No profile,
          // keys, account positions or transaction details are requested.
          return request(rights, { flag: 4 | 8 })
        }
        case rights:
          if (!permissions.safeParse(s2c).success) return fail('denied')
          return request(subInfo, { isReqAllConn: false })
        case subInfo:
          if (!requested) {
            if (quota.parse(s2c).remainQuota < list.length) return fail('throttled')
            return request(stocks, { securityList: securities(list) })
          }
          if (!verifySubscriptions(s2c, securities(list))) return fail('denied')
          since = now()
          confirmed = true
          for (const symbol of list) {
            if (closed) break
            receive({ ...identity(symbol), type: 'subscribed', complete: false })
          }
          return
        case stocks:
          if (!verifyStocks(s2c, securities(list))) return fail('denied')
          requested = true
          return request(sub, change(list, true))
        case sub:
          return request(subInfo, { isReqAllConn: false })
      }
    }
    return {
      subscribe(symbols) {
        securities(symbols)
        if (closed || busy || socket) throw Error('行情连接已使用')
        segment = hkTradeSegment(now())
        if (segment === undefined) throw Error('不在港股连续交易时段')
        for (const s of symbols) selected.add(s)
        socket = connect()
        busy = true
        socket.setNoDelay(true)
        socket.setTimeout(14000)
        socket.once('timeout', () => fail())
        socket.once('error', () => fail())
        socket.once('close', () => fail())
        socket.once('end', () => fail())
        socket.once('connect', () => {
          if (closed) return
          // Do not override packetEncAlgo or negotiate a downgrade. Servers
          // requiring a token, RSA or encrypted frames are unsupported.
          try {
            request(init, {
              clientVer: 203,
              clientID: randomUUID(),
              recvNotify: true,
              pushProtoFmt: 1,
            })
          } catch {
            fail()
          }
        })
        socket.on('data', (bytes) => {
          if (closed) return
          try {
            reader.push(bytes, read)
          } catch {
            fail()
          }
        })
      },
      unsubscribe(symbols) {
        if (closed) return
        const list = [...new Set(symbols)].filter((s) => selected.has(s))
        if (!list.length) return
        if (!confirmed || list.length === selected.size) return close()
        for (const symbol of list) selected.delete(symbol)
        // A partial close also invalidates this generation's confirmation.
        // The HkLive owner will create an independent connection on demand.
        try {
          release(list)
        } finally {
          fail()
        }
      },
      close,
    }
  }
}
