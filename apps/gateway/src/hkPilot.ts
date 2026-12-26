import { resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { hkTradeSegment, ProviderError } from '@marketverse/market-engine'
import {
  HkLive,
  hkLiveSource,
  hkPilotListings,
  tradingHours,
  type FeedEvent,
  type FeedObserver,
} from '@marketverse/market-engine/server'
import type { RealRow } from '@marketverse/shared'
import { FeedDiagnostics } from './feedDiagnostics'

// An observation driver, deliberately separate from the application's provider
// selection and minute archive. Never collect a portfolio, raw frame or secret.
type Observation = {
  now: () => number
  wait: (ms: number) => Promise<void>
  stream: { read(): Promise<RealRow[]>; close(): void; observer?: FeedObserver }
}
type PilotProvider = { complete: boolean; quota: number; stream: Observation['stream'] }
type Runtime = Omit<Observation, 'stream'> & {
  provider: () => PilotProvider | undefined | Promise<PilotProvider | undefined>
}
type Field = { mode: 'observe' | 'live'; quota: number }
const shortCheckMs = 15_000
const pollMs = 1_000
const observationMs = 60_000
const appliedNotice = '前台采纳延迟须另测，收件延迟不能代替。'
const limitedNotice = '有限逐笔不能证明完整分钟或完整交易日。'
function percentile(samples: number[]) {
  if (!samples.length) return null
  samples.sort((a, b) => a - b)
  return samples[Math.ceil(0.95 * samples.length) - 1]
}
function record(slot: number) {
  return {
    slot,
    subscriptions: 0,
    confirmed: 0,
    denied: 0,
    duplicates: 0,
    rejected: 0,
    trades: 0,
    receipts: [] as number[],
    issues: new Set<string>(),
    checked: new Set<number>(),
    different: new Set<number>(),
    previous: 0,
    lastConfirmed: false,
    unknownSize: 0,
  }
}
function tradingSegments(date: string) {
  const start = Date.parse(date + 'T00:00:00Z')
  const schedule = tradingHours('HK', start)
  if (
    !Number.isSafeInteger(start) ||
    typeof schedule !== 'object' ||
    new Date(start).toISOString().slice(0, 10) !== date
  )
    throw new Error('未核实的交易日')
  const sessions = [[schedule.open, Math.min(schedule.close, start + 4 * 3600000)]]
  if (schedule.close > start + 5 * 3600000) sessions.push([start + 5 * 3600000, schedule.close])
  return sessions
}

// Observe a normalized trade only after its counter was requested and confirmed
// on this connection. A ticker, acknowledgement or cached row is not a trade.
// Keep just one mark per counter in memory until the next read. No raw frame
// or identifier from the transport may enter the report.
function fieldCheck(from: number, now: Observation['now']) {
  const requested = new Set<string>()
  const confirmed = new Map<string, number>()
  const latest = new Map<
    string,
    { time: number; price: number; receipt: number; sampled: boolean }
  >()
  const check = { passed: false, confirmed: 0, fresh: 0 }
  const segment = hkTradeSegment(from)
  let failure: string | undefined
  function stop(reason: string) {
    failure ??= reason
  }
  function event(e: FeedEvent, entry: ReturnType<typeof record>) {
    const { id, kind, receivedAtMs } = e
    if (!Number.isSafeInteger(receivedAtMs) || receivedAtMs > now()) return stop('时钟异常')
    if (kind === 'request') {
      if (requested.has(id)) return stop('重复订阅')
      requested.add(id)
    } else if (kind === 'confirm' && requested.has(id) && !confirmed.has(id)) {
      confirmed.set(id, receivedAtMs)
    } else if (kind === 'denied') stop('无权限')
    else if (kind === 'disconnect' || kind === 'gap') stop('连接中断')
    else if (kind === 'correction') stop('分钟更正')
    else if (kind === 'trade') {
      if (
        !Number.isSafeInteger(e.time) ||
        e.time < (confirmed.get(id) ?? Infinity) ||
        e.time > receivedAtMs ||
        hkTradeSegment(e.time) !== segment ||
        !Number.isFinite(e.price) ||
        e.price <= 0
      )
        return stop('缺少有效的本段确认或成交')
      entry.trades++
      if (
        typeof e.volume !== 'number' ||
        !Number.isSafeInteger(e.volume) ||
        e.volume <= 0 ||
        e.volume > 1e12
      )
        entry.unknownSize++
      if (e.latest) {
        if ((latest.get(id)?.time ?? 0) > e.time) return stop('时间异常或旧价')
        latest.set(id, { time: e.time, price: e.price, receipt: receivedAtMs, sampled: false })
      }
    }
  }
  function rows(values: RealRow[], records: Map<string, ReturnType<typeof record>>) {
    const at = now()
    const visible = new Set<string>()
    for (const row of values) {
      const r = records.get(row.id)
      const mark = latest.get(row.id)
      if (
        !r ||
        !mark ||
        visible.has(row.id) ||
        row.mode !== 'live' ||
        row.source !== hkLiveSource ||
        row.price !== mark.price ||
        Date.parse(row.timestamp) !== mark.time ||
        mark.receipt > at
      )
        return stop('柜台、来源或成交对应异常')
      visible.add(row.id)
      if (!mark.sampled) {
        r.receipts.push(mark.receipt - mark.time)
        mark.sampled = true
      }
    }
    if (check.passed || failure) return
    // Use receipt timestamps, not the timer's wake-up instant. A delayed
    // poll must not admit a print or confirmation received after the deadline.
    const deadline = from + shortCheckMs
    check.confirmed = [...confirmed.values()].filter((receipt) => receipt <= deadline).length
    check.fresh = [...visible].filter((id) => {
      const mark = latest.get(id)!
      return mark.receipt <= deadline && at - mark.time <= shortCheckMs
    }).length
    if (at < deadline + pollMs && check.confirmed === 5 && check.fresh > 0) check.passed = true
    else if (at >= deadline) stop(check.confirmed < 5 ? '五柜台订阅确认超时' : '短检未见有效新成交')
  }
  return { event, rows, check, stop, failure: () => failure }
}

export async function observePilotDay(date: string, observation: Observation) {
  return observe(date, tradingSegments(date), observation)
}
async function observe(
  date: string,
  sessions: number[][],
  { now, wait, stream }: Observation,
  field?: Field,
) {
  const records = new Map(hkPilotListings.map((q, i) => [q.id, record(i + 1)]))
  const windows: {
    startedAt: string
    endedAt: string
    startLagMs: number
    passed: boolean
    confirmed: number
    fresh: number
    failure?: string
  }[] = []
  const issue = (reason: string) => {
    for (const r of records.values()) r.issues.add(reason)
  }
  for (const [from, to] of sessions) {
    if (now() < from) await wait(from - now())
    const startedAt = now()
    if (
      field &&
      (startedAt < from ||
        startedAt + shortCheckMs >= to ||
        hkTradeSegment(startedAt) === undefined)
    ) {
      issue('无法在连续交易时段完成短检')
      break
    }
    // A full session must be scheduled before the opening bell. Permit a
    // pre-scheduled timer to wake in the first polling interval, recording the
    // actual lag. Both collectors exclude the partial subscription minute.
    if (field && startedAt - from >= pollMs) {
      issue('错过首轮观察')
      break
    }
    if (!field && startedAt > from) issue('未覆盖开盘')
    const gate = field ? fieldCheck(startedAt, now) : undefined
    const d = new FeedDiagnostics('HK', hkLiveSource, true, from)
    for (const r of records.values()) r.lastConfirmed = false
    stream.observer = (event) => {
      const r = records.get(event.id)
      if (!r) return gate?.stop('名单外柜台')
      if (event.receivedAtMs < startedAt || event.receivedAtMs >= to) return
      gate?.event(event, r)
      if (field?.mode !== 'observe') d.observe(event)
      if (event.kind === 'request') {
        r.subscriptions++
        r.lastConfirmed = false
      } else if (event.kind === 'confirm' && !r.lastConfirmed) {
        r.confirmed++
        r.lastConfirmed = true
      } else if (event.kind === 'denied') {
        r.denied++
        r.issues.add('无权限')
      } else if (event.kind === 'disconnect' || event.kind === 'gap') r.issues.add('连接中断')
      else if (event.kind === 'duplicate') r.duplicates++
      else if (event.kind === 'reject') r.rejected++
      else if (event.kind === 'correction') r.issues.add('分钟更正')
    }
    const seen = new Map<string, string>()
    try {
      while (now() < to && !gate?.failure()) {
        const before = now()
        if (field && (before < startedAt || hkTradeSegment(before) !== hkTradeSegment(startedAt))) {
          gate?.stop('连续交易时段或时钟已变化')
          break
        }
        let delay = (gate && !gate.check.passed) || field?.mode === 'observe' ? pollMs : 10000
        try {
          const rows = await stream.read()
          if (gate && (now() < before || now() - before > shortCheckMs)) {
            gate.stop('观察间隔异常')
            break
          }
          if (now() >= to) break
          gate?.rows(rows, records)
          if (gate?.failure()) break
          for (const row of rows) {
            const r = records.get(row.id)
            if (!r || row.source !== hkLiveSource || row.mode !== 'live') {
              issue('柜台或来源异常')
              continue
            }
            const at = Date.parse(row.timestamp)
            if (!Number.isSafeInteger(at) || at < from || at > now() || at < r.previous)
              r.issues.add('时间异常或旧价')
            else r.previous = at
            if (row.invalidMinute !== undefined) r.issues.add('分钟无效')
            if (field?.mode !== 'observe' && row.minutes) {
              const { basis, coverage, current } = row.minutes
              if (
                basis !== 'raw' ||
                coverage !== hkLiveSource + ':1m' ||
                !Number.isSafeInteger(current.volume) ||
                current.volume <= 0
              ) {
                r.issues.add('分钟股数或口径异常')
                continue
              }
              const result = d.minutes.compare(row, now())
              const stamp = current.start
              if (result === 'match') r.checked.add(stamp)
              if (result === 'missing') r.issues.add('分钟未能独立核对')
              if (result === 'mismatch') {
                r.different.add(stamp)
                r.issues.add('分钟不一致')
              }
            }
          }
          // Measure observed source-to-receipt only. No React clock is
          // available in a CLI; never substitute this for applied latency.
          for (const update of gate ? [] : d.payload(rows).updates) {
            const key = update.generation + '/' + update.seq
            if (seen.get(update.id) === key) continue
            seen.set(update.id, key)
            const r = records.get(update.id)!
            const delta = update.receivedAtMs - Date.parse(update.timestamp)
            if (delta >= 0) r.receipts.push(delta)
            else r.issues.add('时钟异常')
          }
        } catch (error) {
          const problem = error instanceof ProviderError ? error : new ProviderError('offline')
          if (problem.code === 'unconfigured' || problem.code === 'unsupported') {
            issue('协议或权限待核实')
            gate?.stop('协议或权限待核实')
            break
          }
          const reason = problem.code === 'throttled' ? '限流' : '连接中断'
          issue(reason)
          // Simulated drills exercise backoff and re-subscription. A field
          // observation stops instead of opening another billable session.
          if (gate) {
            gate.stop(reason)
            break
          }
          delay = Math.max(delay, problem.retryAfterMs ?? 0)
        }
        if (gate && !gate.check.passed) delay = Math.min(delay, startedAt + shortCheckMs - now())
        await wait(Math.max(0, Math.min(to - now(), delay)))
        if (gate && now() - before > shortCheckMs) {
          gate.stop('观察间隔异常')
          break
        }
        if (now() <= before) {
          issue('时钟异常')
          gate?.stop('时钟异常')
          break
        }
      }
    } finally {
      stream.observer = undefined
      stream.close()
    }
    for (const group of gate ? [] : d.breakdown()) {
      // These keys are created locally from the fixed listing universe only.
      const r = records.get(group.key.split('|')[1])
      if (r) r.trades += group.trades
    }
    for (const r of records.values()) if (!r.lastConfirmed) r.issues.add('订阅未确认')
    if (gate) {
      if (!gate.check.passed) gate.stop('短检未完成')
      const failure = gate.failure()
      windows.push({
        startedAt: new Date(startedAt).toISOString(),
        endedAt: new Date(now()).toISOString(),
        startLagMs: startedAt - from,
        ...gate.check,
        failure,
      })
      if (failure) {
        issue(failure)
        break
      }
    }
  }
  return {
    date,
    source: hkLiveSource,
    segments: sessions.length,
    ...(field ? { windows } : {}),
    cells: [...records.values()].map((r) => {
      if (!r.trades) r.issues.add('无有效成交')
      if (!r.checked.size) r.issues.add('缺完整分钟核对')
      if (r.unknownSize) r.issues.add('成交股数未知')
      return {
        slot: r.slot,
        subscriptions: r.subscriptions,
        confirmed: r.confirmed,
        denied: r.denied,
        duplicates: r.duplicates,
        rejected: r.rejected,
        trades: r.trades,
        minutes: r.checked.size,
        mismatches: r.different.size,
        p95ReceiptMs: percentile(r.receipts),
        receiptSamples: r.receipts.length,
        p95AppliedMs: null,
        quota: field?.quota ?? null,
        ...(field ? { unknownSize: r.unknownSize } : {}),
        issues: [...r.issues],
        continuous: !r.issues.size,
      }
    }),
  }
}

// A deterministic two-day rehearsal. Its transport is local to this script,
// never installed in Feeds. No pending socket, credential, file or timer.
export async function fixturePilot(drill = false) {
  const results = []
  for (const [day, date] of ['2026-12-14', '2026-12-15'].entries()) {
    const open = Date.parse(date + 'T01:30:00Z')
    let t = open
    let connected = false
    let receive: ((event: unknown) => void) | undefined
    let sent = false
    const live = new HkLive(
      (send) => {
        connected = true
        receive = send
        return {
          subscribe(symbols) {
            for (const symbol of symbols)
              send({
                type: 'subscribed',
                symbol,
                currency: 'HKD',
                market: 'HK',
                kind: 'stock',
                complete: true,
              })
          },
          unsubscribe() {
            receive = undefined
          },
          close() {
            connected = false
          },
        }
      },
      () => t,
    )
    const read = live.read.bind(live)
    if (drill && day === 1)
      live.read = async () => {
        const rows = await read()
        // Deliberately introduce a difference in the finished minute only.
        const target = rows.find((q) => q.id === hkPilotListings[2].id)
        if (target?.minutes) target.minutes.current.volume++
        return rows
      }
    const result = await observePilotDay(date, {
      stream: live,
      now: () => t,
      wait: async (ms) => {
        t += ms
        if (!receive) return
        if (drill && t === open + 600000) {
          receive(day === 0 ? { type: 'disconnect' } : { type: 'throttled', retryAfterMs: 20000 })
          return
        }
        receive({ type: 'heartbeat' })
        if ((t - open) % 60000 !== 10000) return
        for (const [i, q] of hkPilotListings.entries()) {
          if (drill && day === 1 && i === 1) continue
          const tick = {
            type: 'trade',
            market: 'HK',
            symbol: q.symbol,
            currency: 'HKD',
            kind: 'stock',
            time: t - 100,
            tradeId: 'sample-raw-' + t,
            price: 100 + i + ((t / 60000) % 3),
            unit: 'shares',
            size: 100,
          }
          receive(tick)
          if (!sent) {
            receive(tick)
            receive({ ...tick, currency: 'CNY', price: 1000 })
            sent = true
          }
        }
      },
    })
    results.push({ ...result, closed: !connected && !receive })
  }
  return results
}

function localRuntime(signal?: AbortSignal): Runtime {
  return {
    now: Date.now,
    wait: (ms) => pause(ms, undefined, { signal }),
    // Only explicit field commands reach the server's configuration loader.
    async provider() {
      const { config } = await import('./feeds')
      const { createHkProvider } = await import('./hkProvider')
      return createHkProvider(config())
    },
  }
}

async function runField(mode: Field['mode'], runtime: Runtime, out: (text: string) => void) {
  const refuse = (reason: string) => {
    out(reason + '未启动观察。' + limitedNotice + appliedNotice)
    return 2
  }
  const provider = await runtime.provider()
  // This object is created locally by the reviewed provider factory. No
  // command-line credential, completeness override or user-supplied URL.
  if (!provider) return refuse('开关、私人逐笔授权或来源配置未核实。')
  const { complete, quota, stream } = provider
  if (!Number.isSafeInteger(quota) || quota < 5 || hkPilotListings.length !== 5)
    return refuse('未核实五柜台逐笔订阅额度。')
  if (mode === 'live' && complete !== true)
    return refuse('未核实完整逐笔能力。只能通过 --observe 做只读短时观察。')
  const at = runtime.now()
  if (!Number.isSafeInteger(at) || at < 1 || at > 8e15) return refuse('系统时间异常。')
  const date = new Date(at + 8 * 3_600_000).toISOString().slice(0, 10)
  const day = tradingHours('HK', Date.parse(date + 'T00:00:00Z'))
  if (typeof day !== 'object') return refuse('今天休市或交易日历未核实。')
  let sessions = tradingSegments(date)
  if (mode === 'observe') {
    if (!sessions.some(([from, to]) => at >= from && at + observationMs <= to))
      return refuse('短时观察需在港股连续交易时段内预留整整 60 秒。')
    sessions = [[at, at + observationMs]]
  } else if (at < day.open - 60_000 || at > day.open) {
    return refuse('全日观察须在香港时间 09:29 至开盘之间启动，开盘后不补录。')
  }
  const report = await observe(
    date,
    sessions,
    {
      now: runtime.now,
      wait: runtime.wait,
      stream,
    },
    { mode, quota },
  )
  const limited = mode === 'observe'
  const completeWindows =
    report.windows?.length === sessions.length &&
    report.windows.every((window) => window.passed && !window.failure)
  const dayEvidence = !limited && completeWindows && report.cells.every((cell) => cell.continuous)
  out(
    JSON.stringify({
      mode: limited ? '受限短时观察' : '单日技术观察',
      scope: limited ? limitedNotice : '仅核对单日逐笔及分钟，不能替代两日现场验收。',
      applied: appliedNotice,
      release: '待验',
      dayEvidence,
      ...report,
    }),
  )
  return (limited ? completeWindows : dayEvidence) ? 0 : 1
}

export async function pilotMain(
  args: string[],
  out: (text: string) => void,
  runtime = localRuntime(),
) {
  if (args.length === 1 && args[0] === '--fixture') {
    const days = await fixturePilot()
    const drill = await fixturePilot(true)
    out(JSON.stringify({ mode: '离线合成回放，非实盘', days, drill }))
    return days.length === 2 &&
      days.every(
        (day) => day.closed && day.cells.length === 5 && day.cells.every((c) => c.continuous),
      ) &&
      drill.every((day) => day.closed && day.cells.every((c) => !c.continuous))
      ? 0
      : 1
  }
  if (args.length === 1 && (args[0] === '--observe' || args[0] === '--live')) {
    try {
      return await runField(args[0] === '--live' ? 'live' : 'observe', runtime, out)
    } catch {
      out('观察中止，未保存原始行情或凭据。' + limitedNotice + appliedNotice)
      return 1
    }
  }
  out(
    '使用 --fixture 离线回放、--observe 只读观察 60 秒，或 --live 申请完整交易日观察。未启动联网观察。',
  )
  return 2
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const stop = new AbortController()
  const abort = () => stop.abort()
  process.once('SIGINT', abort)
  process.once('SIGTERM', abort)
  pilotMain(process.argv.slice(2), (line) => console.log(line), localRuntime(stop.signal))
    .then((code) => {
      process.exitCode = code
    })
    .catch(() => {
      console.error('观察中止，未记录任何原始行情。')
      process.exitCode = 1
    })
    .finally(() => {
      process.off('SIGINT', abort)
      process.off('SIGTERM', abort)
    })
}
