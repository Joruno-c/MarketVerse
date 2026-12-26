import { expect, it, vi } from 'vitest'
import { hkTradeSegment, ProviderError } from '@marketverse/market-engine'
import { HkLive, type HkTransport } from '@marketverse/market-engine/server'
import { fixturePilot, pilotMain } from './hkPilot'
it('无参数与未获准试点只给出用法或待验，拒绝在命令行传入配置', async () => {
  const lines: string[] = []
  const out = (line: string) => lines.push(line)
  expect(await pilotMain([], out)).toBe(2)
  const provider = vi.fn(() => undefined)
  const disabled = { provider, now: Date.now, wait: async () => undefined }
  expect(await pilotMain(['--live'], out, disabled)).toBe(2)
  expect(await pilotMain(['--observe'], out, disabled)).toBe(2)
  expect(await pilotMain(['--observe', 'secret-data'], out, disabled)).toBe(2)
  expect(await pilotMain(['--live', '--fixture'], out, disabled)).toBe(2)
  expect(provider).toHaveBeenCalledTimes(2)
  expect(await pilotMain(['--fixture', 'secret-data'], out)).toBe(2)
  expect(lines.join('')).not.toContain('secret-data')
  expect(lines.join('')).toContain('未核实')
})
it('港元柜台 5 × 2，上午下午独立重订，按港股交易日分开，释放连接，汇总不含逐笔', async () => {
  const days = await fixturePilot()
  expect(days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-15'])
  const cells = days.flatMap((d) => d.cells)
  expect(cells).toHaveLength(10)
  for (const day of days) {
    expect(day.closed).toBe(true)
    expect(day.segments).toBe(2)
    for (const cell of day.cells) {
      expect(cell).toMatchObject({
        subscriptions: 2,
        confirmed: 2,
        denied: 0,
        minutes: 328,
        mismatches: 0,
        p95ReceiptMs: 100,
        p95AppliedMs: null,
        quota: null,
        issues: [],
        continuous: true,
      })
      expect(cell.trades).toBe(330)
    }
  }
  const report = JSON.stringify(days)
  for (const key of ['fingerprint', 'tradeId', 'API_KEY', 'price', 'sample-raw', 'HKEX:stock'])
    expect(report).not.toContain(key)
})
it('演练跨段断线、退避、缺成交和不一致，不能把不完整交易日记为通过', async () => {
  const [first, second] = await fixturePilot(true)
  expect(first.closed && second.closed).toBe(true)
  expect(first.cells[0].issues).toContain('连接中断')
  expect(second.cells[0].issues).toContain('限流')
  expect(second.cells[1].issues).toContain('无有效成交')
  expect(second.cells[1].minutes).toBe(0)
  expect(second.cells[2].issues).toContain('分钟不一致')
  expect(second.cells[2].mismatches).toBeGreaterThan(0)
  for (const cell of first.cells.concat(second.cells)) expect(cell.continuous).toBe(false)
})
it('离线命令以显式合成标签输出两天摘要及独立故障演练', async () => {
  const lines: string[] = []
  expect(await pilotMain(['--fixture'], (line) => lines.push(line))).toBe(0)
  expect(lines).toHaveLength(1)
  const summary = JSON.parse(lines[0])
  expect(summary.mode).toContain('合成')
  expect(summary.days).toHaveLength(2)
  expect(summary.drill).toHaveLength(2)
})

// A real HkLive instance, in-memory transport and explicit virtual clock. This
// never consults the operator's environment, opens a socket or spends quota.
const day = '2026-12-14'
const opening = Date.parse(day + 'T01:30:00.000Z')
function fieldFixture({
  start = opening,
  complete = false,
  quota = 5,
  counters = 5,
  active = 5,
  deny = false,
  loseConnection = false,
  unknownSize = false,
}: {
  start?: number
  complete?: boolean
  quota?: number
  counters?: number
  active?: number
  deny?: boolean
  loseConnection?: boolean
  unknownSize?: boolean
} = {}) {
  let clock = start
  let publish: Parameters<HkTransport>[0] | undefined
  let symbols: readonly string[] = []
  let sent = -1
  const opens: number[] = []
  const closes: number[] = []
  const unsubscribes: number[] = []
  const identity = (symbol: string) => ({ market: 'HK', currency: 'HKD', kind: 'stock', symbol })
  const stream = new HkLive(
    (send) => {
      opens.push(clock)
      publish = send
      return {
        subscribe(list) {
          symbols = list.slice(0, counters)
          for (const symbol of symbols) {
            const base = identity(symbol)
            send(
              deny && symbol === symbols[0]
                ? { ...base, type: 'denied' }
                : { ...base, type: 'subscribed', complete },
            )
          }
        },
        unsubscribe() {
          unsubscribes.push(clock)
          publish = undefined
        },
        close() {
          closes.push(clock)
        },
      }
    },
    () => clock,
  )
  const runtime = {
    provider: () => ({ stream, quota, complete }),
    now: () => clock,
    async wait(ms: number) {
      clock += ms
      if (!publish) return
      if (loseConnection && clock >= start + 2000) return publish({ type: 'disconnect' })
      publish({ type: 'heartbeat' })
      if (!publish) return // Stale heartbeat may have synchronously closed the connection.
      const minute = Math.floor(clock / 60000)
      if (sent === minute || hkTradeSegment(clock) === undefined) return
      sent = minute
      for (const [i, symbol] of symbols.slice(0, active).entries()) {
        const tick = {
          ...identity(symbol),
          type: 'trade',
          price: 987.654321,
          time: clock - 50,
          tradeId: 'private-sequence-' + minute,
          unit: 'shares',
          size: unknownSize ? [undefined, -2, '300', 1.1, 0][i] : 100,
        }
        publish(tick)
        publish(tick)
      }
    },
  }
  const run = async (mode = '--observe') => {
    const lines: string[] = []
    const code = await pilotMain([mode], (line) => lines.push(line), runtime)
    expect(lines).toHaveLength(1)
    const text = lines[0]
    for (const raw of [
      'HKEX:',
      '0700.HK',
      'private-sequence',
      '987.654321',
      'tradeId',
      'fingerprint',
      'sensitive-provider',
      'API_KEY',
    ]) {
      expect(text).not.toContain(raw)
    }
    expect(text).toContain('另测')
    expect(stream.observer).toBeUndefined()
    expect(unsubscribes).toEqual(closes)
    return { code, text }
  }
  return { stream, runtime, run, opens, closes }
}

it('生产开关缺失不会联网，配额不足或有限逐笔不能通过 --live', async () => {
  for (const quota of [0, 4, 5.5, NaN, Infinity]) {
    const f = fieldFixture({ quota, complete: true })
    for (const mode of ['--observe', '--live']) {
      const result = await f.run(mode)
      expect(result.code).toBe(2)
      expect(result.text).toContain('额度')
    }
    expect(f.opens).toEqual([])
  }
  const openD = fieldFixture()
  const result = await openD.run('--live')
  expect(result.code).toBe(2)
  expect(result.text).toContain('有限逐笔不能证明')
  expect(openD.opens).toEqual([])
})

it.each([
  '2026-12-14T01:15:00Z',
  '2026-12-14T03:59:01Z',
  '2026-12-14T04:30:00Z',
  '2026-12-14T07:59:01Z',
  '2026-12-14T08:01:00Z',
  '2026-12-14T08:09:00Z',
  '2026-12-24T05:00:00Z',
  '2026-12-25T02:00:00Z',
  '2026-12-26T02:00:00Z',
  '2035-12-14T02:00:00Z',
])('竞价、午休、短市、收市、节假日、未知年份或不足一分钟时不连接 %s', async (stamp) => {
  const f = fieldFixture({ start: Date.parse(stamp) })
  expect((await f.run()).code).toBe(2)
  expect(f.opens).toEqual([])
})

it('短检须在相同连接确认五个柜台及至少一笔新成交，十五秒内失败即释放', async () => {
  for (const options of [{ counters: 4 }, { active: 0 }, { deny: true }]) {
    const f = fieldFixture(options)
    const { code, text } = await f.run()
    expect(code).toBe(1)
    expect(JSON.parse(text)).toMatchObject({ dayEvidence: false, windows: [{ passed: false }] })
    expect(f.opens).toEqual([opening])
    expect(f.closes).toEqual([opening + (options.deny ? 0 : 15000)])
  }
})

it('受限观察仅核验当前新成交，未知股数不补零，不生成分钟、全日或前台延迟凭据', async () => {
  const start = Date.parse(day + 'T05:00:00Z')
  const f = fieldFixture({ unknownSize: true, start })
  const { code, text } = await f.run()
  expect(code).toBe(0)
  const report = JSON.parse(text)
  expect(report).toMatchObject({
    date: day,
    dayEvidence: false,
    segments: 1,
    release: '待验',
    windows: [{ confirmed: 5, fresh: 5, passed: true }],
  })
  expect(report.cells).toHaveLength(5)
  for (const cell of report.cells)
    expect(cell).toMatchObject({
      trades: 1,
      unknownSize: 1,
      confirmed: 1,
      subscriptions: 1,
      duplicates: 1,
      minutes: 0,
      continuous: false,
      p95AppliedMs: null,
      receiptSamples: 1,
      p95ReceiptMs: 50,
      quota: 5,
    })
  expect(f.opens).toEqual([start])
  expect(f.closes).toEqual([start + 60000])
})

it('一柜台新成交足够完成短检，不能把其余四个柜台当成有成交', async () => {
  const f = fieldFixture({ active: 1 })
  const { code, text } = await f.run()
  expect(code).toBe(0)
  const report = JSON.parse(text)
  expect(report.windows[0].fresh).toBe(1)
  expect(report.cells[1]).toMatchObject({ trades: 0, receiptSamples: 0, p95ReceiptMs: null })
  expect(report.cells[1].issues).toContain('无有效成交')
})

it('短检后断流即结束，不自动创建新连接或继续午后段', async () => {
  for (const mode of ['--observe', '--live']) {
    const f = fieldFixture({ loseConnection: true, complete: true })
    const { code, text } = await f.run(mode)
    expect(code).toBe(1)
    expect(JSON.parse(text)).toMatchObject({
      dayEvidence: false,
      windows: [{ passed: true, failure: '连接中断' }],
    })
    expect(f.opens).toEqual([opening])
    expect(f.closes).toEqual([opening + 2000])
  }
})

it('限流与未授权不重试，观察终止或工厂抛错时原始错误不可见', async () => {
  for (const problem of ['throttled', 'unconfigured'] as const) {
    const f = fieldFixture()
    const read = f.stream.read.bind(f.stream)
    f.stream.read = async () => {
      await read()
      throw new ProviderError(problem, 1000)
    }
    const { code, text } = await f.run()
    expect(code).toBe(1)
    expect(text).toContain(problem === 'throttled' ? '限流' : '权限')
    expect(f.closes).toEqual([opening])
  }
  for (const phase of ['wait', 'provider'] as const) {
    const f = fieldFixture()
    f.runtime[phase] = () => {
      throw Error('sensitive-provider')
    }
    expect((await f.run()).code).toBe(1)
    expect(f.closes).toEqual(phase === 'provider' ? [] : [opening])
  }
})

it('错误来源或旧价不能作为新成交，未取到完整分钟时不出具单日技术证据', async () => {
  for (const reason of ['source', 'time']) {
    const f = fieldFixture()
    const read = f.stream.read.bind(f.stream)
    f.stream.read = async () => {
      const rows = await read()
      if (rows.length) {
        if (reason === 'source') rows[0].source = 'sensitive-provider'
        else rows[0].timestamp = new Date(opening - 1).toISOString()
      }
      return rows
    }
    expect((await f.run()).code).toBe(1)
    expect(f.closes).toEqual([opening + 1000])
  }
  const f = fieldFixture({ complete: true, active: 1 })
  const { code, text } = await f.run('--live')
  expect(code).toBe(1)
  expect(JSON.parse(text).dayEvidence).toBe(false)
})

it('完整交易日不可迟到补录或提早连接，开盘短检失败后不得继续', async () => {
  for (const start of [opening - 60001, opening + 1]) {
    const f = fieldFixture({ complete: true, start })
    expect((await f.run('--live')).code).toBe(2)
    expect(f.opens).toEqual([])
  }
  const f = fieldFixture({ complete: true, start: opening - 60000, active: 0 })
  expect((await f.run('--live')).code).toBe(1)
  expect(f.opens).toEqual([opening])
  expect(f.closes).toEqual([opening + 15000])
})

it.each([
  [day, 2],
  ['2026-12-24', 1],
] as const)('授权完整能力的虚拟时钟按 %s 官方时段逐段检查并在收市释放', async (date, segments) => {
  const morning = Date.parse(date + 'T01:30:00Z')
  const f = fieldFixture({ complete: true, start: morning - 15000 })
  const { code, text } = await f.run('--live')
  expect(code).toBe(0)
  const report = JSON.parse(text)
  expect(report).toMatchObject({ dayEvidence: true, release: '待验', segments })
  expect(report.windows).toHaveLength(segments)
  for (const result of report.windows)
    expect(result).toMatchObject({ confirmed: 5, fresh: 5, passed: true })
  expect(f.opens).toEqual([morning, Date.parse(date + 'T05:00:00Z')].slice(0, segments))
  expect(f.closes).toEqual(
    [Date.parse(date + 'T04:00:00Z'), Date.parse(date + 'T08:00:00Z')].slice(0, segments),
  )
  for (const cell of report.cells)
    expect(cell).toMatchObject({
      confirmed: segments,
      subscriptions: segments,
      continuous: true,
      p95AppliedMs: null,
      mismatches: 0,
      minutes: segments === 2 ? 328 : 149,
    })
})

it('只接纳预排程首个轮询内的微小偏差，实际迟到毫秒与首段未完整分钟均如实保留', async () => {
  const morning = Date.parse('2026-12-24T01:30:00Z')
  for (const lag of [5, 1001]) {
    const f = fieldFixture({ complete: true, start: morning - 5000 })
    const wait = f.runtime.wait
    f.runtime.wait = async (ms) => wait(ms + (f.runtime.now() < morning ? lag : 0))
    const { code, text } = await f.run('--live')
    const report = JSON.parse(text)
    if (lag === 5) {
      expect(code).toBe(0)
      expect(f.opens).toEqual([morning + 5])
      expect(report.windows[0].startLagMs).toBe(5)
      for (const cell of report.cells) expect(cell.minutes).toBe(148)
    } else {
      expect(code).toBe(1)
      expect(f.opens).toEqual([])
      expect(report.dayEvidence).toBe(false)
    }
  }
})

it('整机挂起跨过收尾时间时不把短检成功视作连续观察', async () => {
  const f = fieldFixture()
  const wait = f.runtime.wait
  f.runtime.wait = async (ms) => wait(f.runtime.now() > opening ? 61000 : ms)
  const { code, text } = await f.run()
  expect(code).toBe(1)
  expect(JSON.parse(text).windows[0]).toMatchObject({ passed: true, failure: '观察间隔异常' })
  expect(f.opens).toEqual([opening])
  expect(f.closes).toHaveLength(1)
})

it('即使其它分钟正常，复权口径、覆盖标记或未能交叉核对的分钟仍会阻止单日出证', async () => {
  const morning = Date.parse('2026-12-24T01:30:00Z')
  const f = fieldFixture({ complete: true, start: morning })
  const read = f.stream.read.bind(f.stream)
  f.stream.read = async () => {
    const rows = await read()
    for (const [i, row] of rows.entries()) {
      const m = row.minutes
      if (!m || m.current.start !== morning) continue
      if (i === 0) m.basis = 'split:2'
      if (i === 1) m.coverage = 'sensitive-provider'
      if (i === 2) m.unit = 'base'
      if (i === 3) m.current.volume = 0
      if (i === 4) m.current.volume += 1
    }
    return rows
  }
  const { code, text } = await f.run('--live')
  expect(code).toBe(1)
  const report = JSON.parse(text)
  expect(report.dayEvidence).toBe(false)
  for (const cell of report.cells) {
    expect(cell.minutes).toBe(148)
    expect(cell.continuous).toBe(false)
  }
  expect(report.cells[2].issues).toContain('分钟未能独立核对')
  expect(report.cells[4].mismatches).toBe(1)
})

it('若上游错误声明完整性而实际只推最新成交，不能用非完整流生成分钟证据', async () => {
  const f = fieldFixture({ complete: false, start: Date.parse('2026-12-24T01:30:00Z') })
  f.runtime.provider = () => ({ stream: f.stream, complete: true, quota: 5 })
  const { code, text } = await f.run('--live')
  expect(code).toBe(1)
  const report = JSON.parse(text)
  expect(report.dayEvidence).toBe(false)
  for (const cell of report.cells) expect(cell).toMatchObject({ minutes: 0, continuous: false })
})
