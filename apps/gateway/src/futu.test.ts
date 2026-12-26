import { once } from 'node:events'
import { createServer, createConnection, type Socket } from 'node:net'
import { expect, test } from 'vitest'
import { HkLive, hkPilotListings, type FeedEvent } from '@marketverse/market-engine/server'
import { futuTransportForSocket } from './futu'
import { FutuReader, packet, securities } from './futuWire'

const symbols = hkPilotListings.map((row) => row.symbol)
const securityList = securities(symbols)
const start = Date.parse('2026-12-14T02:00:00.000Z')
type Call = { id: number; seq: number; body: unknown }
type Scenario =
  | 'ok'
  | 'quota'
  | 'bmp'
  | 'no right'
  | 'disclaimer'
  | 'foreign'
  | 'offline'
  | 'denied'
  | 'invalid'
  | 'reordered'
  | 'encrypted'
async function mock(
  scenario: Scenario,
  run: (env: {
    calls: Call[]
    client: HkLive
    events: FeedEvent[]
    normalized: unknown[]
    step: (ms: number) => void
    push: (id: number, s2c: unknown) => void
    drop: () => void
    count: () => number
  }) => Promise<void>,
) {
  let time = start,
    connections = 0
  const calls: Call[] = [],
    events: FeedEvent[] = [],
    normalized: unknown[] = []
  const sockets = new Set<Socket>()
  let active: Socket | undefined
  const server = createServer((socket) => {
    active = socket
    connections++
    sockets.add(socket)
    socket.on('error', () => {})
    socket.on('close', () => sockets.delete(socket))
    const reader = new FutuReader()
    let own = false
    socket.on('data', (chunk) =>
      reader.push(chunk, (id, seq, body) => {
        calls.push({ id, seq, body })
        const reply = (s2c?: unknown, retType = 0) => {
          const out = packet(id, scenario === 'reordered' ? seq + 1 : seq, {
            retType,
            s2c,
            retMsg: 'PRIVATE_LOCAL_VALUE',
          })
          if (scenario === 'encrypted') out[6] = 0
          socket.write(out.subarray(0, 23))
          socket.write(out.subarray(23))
        }
        switch (id) {
          case 1001:
            return reply({
              serverVer: 1014,
              keepAliveInterval: 10,
              loginUserID: 'PRIVATE_LOCAL_VALUE',
              connAESKey: 'PRIVATE_LOCAL_VALUE',
            })
          case 1002:
            return reply({ marketHK: 3, qotLogined: scenario !== 'offline' })
          case 1005:
            return reply({
              hkQotRight: scenario === 'bmp' ? 1 : scenario === 'no right' ? 5 : 2,
              isNeedAgreeDisclaimer: scenario === 'disclaimer',
            })
          case 3003:
            return reply({
              remainQuota: scenario === 'quota' ? 4 : own ? 0 : 5,
              totalUsedQuota: own ? 5 : 0,
              connSubInfoList: own
                ? [
                    {
                      isOwnConnData: scenario !== 'foreign',
                      usedQuota: 5,
                      subInfoList: [{ subType: 4, securityList }],
                    },
                  ]
                : [],
            })
          case 3202:
            return reply({
              staticInfoList: securityList.map((security) => ({
                basic: {
                  security,
                  secType: scenario === 'invalid' ? 5 : 3,
                  lotSize: 100,
                  exchType: 1,
                  delisting: false,
                },
              })),
            })
          case 3001:
            if (!(body as { c2s: { isSubOrUnSub: boolean } }).c2s.isSubOrUnSub) return
            own = true
            return reply(undefined, scenario === 'denied' ? -1 : 0)
          case 1004:
            return reply({ time: String(Math.floor(time / 1000)) })
          default:
            socket.destroy()
        }
      }),
    )
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('本机回环测试不可用')
  const clock = () => time
  const transport = futuTransportForSocket(
    () => createConnection({ host: '127.0.0.1', port: address.port }),
    clock,
  )
  const client = new HkLive(
    (receive) =>
      transport((value) => {
        normalized.push(value)
        receive(value)
      }),
    clock,
  )
  client.observer = (e) => events.push(e)
  try {
    await run({
      calls,
      client,
      events,
      normalized,
      step: (ms) => (time += ms),
      push: (id, s2c) => active!.write(packet(id, 0, { retType: 0, s2c })),
      drop: () => active!.destroy(),
      count: () => connections,
    })
    expect(JSON.stringify({ events, normalized })).not.toContain('PRIVATE_LOCAL_VALUE')
  } finally {
    client.close()
    for (const socket of sockets) socket.destroy()
    server.close()
    await once(server, 'close')
  }
}
const confirmed = (events: FeedEvent[]) => events.filter((e) => e.kind === 'confirm').length
const until = (check: () => number, n = 1) =>
  expect.poll(check, { timeout: 3000, interval: 15 }).toBe(n)
function pushTrades(code: string, second = 0) {
  const trade = {
    time: '2026-12-14 10:00:' + String(second).padStart(2, '0') + '.000',
    timestamp: start / 1000 + second,
    volume: '200',
    hpVolume: 200,
    price: 314.5,
    sequence: '7490500033117159426',
    pushDataType: 1,
    type: 1,
  }
  return {
    security: { market: 1, code },
    tickerList: [
      { ...trade, pushDataType: 3, price: 1 },
      trade,
      { ...trade, pushDataType: 2, price: 2 },
    ],
  }
}

test('回环 OpenD 只读订阅五股，价格进入 HkLive，补发不覆盖，未核验完整性不产生分钟', async () => {
  await mock('ok', async ({ calls, client, events, normalized, push, step, count }) => {
    expect(await client.read()).toEqual([])
    await until(() => confirmed(events), 5)
    expect(normalized).toEqual(
      symbols.map((symbol) => ({
        type: 'subscribed',
        market: 'HK',
        symbol,
        kind: 'stock',
        currency: 'HKD',
        complete: false,
      })),
    )
    expect(calls.map((c) => c.id)).toEqual([1001, 1002, 1005, 3003, 3202, 3001, 3003])
    expect(calls.map((c) => c.seq)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(calls.map((c) => c.body)).toEqual([
      { c2s: { clientVer: 203, clientID: expect.any(String), recvNotify: true, pushProtoFmt: 1 } },
      { c2s: { userID: '0' } },
      { c2s: { flag: 12 } },
      { c2s: { isReqAllConn: false } },
      { c2s: { securityList } },
      {
        c2s: {
          securityList,
          subTypeList: [4],
          isSubOrUnSub: true,
          isRegOrUnRegPush: true,
          isFirstPush: false,
        },
      },
      { c2s: { isReqAllConn: false } },
    ])
    for (const stock of securityList) push(3011, pushTrades(stock.code))
    await until(() => events.filter((e) => e.kind === 'trade').length, 5)
    expect(await client.read()).toEqual(
      hkPilotListings.map((q) => ({
        id: q.id,
        price: 314.5,
        timestamp: new Date(start).toISOString(),
        mode: 'live',
        source: 'HK · 授权成交',
      })),
    )
    step(8000)
    await until(() => calls.filter((c) => c.id === 1004).length)
    await until(() => Number((normalized.at(-1) as { type: string }).type === 'heartbeat'))
    await expect.poll(async () => (await client.read()).length).toBe(5)
    expect(count()).toBe(1)
    client.close()
    await until(() => calls.filter((c) => c.id === 3001).length, 2)
    expect(calls.at(-1)?.body).toEqual({
      c2s: {
        securityList,
        subTypeList: [4],
        isSubOrUnSub: false,
        isRegOrUnRegPush: false,
        isFirstPush: false,
      },
    })
  })
})

test.each([
  'quota',
  'bmp',
  'no right',
  'disclaimer',
  'foreign',
  'offline',
  'denied',
  'invalid',
  'reordered',
  'encrypted',
] as const)('权限、配额、柜台或协议异常均停止并隔离原始响应 · %s', async (reason) => {
  await mock(reason, async ({ client, calls, events }) => {
    await client.read()
    await until(() => events.filter((e) => e.kind === 'disconnect').length, 5)
    expect(confirmed(events)).toBe(0)
    if (reason !== 'foreign' && reason !== 'denied')
      expect(calls.some((c) => c.id === 3001)).toBe(false)
    const offline = ['offline', 'reordered', 'encrypted'].includes(reason)
    await expect(client.read()).rejects.toMatchObject({
      code: reason === 'quota' ? 'throttled' : offline ? 'offline' : 'unconfigured',
    })
  })
})

test('只由读取触发断线重订，重连清除旧价格，权限撤回立刻停止并拒绝后续推送', async () => {
  await mock('ok', async ({ client, events, push, drop, count, step }) => {
    await client.read()
    await until(() => confirmed(events), 5)
    push(3011, pushTrades('00700'))
    await until(() => events.filter((e) => e.kind === 'trade').length)
    drop()
    await until(() => events.filter((e) => e.kind === 'disconnect').length, 5)
    await expect(client.read()).rejects.toMatchObject({ code: 'offline' })
    step(4000)
    expect(count()).toBe(1)
    expect(await client.read()).toEqual([])
    await until(() => confirmed(events), 10)
    expect(count()).toBe(2)
    push(3011, pushTrades('00700', 4))
    await until(() => events.filter((e) => e.kind === 'trade').length, 2)
    push(1003, { type: 4, qotRight: { hkQotRight: 1 } })
    push(3011, pushTrades('00005', 4))
    await until(() => events.filter((e) => e.kind === 'denied').length, 5)
    expect(events.filter((e) => e.kind === 'trade')).toHaveLength(2)
    await expect(client.read()).rejects.toMatchObject({ code: 'unconfigured' })
  })
})
test('休市和错误柜台在调用连接工厂前即停止', () => {
  let attempts = 0
  const connect = () => {
    attempts++
    throw Error('不应连接')
  }
  const transport = futuTransportForSocket(connect, () => start + 2 * 3600000)
  const stream = transport(() => {})
  expect(() => stream.subscribe(symbols)).toThrow('连续交易时段')
  expect(() => stream.subscribe(['700.HK'])).toThrow('柜台')
  expect(attempts).toBe(0)
})

test('午休前结束本段订阅，不跨时段保留行情，不在后台自动重连', async () => {
  await mock('ok', async ({ client, events, count, step, calls }) => {
    await client.read()
    await until(() => confirmed(events), 5)
    step(2 * 3600000)
    await until(() => events.filter((e) => e.kind === 'disconnect').length, 5)
    await until(() => calls.filter((c) => c.id === 3001).length, 2)
    expect(count()).toBe(1)
  })
})
