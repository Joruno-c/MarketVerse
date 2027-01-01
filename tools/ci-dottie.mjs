// Explicitly opt in to a ~0.66 GB download on a disposable Unix desktop.
// Exercise the installed product with the same HTTP actions used by Dottie's UI.
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { execFileSync } from 'node:child_process'
import { log } from 'node:console'
import { createHash } from 'node:crypto'
import { createReadStream, lstatSync } from 'node:fs'
import { request } from 'node:http'
import { Buffer } from 'node:buffer'
import { availableParallelism, totalmem } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { setTimeout as wait } from 'node:timers/promises'
import { smoke } from './ci-smoke.mjs'

// Keep the first request identical to the v2.1.0 native runs for comparison.
// https://github.com/Joruno-c/MarketVerse/actions/runs/50480237215
const daily = {
  question: '请依据模拟日 K 解释收盘价和短期均线的位置。',
  market: [
    '模拟数据，不能视为实盘 · 离线模拟',
    '美股 · NVDA 英伟达 · 信息技术 · 报价 184.62 USD · 较昨收涨跌幅 +3.25%',
    '日 K · 252 根 · 演示量价 · 价格单位 USD',
    '图表末点收盘价 184.62，MA5 183.7574，MA10 179.0298，MA20 173.2527。',
    '图表末点按显示精度比较，收盘价高于 MA5，MA5 高于 MA10，MA10 高于 MA20。仅描述位置，不能据此预测涨跌。',
  ],
}
// Deliberately put the cursor two weeks back. The last close is below the
// cursor but above the previous week, and neither change is the daily quote.
const weekly = {
  question: '请区分周 K 光标与图表末点，说明末点较上期的涨跌幅，以及一根周 K 怎样合并日线。',
  previous: daily.question,
  market: [
    ...daily.market.slice(0, 2),
    '周 K · 3 根 · 演示量价 · 价格单位 USD',
    '每根蜡烛合并周期内全部可用日线，取首日开盘、期间最高最低、末日收盘，成交量逐日相加。累计量不作整期增减比较。日期标注该期最后一个样本日，首尾周期可能不完整。',
    '最近光标定位 · 2026-11-27 开 187.00，高 191.00，低 185.00，收 190.00，量 700',
    '光标与图表末点分属不同周期。光标 2026-11-27 收盘 190.00，末点 2026-12-11 收盘 184.62。末点收盘价低于光标处。',
    '图表末点较上期收盘 +4.71% · 2026-12-11 · 184.62',
    '相邻收盘比较 · 周 K，前期 2026-12-04 收盘 176.31，本期 2026-12-11 收盘 184.62。收盘价上涨，涨跌幅 +4.71%。',
  ],
}
// All fixtures are synthetic. Make the first-to-last, latest step and
// quote use distinct baselines so copying a correct number cannot pass.
const intraday = {
  question: '末点相对首个观测点、前一个观测点各涨跌多少？',
  previous: weekly.question,
  market: [
    daily.market[0],
    '美股 · NVDA 英伟达 · 信息技术 · 报价 110.00 USD · 较昨收涨跌幅 -4.00%',
    '分时 · 3 个点 · 模拟时钟 UTC，按样本顺序排列 · 价格单位 USD',
    '分时均价 · UTC，末点 2026-12-11 20:00:00 价 110.00 USD，截至此处 3 个点的样本算术均价 110.00。按显示精度，价格等于样本算术均价。',
    '分时首尾比较 · UTC · USD，首个观测点 2026-12-11 19:50:00 价 100.00，末点 2026-12-11 20:00:00 价 110.00。末点较首个观测点上涨，涨跌幅 +10.00%。',
    '分时相邻比较 · UTC · USD，前一观测点 2026-12-11 19:55:00 价 120.00，末点 2026-12-11 20:00:00 价 110.00。末点较前一观测点下跌，涨跌幅 -8.33%。标注时间相隔 300 秒，间隔内可能缺报。',
  ],
}
// No selected security or chart. Industry share is deliberately present
// but excluded by the question, which asks for two different denominators.
const portfolio = {
  question: '先不看行业，只问现金占总资产的比例和持仓集中度。',
  previous: intraday.question,
  market: ['模拟行情 · 当前没有选中可用证券，没有可供分析的有效报价或图表。'],
  portfolio: [
    '个人组合（模拟估值）共 4 项持仓。',
    '本次组合摘要不含金额、各项持有数量、成本、流水、分红、损益或历史净值，无法推算收益率或回撤。',
    '现金占总资产 25.0%。总资产包含现金和持仓市值。',
    '持仓市值占总资产 75.0%。分子是全部持仓市值，分母包含现金。',
    '按持仓市值计算（不含现金），最大单项占 40%，前三项合计占 90%。',
    '行业或资产类别中，信息技术占持仓市值 70.0%，占比最高。',
  ],
}
// Only this follow-up should have exactly one relevant observation.
const cash = { ...portfolio, previous: portfolio.question, question: '现金占总资产的比例是多少？' }
// No fixed focus. The correct topic is the third option, not the first.
const ranking = { market: intraday.market, question: '各个采样值平均起来是多少？' }
const stepAndMean = {
  market: intraday.market,
  previous: intraday.question,
  question: '别拿昨收来比，我想知道分时最后两个点差多少，再看看末点在均价上方还是下方。',
}
const concentrationAndSector = {
  ...portfolio,
  previous: cash.question,
  question: '先说现金……算了，改看持仓有多集中，顺便说说哪个行业占比最高。',
}
const exclusionOnly = {
  ...portfolio,
  previous: concentrationAndSector.question,
  question: '先不看现金，也别谈行业。',
}
const model = 'Qwen3 0.6B · Q8_0'
const modelBytes = 639446688
const timingHeader = 'x-marketverse-dottie-timing'
const order = ['baseline', 'candidate', 'candidate', 'baseline']
const trials = [...order, ...order.map((p) => (p === 'baseline' ? 'candidate' : 'baseline'))]

// Every adjacent pair contains one of each policy. The two second-position
// runs per policy balance order effects. With n=4, nearest-rank P95 is max.
export function pairedTimings({ baseline, candidate }) {
  function stats(ms) {
    assert(ms.length === 4 && ms.every((n) => Number.isSafeInteger(n) && n > 0))
    const sorted = ms.toSorted((a, b) => a - b)
    return {
      minMs: sorted[0],
      medianMs: (sorted[1] + sorted[2]) / 2,
      p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
      maxMs: sorted[3],
    }
  }
  const a = stats(baseline)
  const b = stats(candidate)
  const savings = baseline.map((ms, i) => ms - candidate[i])
  const [, low, high] = savings.toSorted((a, b) => a - b)
  return {
    baseline: a,
    candidate: b,
    pairs: savings.length,
    faster: savings.filter((ms) => ms > 0).length,
    equal: savings.filter((ms) => ms === 0).length,
    slower: savings.filter((ms) => ms < 0).length,
    savingsMs: savings,
    pairedMedianSavingsMs: (low + high) / 2,
  }
}

// Only allow bounded numeric timings into diagnostic output. A buffered CLI
// may not emit its first chunk until exit, so never call it "model loaded".
export function checkedAttempts(rows, verifyMs, totalMs) {
  assert(Array.isArray(rows) && rows.length >= 1 && rows.length <= 2, '缺少或重复记录命令行进程')
  let elapsed = 0
  for (const [i, row] of rows.entries()) {
    assert(
      row && Object.keys(row).toSorted().join(',') === 'finishMs,firstOutputMs,spawnMs,verifyMs',
      '计时字段无效',
    )
    assert(
      Object.values(row).every((ms) => Number.isSafeInteger(ms) && ms >= 0),
      '无效的进程分段用时',
    )
    assert(row.verifyMs === (i === 0 ? verifyMs : 0), '权重校验计时与实际尝试不符')
    elapsed += row.verifyMs + row.spawnMs + row.firstOutputMs + row.finishMs
  }
  assert(elapsed <= totalMs + 2 * rows.length + 1, '进程计时超出本次推理总用时')
  return rows
}

// Desktop round-trips may include a retry. Validate each attempt before it
// can reach the numeric report. Never reflect an untrusted response header.
export function desktopTiming(raw, body) {
  assert(typeof raw === 'string' && raw.length > 0 && raw.length <= 512, '缺少本机计时记录')
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw Error('本机计时记录格式不正确')
  }
  const { verifyMs, loadMs, generateMs } = body.timing
  assert(
    [verifyMs, loadMs, generateMs, body.inferenceMs].every(
      (ms) => Number.isSafeInteger(ms) && ms >= 0,
    ),
  )
  assert(
    loadMs === 0 && generateMs > 0 && body.inferenceMs === verifyMs + loadMs + generateMs,
    '本机推理分段用时不符',
  )
  return checkedAttempts(data, verifyMs, body.inferenceMs)
}

