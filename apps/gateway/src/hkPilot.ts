import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ProviderError } from '@marketverse/market-engine'
import {
  HkLive,
  hkLiveSource,
  hkPilotListings,
  tradingHours,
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
  }
}
export async function observePilotDay(date: string, { now, wait, stream }: Observation) {
  const start = Date.parse(date + 'T00:00:00Z')
  const schedule = tradingHours('HK', start)
  if (
    !Number.isSafeInteger(start) ||
    typeof schedule !== 'object' ||
    new Date(start).toISOString().slice(0, 10) !== date
  )
    throw new Error('未核实的交易日')
  const records = new Map(hkPilotListings.map((q, i) => [q.id, record(i + 1)]))
  const sessions = [[schedule.open, Math.min(schedule.close, start + 4 * 3600000)]]
  if (schedule.close > start + 5 * 3600000) sessions.push([start + 5 * 3600000, schedule.close])
  const issue = (reason: string) => {
    for (const r of records.values()) r.issues.add(reason)
  }
  for (const [from, to] of sessions) {
    if (now() < from) await wait(from - now())
    if (now() > from) issue('未覆盖开盘')
    const d = new FeedDiagnostics('HK', hkLiveSource, true, from)
    for (const r of records.values()) r.lastConfirmed = false
    stream.observer = (event) => {
      const r = records.get(event.id)
      if (!r || event.receivedAtMs < from || event.receivedAtMs >= to) return
      d.observe(event)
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
      while (now() < to) {
        const before = now()
        let delay = 10000
        try {
          const rows = await stream.read()
          if (now() >= to) break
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
            if (row.minutes) {
              const result = d.minutes.compare(row, now())
              const stamp = row.minutes.current.start
              if (result === 'match') r.checked.add(stamp)
              if (result === 'mismatch') {
                r.different.add(stamp)
                r.issues.add('分钟不一致')
              }
            }
          }
          // Measure observed source-to-receipt only. No React clock is
          // available in a CLI; never substitute this for applied latency.
          for (const update of d.payload(rows).updates) {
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
            break
          }
          issue(problem.code === 'throttled' ? '限流' : '连接中断')
          delay = Math.max(delay, problem.retryAfterMs ?? 0)
        }
        await wait(Math.max(0, Math.min(to - now(), delay)))
        if (now() <= before) {
          issue('时钟异常')
          break
        }
      }
    } finally {
      stream.observer = undefined
      stream.close()
    }
    for (const group of d.breakdown()) {
      // These keys are created locally from the fixed listing universe only.
      const r = records.get(group.key.split('|')[1])
      if (r) r.trades += group.trades
    }
    for (const r of records.values()) if (!r.lastConfirmed) r.issues.add('订阅未确认')
  }
  return {
    date,
    source: hkLiveSource,
    segments: sessions.length,
    cells: [...records.values()].map((r) => {
      if (!r.trades) r.issues.add('无有效成交')
      if (!r.checked.size) r.issues.add('缺完整分钟核对')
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
        quota: null,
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

export async function pilotMain(args: string[], out: (text: string) => void) {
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
  out(
    args.length === 1 && args[0] === '--live'
      ? '协议、名单、权限和配额未核实。试点未启动。'
      : '使用 --fixture 执行离线回放。未启动联网观察。',
  )
  return 2
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  pilotMain(process.argv.slice(2), (line) => console.log(line))
    .then((code) => {
      process.exitCode = code
    })
    .catch(() => {
      console.error('观察中止，未记录任何原始行情。')
      process.exitCode = 1
    })
}
