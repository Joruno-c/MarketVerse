// Offline comparison only. The producer lives outside the event loop that
// checks Dottie's weights. No vendor connection, URL or user data is used.
import assert from 'node:assert/strict'
import { on } from 'node:events'
import { hrtime } from 'node:process'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { clearInterval, setInterval } from 'node:timers'

const now = () => Number(hrtime.bigint() / 1000n)
const periodMs = 12
const maxBatches = 48_000
const task = 'marketverse-dottie-market'

if (!isMainThread && workerData?.task === task) {
  let seq = 0
  const timer = setInterval(() => {
    if (++seq > maxBatches) throw Error('模拟行情超过试验上限')
    parentPort.postMessage({ seq, sent: now() })
  }, periodMs)
  parentPort.once('message', (message) => {
    assert.equal(message, 'stop')
    clearInterval(timer)
    parentPort.postMessage({ last: seq })
    parentPort.close()
  })
}

export async function replaySource() {
  const { tsImport } = await import('tsx/esm/api')
  return tsImport('../packages/market-engine/src/server/hkLive.ts', import.meta.url)
}

function stats(list) {
  const sorted = [...list].sort((a, b) => a - b)
  assert(sorted.length > 0 && sorted.every((n) => Number.isSafeInteger(n) && n >= 0))
  return {
    p50: sorted[Math.ceil(0.5 * sorted.length) - 1],
    p95: sorted[Math.ceil(0.95 * sorted.length) - 1],
    max: sorted.at(-1),
  }
}

export function marketReport(samples, bounds) {
  const { begin, verified, end } = bounds
  assert(Number.isSafeInteger(begin) && Number.isSafeInteger(verified) && Number.isSafeInteger(end))
  assert(begin > 0 && verified > begin && end > verified)
  let prev = 0,
    applied = 0
  const rows = samples.map(({ seq, sent, received, read }, i) => {
    assert.equal(seq, i + 1)
    assert([sent, received, read].every((n) => Number.isSafeInteger(n) && n > 0))
    assert(prev <= sent && sent <= received && received <= read && applied <= received)
    const spacing = sent - prev
    prev = sent
    applied = read
    return { sent, spacing, delay: received - sent, through: read - sent }
  })
  assert(rows.length > 0 && rows.length <= maxBatches && rows[0].sent <= begin)
  function stage(a, b) {
    // Classify by producer timestamp so the last stalled sample isn't
    // discarded just because the model finished before it was processed.
    const all = rows.filter((r, i) => i > 0 && a <= r.sent && r.sent < b)
    assert(all.length > 0, '未取得并发行情样本')
    return {
      durationUs: b - a,
      batches: all.length,
      updates: all.length * 5,
      spacingUs: stats(all.map((r) => r.spacing)),
      queuedUs: stats(all.map((r) => r.delay)),
      readUs: stats(all.map((r) => r.through)),
    }
  }
  return {
    simulation: true,
    periodMs,
    counters: 5,
    verify: stage(begin, verified),
    engine: stage(verified, end),
  }
}

const epoch = Date.parse('2026-12-14T02:06:00Z')
const identity = (symbol) => ({ symbol, market: 'HK', currency: 'HKD', kind: 'stock' })

// The replay has its own trading clock. Only latency uses the monotonic
// clock shared by the worker and the process. It never changes host time.
export async function quoteLoad({ HkLive, hkPilotListings }, run) {
  const ids = hkPilotListings
  assert.equal(ids.length, 5)
  assert.equal(new Set(ids.map((r) => r.id)).size, 5)
  let receive,
    stopped = 0,
    closed = 0
  let tick = epoch
  const feed = new HkLive(
    (sink) => {
      assert.equal(receive, undefined)
      receive = sink
      return {
        subscribe(symbols) {
          assert.deepEqual(
            [...symbols],
            ids.map((r) => r.symbol),
          )
          for (const symbol of symbols)
            sink({ type: 'subscribed', ...identity(symbol), complete: false })
        },
        unsubscribe() {
          stopped++
        },
        close() {
          closed++
        },
      }
    },
    () => tick,
  )
  const samples = []
  let source, consume
  const ready = Promise.withResolvers()
  try {
    assert.deepEqual(await feed.read(), [])
    const producer = new Worker(import.meta.filename, {
      workerData: { task },
      env: {},
      execArgv: [],
    })
    source = producer
    const queue = on(producer, 'message', { close: ['exit'] })
    consume = (async () => {
      let ended = false
      for await (const [message] of queue) {
        const received = now()
        assert(!ended)
        if (Object.hasOwn(message, 'last')) {
          assert.equal(message.last, samples.length)
          ended = true
          continue
        }
        const { seq, sent } = message
        assert.equal(seq, samples.length + 1)
        tick = epoch + seq * periodMs
        for (const [i, row] of ids.entries()) {
          receive({
            type: 'trade',
            ...identity(row.symbol),
            tradeId: row.symbol + '-' + seq,
            time: tick,
            price: 100 + seq * 5 + i,
            size: 100,
            unit: 'shares',
          })
        }
        const batch = await feed.read(),
          read = now()
        assert.equal(batch.length, ids.length)
        for (const [i, row] of ids.entries()) {
          const q = batch.find((r) => r.id === row.id)
          assert.equal(q?.price, 100 + seq * 5 + i)
          assert.equal(q?.timestamp, new Date(tick).toISOString())
        }
        samples.push({ seq, sent, received, read })
        if (seq === 1) ready.resolve()
      }
      assert(ended, '模拟行情进程结束前未交回样本数量')
    })()
    await Promise.race([ready.promise, consume])
    const bounds = {}
    const result = await run(async (hash, file, signal) => {
      assert(!bounds.begin, '同一次试验重复读取模型')
      bounds.begin = now()
      const sum = await hash(file, signal)
      bounds.verified = now()
      return sum
    })
    bounds.end = now()
    producer.postMessage('stop')
    await consume
    return { result, market: marketReport(samples, bounds) }
  } finally {
    feed.close()
    await source?.terminate()
    // The original throw from the runtime or consumer must be retained.
    await consume?.catch(() => {})
    assert.equal(stopped, 1)
    assert.equal(closed, 1)
  }
}