export function intelThreadPolicy(previous, current, usePipe = false) {
  assert(previous.stdin === current.stdin, 'Intel 对照组和候选组的提示不同')
  const prefix = current.args.slice(0, previous.args.length)
  assert(
    previous.args.every((arg, i) => arg === prefix[i]),
    'Intel 输入、精度或批次改变',
  )
  assert(
    !previous.args.includes('--threads') && !previous.args.includes('--fit'),
    'Intel 基线意外启用了候选设置',
  )
  const flags = current.args.slice(previous.args.length)
  const slots = availableParallelism()
  const budget = String(Math.max(1, Math.min(4, slots - 1)))
  assert.deepEqual(flags, [
    '--threads',
    budget,
    '--threads-batch',
    budget,
    '--poll',
    '0',
    '--poll-batch',
    '0',
    '--fit',
    'off',
    '--samplers',
    'temperature',
    ...(usePipe ? ['--file', '/dev/fd/0'] : []),
  ])
  assert.deepEqual(previous.env, {})
  assert.deepEqual(current.env, { VECLIB_MAXIMUM_THREADS: budget })
  return {
    slots,
    threads: Number(budget),
    poll: 0,
    autoFit: false,
    sampling: 'temperature',
    prefilled: usePipe,
  }
}

// A balanced Williams design puts each policy in each slot once, with
// every ordered transition occurring exactly once within a block. This is
// opt-in and runs after the normal cold-start and matched baseline checks.
export const intelBlocks = [
  ['current', 'weights', 'combined', 'pair'],
  ['weights', 'pair', 'current', 'combined'],
  ['pair', 'combined', 'weights', 'current'],
  ['combined', 'current', 'pair', 'weights'],
]

// Probe file I/O separately from thread counts or prompt edits. Keep the
// standard classifier and a fresh runtime so every trial verifies every byte.
const readerOptions = {
  stream: ['stream'],
  single1024: ['single', 1024],
  single4096: ['single', 4096],
  read4096: ['prefetch', 4096],
}
const readers = Object.keys(readerOptions)
export const intelReadBlocks = intelBlocks.map((order) =>
  order.map((mode) => readers[intelBlocks[0].indexOf(mode)]),
)
export function intelStudyReader(digest, mode) {
  assert(readers.includes(mode))
  return (file, signal) => digest(file, signal, ...readerOptions[mode])
}

// Each block size occupies each position once. Rotate full-file reads on the
// same model, with the same replay and exactly one inference per fresh runtime.
const workerKiB = [4096, 64, 256, 1024]
export const intelWorkerBlocks = intelBlocks.map((order) =>
  order.map((mode) => workerKiB[intelBlocks[0].indexOf(mode)]),
)

async function inspectWorkerReads(Runtime, policy, prompt, check, study = 'timing') {
  const sweep = study === 'buffers'
  const replay = sweep || study === 'market'
  const { digestOnWorker } = await import('./dottie-reader.mjs')
  const lab = replay ? await import('./ci-dottie-market.mjs') : undefined
  const source = lab ? await lab.replaySource() : undefined
  const { instrumentReaders, measuredCheck } = await import('./ci-dottie-reader.mjs')
  const readers = instrumentReaders(policy)
  const times = { baseline: [], candidate: [] }
  let first
  const schedule = sweep ? intelWorkerBlocks.flat() : trials
  for (const [i, profile] of schedule.entries()) {
    const hash = sweep ? (file, signal) => digestOnWorker(file, signal, profile) : readers[profile]
    let reads = 0,
      loop
    const run = async (measure) => {
      const runtime = new Runtime({
        ...policy,
        digest: async (file, signal) => {
          reads++
          return measuredCheck(measure, hash, file, signal, (stats) => {
            loop = stats
          })
        },
      })
      try {
        const timing = { verifyMs: 0, loadMs: 0, cliAttempts: [] }
        const signal = globalThis.AbortSignal.timeout(420000)
        const started = performance.now()
        const raw = await runtime.complete(prompt, signal, timing)
        const totalMs = Math.round(performance.now() - started),
          verifyMs = Math.round(timing.verifyMs)
        assert.equal(reads, 1)
        assert(verifyMs > 0 && totalMs > verifyMs && loop.samples > 0)
        assert.equal(checkedAttempts(timing.cliAttempts, verifyMs, totalMs).length, 1)
        const answer = check(raw)
        first ??= answer
        assert.deepEqual(answer, first, '工作线程实验的选题、证据或回答发生变化')
        return { verifyMs, totalMs, remainingMs: totalMs - verifyMs, ...loop }
      } finally {
        runtime.close()
      }
    }
    const { result: sample, market } = lab
      ? await lab.quoteLoad(source, run)
      : { result: await run((hash, file, signal) => hash(file, signal)) }
    if (sweep) {
      log(
        'DOTTIE_INTEL_BUFFER',
        JSON.stringify({
          block: Math.floor(i / workerKiB.length) + 1,
          slot: (i % workerKiB.length) + 1,
          kib: profile,
          reads,
          ...sample,
          market,
        }),
      )
      continue
    }
    times[profile].push(sample)
    log(
      replay ? 'DOTTIE_INTEL_MARKET' : 'DOTTIE_INTEL_READER',
      JSON.stringify({
        pair: Math.floor(i / 2) + 1,
        profile,
        reads,
        ...sample,
        ...(replay && { market }),
      }),
    )
  }
  if (sweep) return
  for (const key of ['verifyMs', 'remainingMs', 'totalMs', 'p95Us', 'maxUs']) {
    const values = (name) => times[name].map((x) => x[key])
    log(
      replay ? 'DOTTIE_INTEL_MARKET_COMPARE' : 'DOTTIE_INTEL_READER_COMPARE',
      JSON.stringify({
        key,
        ...pairedTimings({ baseline: values('baseline'), candidate: values('candidate') }),
      }),
    )
  }
}

async function inspectIntelReads(Runtime, policy, prompt, check) {
  const samples = new Map(
    readers.map((name) => [name, { verifyMs: [], remainingMs: [], totalMs: [] }]),
  )
  for (const [block, order] of intelReadBlocks.entries()) {
    for (const name of order) {
      let reads = 0
      const digest = intelStudyReader(policy.digest, name)
      const runtime = new Runtime({
        ...policy,
        digest: (file, signal) => {
          reads++
          return digest(file, signal)
        },
      })
      try {
        const timing = { verifyMs: 0, loadMs: 0, cliAttempts: [] }
        const signal = globalThis.AbortSignal.timeout(420000)
        const start = performance.now()
        const answer = await runtime.complete(prompt, signal, timing)
        const totalMs = Math.round(performance.now() - start)
        const verifyMs = Math.round(timing.verifyMs)
        const attempts = checkedAttempts(timing.cliAttempts, verifyMs, totalMs)
        assert.equal(reads, 1)
        assert.equal(attempts.length, 1)
        assert(verifyMs > 0 && totalMs > verifyMs)
        check(answer)
        samples.get(name).verifyMs.push(verifyMs)
        samples.get(name).remainingMs.push(totalMs - verifyMs)
        samples.get(name).totalMs.push(totalMs)
        log(
          'DOTTIE_INTEL_READ',
          JSON.stringify({ block: block + 1, name, reads, verifyMs, totalMs }),
        )
      } finally {
        runtime.close()
      }
    }
  }
  for (const name of readers.slice(1)) {
    for (const metric of ['verifyMs', 'remainingMs', 'totalMs']) {
      const baseline = samples.get('stream')[metric]
      const candidate = samples.get(name)[metric]
      log(
        'DOTTIE_INTEL_IO',
        JSON.stringify({ name, metric, ...pairedTimings({ baseline, candidate }) }),
      )
    }
  }
}

export function intelStudyJob(job, mode) {
  assert(intelBlocks[0].includes(mode))
  const args = [...job.args],
    env = { ...job.env }
  if (mode === 'pair' || mode === 'combined') {
    for (const option of ['--threads', '--threads-batch']) {
      const i = args.indexOf(option)
      assert(i >= 0 && args[i + 1] === env.VECLIB_MAXIMUM_THREADS)
      assert(Number(args[i + 1]) >= 3, '需要至少三个可用模型线程做双线程对照')
      args[i + 1] = '2'
    }
    env.VECLIB_MAXIMUM_THREADS = '2'
  }
  if (mode === 'weights' || mode === 'combined') {
    assert(!args.includes('--no-repack'))
    args.push('--no-repack')
  }
  return { ...job, args, env }
}

// Separate prompt processing from one-token-at-a-time generation. The
// Williams order balances positions without changing which prompt is tested.
const batches = ['current', 'wide', 'widePair', 'promptPair']
export const intelBatchBlocks = intelBlocks.map((row) =>
  row.map((mode) => batches[intelBlocks[0].indexOf(mode)]),
)
export function intelBatchJob(job, mode) {
  assert(batches.includes(mode))
  const args = [...job.args]
  const value = (key) => {
    const i = args.indexOf(key)
    assert(i >= 0 && i === args.lastIndexOf(key))
    const n = Number(args[i + 1])
    assert(Number.isSafeInteger(n) && n > 0)
    return n
  }
  const physical = value('--ubatch-size')
  const batch = value('--batch-size')
  assert((physical === 64 || physical === 128) && batch === physical * 4)
  const threads = value('--threads-batch')
  assert(
    threads >= 3 &&
      threads === value('--threads') &&
      String(threads) === job.env.VECLIB_MAXIMUM_THREADS,
  )
  if (mode === 'wide' || mode === 'widePair')
    args[args.indexOf('--ubatch-size') + 1] = String(physical * 2)
  if (mode === 'promptPair' || mode === 'widePair') args[args.indexOf('--threads-batch') + 1] = '2'
  return { ...job, args, env: { ...job.env } }
}

// b13000's BLAS backend has a minimum dimension of 32 for MUL_MAT.
// Test both sides of that boundary. All sizes divide the logical batch.
// Only the Intel study can select these profiles, never a client request.
const smallBatches = ['current', 'tile32', 'tile16', 'tile8']
export const intelSmallBlocks = intelBlocks.map((row) =>
  row.map((mode) => smallBatches[intelBlocks[0].indexOf(mode)]),
)
export function intelSmallJob(job, mode) {
  assert(smallBatches.includes(mode))
  const trial = intelBatchJob(job, 'current')
  if (mode !== 'current') trial.args[trial.args.indexOf('--ubatch-size') + 1] = mode.slice(4)
  return trial
}

// Vary the Accelerate library thread limit and the generation thread
// count independently. Do not change prompt threads, micro-batches or
// tokenization. Only the isolated Intel verification process can opt in.
const threadModes = ['current', 'libraryOne', 'decodePair', 'libraryOnePair']
export const intelThreadBlocks = intelBlocks.map((row) =>
  row.map((mode) => threadModes[intelBlocks[0].indexOf(mode)]),
)
export function intelThreadJob(job, mode) {
  assert(threadModes.includes(mode))
  const trial = intelBatchJob(job, 'current')
  if (mode === 'libraryOne' || mode === 'libraryOnePair') trial.env.VECLIB_MAXIMUM_THREADS = '1'
  if (mode === 'decodePair' || mode === 'libraryOnePair')
    trial.args[trial.args.indexOf('--threads') + 1] = '2'
  return trial
}

// Manual Intel experiment only. Measure the attention implementation
// independently of using one extra worker to ingest the prompt. Keep the
// decoder, library concurrency, prompt, grammar and verifier unchanged.
const promptModes = ['current', 'plainAttention', 'promptExtra', 'promptExtraPlain']
export const intelPromptBlocks = intelBlocks.map((row) =>
  row.map((mode) => promptModes[intelBlocks[0].indexOf(mode)]),
)
export function intelPromptJob(job, mode, slots = availableParallelism()) {
  assert(promptModes.includes(mode))
  const trial = intelBatchJob(job, 'current')
  const args = trial.args
  assert(!args.includes('--flash-attn') && !args.includes('-fa'))
  const i = args.indexOf('--threads-batch') + 1
  const threads = Number(args[i])
  assert(Number.isSafeInteger(slots) && slots > threads)
  if (mode === 'promptExtra' || mode === 'promptExtraPlain') args[i] = String(threads + 1)
  if (mode === 'plainAttention' || mode === 'promptExtraPlain') args.push('--flash-attn', 'off')
  return trial
}

// Intel CPU workers normally go to sleep at the barrier. Exercise the
// smallest non-zero poll budget on each side independently. Do not change
// process priority, the number of threads, or the answer format.
const pollModes = ['current', 'decodePoll', 'bothPoll', 'promptPoll']
export const intelPollBlocks = intelBlocks.map((row) =>
  row.map((mode) => pollModes[intelBlocks[0].indexOf(mode)]),
)
export function intelPollJob(job, mode) {
  assert(pollModes.includes(mode))
  const trial = intelBatchJob(job, 'current')
  for (const key of ['--poll', '--poll-batch']) {
    const i = trial.args.indexOf(key)
    assert(i >= 0 && i === trial.args.lastIndexOf(key) && trial.args[i + 1] === '0')
    if (mode === 'bothPoll' || mode === (key === '--poll' ? 'decodePoll' : 'promptPoll'))
      trial.args[i + 1] = '1'
  }
  return trial
}

// A separate 2x2 trial on the pinned Intel binary. A full copy of the
// weights can consume more memory. Keep the historical 'current' control
// unchanged for longitudinal comparisons. The shipped job must be exactly
// the greedy arm, including the original grammar and prompt.
export function samplerControl(job) {
  assert.deepEqual(job.args.slice(-2), ['--samplers', 'temperature'])
  const base = { ...job, args: job.args.slice(0, -2) }
  assert.deepEqual(intelLoadJob(base, 'greedy'), job)
  return base
}
const loadModes = ['current', 'readWeights', 'readGreedy', 'greedy']
export const intelLoadBlocks = intelBlocks.map((order) =>
  order.map((name) => loadModes[intelBlocks[0].indexOf(name)]),
)
export function intelLoadJob(job, mode) {
  assert(loadModes.includes(mode))
  const trial = intelBatchJob(job, 'current')
  const { args } = trial
  for (const flag of [
    '--load-mode',
    '-lm',
    '--samplers',
    '--sampler-seq',
    '--sampling-seq',
    '--mirostat',
    '--dynatemp-range',
    '--grammar',
    '--grammar-file',
  ]) {
    assert(!args.some((arg) => arg === flag || arg.startsWith(flag + '=')))
  }
  for (const [flag, value] of [
    ['--temp', '0'],
    ['--top-p', '1'],
  ]) {
    const i = args.indexOf(flag)
    assert(i >= 0 && args.lastIndexOf(flag) === i && args[i + 1] === value)
  }
  if (mode === 'readWeights' || mode === 'readGreedy') args.push('--load-mode', 'none')
  if (mode === 'greedy' || mode === 'readGreedy') args.push('--samplers', 'temperature')
  return trial
}

// Qwen3 0.6B on Intel selected the first option for a free-ranking
// question when the experiment constrained JSON whitespace. Preserve the
// full object schema and every prompt byte across all supported trials.
export function assertIntelClassifier(job, input) {
  const option = job.args.indexOf('--json-schema')
  assert(option >= 0 && job.args.lastIndexOf('--json-schema') === option)
  for (const key of ['--grammar', '--grammar-file', '--json-schema-file'])
    assert(!job.args.includes(key))
  const schema = input.response_format.json_schema.schema
  assert.deepEqual(JSON.parse(job.args[option + 1]), schema)
  assert.equal(schema.type, 'object')
  assert.deepEqual(schema.required, ['id'])
  assert.equal(schema.additionalProperties, false)
  assert.equal(schema.properties.id.type, 'integer')
  const ids = schema.properties.id.enum
  assert(ids.length >= 1 && ids.length <= 9)
  assert.deepEqual(
    ids,
    ids.map((_, i) => i + 1),
  )
  assert.equal(
    job.stdin,
    input.messages.map((m) => m.content.replace(/[\r\n\u2028\u2029]+/g, '  ')).join('  ') + '\n',
  )
}

async function digest(file) {
  const hash = createHash('sha256')
  // Baseline uses v2.2.1's streaming checksum and read buffer size.
  for await (const bytes of createReadStream(file, { highWaterMark: 4 * 1024 * 1024 }))
    hash.update(bytes)
  return hash.digest('hex')
}

function verifyReply({ model: name, answer, mode, selection, inferenceMs, timing }, input, target) {
  assert.equal(name, model)
  if (input === cash) {
    assert.equal(mode, 'snapshot')
    assert.equal(inferenceMs, 0)
    assert.equal(timing, undefined)
    assert.deepEqual(selection, { focus: 1, related: 1 })
  } else {
    assert.equal(mode, 'chart')
    assert.equal(selection.focus, input === ranking ? 3 : 1)
    assert(Number.isInteger(selection.related) && selection.related >= 1 && selection.related <= 9)
    assert(Number.isSafeInteger(inferenceMs) && inferenceMs >= 1)
    assert(timing, '本次推理未提供分段计时')
    const { verifyMs, loadMs, generateMs } = timing
    assert([verifyMs, loadMs, generateMs].every((ms) => Number.isSafeInteger(ms) && ms >= 0))
    // Individual stages are rounded independently to the nearest millisecond.
    assert(Math.abs(verifyMs + loadMs + generateMs - inferenceMs) <= 3, '分段计时与推理总耗时不符')
    if (input === daily) assert(verifyMs > 0, '首次回答未计入模型校验')
    else assert.equal(verifyMs, 0, '连续提问重复校验了模型文件')
    if (target === 'linux-x64' && input !== daily) {
      assert.equal(loadMs, 0, '连续提问重新加载了模型')
    }
  }
  return verifyClaims(answer, input)
}

function verifyClaims(answer, input) {
  assert.match(answer.overview, /\p{Script=Han}/u)
  assert(answer.points.length >= 1 && answer.points.length <= 3)
  const facts = [...input.market, ...(input.portfolio ?? [])]
  const refs = answer.points.flatMap((point) => {
    assert(point.text && Array.isArray(point.refs) && point.refs.length === 1)
    assert.equal(point.text, facts[point.refs[0] - 1])
    return point.refs
  })
  assert(refs.every((n) => Number.isInteger(n) && n >= 1 && n <= facts.length))
  assert.equal(new Set(refs).size, refs.length)
  assert(answer.guide)

  // Check each relationship and its citation together. Valid numbers alone
  // would also allow an inverted comparison or a stale daily answer.
  const expectPoint = (line, claim) =>
    assert(
      answer.points.some((p) => p.refs.includes(line) && p.text.includes(claim)),
      '解读与第 ' + line + ' 行资料不符，缺少「' + claim + '」',
    )
  const text = [answer.overview, ...answer.points.map((p) => p.text), answer.guide].join(' ')
  if (Object.values(additionalCandles).includes(input)) {
    assert.equal(refs[0], input.expected)
    if (input === additionalCandles.case2) {
      assert.equal(answer.overview, '模拟行情 · 日 K · MA5 高于 MA10')
      assert.match(answer.guide, /排列/)
    }
    expectPoint(
      input.expected,
      { 5: '收盘价高于 MA5', 6: '末点收盘价低于光标处', 8: '收盘价上涨，涨跌幅 +4.71%' }[
        input.expected
      ],
    )
    assert.doesNotMatch(text, /3\.25%/)
  } else if (input === daily) {
    expectPoint(5, '收盘价高于 MA5，MA5 高于 MA10，MA10 高于 MA20')
  } else if (input === weekly) {
    expectPoint(4, '合并周期内全部可用日线')
    expectPoint(6, '末点收盘价低于光标处')
    expectPoint(8, '收盘价上涨，涨跌幅 +4.71%')
    assert.doesNotMatch(text, /(?:未|没有|没|无法)(?:体现|反映|显示)(?:此|这|该|涨幅|变化)|3\.25%/)
  } else if (input === ranking) {
    assert.deepEqual(refs, [4])
    expectPoint(4, '价格等于样本算术均价')
  } else if (input === intraday) {
    assert.equal(answer.overview, '模拟行情 · 分时 · 末点较首个观测点上涨，涨跌幅 +10.00%')
    assert.deepEqual(refs, [5, 6])
    expectPoint(5, '末点较首个观测点上涨，涨跌幅 +10.00%')
    expectPoint(6, '末点较前一观测点下跌，涨跌幅 -8.33%')
    assert.doesNotMatch(text, /4\.00%|4\.71%|周 K/)
  } else if (input === portfolio) {
    assert.equal(answer.overview, '个人组合 · 模拟估值 · 现金占总资产 25.0%')
    assert.deepEqual(refs, [4, 6])
    expectPoint(4, '现金占总资产 25.0%')
    expectPoint(6, '按持仓市值计算（不含现金），最大单项占 40%，前三项合计占 90%')
    assert.doesNotMatch(text, /行业|70\.0%|75\.0%|分时/)
  } else if (input === stepAndMean) {
    assert.deepEqual(refs, [6, 4])
    assert.equal(answer.overview, '模拟行情 · 分时 · 末点较前一观测点下跌，涨跌幅 -8.33%')
    expectPoint(6, '末点较前一观测点下跌，涨跌幅 -8.33%')
    expectPoint(4, '价格等于样本算术均价')
    assert.doesNotMatch(text, /昨收|首个观测点|4\.00%|10\.00%/)
  } else if (input === concentrationAndSector) {
    assert.deepEqual(refs, [6, 7])
    expectPoint(6, '按持仓市值计算（不含现金），最大单项占 40%，前三项合计占 90%')
    expectPoint(7, '信息技术占持仓市值 70.0%，占比最高')
    assert.doesNotMatch(text, /现金占总资产|25\.0%|75\.0%/)
  } else {
    assert.equal(input, cash)
    assert.equal(answer.overview, '个人组合 · 模拟估值 · 现金占总资产 25.0%')
    assert.deepEqual(refs, [4])
    expectPoint(4, '现金占总资产 25.0%')
    assert.doesNotMatch(text, /行业|最大单项|前三项|70\.0%|75\.0%|分时/)
  }
  return refs
}

// Run only after the packaged API has answered all seven questions. Each
// trial constructs a fresh runtime, verifies the same weights, starts the real
// native engine and renders the same evidence. The OS file cache may be warm.
export function intelStudyMode(value) {
  if (value === undefined || value === '0') return '0'
  assert(
    [
      '1',
      'batch',
      'small',
      'threads',
      'warm',
      'two',
      'solo',
      'pipe',
      'library',
      'market',
      'prompt',
      'poll',
      'load',
      'standby',
      'instruction',
    ].includes(value),
    '未识别的 Intel 参数实验',
  )
  return value
}

const intelExamples = {
  daily,
  weekly,
  intraday,
  portfolio,
  ranking,
  stepAndMean,
  concentrationAndSector,
}

// Compare the leading small-batch choice to the unchanged CLI, including
// natural-language variations on the daily and weekly fixtures. The cited
// relation is pinned in advance, not taken from the baseline response.
const additionalCandles = {
  case1: { ...daily, question: '收盘到底比五日均线高还是低？', expected: 5 },
  case2: { ...daily, question: '你别不看日 K 的均线，能说清 MA5 和 MA10 的顺序吗？', expected: 5 },
  case3: { ...daily, question: '先看股价，算了只说收盘和短期均线的关系。', expected: 5 },
  case4: {
    ...weekly,
    question: '上周和本周收盘价相差多少？别把它跟当天涨幅混在一起。',
    expected: 8,
  },
  case5: { ...weekly, question: '只看光标和最后一周，收盘价谁高？', expected: 6 },
  case6: {
    ...weekly,
    question: '别看日 K，周 K 最新一根跟前一周相比跌了么？再告诉我光标的收盘价。',
    expected: 6,
  },
  case7: {
    ...weekly,
    question: '我不是不想看涨跌幅，只是不想看今天的变化，想知道末点比上期高还是低。',
    expected: 8,
  },
  case8: {
    ...weekly,
    question: '周 K 光标、末点和前期收盘之间有什么区别？别把它们当成同一周。',
    expected: 6,
  },
}
const candleCases = { ...intelExamples, ...additionalCandles }
function eligibleCandle(example) {
  return (
    example === daily || example === weekly || Object.values(additionalCandles).includes(example)
  )
}
// Private, opt-in study. Merge only the repeated instruction for a uniquely
// focused daily/weekly chart. Preserve the original context budget (including
// padding), cache format, all choice labels, grammar, thread and weight layout.
// Never interpolate message contents into CLI options.
export function intelInstructionJob(job, input, source) {
  if (
    input[source.candleFocus] !== true ||
    input[source.fixedFocus] !== true ||
    input.messages.length !== 2 ||
    input.messages[0].role !== 'system' ||
    input.messages[0].content !== source.classificationInstruction ||
    input.messages[1].role !== 'user'
  )
    return job
  assertIntelClassifier(job, input)
  const args = job.args.slice()
  const i = args.indexOf('--system-prompt')
  assert(i >= 0 && i === args.lastIndexOf('--system-prompt'))
  assert.equal(args[i + 1], '根据问题分类，返回 JSON。')
  args[i + 1] = '按问句选最匹配的类别编号 id，返回 JSON。'
  const stdin = input.messages[1].content.replace(/[\r\n\u2028\u2029]+/g, '  ') + '\n'
  const trial = { ...job, args, stdin }
  assertIntelClassifier(trial, { ...input, messages: input.messages.slice(1) })
  return trial
}

// Validate the exact route before downloading a model or timing any trial.
// No native binary or network is required for this part.
export async function benchmarkInputs() {
  const { tsImport } = await import('tsx/esm/api')
  const source = await tsImport('../tests/dottieNative.ts', import.meta.url)
  const { chartReading, chartPrompt, nativeCompletionJob, candleFocus, fixedFocus } = source
  for (const [name, example] of Object.entries(candleCases)) {
    const reading = chartReading(example)
    const input = chartPrompt(example, reading, false)
    const eligible = eligibleCandle(example)
    if (example.expected) {
      assert(reading.options.length > 1, name)
      for (let related = 1; related <= reading.options.length; related++)
        verifyClaims(reading.render({ focus: 1, related }), example)
      assert.equal(
        reading.render({ focus: 1, related: 1 }).points[0].refs[0],
        example.expected,
        name,
      )
    }
    assert.equal(input[fixedFocus], !!reading.focusLabel, name)
    assert.equal(input[candleFocus], eligible, name)
    const job = nativeCompletionJob('fixture.gguf', input, 'darwin', 'x64', 8 * 1024 ** 3, model, 4)
    assertIntelClassifier(job, input)
    for (const mode of intelSmallBlocks[0]) {
      const trial = input[candleFocus] ? intelSmallJob(job, mode) : job
      const ubatch = trial.args[trial.args.indexOf('--ubatch-size') + 1]
      assert.equal(ubatch, eligible && mode !== 'current' ? mode.slice(4) : '64', name)
    }
    const retry = chartPrompt(example, reading, true)
    assert.equal(retry[candleFocus], false, name)
    const again = nativeCompletionJob(
      'fixture.gguf',
      retry,
      'darwin',
      'x64',
      8 * 1024 ** 3,
      model,
      4,
    )
    assert.equal(intelInstructionJob(again, retry, source), again, name)
    // Pin both sides to the actual gateway. Neither a partial instruction
    // nor a new CLI flag can enter the production trial unnoticed.
    for (const gib of [8, 14]) {
      const args = ['darwin', 'x64', gib * 1024 ** 3, model, 4]
      const first = nativeCompletionJob('fixture.gguf', input, ...args)
      const shipped = source.modelStartup.completion('fixture.gguf', input, ...args)
      assert.deepEqual(shipped, gib === 8 ? first : intelPipeJob(first, 'pipe'), name)
      assert.deepEqual(
        source.modelStartup.completion('fixture.gguf', retry, ...args),
        nativeCompletionJob('fixture.gguf', retry, ...args),
        name,
      )
    }
    const trial = intelInstructionJob(job, input, source)
    if (eligible) {
      const combined = source.completionJob('fixture.gguf', input, true, false, true)
      assert.notEqual(trial.stdin, job.stdin, name)
      assert.equal(trial.stdin, combined.stdin, name)
      const args = job.args.slice()
      args[args.indexOf('--system-prompt') + 1] =
        combined.args[combined.args.indexOf('--system-prompt') + 1]
      assert.deepEqual(trial, { ...job, args, stdin: combined.stdin }, name)
    } else assert.equal(trial, job, name)
  }
  return source
}
// Time the first real question after the panel has finished checking the
// weights and the 14 following questions separately. Neither result is the
// cold API time. Each completion still starts an independent CLI process.
// Isolated two-thread trial. Keep the prompt, weight layout and schema
// unchanged. Pair every question with the shipping policy on the same host.
export function intelTwoJob(job, mode) {
  assert(mode === 'current' || mode === 'two')
  const trial = intelBatchJob(job, 'current')
  if (mode === 'two') {
    for (const key of ['--threads', '--threads-batch'])
      trial.args[trial.args.indexOf(key) + 1] = '2'
    trial.env.VECLIB_MAXIMUM_THREADS = '2'
  }
  return trial
}

// A one-token decode can spend time waiting for other cores on a shared
// Intel runner. Measure it separately from prompt ingestion. Keep the
// library limit and batch sizes unchanged and never ship a trial via env.
export function intelDecodeJob(job, mode) {
  assert(mode === 'current' || mode === 'solo')
  const trial = intelBatchJob(job, 'current')
  if (mode === 'solo') trial.args[trial.args.indexOf('--threads') + 1] = '1'
  return trial
}

// Isolated macOS x64 study. b13000 --file reads the existing input stream
// before formatting the chat template. Pass a constant descriptor alias, no
// prompt in argv or on disk. Verify that the tested policy matches the
// installed job for its supported hardware profile.
export function intelPipeJob(job, mode) {
  assert(mode === 'current' || mode === 'pipe')
  const trial = intelBatchJob(job, 'current')
  for (const name of [
    '--single-turn',
    '--conversation',
    '--system-prompt',
    '--no-display-prompt',
    '--no-escape',
    '--json-schema',
  ])
    assert(trial.args.filter((x) => x === name).length === 1)
  for (const name of [
    '--file',
    '-f',
    '--prompt',
    '-p',
    '--prompt-cache',
    '--prompt-cache-all',
    '--prompt-cache-ro',
  ])
    assert(!trial.args.some((x) => x === name || x.startsWith(name + '=')))
  assert(
    typeof trial.stdin === 'string' &&
      !trial.stdin.includes('\0') &&
      /^[^\r\n\u2028\u2029]+\n$/u.test(trial.stdin),
  )
  if (mode === 'pipe') trial.args.push('--file', '/dev/fd/0')
  return trial
}

// Compare the current prefetched stdin policy to a lower library limit.
// The launcher remains unmodified. Do not fold this into the historical
// 'threads' study, which uses interactive input instead of the shipped job.
export function intelLibraryJob(job, mode) {
  assert(mode === 'current' || mode === 'library')
  const expected = intelPipeJob(job, 'pipe')
  const trial = intelThreadJob(expected, mode === 'library' ? 'libraryOne' : 'current')
  assert.deepEqual(trial.args, expected.args)
  assert.equal(trial.stdin, expected.stdin)
  return trial
}

export function intelWarmSchedule(treatment = 'decodePair') {
  assert(['decodePair', 'instruction', 'two', 'solo', 'pipe', 'library'].includes(treatment))
  return order.map((leader, block) =>
    Object.keys(candleCases).map((name, index) => {
      const originalFirst = (leader === 'baseline') === (index % 2 === 0)
      return {
        name,
        round: block + 1,
        first: index === 0,
        modes: originalFirst ? ['current', treatment] : [treatment, 'current'],
      }
    }),
  )
}

// Only the warm study verifies before submission. The others charge the
// first question in each round for one full read in a new runtime.
async function comparePairedQuestions(source, study) {
  const merge = study === 'instruction',
    two = study === 'two',
    solo = study === 'solo',
    pipe = study === 'pipe',
    library = study === 'library',
    cold = merge || two || solo || pipe || library
  if (library) assert(totalmem() > 8 * 1024 ** 3, '计算库对照需要常规内存的 Intel Mac')
  const { LocalRuntime, modelStartup, chartReading, chartPrompt, evidenceSelection } = source
  const treatment = cold ? study : 'decodePair'
  const prefix = 'DOTTIE_INTEL_' + study.toUpperCase()
  const mismatched = new Set()
  const answers = new Map()
  const byName = new Map()
  for (const block of intelWarmSchedule(treatment)) {
    const runtimes = new Map()
    try {
      for (const mode of block[0].modes) {
        let reads = 0
        const policy = {
          ...modelStartup,
          digest: async (...args) => {
            reads++
            return modelStartup.digest(...args)
          },
          completion(file, input) {
            const job = source.nativeCompletionJob(file, input)
            if (merge) return mode === treatment ? intelInstructionJob(job, input, source) : job
            if (library) {
              // The baseline must match the installed executable's invocation.
              assert.deepEqual(
                intelLibraryJob(job, 'current'),
                modelStartup.completion(file, input),
              )
              return intelLibraryJob(job, mode)
            }
            if (pipe) {
              const trial = intelPipeJob(job, mode)
              if (mode === 'pipe' && totalmem() > 8 * 1024 ** 3)
                assert.deepEqual(trial, modelStartup.completion(file, input))
              return trial
            }
            if (solo) return intelDecodeJob(job, mode)
            if (two) return intelTwoJob(job, mode)
            return intelThreadJob(job, mode)
          },
        }
        const runtime = new LocalRuntime(policy)
        runtimes.set(mode, { runtime, policy, reads: () => reads })
        if (cold) continue
        const start = performance.now()
        await runtime.prepare(globalThis.AbortSignal.timeout(420000))
        const prepareMs = Math.round(performance.now() - start)
        assert.equal(reads, 1)
        log(
          'DOTTIE_INTEL_PREPARED',
          JSON.stringify({ mode, round: block[0].round, reads, prepareMs }),
        )
      }
      for (const { name, round, first, modes } of block) {
        const example = candleCases[name]
        const info = chartReading(example)
        const input = chartPrompt(example, info, false)
        const times = {}
        for (const mode of modes) {
          const { runtime, policy, reads } = runtimes.get(mode)
          const trial = policy.completion('fixture.gguf', input)
          const adjusted = merge && mode === treatment && eligibleCandle(example)
          assertIntelClassifier(
            trial,
            adjusted ? { ...input, messages: input.messages.slice(1) } : input,
          )
          const timing = { verifyMs: 0, loadMs: 0, cliAttempts: [] }
          const signal = globalThis.AbortSignal.timeout(420000)
          const start = performance.now()
          const raw = await runtime.complete(input, signal, timing)
          const elapsedMs = Math.round(performance.now() - start)
          assert.equal(reads(), 1)
          const verifyMs = Math.round(timing.verifyMs)
          if (cold && first) assert(verifyMs > 0)
          else assert.equal(timing.verifyMs, 0)
          const attempts = checkedAttempts(timing.cliAttempts, verifyMs, elapsedMs)
          assert.equal(attempts.length, 1)
          const selection = evidenceSelection(raw, info)
          assert.equal(selection?.focus, example === ranking ? 3 : 1, name)
          if (example === ranking) assert.equal(selection.related, 3)
          const answer = info.render(selection)
          verifyClaims(answer, example)
          if (!answers.has(name)) answers.set(name, { selection, answer })
          if (!isDeepStrictEqual({ selection, answer }, answers.get(name))) mismatched.add(name)
          times[mode] = elapsedMs
          log(
            prefix,
            JSON.stringify({
              round,
              name,
              first,
              mode,
              ...(cold && { adjusted, verifyMs }),
              ...((pipe || library) && { prefilled: trial.args.includes('--file') }),
              elapsedMs,
              selection,
              decodeThreads: Number(trial.args[trial.args.indexOf('--threads') + 1]),
              promptThreads: Number(trial.args[trial.args.indexOf('--threads-batch') + 1]),
              libraryLimit: Number(trial.env.VECLIB_MAXIMUM_THREADS),
              attempts,
            }),
          )
        }
        if (!byName.has(name)) byName.set(name, { baseline: [], candidate: [] })
        const pair = byName.get(name)
        pair.baseline.push(times.current)
        pair.candidate.push(times[treatment])
      }
    } finally {
      for (const { runtime } of runtimes.values()) runtime.close()
    }
  }
  assert.equal(byName.size, Object.keys(candleCases).length)
  assert.deepEqual([...mismatched], [], '选题、原文或指引改变 ' + [...mismatched].join(','))
  for (const [name, pairs] of byName)
    log(prefix + '_PAIRS', JSON.stringify({ name, ...pairedTimings(pairs) }))
}

// Make no predictions from a user's question. Only try the common two-option
// schema and the minimum 512-token context. A mismatch must start afresh.
export function standbyTemplate() {
  return {
    messages: [],
    temperature: 0,
    top_p: 1,
    max_tokens: 24,
    response_format: {
      json_schema: {
        schema: {
          type: 'object',
          required: ['id'],
          additionalProperties: false,
          properties: { id: { type: 'integer', enum: [1, 2] } },
        },
      },
    },
  }
}

export function standbySchedule() {
  const pair = (original) => (original ? ['current', 'standby'] : ['standby', 'current'])
  return [
    ...order.map((first, i) => ({
      name: 'daily',
      block: i + 1,
      waitMs: 2500,
      modes: pair(first === 'baseline'),
    })),
    ...Object.keys(candleCases).map((name, i) => ({
      name,
      block: 0,
      waitMs: 1200,
      modes: pair(i % 2 === 0),
    })),
  ]
}

async function compareStandby(source) {
  const {
    LocalRuntime,
    runnerEnv,
    completionText,
    installation,
    chartReading,
    chartPrompt,
    evidenceSelection,
    modelStartup,
    openStandby,
    revisionOf,
    compatible,
  } = source
  const cases = standbySchedule()
  const baseInput = standbyTemplate()
  const unprompted = modelStartup.completion('fixture.gguf', baseInput)
  assert.equal(unprompted.stdin, '\n')
  const baseArgs = unprompted.args
  assert.equal(baseArgs[baseArgs.indexOf('--ctx-size') + 1], '512')
  const answers = new Map()
  const times = { baseline: [], candidate: [] }
  let hits = 0,
    misses = 0
  for (const { name, block, waitMs, modes } of cases) {
    const example = candleCases[name]
    const reading = chartReading(example)
    const request = chartPrompt(example, reading, false)
    const trial = modelStartup.completion('fixture.gguf', request)
    assertIntelClassifier(trial, request)
    const match =
      reading.options.length === 2 && trial.args[trial.args.indexOf('--ctx-size') + 1] === '512'
    for (const mode of modes) {
      let reads = 0
      const runtime = new LocalRuntime({
        ...modelStartup,
        digest: async (...args) => {
          reads++
          return modelStartup.digest(...args)
        },
      })
      let slot
      const signal = globalThis.AbortSignal.timeout(90000)
      try {
        const start = performance.now()
        const files = await installation()
        assert(files)
        const revision = await revisionOf(files)
        await runtime.prepare(signal)
        assert.deepEqual(await revisionOf(files), revision)
        assert.equal(reads, 1)
        const verified = performance.now()
        function describe(job, current) {
          return {
            ...files,
            revision: current,
            args: job.args,
            env: { ...runnerEnv(), ...job.env },
          }
        }
        const expected = describe(modelStartup.completion(files.model, baseInput), revision)
        if (mode === 'standby') slot = openStandby(expected, signal)
        await wait(Math.max(0, waitMs - (performance.now() - verified)), undefined, { signal })
        const submitted = performance.now()
        let raw
        let reused = false
        if (slot) {
          const now = await installation()
          assert.deepEqual(now, files)
          const job = modelStartup.completion(files.model, request)
          const actual = describe(job, await revisionOf(files))
          assert.equal(compatible(expected, actual), match)
          assert(slot.waiting, '输入前进程已退出')
          const result = await slot.take(actual, job.stdin)
          reused = result !== undefined
          assert.equal(reused, match, '不能改写用户的问题或选项来复用进程')
          if (reused) raw = completionText(result)
          else await slot.close()
          if (!block) {
            if (reused) hits++
            else misses++
          }
        }
        if (!reused) raw = await runtime.complete(request, signal)
        const ended = performance.now()
        assert.equal(reads, 1)
        const selection = evidenceSelection(raw, reading)
        assert.equal(selection?.focus, example === ranking ? 3 : 1)
        if (example === ranking) assert.equal(selection.related, 3)
        const answer = reading.render(selection)
        assert(answer?.points.length)
        verifyClaims(answer, example)
        if (example.expected) assert.equal(answer.points[0].refs[0], example.expected)
        if (!answers.has(name)) answers.set(name, { selection, answer })
        assert.deepEqual({ selection, answer }, answers.get(name), name + ' 选题或引用改变')
        const afterSubmitMs = Math.round(ended - submitted)
        if (block) times[mode === 'current' ? 'baseline' : 'candidate'].push(afterSubmitMs)
        log(
          'DOTTIE_INTEL_STANDBY',
          JSON.stringify({
            block,
            name,
            mode,
            reused,
            waitMs,
            reads,
            prepareMs: Math.round(verified - start),
            beforeSubmitMs: Math.round(submitted - verified),
            afterSubmitMs,
            openToAnswerMs: Math.round(ended - start),
            outputBeforeSubmit: slot?.firstOutput < submitted,
            selection,
          }),
        )
      } finally {
        await slot?.close()
        runtime.close()
      }
    }
  }
  assert.equal(answers.size, Object.keys(candleCases).length)
  assert(hits > 0 && misses > 0)
  log('DOTTIE_INTEL_STANDBY_COMPARE', JSON.stringify({ hits, misses, ...pairedTimings(times) }))
}

async function compareNative() {
  const source = await benchmarkInputs()
  const {
    chartReading,
    chartPrompt,
    evidenceSelection,
    LocalRuntime,
    completionJob,
    modelStartup,
    candleFocus,
  } = source
  const { selectedModel } = await import('./dottie.mjs')
  assert.equal(selectedModel.label, model)
  const mac = process.platform === 'darwin'
  const intel = mac && process.arch === 'x64'
  const smallMac = mac && totalmem() <= 8 * 1024 ** 3
  const tag = mac ? 'DOTTIE_MAC_' : 'DOTTIE_LINUX_'
  const reading = chartReading(daily)
  const prompt = chartPrompt(daily, reading, false)
  const policies = {
    // Match v2.2.1, including its small Mac CPU profile and 4 MiB stream.
    baseline: {
      completion: (path, input) =>
        completionJob(path, input, smallMac, smallMac && process.arch === 'arm64'),
      digest,
      serverArgs: [],
      probeDelay: (i) => (i < 12 ? 25 : i < 24 ? 100 : 250),
    },
    candidate: modelStartup,
  }
  const times = { baseline: [], candidate: [] }
  if (intel) {
    const describe = (profile) => policies[profile].completion('fixture.gguf', prompt)
    assertIntelClassifier(describe('candidate'), prompt)
    log(
      'DOTTIE_INTEL_PROFILE',
      JSON.stringify(intelThreadPolicy(describe('baseline'), describe('candidate'), !smallMac)),
    )
  }
  for (const [index, profile] of trials.entries()) {
    const runtime = new LocalRuntime(policies[profile])
    try {
      const timing = { verifyMs: 0, loadMs: 0 }
      if (intel) timing.cliAttempts = []
      const signal = globalThis.AbortSignal.timeout(420000)
      const started = performance.now()
      const raw = await runtime.complete(prompt, signal, timing)
      const totalMs = Math.round(performance.now() - started)
      const selection = evidenceSelection(raw, reading)
      assert.equal(selection?.focus, 1)
      const answer = reading.render(selection)
      assert(answer?.points.some((p) => p.refs.includes(5) && p.text.includes('收盘价高于 MA5')))
      const verifyMs = Math.round(timing.verifyMs)
      const loadMs = Math.round(timing.loadMs)
      const engineMs = totalMs - verifyMs
      assert(verifyMs > 0 && engineMs > 0)
      if (!mac) assert(loadMs > 0, '新进程未记录服务加载时间')
      times[profile].push(totalMs)
      log(tag + 'PAIR', profile, JSON.stringify({ verifyMs, loadMs, engineMs, totalMs, selection }))
      if (intel) {
        const attempts = checkedAttempts(timing.cliAttempts, verifyMs, totalMs)
        assert.equal(attempts.length, 1)
        log(
          'DOTTIE_INTEL_PAIR_CLI',
          profile,
          JSON.stringify({ trial: index + 1, pair: Math.floor(index / 2) + 1, attempts }),
        )
      }
    } finally {
      runtime.close()
    }
  }
  for (const [profile, samples] of Object.entries(times)) {
    const [, a, b] = samples.toSorted((a, b) => a - b)
    log(tag + 'MEDIAN', profile, 'trials=' + samples.length, 'medianMs=' + (a + b) / 2)
  }
  if (intel) log('DOTTIE_INTEL_PAIRED', JSON.stringify(pairedTimings(times)))
  const studyMode = intelStudyMode(process.env.MARKETVERSE_INTEL_STUDY)
  const smallStudy = studyMode === 'small'
  const threadStudy = studyMode === 'threads'
  const batchStudy = smallStudy || studyMode === 'batch'
  const promptStudy = studyMode === 'prompt'
  const pollStudy = studyMode === 'poll'
  const loadStudy = studyMode === 'load'
  const focusStudy = batchStudy || threadStudy || promptStudy || pollStudy || loadStudy
  const checkRead = (raw) => {
    const selection = evidenceSelection(raw, reading)
    assert.equal(selection?.focus, 1)
    const answer = reading.render(selection)
    assert(answer?.points.some((p) => p.refs.includes(5) && p.text.includes('收盘价高于 MA5')))
    return { selection, answer }
  }
  if (studyMode === 'market') {
    assert(intel, '并发行情实验需要 Intel Mac')
    await inspectWorkerReads(LocalRuntime, modelStartup, prompt, checkRead, 'market')
    await inspectWorkerReads(LocalRuntime, modelStartup, prompt, checkRead, 'buffers')
  } else if (studyMode === 'standby') {
    assert(intel, '预载实验需要 Intel Mac')
    // The standby study requires the legacy prompt to be supplied after launch.
    await compareStandby({
      ...source,
      modelStartup: { ...modelStartup, completion: source.nativeCompletionJob },
    })
  } else if (['warm', 'instruction', 'two', 'solo', 'pipe', 'library'].includes(studyMode)) {
    assert(intel, '连续问答实验需要 Intel Mac')
    await comparePairedQuestions(source, studyMode)
  } else if (studyMode !== '0') {
    assert(intel, '参数实验需要 Intel Mac')
    const blocks = loadStudy
      ? intelLoadBlocks
      : pollStudy
        ? intelPollBlocks
        : promptStudy
          ? intelPromptBlocks
          : threadStudy
            ? intelThreadBlocks
            : smallStudy
              ? intelSmallBlocks
              : batchStudy
                ? intelBatchBlocks
                : intelBlocks
    const trialPolicy = (mode) => ({
      ...modelStartup,
      completion: (file, input) => {
        const job = source.nativeCompletionJob(file, input)
        if (loadStudy) return intelLoadJob(samplerControl(job), mode)
        if (pollStudy) return intelPollJob(job, mode)
        if (promptStudy) return intelPromptJob(job, mode)
        if (threadStudy) return intelThreadJob(job, mode)
        if (smallStudy) return input[candleFocus] ? intelSmallJob(job, mode) : job
        return batchStudy ? intelBatchJob(job, mode) : intelStudyJob(job, mode)
      },
    })
    const study = Object.fromEntries(blocks[0].map((k) => [k, { totalMs: [], engineMs: [] }]))
    for (const [block, order] of blocks.entries()) {
      for (const mode of order) {
        const policy = trialPolicy(mode)
        assertIntelClassifier(policy.completion('fixture.gguf', prompt), prompt)
        const runtime = new LocalRuntime(policy)
        try {
          const timing = { verifyMs: 0, loadMs: 0, cliAttempts: [] }
          const signal = globalThis.AbortSignal.timeout(420000)
          const start = performance.now()
          const raw = await runtime.complete(prompt, signal, timing)
          const totalMs = Math.round(performance.now() - start)
          const selection = evidenceSelection(raw, reading)
          assert.equal(selection?.focus, 1)
          const answer = reading.render(selection)
          assert(
            answer?.points.some((p) => p.refs.includes(5) && p.text.includes('收盘价高于 MA5')),
          )
          const verifyMs = Math.round(timing.verifyMs)
          const attempts = checkedAttempts(timing.cliAttempts, verifyMs, totalMs)
          assert.equal(attempts.length, 1)
          assert(verifyMs > 0 && totalMs > verifyMs)
          study[mode].totalMs.push(totalMs)
          study[mode].engineMs.push(totalMs - verifyMs)
          log(
            'DOTTIE_INTEL_STUDY',
            JSON.stringify({
              block: block + 1,
              mode,
              totalMs,
              engineMs: totalMs - verifyMs,
              attempt: attempts[0],
              selection,
            }),
          )
        } finally {
          runtime.close()
        }
      }
    }
    for (const mode of blocks[0].slice(1)) {
      for (const metric of ['totalMs', 'engineMs']) {
        log(
          metric === 'totalMs' ? 'DOTTIE_INTEL_COMPARE' : 'DOTTIE_INTEL_ENGINE',
          mode,
          JSON.stringify(
            pairedTimings({ baseline: study.current[metric], candidate: study[mode][metric] }),
          ),
        )
      }
    }
    if (!focusStudy) {
      await inspectIntelReads(LocalRuntime, modelStartup, prompt, checkRead)
      await inspectWorkerReads(LocalRuntime, modelStartup, prompt, checkRead)
    }
    // Repeat the critical topic checks in the actual CLI. The ranking
    // example deliberately places the correct option third. A syntactically
    // valid ID cannot substitute for the correct semantic choice.
    const original = new Map()
    for (const mode of focusStudy ? blocks[0] : ['current']) {
      const policy = trialPolicy(mode)
      const runtime = new LocalRuntime(policy)
      try {
        const cases =
          loadStudy ||
          pollStudy ||
          promptStudy ||
          threadStudy ||
          (smallStudy && (mode === 'current' || mode === 'tile8'))
            ? candleCases
            : intelExamples
        for (const [name, example] of Object.entries(cases)) {
          const info = chartReading(example)
          const answerInput = chartPrompt(example, info, false)
          const trial = policy.completion('fixture.gguf', answerInput)
          assertIntelClassifier(trial, answerInput)
          if (smallStudy) {
            const eligible = eligibleCandle(example)
            assert.equal(answerInput[candleFocus], eligible)
            const prior = source.nativeCompletionJob('fixture.gguf', answerInput)
            assert.deepEqual(trial, eligible ? intelSmallJob(prior, mode) : prior)
          }
          const started = performance.now()
          const raw = await runtime.complete(answerInput, globalThis.AbortSignal.timeout(420000))
          const elapsedMs = Math.round(performance.now() - started)
          const selection = evidenceSelection(raw, info)
          log(
            'DOTTIE_INTEL_FOCUS',
            JSON.stringify({
              mode: focusStudy ? mode : 'standard',
              ...(promptStudy && {
                attention: trial.args.includes('--flash-attn') ? 'off' : 'default',
              }),
              ...(pollStudy && {
                poll: Number(trial.args[trial.args.indexOf('--poll') + 1]),
                pollBatch: Number(trial.args[trial.args.indexOf('--poll-batch') + 1]),
              }),
              ...(loadStudy && {
                loadMode: trial.args.includes('--load-mode') ? 'none' : 'auto',
                sampling: trial.args.includes('--samplers') ? 'temperature' : 'default',
              }),
              ...((threadStudy || promptStudy || pollStudy || loadStudy) && {
                decodeThreads: Number(trial.args[trial.args.indexOf('--threads') + 1]),
                promptThreads: Number(trial.args[trial.args.indexOf('--threads-batch') + 1]),
                libraryLimit: Number(trial.env.VECLIB_MAXIMUM_THREADS),
              }),
              name,
              ubatch: Number(trial.args[trial.args.indexOf('--ubatch-size') + 1]),
              elapsedMs,
              selection: selection ?? null,
            }),
          )
          assert.equal(selection?.focus, example === ranking ? 3 : 1)
          if (example === ranking) assert.equal(selection.related, 3)
          const answer = info.render(selection)
          assert(answer?.points.length)
          verifyClaims(answer, example)
          if (mode === 'current') original.set(name, { selection, answer })
          else
            assert.deepEqual(
              { selection, answer },
              original.get(name),
              mode + ' 选题或原文引用改变 ' + name,
            )
        }
      } finally {
        runtime.close()
      }
    }
  }
  if (intel) {
    // Supplement the untouched cold API measurement. Start each test in a fresh
    // runtime. The wait is scripted and reported, not data about human typing.
    for (const gap of [0, 1500, 'verified']) {
      let reads = 0
      const runtime = new LocalRuntime({
        ...modelStartup,
        digest: async (path, signal) => {
          reads++
          return modelStartup.digest(path, signal)
        },
      })
      try {
        const timing = { verifyMs: 0, loadMs: 0, cliAttempts: [] }
        const signal = globalThis.AbortSignal.timeout(420000)
        const start = performance.now()
        const ready = runtime.prepare(signal).then(() => performance.now() - start)
        async function submit() {
          if (gap === 'verified') await ready
          else if (gap) await wait(gap)
          const sent = performance.now()
          const raw = await runtime.complete(prompt, signal, timing)
          const end = performance.now()
          const selection = evidenceSelection(raw, reading)
          assert.equal(selection?.focus, 1)
          assert(
            reading
              .render(selection)
              ?.points.some((p) => p.refs.includes(5) && p.text.includes('收盘价高于 MA5')),
          )
          const totalMs = Math.round(end - sent),
            verifyMs = Math.round(timing.verifyMs)
          const attempts = checkedAttempts(timing.cliAttempts, verifyMs, totalMs)
          assert.equal(attempts.length, 1)
          if (gap === 'verified') assert.equal(verifyMs, 0)
          return {
            sentAtMs: Math.round(sent - start),
            submitToAnswerMs: totalMs,
            openToAnswerMs: Math.round(end - start),
            remainingVerifyMs: verifyMs,
            selection,
          }
        }
        const [finished, result] = await Promise.all([ready, submit()])
        assert.equal(reads, 1)
        log(
          'DOTTIE_INTEL_EARLY',
          JSON.stringify({ gap, reads, checkedAtMs: Math.round(finished), ...result }),
        )
      } finally {
        runtime.close()
      }
    }
  }
}

async function checkModel({ address, target, archive, home }) {
  assert.equal(address, 'http://127.0.0.1:5173/')
  log(target, 'SHA-256', await digest(archive))
  // A cold CPU can legitimately take longer than fetch's header deadline.
  function api(endpoint, body, expected = [200], attempts) {
    const bytes = body ? Buffer.from(JSON.stringify(body)) : undefined
    return new Promise((resolve, reject) => {
      const req = request(
        address + 'api/dottie/' + endpoint,
        {
          method: bytes ? 'POST' : 'GET',
          agent: false,
          headers: {
            'X-MarketVerse': '1',
            ...(attempts && { [timingHeader]: '1' }),
            ...(bytes && {
              Origin: address.slice(0, -1),
              'Content-Type': 'application/json',
              'Content-Length': bytes.length,
            }),
          },
          signal: globalThis.AbortSignal.timeout(endpoint === 'ask' ? 440_000 : 15_000),
        },
        (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('error', reject)
          res.on('data', (part) => {
            text += part
            if (text.length > 65536) res.destroy(Error('响应超出预期'))
          })
          res.on('end', () => {
            try {
              const data = JSON.parse(text)
              assert(
                expected.includes(res.statusCode),
                endpoint + ' HTTP ' + res.statusCode + ' ' + (data.code ?? ''),
              )
              if (attempts) {
                const header = res.headers[timingHeader]
                assert(
                  typeof header === 'string' && header.length < 512,
                  'Intel 首答或连续推理缺少有效计时',
                )
                attempts.push(
                  ...checkedAttempts(JSON.parse(header), data.timing.verifyMs, data.inferenceMs),
                )
              }
              resolve(data)
            } catch (error) {
              reject(error)
            }
          })
        },
      )
      req.on('error', reject)
      req.end(bytes)
    })
  }
  const blank = await api('install')
  assert.equal(blank.supported, true)
  assert.equal(blank.stage, 'idle')
  assert.equal(blank.downloaded, 0)
  assert(blank.total > modelBytes && blank.total < modelBytes + 32_000_000)
  const end = Date.now() + 25 * 60_000
  let state = await api('install', { action: 'start' }, [200, 202])
  let previous = ''
  while (true) {
    const progress =
      state.stage + ' ' + Math.floor((10 * state.downloaded) / state.total) * 10 + '%'
    if (progress !== previous) log(target, progress)
    previous = progress
    assert.equal(state.total, blank.total)
    if (state.stage === 'done') break
    assert(
      ['checking', 'engine', 'extracting', 'model', 'verifying'].includes(state.stage),
      state.message ?? state.stage,
    )
    assert(Date.now() < end, '下载或校验超时')
    await wait(2500)
    state = await api('install')
  }
  assert.equal(state.downloaded, blank.total)
  const modelFile = join(home, '.marketverse', 'dottie', 'Qwen3-0.6B-Q8_0.gguf')
  const weights = lstatSync(modelFile)
  assert(weights.isFile())
  assert.equal(weights.size, modelBytes)
  const installedStatus = {
    installed: true,
    busy: false,
    model,
    ...(target === 'macos-x64' && { earlyCheck: true }),
  }
  assert.deepEqual(await api('status'), installedStatus)
  const build = target === 'macos-x64' ? 'b13000' : 'b13410'
  const engine = join(home, '.marketverse', 'dottie', build)
  const executable = target.startsWith('macos-') ? 'llama-completion' : 'llama-server'
  log('Dottie', executable, Math.round(totalmem() / 1024 ** 2), 'MiB')
  async function ask(input, marker) {
    const attempts = target === 'macos-x64' && input !== cash ? [] : undefined
    const started = performance.now()
    const reply = await api('ask', input, [200], attempts)
    const elapsed = Math.round(performance.now() - started)
    const refs = verifyReply(reply, input, target)
    if (reply.mode === 'chart') {
      const { verifyMs, loadMs, generateMs } = reply.timing
      log(
        'DOTTIE_TIMING',
        target,
        marker.replace(/^DOTTIE_|_PASS$/g, '').toLowerCase(),
        'verifyMs=' + verifyMs,
        'loadMs=' + loadMs,
        'generateMs=' + generateMs,
        'inferenceMs=' + reply.inferenceMs,
      )
      if (attempts) {
        log(
          'DOTTIE_INTEL_API_CLI',
          marker,
          JSON.stringify({
            firstRequest: input === daily,
            elapsedMs: elapsed,
            verifyMs,
            loadMs,
            generateMs,
            inferenceMs: reply.inferenceMs,
            attemptCount: attempts.length,
            attempts,
          }),
        )
      }
    }
    log(
      marker,
      target,
      build,
      model,
      elapsed + 'ms',
      refs,
      reply.answer.overview,
      'inferenceMs=' + reply.inferenceMs,
    )
  }
  await ask(daily, 'DOTTIE_NATIVE_PASS')
  // The application gets the very first engine launch, before --version.
  execFileSync(join(engine, executable), ['--version'], {
    cwd: engine,
    env: { HOME: home, PATH: '/usr/bin:/bin' },
    stdio: 'inherit',
    timeout: 30000,
  })
  await ask(weekly, 'DOTTIE_FOLLOWUP_PASS')
  await ask(intraday, 'DOTTIE_INTRADAY_PASS')
  await ask(portfolio, 'DOTTIE_PORTFOLIO_PASS')
  await ask(ranking, 'DOTTIE_RANKING_PASS')
  await ask(cash, 'DOTTIE_SNAPSHOT_PASS')
  await ask(stepAndMean, 'DOTTIE_STEP_MEAN_PASS')
  await ask(concentrationAndSector, 'DOTTIE_CONCENTRATION_SECTOR_PASS')
  // Follow the shipped model path as well as the optional CLI study. Only
  // the question and evidence belong in the request. Never pass the answer key.
  for (const [name, example] of Object.entries(additionalCandles)) {
    const { expected, ...request } = example
    const reply = await api('ask', request, [200])
    const refs = verifyReply(reply, example, target)
    assert.equal(refs[0], expected)
    log('DOTTIE_CANDLE_PASS', target, name, reply.selection.related, refs, reply.inferenceMs + 'ms')
  }
  const clarification = await api('ask', exclusionOnly, [422])
  assert.deepEqual(clarification, { code: 'clarify' })
  log('DOTTIE_CLARIFY_PASS', target, 'HTTP 422', clarification.code)
  assert.deepEqual(await api('status'), {
    ...installedStatus,
    ...(target === 'macos-x64' && { prepared: true }),
  })
  if (target === 'macos-x64') {
    // Hit the product endpoint only after all cold and follow-up API measurements.
    const result = await api('check', {})
    assert.deepEqual(Object.keys(result).sort(), ['checked', 'elapsedMs'])
    assert(
      result.checked === true && Number.isSafeInteger(result.elapsedMs) && result.elapsedMs >= 0,
    )
  } else assert.deepEqual(await api('check', {}, [403]), { code: 'forbidden' })
  // Set HOME before any modules resolve the local model. Never reuse a
  // developer's process environment, credentials, or a preloaded runtime.
  const requested = intelStudyMode(process.env.MARKETVERSE_INTEL_STUDY)
  const result = execFileSync(process.execPath, [import.meta.filename, '--compare-installed'], {
    cwd: engine,
    env: {
      HOME: home,
      PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
      LANG: 'en_US.UTF-8',
      MARKETVERSE_CI_COMPARE: '1',
      MARKETVERSE_INTEL_STUDY: requested,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
    timeout: ['warm', 'standby', 'two', 'solo', 'pipe', 'library'].includes(requested)
      ? 900000
      : 600000,
  })
  process.stdout.write(result)
  assert(
    result.split(/\r?\n/).includes('DOTTIE_COMPARE_DONE ' + requested),
    '测试子进程未完成指定的对照实验',
  )
}

if (import.meta.main) {
  assert(process.platform === 'darwin' || process.platform === 'linux')
  if (process.env.MARKETVERSE_CI_COMPARE === '1') {
    assert.deepEqual(process.argv.slice(2), ['--compare-installed'])
    await compareNative()
    log('DOTTIE_COMPARE_DONE', intelStudyMode(process.env.MARKETVERSE_INTEL_STUDY))
  } else {
    assert.deepEqual(process.argv.slice(2), ['--install-and-ask'])
    const source = await benchmarkInputs()
    const restarts = process.env.MARKETVERSE_INTEL_DESKTOP === '1'
    if (restarts) {
      assert.equal(process.platform, 'darwin')
      assert.equal(process.arch, 'x64')
    }
    await smoke(
      checkModel,
      undefined,
      restarts
        ? async (reopen) => {
            const { measureRestarts } = await import('./ci-dottie-startup.mjs')
            await measureRestarts(reopen, source.chartReading, desktopTiming)
          }
        : undefined,
    )
  }
}
