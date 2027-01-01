import assert from 'node:assert/strict'
import { digestOnWorker } from './dottie-reader.mjs'
import { instrumentReaders, measuredCheck } from './ci-dottie-reader.mjs'
import { marketReport, quoteLoad, replaySource } from './ci-dottie-market.mjs'
import { setTimeout as delay } from 'node:timers/promises'
import { Buffer } from 'node:buffer'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs, {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  readdirSync,
  realpathSync,
  symlinkSync,
  truncateSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import os, { homedir, tmpdir, totalmem } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  checkedAttempts,
  desktopTiming,
  intelThreadPolicy,
  assertIntelClassifier,
  pairedTimings,
  intelStudyJob,
  intelBatchJob,
  intelBatchBlocks,
  intelSmallBlocks,
  intelSmallJob,
  intelPollBlocks,
  intelPollJob,
  intelLoadBlocks,
  intelLoadJob,
  samplerControl,
  intelPromptBlocks,
  intelPromptJob,
  intelThreadBlocks,
  intelThreadJob,
  intelWarmSchedule,
  intelTwoJob,
  intelDecodeJob,
  intelPipeJob,
  intelLibraryJob,
  intelInstructionJob,
  intelStudyMode,
  standbyTemplate,
  standbySchedule,
  intelBlocks,
  benchmarkInputs,
  intelReadBlocks,
  intelWorkerBlocks,
  intelStudyReader,
} from './ci-dottie.mjs'
import {
  download,
  installDottie,
  installerInfo,
  modelFor,
  pendingBytes,
  selectedModel,
  settleFiles,
  setup,
  SetupError,
} from './dottie.mjs'

test('基准脚本和原生引擎共享题型标记，七类问题与八个口语变体在计时前先核对参数', async () => {
  const samples = await benchmarkInputs()
  assert.equal(typeof samples.candleFocus, 'symbol')
  assert.equal(typeof samples.fixedFocus, 'symbol')
  assert.notEqual(samples.candleFocus, samples.fixedFocus)
})

test('Intel 单次读入对照只用现有标准输入，参数和环境不含问题或用户目录', async () => {
  const { nativeCompletionJob, classificationInstruction } = await benchmarkInputs()
  const input = {
    messages: [
      { role: 'system', content: classificationInstruction },
      {
        role: 'user',
        content:
          '1. 上一根收盘价\n2. 价格和 MA5 的关系\n问句：不是不看 MA5，\r\n只说上一根？ --file=问题\\末尾 /no_think',
      },
    ],
    temperature: 0,
    top_p: 1,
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
  const original = nativeCompletionJob(
    'fixture.gguf',
    input,
    'darwin',
    'x64',
    8 * 1024 ** 3,
    'Qwen3 0.6B · Q8_0',
    4,
  )
  const before = globalThis.structuredClone(original)
  const together = intelPipeJob(original, 'pipe')
  assert.deepEqual(intelPipeJob(original, 'current'), before)
  assert.deepEqual(together, { ...before, args: [...before.args, '--file', '/dev/fd/0'] })
  assertIntelClassifier(together, input)
  assert.match(together.stdin, /不是不看 MA5/)
  assert(!JSON.stringify([together.args, together.env]).includes('不是不看 MA5'))
  for (const key of [
    '--file',
    '-f',
    '--prompt',
    '-p',
    '--prompt-cache',
    '--prompt-cache-all',
    '--file=tmp',
    '--single-turn',
  ])
    assert.throws(() => intelPipeJob({ ...original, args: [...original.args, key] }, 'pipe'))
  for (const stdin of ['', '\n', '用户\n下一行\n', '空\u0000字节\n', '缺换行'])
    assert.throws(() => intelPipeJob({ ...original, stdin }, 'pipe'))
  assert.throws(() => intelPipeJob(original, 'two'))
  const reference = intelLibraryJob(original, 'current')
  const limited = intelLibraryJob(original, 'library')
  assert.deepEqual(reference, together)
  assert.deepEqual(limited, { ...together, env: { ...together.env, VECLIB_MAXIMUM_THREADS: '1' } })
  assertIntelClassifier(limited, input)
  assert.throws(() => intelLibraryJob(together, 'current'))
  assert.throws(() => intelLibraryJob(original, 'unexpected'))
  assert.deepEqual(original, before)
  const pairs = intelWarmSchedule('pipe')
  assert.equal(pairs.length, 4)
  for (const [i, row] of pairs[0].entries()) {
    assert.equal(pairs.filter((block) => block[i].modes[0] === 'pipe').length, 2)
    for (const block of pairs) {
      assert.equal(block[i].name, row.name)
      assert.deepEqual([...block[i].modes].sort(), ['current', 'pipe'])
    }
  }
})

test('Intel 双组交叉只合并明确日周 K 的已知分类说明，保留全部选项、问句、线程、语法和原始上下文预算', async () => {
  const source = await benchmarkInputs()
  const { nativeCompletionJob, classificationInstruction, fixedFocus, candleFocus } = source
  const line = '1. 当前价格\n2. 昨日收盘价\n问句：最近的走势和前一个交易日相比如何？ /no_think'
  const input = {
    [fixedFocus]: true,
    [candleFocus]: true,
    messages: [
      { role: 'system', content: classificationInstruction },
      { role: 'user', content: line },
    ],
    temperature: 0,
    top_p: 1,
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
  const base = nativeCompletionJob(
    'fixture.gguf',
    input,
    'darwin',
    'x64',
    8 * 1024 ** 3,
    'Qwen3 0.6B · Q8_0',
    4,
  )
  const before = globalThis.structuredClone(base)
  const trial = intelInstructionJob(base, input, source)
  assert.deepEqual(base, before)
  assert.equal(trial.stdin, line.replaceAll('\n', '  ') + '\n')
  assert.equal(trial.args.filter((arg, i) => arg !== base.args[i]).length, 1)
  assert(!trial.args.join(' ').includes('最近的走势'))
  assert.deepEqual(trial.env, base.env)
  for (const invalid of [
    { ...input, [fixedFocus]: false },
    { ...input, [candleFocus]: false },
    { ...input, messages: [input.messages[0], ...input.messages] },
    { ...input, messages: [{ ...input.messages[0], content: '重试说明' }, input.messages[1]] },
    { ...input, messages: [input.messages[0], { ...input.messages[1], role: 'assistant' }] },
  ])
    assert.equal(intelInstructionJob(base, invalid, source), base)
  assert.throws(() => intelInstructionJob({ ...base, stdin: base.stdin.slice(9) }, input, source))
  assert.throws(() =>
    intelInstructionJob(
      { ...base, args: [...base.args, '--system-prompt', 'test'] },
      input,
      source,
    ),
  )
  assert.throws(() => intelWarmSchedule('untested'))
  const warm = intelWarmSchedule()
  const pairsOfTwo = intelWarmSchedule('two')
  assert.deepEqual(
    pairsOfTwo,
    warm.map((block) =>
      block.map((test) => ({
        ...test,
        modes: test.modes.map((name) => (name === 'current' ? name : 'two')),
      })),
    ),
  )
  const solo = intelWarmSchedule('solo')
  assert.deepEqual(
    solo,
    warm.map((block) =>
      block.map((test) => ({
        ...test,
        modes: test.modes.map((name) => (name === 'current' ? name : 'solo')),
      })),
    ),
  )
  const merge = intelWarmSchedule('instruction')
  assert.equal(merge.length, 4)
  assert.deepEqual(
    merge,
    warm.map((block) =>
      block.map((row) => ({
        ...row,
        modes: row.modes.map((m) => (m === 'decodePair' ? 'instruction' : m)),
      })),
    ),
  )
})
const cli = fileURLToPath(new globalThis.URL('./dottie.mjs', import.meta.url))

test('Intel 真实推理禁止收窄输出、丢失上下文或排除非首位类别', () => {
  const schema = {
    type: 'object',
    required: ['id'],
    additionalProperties: false,
    properties: { id: { type: 'integer', enum: [1, 2, 3, 4] } },
  }
  const messages = [
    { content: '分类' },
    {
      content:
        '选项一\n选项二\n均价\n选项四\n上问：分时有几个点？\n问句：各个采样值平均起来是多少？',
    },
  ]
  const input = { messages, response_format: { json_schema: { schema } } }
  const job = {
    args: ['--json-schema', JSON.stringify(schema)],
    stdin:
      '分类  选项一  选项二  均价  选项四  上问：分时有几个点？  问句：各个采样值平均起来是多少？\n',
  }
  assertIntelClassifier(job, input)
  for (const flag of ['--grammar', '--grammar-file', '--json-schema-file', '--json-schema']) {
    assert.throws(() =>
      assertIntelClassifier({ ...job, args: [...job.args, flag, 'override'] }, input),
    )
  }
  for (const stdin of [
    job.stdin.slice(4),
    job.stdin.replace('均价  ', ''),
    job.stdin.replace('上问：分时有几个点？  ', ''),
  ]) {
    assert.throws(() => assertIntelClassifier({ ...job, stdin }, input))
  }
  const invalid = { ...schema, properties: { id: { type: 'integer', enum: [1, 2, 4] } } }
  const altered = { ...job, args: ['--json-schema', JSON.stringify(invalid)] }
  assert.throws(() => assertIntelClassifier(altered, input))
  assert.throws(() =>
    assertIntelClassifier(altered, {
      messages,
      response_format: { json_schema: { schema: invalid } },
    }),
  )
})

test('行情并发对照只将基线切回流式读取，候选沿用打包策略和同一中止信号', async () => {
  const received = [],
    stats = []
  const readers = instrumentReaders({
    digest: async (...args) => {
      received.push(args)
      return 'f'.repeat(64)
    },
  })
  const signal = new globalThis.AbortController().signal
  for (const digest of [readers.baseline, readers.candidate]) {
    const result = await measuredCheck(
      (hash, file, s) => hash(file, s),
      digest,
      'fixture',
      signal,
      (t) => stats.push(t),
    )
    assert.equal(result, 'f'.repeat(64))
  }
  assert.deepEqual(received, [
    ['fixture', signal, 'stream'],
    ['fixture', signal],
  ])
  assert.equal(stats.length, 2)
  for (const row of stats) assert.deepEqual(Object.keys(row).sort(), ['maxUs', 'p95Us', 'samples'])
  await assert.rejects(
    measuredCheck(
      () => null,
      readers.candidate,
      'sample',
      signal,
      (t) => stats.push(t),
    ),
  )
  assert.equal(stats.length, 3)
})
test('Intel 工作线程读取对照覆盖所有次序，摘要包括不足一块的尾部，拒绝任意尺寸', async (t) => {
  const sizes = [64, 256, 1024, 4096]
  const transitions = new Set()
  for (const [i, row] of intelWorkerBlocks.entries()) {
    assert.deepEqual(
      row.toSorted((a, b) => a - b),
      sizes,
    )
    assert.deepEqual(
      intelWorkerBlocks.map((order) => order[i]).sort((a, b) => a - b),
      sizes,
    )
    for (const [j, size] of row.entries()) if (j) transitions.add(row[j - 1] + '/' + size)
  }
  assert.equal(transitions.size, 12)
  const folder = mkdtempDisposableSync(join(tmpdir(), 'mv-worker-'))
  t.after(() => folder.remove())
  const file = join(folder.path, 'sample.gguf')
  const signal = globalThis.AbortSignal.timeout(30000)
  const data = Buffer.alloc(4096 * 1024 + 73, 31)
  for (const size of sizes) {
    data[data.length - 1]++
    writeFileSync(file, data)
    assert.equal(
      await digestOnWorker(file, signal, size),
      createHash('sha256').update(data).digest('hex'),
    )
  }
  for (const invalid of [64.5, 0, null, '1024', 8192, Number.MAX_VALUE])
    await assert.rejects(digestOnWorker(file, signal, invalid), /块大小无效/)
})

test('Intel 工作线程读取所有字节，拒绝符号链接、缺失文件及取消请求', async (t) => {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'mv-io-'))
  t.after(() => folder.remove())
  const file = join(folder.path, '本机测试.gguf')
  const data = Buffer.alloc(4 * 1024 * 1024 + 73, 102)
  data[data.length - 1] = 23
  writeFileSync(file, data)
  const read = () => digestOnWorker(file, globalThis.AbortSignal.timeout(30000))
  assert.equal(await read(), createHash('sha256').update(data).digest('hex'))
  data[data.length - 1] = 24
  writeFileSync(file, data)
  assert.equal(await read(), createHash('sha256').update(data).digest('hex'))
  if (process.platform !== 'win32') {
    const link = join(folder.path, 'alias.gguf')
    symlinkSync(file, link)
    await assert.rejects(
      digestOnWorker(link, globalThis.AbortSignal.timeout(30000)),
      /^Error: 模型校验未完成$/,
    )
  }
  for (const early of [false, true]) {
    const c = new globalThis.AbortController()
    if (early) c.abort()
    const d = digestOnWorker(file, c.signal)
    c.abort()
    await assert.rejects(d, { name: 'AbortError' })
  }
  unlinkSync(file)
  await assert.rejects(read(), /^Error: 模型校验未完成$/)
})

test('Intel 校验试验轮换四种读取位置，逐项沿用文件、取消信号和完整校验', async () => {
  const options = {
    stream: ['stream'],
    single1024: ['single', 1024],
    single4096: ['single', 4096],
    read4096: ['prefetch', 4096],
  }
  const names = Object.keys(options).sort()
  const token = new globalThis.AbortController().signal
  const adjacencies = new Set()
  assert.equal(intelReadBlocks.length, 4)
  for (const order of intelReadBlocks) {
    assert.deepEqual([...order].sort(), names)
    for (const [i, name] of order.entries()) {
      assert.deepEqual(intelReadBlocks.map((row) => row[i]).sort(), names)
      if (i) adjacencies.add(order[i - 1] + '/' + name)
      const read = intelStudyReader(async (file, signal, ...rest) => {
        assert.equal(file, 'sample')
        assert.equal(signal, token)
        return rest
      }, name)
      assert.deepEqual(await read('sample', token), options[name])
    }
  }
  assert.equal(adjacencies.size, 12)
  assert.throws(() => intelStudyReader(() => {}, 'read0'))
})

test('Intel 参数对照覆盖全部顺序，保持问题、批次、采样和基线原样', () => {
  const job = {
    args: [
      '--threads',
      '3',
      '--threads-batch',
      '3',
      '--batch-size',
      '512',
      '--temp',
      '0',
      '--fit',
      'off',
    ],
    env: { VECLIB_MAXIMUM_THREADS: '3' },
    stdin: 'private\n',
  }
  const old = globalThis.structuredClone(job)
  const sequence = new Set()
  for (const row of intelBlocks) {
    assert.equal(row.length, 4)
    assert.equal(new Set(row).size, 4)
    for (const [i, mode] of row.entries()) {
      if (i > 0) sequence.add(row[i - 1] + '/' + mode)
      assert.equal(new Set(intelBlocks.map((r) => r[i])).size, 4)
      const result = intelStudyJob(job, mode)
      const count = ['pair', 'combined'].includes(mode) ? '2' : '3'
      assert.deepEqual(result.args.slice(0, 4), ['--threads', count, '--threads-batch', count])
      assert.deepEqual(result.args.slice(4, 10), job.args.slice(4))
      assert.deepEqual(
        result.args.slice(10),
        ['weights', 'combined'].includes(mode) ? ['--no-repack'] : [],
      )
      assert.equal(result.env.VECLIB_MAXIMUM_THREADS, count)
      assert.equal(result.stdin, job.stdin)
    }
  }
  assert.equal(sequence.size, 12)
  assert.deepEqual(job, old)
  assert.throws(() => intelStudyJob(job, 'external'))
  assert.throws(() => intelStudyJob({ ...job, args: [] }, 'pair'))
  assert.throws(() => intelStudyJob({ ...job, args: [...job.args, '--no-repack'] }, 'weights'))
})

test('Intel 提示词实验平衡运行顺序，不改答案线程、输出约束、环境和提示词', () => {
  const variants = ['current', 'wide', 'widePair', 'promptPair']
  const order = new Set()
  assert.equal(intelBatchBlocks.length, 4)
  for (const row of intelBatchBlocks) {
    assert.deepEqual([...row].sort(), [...variants].sort())
    for (const [i, mode] of row.entries()) {
      if (i) order.add(row[i - 1] + '/' + mode)
      assert.equal(new Set(intelBatchBlocks.map((r) => r[i])).size, 4)
    }
  }
  assert.equal(order.size, 12)
  for (const n of [64, 128]) {
    const job = {
      args: [
        '--threads',
        '3',
        '--threads-batch',
        '3',
        '--ubatch-size',
        String(n),
        '--batch-size',
        String(n * 4),
        '--json-schema',
        '{"type":"object"}',
        '--poll-batch',
        '0',
      ],
      env: { VECLIB_MAXIMUM_THREADS: '3', LANG: 'en_US.UTF-8' },
      stdin: '主力资金与净流入  选择三\n',
    }
    const old = globalThis.structuredClone(job)
    for (const mode of variants) {
      const expected = globalThis.structuredClone(old)
      if (['wide', 'widePair'].includes(mode)) expected.args[5] = String(2 * n)
      if (['promptPair', 'widePair'].includes(mode)) expected.args[3] = '2'
      const trial = intelBatchJob(job, mode)
      assert.deepEqual(trial, expected)
      assert.notEqual(trial.env, job.env)
      assert.notEqual(trial.args, job.args)
    }
    assert.deepEqual(job, old)
    for (const [mode, expected] of [
      ['current', n],
      ['tile32', 32],
      ['tile16', 16],
      ['tile8', 8],
    ]) {
      const trial = intelSmallJob(job, mode)
      assert.equal(trial.args[5], String(expected))
      assert.equal((n * 4) % expected, 0)
      trial.args[5] = String(n)
      assert.deepEqual(trial, old)
      assert.notEqual(trial.args, job.args)
      assert.notEqual(trial.env, job.env)
    }
    assert.throws(() => intelSmallJob(job, 'tile0'))
    assert.throws(() => intelSmallJob(job, 'wide'))
    assert.throws(() =>
      intelSmallJob({ ...job, args: [...job.args, '--ubatch-size', '64'] }, 'tile16'),
    )
    assert.deepEqual(job, old)
    assert.throws(() => intelBatchJob(job, 'experimental'))
    assert.throws(() => intelBatchJob({ ...job, args: [] }, 'current'))
    assert.throws(() => intelBatchJob({ ...job, env: {} }, 'current'))
    for (const key of ['--ubatch-size', '--batch-size', '--threads', '--threads-batch']) {
      assert.throws(() => intelBatchJob({ ...job, args: [...job.args, key, '3'] }, 'promptPair'))
      for (const value of ['1', '0', '3.5', '-1', '1024', 'nan']) {
        const args = [...job.args]
        args[args.indexOf(key) + 1] = value
        assert.throws(() => intelBatchJob({ ...job, args }, 'wide'))
      }
    }
  }
})

test('预载模板不含用户输入，仍须匹配原上下文和完整备选编号', async () => {
  const { nativeCompletionJob, compatible } = await benchmarkInputs()
  const template = standbyTemplate()
  const job = (data) =>
    nativeCompletionJob(
      'fixture.gguf',
      data,
      'darwin',
      'x64',
      8 * 1024 ** 3,
      'Qwen3 0.6B · Q8_0',
      4,
    )
  const dry = job(template)
  assert.equal(dry.stdin, '\n')
  const submitted = {
    ...template,
    messages: [{ role: 'user', content: '收盘价与均线有什么关系？' }],
  }
  const described = (a) => ({
    engine: 'fake',
    model: 'fixture.gguf',
    revision: ['engine1', 'model1'],
    args: a.args,
    env: a.env,
  })
  const blank = described(dry)
  assert(compatible(blank, described(job(submitted))))
  assert(!JSON.stringify(blank).includes('收盘价'))
  assert(
    !compatible(
      blank,
      described(job({ ...submitted, messages: [{ role: 'user', content: '样本'.repeat(600) }] })),
    ),
  )
  const more = standbyTemplate()
  more.response_format.json_schema.schema.properties.id.enum.push(3)
  assert(!compatible(blank, described(job(more))))
  for (const change of [
    { engine: 'next' },
    { model: 'other' },
    { revision: ['engine1', 'model2'] },
    { env: { extra: '1' } },
    { args: [...blank.args, '--poll', '1'] },
  ]) {
    assert(!compatible(blank, { ...blank, ...change }))
  }
  const plan = standbySchedule()
  assert.equal(plan.length, 19)
  assert.equal(plan.filter((p) => p.block && p.modes[0] === 'current').length, 2)
  assert.equal(new Set(plan.filter((p) => !p.block).map((p) => p.name)).size, 15)
})

test('隔离预载子进程每次只接收一个匹配请求，超时、替换文件和取消均不写入', async () => {
  const { openStandby, revisionOf, runnerEnv } = await benchmarkInputs()
  const folder = mkdtempDisposableSync(join(tmpdir(), 'mv-idle-'))
  const written = join(folder.path, 'stdin.txt'),
    model = join(folder.path, 'model')
  const engine = join(folder.path, 'engine')
  const files = { engine, model }
  const ctrl = new globalThis.AbortController()
  const slots = []
  try {
    writeFileSync(engine, 'test')
    writeFileSync(model, 'demo')
    const stamp = await revisionOf(files)
    const script =
      "process.stdin.once('data',s=>{require('fs').writeFileSync(process.argv[1],s);process.stdout.write('{\"id\":1}');process.stdin.resume()})"
    const spec = {
      engine: process.execPath,
      model,
      revision: stamp,
      args: ['-e', script, written],
      env: runnerEnv(),
    }
    const launch = (specimen = spec, timeout = 10000) => {
      const child = openStandby(specimen, ctrl.signal, timeout)
      slots.push(child)
      return child
    }
    assert.throws(() => launch(spec, 0))
    const invalid = launch()
    assert.equal(await invalid.take(spec, '第一行\n第二行\n'), undefined)
    const mismatched = launch()
    writeFileSync(model, 'a new and different file')
    const next = { ...spec, revision: await revisionOf(files) }
    assert.notDeepEqual(next.revision, stamp)
    assert.equal(await mismatched.take(next, '错配\n'), undefined)
    assert(!mismatched.waiting)
    const idle = launch(next, 20)
    await new Promise((resolve) => globalThis.setTimeout(resolve, 75))
    assert.equal(await idle.take(next, '超时\n'), undefined)
    assert(!existsSync(written))
    const noisy = {
      ...next,
      args: ['-e', "process.stdin.resume();process.stdout.write('x'.repeat(1024))"],
    }
    const bad = launch(noisy)
    // Use completion of the real pipe, not a guessed process startup time.
    const deadline = Date.now() + 8000
    while (bad.waiting && Date.now() < deadline)
      await new Promise((resolve) => globalThis.setTimeout(resolve, 20))
    assert(!bad.waiting)
    assert.equal(await bad.take(noisy, '不要写入\n'), undefined)
    const turn = launch(next)
    const take = turn.take(next, '单轮\n')
    assert.equal(await turn.take(next, '不得写入\n'), undefined)
    assert.equal(await take, '{"id":1}')
    assert.equal(readFileSync(written, 'utf8'), '单轮\n')
    const cancelled = launch(next)
    ctrl.abort()
    assert.equal(await cancelled.take(next, '已取消\n'), undefined)
    assert.equal(readFileSync(written, 'utf8'), '单轮\n')
    assert.throws(() => launch(next))
  } finally {
    ctrl.abort()
    try {
      await Promise.all(slots.map((s) => s.close()))
    } finally {
      folder.remove()
    }
  }
})

test('行情并发回放按发送时刻归组，跨阶段积压的队尾不能丢失', () => {
  const t = { begin: 11, verified: 30, end: 50 }
  const rows = [
    [3, 6, 9],
    [11, 12, 13],
    [25, 35, 39],
    [30, 39, 40],
    [49, 49, 52],
    [50, 54, 59],
  ].map(([sent, received, read], i) => ({ seq: i + 1, sent, received, read }))
  const report = marketReport(rows, t)
  assert.equal(report.simulation, true)
  assert.deepEqual(report.verify, {
    durationUs: 19,
    batches: 2,
    updates: 10,
    spacingUs: { p50: 8, p95: 14, max: 14 },
    queuedUs: { p50: 1, p95: 10, max: 10 },
    readUs: { p50: 2, p95: 14, max: 14 },
  })
  assert.equal(report.engine.batches, 2)
  assert.equal(report.engine.updates, 10)
  assert.deepEqual(report.engine.readUs, { p50: 3, p95: 10, max: 10 })
  for (const invalid of [
    [],
    rows.slice(1),
    rows.slice(0, 3),
    rows.toReversed(),
    rows.with(3, { ...rows[3], received: 38 }),
    rows.with(4, { ...rows[4], read: 47 }),
    rows.with(2, { ...rows[2], sent: 10 }),
  ])
    assert.throws(() => marketReport(invalid, t))
  for (const invalid of [
    { begin: 11, verified: 30, end: 30 },
    { begin: 4, verified: 5, end: 51 },
    { begin: 11, verified: NaN, end: 55 },
  ])
    assert.throws(() => marketReport(rows, invalid))
})
test('真实试点处理器与离线逐笔回放同进程，完整校验一次、传递取消并关闭订阅', async () => {
  const source = await replaySource()
  const signal = globalThis.AbortSignal.timeout(30000)
  let calls = 0
  const digest = async (path, cancel) => {
    calls++
    assert.equal(path, 'file')
    assert.equal(cancel, signal)
    await delay(300)
    return 'checked'
  }
  const { result, market } = await quoteLoad(source, async (measure) => {
    assert.equal(await measure(digest, 'file', signal), 'checked')
    await delay(300)
    return 42
  })
  assert.equal(result, 42)
  assert.equal(calls, 1)
  assert.equal(market.counters, 5)
  for (const stage of [market.verify, market.engine]) {
    assert(stage.batches > 0)
    assert.equal(stage.updates, 5 * stage.batches)
    for (const p of ['p50', 'p95', 'max']) assert(stage.readUs[p] >= stage.queuedUs[p])
  }
  assert(!JSON.stringify(market).includes('file'))
  const failure = Error('中止')
  await assert.rejects(
    quoteLoad(source, (measure) =>
      measure((_, s) => s.throwIfAborted(), 'file', globalThis.AbortSignal.abort(failure)),
    ),
    (e) => e === failure,
  )
  await assert.rejects(
    quoteLoad(source, async (measure) => {
      await measure(async () => 0)
      await measure(async () => 1)
    }),
    /重复读取模型/,
  )
})

test('当前单次读入方式的 Intel 计算库对照逐题配对，先后顺序相同次数', () => {
  const rounds = intelWarmSchedule('library')
  assert.equal(rounds.length, 4)
  assert.equal(rounds[0].length, 15)
  for (const [i, question] of rounds[0].entries()) {
    assert.equal(rounds.filter((block) => block[i].modes[0] === 'library').length, 2)
    for (const round of rounds) {
      assert.equal(round[i].name, question.name)
      assert.equal(round[i].first, i === 0)
      assert.deepEqual([...round[i].modes].sort(), ['current', 'library'])
    }
  }
})

test('对照子进程只转交已知实验名，未知指令不能悄悄降级为常规检查', () => {
  assert.equal(intelStudyMode(undefined), '0')
  for (const name of [
    'standby',
    'instruction',
    'load',
    'poll',
    'prompt',
    'warm',
    'two',
    'solo',
    'pipe',
    'library',
    'market',
    'threads',
    'small',
    'batch',
    '1',
    '0',
  ])
    assert.equal(intelStudyMode(name), name)
  for (const name of ['Small', 'small ', 1, [], null, 'study', ''])
    assert.throws(() => intelStudyMode(name))
})

test('Intel 完成文件校验后，每题四组交错配对，首题和后续十四题分别计时', () => {
  const schedule = intelWarmSchedule()
  assert.equal(schedule.length, 4)
  const firstByName = new Map()
  for (const [i, round] of schedule.entries()) {
    assert.equal(round.length, 15)
    assert.equal(new Set(round.map((r) => r.name)).size, 15)
    assert.deepEqual(
      round.filter((r) => r.first).map((r) => r.name),
      ['daily'],
    )
    for (const [j, { round: ordinal, name, modes }] of round.entries()) {
      assert.equal(ordinal, i + 1)
      assert.deepEqual(modes.toSorted(), ['current', 'decodePair'])
      if (j) assert.notEqual(round[j - 1].modes[0], modes[0])
      if (!firstByName.has(name)) firstByName.set(name, [])
      firstByName.get(name).push(modes[0])
    }
  }
  assert.equal(firstByName.size, 15)
  for (const modes of firstByName.values()) {
    assert.equal(modes.length, 4)
    assert.equal(modes[0], modes[3])
    assert.equal(modes[1], modes[2])
    assert.notEqual(modes[0], modes[1])
  }
})

test('Intel 载入与采样只改变两个实验参数，保留完整文件、问题、温度和输出约束', () => {
  const policies = {
    current: [],
    readWeights: ['--load-mode', 'none'],
    readGreedy: ['--load-mode', 'none', '--samplers', 'temperature'],
    greedy: ['--samplers', 'temperature'],
  }
  assert.equal(intelLoadBlocks.length, 4)
  const pairs = new Set()
  for (const order of intelLoadBlocks) {
    assert.deepEqual([...order].sort(), Object.keys(policies).sort())
    for (const i of order.keys()) {
      assert.equal(new Set(intelLoadBlocks.map((row) => row[i])).size, 4)
      if (i) pairs.add(order[i - 1] + '>' + order[i])
    }
  }
  assert.equal(pairs.size, 12)
  const base = {
    args: [
      '--model',
      'fixture.gguf',
      '--temp',
      '0',
      '--top-p',
      '1',
      '--threads',
      '3',
      '--threads-batch',
      '3',
      '--batch-size',
      '512',
      '--ubatch-size',
      '128',
      '--json-schema',
      '{}',
    ],
    env: { VECLIB_MAXIMUM_THREADS: '3' },
    stdin: '模拟问句\n',
  }
  const original = globalThis.structuredClone(base)
  for (const [mode, extra] of Object.entries(policies)) {
    assert.deepEqual(intelLoadJob(base, mode), { ...original, args: [...original.args, ...extra] })
    assert.deepEqual(base, original)
  }
  for (const arg of [
    '--samplers',
    '--sampler-seq',
    '--load-mode=none',
    '-lm',
    '--temp',
    '--mirostat',
    '--top-p',
    '--grammar',
    '--dynatemp-range',
  ]) {
    assert.throws(() => intelLoadJob({ ...base, args: [...base.args, arg, '0'] }, 'greedy'))
  }
  const actual = intelLoadJob(base, 'greedy')
  assert.deepEqual(samplerControl(actual), base)
  assert.deepEqual(actual.args.slice(-2), ['--samplers', 'temperature'])
  assert.throws(() => samplerControl(base))
  assert.throws(() =>
    samplerControl({ ...actual, args: [...actual.args, '--samplers', 'temperature'] }),
  )
  assert.throws(() => intelLoadJob(base, 'invalid'))
  assert.throws(() =>
    intelLoadJob({ ...base, args: base.args.map((v) => (v === '0' ? '0.8' : v)) }, 'greedy'),
  )
})

test('Intel 线程等待实验保持输入、线程、文件、答案格式和所有非实验设置不变', () => {
  const modes = {
    current: ['0', '0'],
    decodePoll: ['1', '0'],
    promptPoll: ['0', '1'],
    bothPoll: ['1', '1'],
  }
  assert.equal(intelPollBlocks.length, 4)
  for (const row of intelPollBlocks) {
    assert.deepEqual([...row].sort(), Object.keys(modes).sort())
    for (const i of row.keys())
      assert.equal(new Set(intelPollBlocks.map((group) => group[i])).size, 4)
  }
  const job = {
    args: [
      '--poll',
      '0',
      '--poll-batch',
      '0',
      '--threads',
      '3',
      '--threads-batch',
      '3',
      '--batch-size',
      '512',
      '--ubatch-size',
      '128',
      '--json-schema',
      '{}',
    ],
    stdin: '模拟行情\n',
    env: { VECLIB_MAXIMUM_THREADS: '3' },
  }
  const original = globalThis.structuredClone(job)
  for (const [mode, [decode, prompt]] of Object.entries(modes)) {
    const trial = intelPollJob(job, mode)
    assert.deepEqual(trial, {
      ...original,
      args: ['--poll', decode, '--poll-batch', prompt, ...original.args.slice(4)],
    })
    assert.deepEqual(job, original)
  }
  assert.throws(() => intelPollJob(job, 'external'))
  for (const key of ['--poll', '--poll-batch']) {
    const i = job.args.indexOf(key)
    for (const args of [
      [...job.args, key, '0'],
      job.args.filter((v) => v !== key),
      job.args.map((v, j) => (j === i + 1 ? '1' : v)),
    ])
      assert.throws(() => intelPollJob({ ...job, args }, 'decodePoll'))
  }
})

test('Intel 提问处理实验只尝试切换注意力计算和增加一个输入线程，不能改变解码与引证', () => {
  const modes = ['current', 'plainAttention', 'promptExtra', 'promptExtraPlain']
  const adjacent = new Set()
  for (const row of intelPromptBlocks) {
    assert.deepEqual(row.toSorted(), modes.toSorted())
    for (const [i, mode] of row.entries()) {
      if (i) adjacent.add(row[i - 1] + '/' + mode)
      assert.equal(new Set(intelPromptBlocks.map((r) => r[i])).size, 4)
    }
  }
  assert.equal(adjacent.size, 12)
  for (const count of ['3', '4']) {
    const job = {
      args: [
        '--threads-batch',
        count,
        '--threads',
        count,
        '--ubatch-size',
        '128',
        '--batch-size',
        '512',
        '--json-schema',
        '{"type":"object"}',
        '--poll',
        '0',
      ],
      stdin: '为什么收盘价高于均线？\n',
      env: { VECLIB_MAXIMUM_THREADS: count },
    }
    const source = globalThis.structuredClone(job)
    for (const mode of modes) {
      const result = intelPromptJob(job, mode, Number(count) + 1)
      const expected = globalThis.structuredClone(source)
      if (mode.startsWith('promptExtra')) expected.args[1] = String(Number(count) + 1)
      if (mode === 'plainAttention' || mode === 'promptExtraPlain')
        expected.args.push('--flash-attn', 'off')
      assert.deepEqual(result, expected)
      assert.deepEqual(job, source)
    }
    assert.throws(() => intelPromptJob(job, 'custom', 8))
    for (const slots of [0, Number(count), Infinity, 4.2])
      assert.throws(() => intelPromptJob(job, 'promptExtra', slots))
    for (const key of ['-fa', '--flash-attn', '--threads-batch'])
      assert.throws(() =>
        intelPromptJob({ ...job, args: [...job.args, key, '1'] }, 'plainAttention', 8),
      )
  }
})

test('Intel 解码和计算库两项单独对照，保留提示词线程、引用约束和启动参数', () => {
  const policies = ['current', 'libraryOne', 'decodePair', 'libraryOnePair']
  const adjacent = new Set()
  assert.equal(intelThreadBlocks.length, 4)
  for (const row of intelThreadBlocks) {
    assert.deepEqual(row.toSorted(), policies.toSorted())
    for (const [i, mode] of row.entries()) {
      if (i) adjacent.add(row[i - 1] + '/' + mode)
      assert.equal(new Set(intelThreadBlocks.map((r) => r[i])).size, 4)
    }
  }
  assert.equal(adjacent.size, 12)
  for (const count of ['3', '4']) {
    const job = {
      args: [
        '--threads-batch',
        count,
        '--threads',
        count,
        '--ubatch-size',
        '64',
        '--batch-size',
        '256',
        '--json-schema',
        '{"type":"object"}',
        '--poll',
        '0',
      ],
      env: { VECLIB_MAXIMUM_THREADS: count, LANG: 'en_US.UTF-8' },
      stdin: '日 K 收盘与均线\n',
    }
    const original = globalThis.structuredClone(job)
    for (const mode of policies) {
      const trial = intelThreadJob(job, mode)
      const expected = globalThis.structuredClone(original)
      if (mode.endsWith('Pair')) expected.args[3] = '2'
      if (mode.startsWith('library')) expected.env.VECLIB_MAXIMUM_THREADS = '1'
      assert.deepEqual(trial, expected)
      assert.notEqual(trial.args, job.args)
      assert.notEqual(trial.env, job.env)
      assert.deepEqual(job, original)
    }
    const solo = intelDecodeJob(job, 'solo')
    const one = globalThis.structuredClone(original)
    one.args[3] = '1'
    assert.deepEqual(solo, one)
    assert.deepEqual(intelDecodeJob(job, 'current'), original)
    assert.deepEqual(job, original)
    assert.throws(() => intelDecodeJob(job, 'two'))
    assert.throws(() => intelDecodeJob({ ...job, env: {} }, 'solo'))
    assert.throws(() => intelDecodeJob({ ...job, args: [...job.args, '--threads', '3'] }, 'solo'))
    const paired = intelTwoJob(job, 'two')
    const expected = globalThis.structuredClone(original)
    expected.args[1] = expected.args[3] = '2'
    expected.env.VECLIB_MAXIMUM_THREADS = '2'
    assert.deepEqual(paired, expected)
    assert.deepEqual(intelTwoJob(job, 'current'), original)
    assert.deepEqual(job, original)
    assert.throws(() => intelTwoJob({ ...job, env: {} }, 'two'))
    assert.throws(() => intelTwoJob(job, 'three'))
    assert.throws(() => intelThreadJob(job, 'libraryTwo'))
    assert.throws(() => intelThreadJob({ ...job, env: {} }, 'libraryOne'))
    assert.throws(() =>
      intelThreadJob({ ...job, args: [...job.args, '--threads', count] }, 'decodePair'),
    )
  }
})

test('Intel 小批量对照中所有候选各占每个顺序一次，相邻组合无重复', () => {
  const policies = ['current', 'tile32', 'tile16', 'tile8']
  const adj = new Set()
  assert.equal(intelSmallBlocks.length, 4)
  for (const row of intelSmallBlocks) {
    assert.deepEqual([...row].sort(), [...policies].sort())
    for (const [i, mode] of row.entries()) {
      if (i) adj.add(row[i - 1] + '/' + mode)
      assert.equal(new Set(intelSmallBlocks.map((r) => r[i])).size, 4)
    }
  }
  assert.equal(adj.size, 12)
})

test('Intel 新旧策略相同、重试计时重复或夹带其他字段时拒绝用作对照', () => {
  const baseline = { args: ['--offline'], env: {}, stdin: 'synthetic' }
  const limit = String(Math.max(1, Math.min(4, os.availableParallelism() - 1)))
  const candidate = {
    ...baseline,
    args: [
      ...baseline.args,
      '--threads',
      limit,
      '--threads-batch',
      limit,
      '--poll',
      '0',
      '--poll-batch',
      '0',
      '--fit',
      'off',
      '--samplers',
      'temperature',
    ],
    env: { VECLIB_MAXIMUM_THREADS: limit },
  }
  assert.equal(intelThreadPolicy(baseline, candidate).threads, Number(limit))
  const piped = { ...candidate, args: [...candidate.args, '--file', '/dev/fd/0'] }
  assert.equal(intelThreadPolicy(baseline, piped, true).prefilled, true)
  assert.throws(() => intelThreadPolicy(baseline, piped))
  assert.throws(() => intelThreadPolicy(baseline, candidate, true))
  assert.throws(() =>
    intelThreadPolicy(baseline, { ...piped, args: piped.args.with(-1, './question.txt') }, true),
  )
  assert.throws(() =>
    intelThreadPolicy(baseline, { ...candidate, args: candidate.args.slice(0, -2) }),
  )
  assert.throws(() => intelThreadPolicy(baseline, baseline))
  assert.throws(() => intelThreadPolicy(baseline, { ...candidate, stdin: 'altered' }))
  assert.throws(() => intelThreadPolicy(baseline, { ...candidate, args: candidate.args.slice(1) }))
  const a = { verifyMs: 50, spawnMs: 10, firstOutputMs: 30, finishMs: 20 }
  const b = { ...a, verifyMs: 0 }
  assert.deepEqual(checkedAttempts([a, b], 50, 170), [a, b])
  assert.deepEqual(checkedAttempts([b], 0, 60), [b])
  for (const rows of [
    [],
    [a, b, b],
    [a, a],
    [{ ...a, raw: 'synthetic' }],
    [{ ...a, spawnMs: -1 }],
    [{ ...a, firstOutputMs: Infinity }],
  ]) {
    assert.throws(() => checkedAttempts(rows, 50, 999))
  }
  assert.throws(() => checkedAttempts([a], 50, 70))
})

test('Intel 桌面首问将进程分段和重试对回同一次响应，拒绝缺失、额外文本和矛盾的用时', () => {
  const one = { verifyMs: 35, spawnMs: 5, firstOutputMs: 24, finishMs: 61 }
  const next = { ...one, verifyMs: 0 }
  const body = { inferenceMs: 127, timing: { verifyMs: 35, loadMs: 0, generateMs: 92 } }
  const header = JSON.stringify([one])
  assert.deepEqual(desktopTiming(header, body), [one])
  const again = { inferenceMs: 217, timing: { ...body.timing, generateMs: 182 } }
  const both = JSON.stringify([one, next])
  assert.deepEqual(desktopTiming(both, again), [one, next])
  assert.throws(() => desktopTiming(both, body))
  assert.throws(() => desktopTiming(header, { ...body, inferenceMs: 128 }))
  assert.throws(() =>
    desktopTiming(header, { ...body, timing: { ...body.timing, loadMs: 1, generateMs: 91 } }),
  )
  for (const value of [
    undefined,
    null,
    '',
    '[]',
    's'.repeat(513),
    'untrusted',
    JSON.stringify([{ ...one, raw: 'untrusted' }]),
    JSON.stringify([one, one]),
  ]) {
    assert.throws(
      () => desktopTiming(value, again),
      (err) => !err.message.includes('untrusted'),
    )
  }
})

test('交错四组采用相邻的基线和候选，保留极慢样本并区分持平与改善', () => {
  const data = { baseline: [40, 20, 60, 80], candidate: [30, 20, 90, 20] }
  assert.deepEqual(pairedTimings(data), {
    baseline: { minMs: 20, medianMs: 50, p95Ms: 80, maxMs: 80 },
    candidate: { minMs: 20, medianMs: 25, p95Ms: 90, maxMs: 90 },
    pairs: 4,
    faster: 2,
    equal: 1,
    slower: 1,
    savingsMs: [10, 0, -30, 60],
    pairedMedianSavingsMs: 5,
  })
  assert.throws(() => pairedTimings({ ...data, baseline: [40, 20, 60] }))
  assert.throws(() => pairedTimings({ ...data, candidate: [30, 20, 0, 20] }))
})

const windows = process.platform === 'win32'
const engineEntry = windows
  ? 'llama-completion.exe'
  : process.platform === 'darwin'
    ? 'llama-completion'
    : 'llama-server'
const expectedFiles = windows
  ? [
      engineEntry,
      'llama-completion-impl.dll',
      'llama-common.dll',
      'llama.dll',
      'ggml.dll',
      'ggml-base.dll',
      'ggml-vulkan.dll',
      'libomp.dll',
      'LICENSE-LLVM-OpenMP',
      ...'alderlake cannonlake cascadelake cooperlake haswell icelake ivybridge piledriver sandybridge sapphirerapids skylakex sse42 x64 zen4'
        .split(' ')
        .map((cpu) => 'ggml-cpu-' + cpu + '.dll'),
    ]
  : [engineEntry, 'engine.lib']
const excludedFiles = windows
  ? [
      'llama-server.exe',
      'llama-server-impl.dll',
      'ggml-rpc-server.exe',
      'ggml-rpc.dll',
      'llama-cli.exe',
      'ggml-cpu-unknown.dll',
      'unrelated.dll',
    ]
  : []
const weights = Buffer.from('offline-test-weights')
const silent = () => {}
const spec = (name, bytes, host = 'huggingface.co') => ({
  name,
  url: 'https://' + host + '/test/' + name,
  bytes: bytes.length,
  sha: createHash('sha256').update(bytes).digest('hex'),
})
const model = spec('weights.gguf', weights)
function temp(t) {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'dottie-'))
  t.after(() => folder.remove())
  return realpathSync(folder.path)
}
const redirect = (location) => new globalThis.Response(null, { status: 302, headers: { location } })

function pack(home, entries, zip = false) {
  const name = zip ? 'runtime.zip' : 'runtime.tar.gz'
  execFileSync('tar', [zip ? '-caf' : '-czf', name, ...entries], {
    cwd: home,
    env: { ...process.env, COPYFILE_DISABLE: '1' },
    windowsHide: true,
  })
  const bytes = readFileSync(join(home, name))
  return { bytes, runtime: spec(name, bytes, 'github.com') }
}

test('检查、非交互调用和取消不创建目录，不访问网络', async (t) => {
  const home = temp(t)
  const options = { home, platform: 'linux-x64', request: assert.fail, report: silent }
  await assert.rejects(setup({ ...options, check: true, confirm: assert.fail }), /检查模式/)
  await setup({ ...options, confirm: () => false })
  await assert.rejects(
    setup({ ...options, platform: 'freebsd-x64', confirm: assert.fail }),
    /手动安装/,
  )
  for (const check of [true, false]) {
    const result = spawnSync(process.execPath, [cli, ...(check ? ['--check'] : [])], {
      env: { ...process.env, HOME: home, USERPROFILE: home },
      input: 'y\n',
      windowsHide: true,
      encoding: 'utf8',
    })
    assert.equal(result.status, 1)
    assert.match(result.stderr, check ? /检查模式|手动安装/ : /交互式终端|手动安装/)
  }
  assert.deepEqual(readdirSync(home), [])
})

test('缺失或相对的用户主目录不能将模型安装在工作目录', async () => {
  for (const home of ['', '.', 'relative-home'])
    await assert.rejects(
      setup({ home, request: assert.fail, confirm: assert.fail, report: silent }),
      /用户的主目录/,
    )
})

test('系统无法查询主目录时可离线启动，进度归零，也不在当前目录安装', async (t) => {
  const mocked = t.mock.method(os, 'homedir', () => {
    throw new Error('private path')
  })
  syncBuiltinESMExports()
  try {
    const app = await import('./dottie.mjs?missing-home')
    assert.equal(app.selectedModel.label, modelFor(process.platform, totalmem()).label)
    assert.equal(app.pendingBytes(), 0)
    await assert.rejects(
      app.setup({ confirm: assert.fail, request: assert.fail, report: silent }),
      (err) => err instanceof app.SetupError && !err.message.includes('private path'),
    )
  } finally {
    mocked.mock.restore()
    syncBuiltinESMExports()
  }
})

test('桌面服务被打包为入口脚本时不会自动运行安装器 CLI', (t) => {
  const home = temp(t)
  const entry = join(home, 'MarketVerse.mjs')
  writeFileSync(entry, readFileSync(cli))
  const result = spawnSync(process.execPath, [entry, '--no-open'], {
    env: { ...process.env, HOME: home, USERPROFILE: home },
    encoding: 'utf8',
    windowsHide: true,
  })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout, '')
  assert.deepEqual(readdirSync(home), ['MarketVerse.mjs'])
})

for (const [build, wrapped] of [
  ['b13410', true],
  ['b13410', false],
  ['b13000', true],
])
  test(
    build + ' 固定归档校验及' + (wrapped ? '单层目录' : '平铺文件') + '解压，不启动引擎',
    async (t) => {
      const home = temp(t)
      const prefix = 'llama-' + build
      const source = wrapped ? join(home, prefix) : home
      if (wrapped) mkdirSync(source)
      const entries = [...expectedFiles, ...excludedFiles]
      for (const name of entries)
        writeFileSync(
          join(source, name),
          name === engineEntry ? 'not an executable' : 'dependency',
          {
            mode: 0o700,
          },
        )
      if (wrapped && process.platform !== 'win32') {
        symlinkSync('engine.lib', join(source, 'engine.alias'))
        symlinkSync('engine.alias', join(source, 'engine.dylib'))
      }
      const { bytes, runtime } = pack(
        home,
        wrapped ? [prefix] : entries,
        !wrapped && process.platform === 'win32',
      )
      const root = join(home, '.marketverse', 'dottie')
      const request = async (url) => {
        if (url.hostname === 'github.com')
          return redirect('https://release-assets.githubusercontent.com/test')
        if (url.hostname === 'huggingface.co') return redirect('https://us.aws.cdn.hf.co/test')
        return new globalThis.Response(
          url.hostname === 'release-assets.githubusercontent.com' ? bytes : weights,
        )
      }
      const options = { home, runtime: { ...runtime, build }, weights: model, report: silent }
      const events = []
      await setup({
        ...options,
        confirm: () => true,
        request,
        onProgress: (event) => events.push(event),
      })
      const total = bytes.length + weights.length
      assert.deepEqual(events[0], { stage: 'checking', downloaded: 0, total })
      assert.deepEqual(events.at(-1), { stage: 'done', downloaded: total, total })
      assert.deepEqual(
        [...new Set(events.map((e) => e.stage))],
        ['checking', 'engine', 'verifying', 'extracting', 'model', 'done'],
      )
      for (const [i, event] of events.entries()) {
        assert.deepEqual(Object.keys(event).sort(), ['downloaded', 'stage', 'total'])
        assert.equal(event.total, total)
        assert.ok(event.downloaded >= (events[i - 1]?.downloaded ?? 0) && event.downloaded <= total)
      }
      assert.equal(readFileSync(join(root, build, engineEntry), 'utf8'), 'not an executable')
      if (windows)
        assert.deepEqual(readdirSync(join(root, build)).sort(), [...expectedFiles].sort())
      else assert.equal(readFileSync(join(root, build, 'engine.lib'), 'utf8'), 'dependency')
      if (wrapped && process.platform !== 'win32')
        assert.equal(readFileSync(join(root, build, 'engine.dylib'), 'utf8'), 'dependency')
      assert.deepEqual(readFileSync(join(root, model.name)), weights)
      assert.deepEqual(readdirSync(root).sort(), [build, model.name])
      await setup({ ...options, check: true, request: assert.fail, confirm: assert.fail })
      await setup({ ...options, request: assert.fail, confirm: assert.fail })
    },
  )

if (windows) {
  test('Windows 拒绝缺少命令行主库的归档，不以服务程序代替命令行', async (t) => {
    const home = temp(t)
    const entries = [...expectedFiles, ...excludedFiles].filter(
      (item) => item !== 'llama-completion-impl.dll',
    )
    for (const name of entries) writeFileSync(join(home, name), 'offline stub')
    const { bytes, runtime } = pack(home, entries, true)
    await assert.rejects(
      setup({
        home,
        runtime,
        weights: model,
        report: silent,
        confirm: () => true,
        request: async () => new globalThis.Response(bytes),
      }),
      /命令行引擎/,
    )
    const root = join(home, '.marketverse', 'dottie')
    assert.deepEqual(readdirSync(root), [runtime.name + '.part'])
    const installed = join(root, 'b13410')
    mkdirSync(installed)
    writeFileSync(join(installed, 'llama-server.exe'), 'offline stub')
    writeFileSync(join(root, model.name), weights)
    const check = () =>
      setup({ home, check: true, weights: model, report: silent, request: assert.fail })
    await assert.rejects(check(), /缺少启动文件/)
    for (const name of expectedFiles) writeFileSync(join(installed, name), 'offline stub')
    await check()
    assert.equal(readFileSync(join(installed, 'llama-server.exe'), 'utf8'), 'offline stub')
  })
}

test('摘要正确但归档目录结构异常也拒绝解压', async (t) => {
  const home = temp(t)
  mkdirSync(join(home, 'unexpected'))
  writeFileSync(join(home, 'unexpected', engineEntry), 'not an executable')
  const { bytes, runtime } = pack(home, ['unexpected'])
  await assert.rejects(
    setup({
      home,
      runtime,
      weights: model,
      report: silent,
      confirm: () => true,
      request: async () => new globalThis.Response(bytes),
    }),
    /路径异常/,
  )
  assert.deepEqual(readdirSync(join(home, '.marketverse', 'dottie')), [runtime.name + '.part'])
})

test('中断后请求续传，合并后再次校验整件，不重复下载完整缓存', async (t) => {
  const home = temp(t)
  const part = join(home, model.name + '.part')
  const first = weights.subarray(0, 7)
  await assert.rejects(
    download(home, model, silent, async () => new globalThis.Response(first)),
    /下载中断/,
  )
  assert.deepEqual(readFileSync(part), first)
  for (const response of [
    new globalThis.Response(weights),
    new globalThis.Response(weights.subarray(7), {
      status: 206,
      headers: { 'content-range': 'bytes 4-9/10' },
    }),
  ]) {
    await assert.rejects(
      download(home, model, silent, async () => response),
      /响应无效/,
    )
    assert.deepEqual(readFileSync(part), first)
  }
  await download(home, model, silent, async (_, options) => {
    assert.equal(options.headers.Range, 'bytes=7-')
    return new globalThis.Response(weights.subarray(7), {
      status: 206,
      headers: {
        'content-range': 'bytes 7-' + (weights.length - 1) + '/' + weights.length,
      },
    })
  })
  assert.deepEqual(readFileSync(part), weights)
  await download(home, model, silent, assert.fail)
})

test('拒绝改换来源、协议、端口或凭据的重定向，下载不泄露签名参数', async (t) => {
  const home = temp(t)
  for (const url of [
    'http://huggingface.co/path',
    'https://huggingface.co.invalid',
    'https://127.0.0.1',
    'https://huggingface.co:444',
    'https://github.com',
    'https://demo@huggingface.co',
  ]) {
    let calls = 0
    await assert.rejects(
      download(home, model, silent, async () => {
        calls++
        return redirect(url + '?signature=do-not-log')
      }),
      (err) => err.message.includes('未批准') && !err.message.includes('do-not-log'),
    )
    assert.equal(calls, 1)
  }
  assert.deepEqual(readdirSync(home), [])
})

test('拒绝伪造的长度、传输压缩、循环重定向和归档路径', async (t) => {
  const home = temp(t)
  for (const headers of [{ 'content-length': '1' }, { 'content-encoding': 'gzip' }])
    await assert.rejects(
      download(home, model, silent, async () => new globalThis.Response(weights, { headers })),
      /响应无效/,
    )
  let count = 0
  await assert.rejects(
    download(home, model, silent, async () => {
      count++
      return redirect(model.url)
    }),
    /重定向异常/,
  )
  assert.equal(count, 6)
  await assert.rejects(
    download(home, { ...model, name: '../other' }, silent, assert.fail),
    /文件名/,
  )
  assert.deepEqual(readdirSync(home), [])
})

test('错误长度或摘要不解压、不安装、不覆盖已有文件', async (t) => {
  const home = temp(t)
  const root = join(home, '.marketverse', 'dottie')
  const runtime = spec('runtime.zip', weights, 'github.com')
  const options = { home, weights: model, runtime, report: silent, confirm: () => true }
  await assert.rejects(
    setup({
      ...options,
      request: async () => new globalThis.Response(Buffer.alloc(weights.length)),
    }),
    /SHA-256/,
  )
  assert.equal(existsSync(join(root, 'b13410')), false)
  await assert.rejects(
    download(
      root,
      model,
      silent,
      async () => new globalThis.Response(Buffer.alloc(weights.length + 1)),
    ),
    /超过/,
  )
  const path = join(root, model.name)
  writeFileSync(path, 'keep')
  await assert.rejects(setup({ ...options, request: assert.fail }), /长度/)
  assert.equal(readFileSync(path, 'utf8'), 'keep')
})

test('不跟随安装目录链接，不在多重硬链接上续写', async (t) => {
  const home = temp(t)
  const outside = temp(t)
  const path = join(home, '.marketverse')
  symlinkSync(outside, path, 'junction')
  try {
    await assert.rejects(setup({ home, confirm: assert.fail, request: assert.fail }), /链接/)
    assert.deepEqual(readdirSync(outside), [])
  } finally {
    unlinkSync(path)
  }
  const target = join(outside, 'keep')
  writeFileSync(target, 'untouched')
  linkSync(target, join(home, model.name + '.part'))
  await assert.rejects(download(home, model, silent, assert.fail), /链接/)
  assert.equal(readFileSync(target, 'utf8'), 'untouched')
})

function modelOnly(t) {
  const home = temp(t)
  const root = join(home, '.marketverse', 'dottie')
  const engine = join(root, 'b13410')
  mkdirSync(engine, { recursive: true })
  writeFileSync(join(engine, engineEntry), 'not an executable', { mode: 0o700 })
  const options = {
    home,
    platform: 'linux-x64',
    weights: model,
    report: silent,
    confirm: () => true,
  }
  return { options, root, part: join(root, model.name + '.part') }
}

const resumed = (n) =>
  new globalThis.Response(weights.subarray(n), {
    status: 206,
    headers: { 'content-range': 'bytes ' + n + '-' + (weights.length - 1) + '/' + weights.length },
  })

const platforms = [
  ['win32-x64', 'b13410', 'win-vulkan-x64.zip', 30859044],
  ['linux-x64', 'b13410', 'ubuntu-x64.tar.gz', 24616693],
  ['darwin-arm64', 'b13410', 'macos-arm64.tar.gz', 17717637],
  ['darwin-x64', 'b13000', 'macos-x64.tar.gz', 12796715],
]

const gib = 1024 ** 3
const fast = modelFor('darwin', 8 * gib)
const large = modelFor('win32', 7 * gib)
const oldSmall = {
  name: 'Qwen3-4B-Q4_K_M.gguf',
  url: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf',
  bytes: 2497280256,
  sha: '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5',
  label: 'Qwen3 4B · Q4_K_M',
}

// Exercise the real paths, regular-file and hard-link checks in a private
// home, while keeping legacy test files one byte long on every filesystem.
function legacyFiles(t, root) {
  const sizes = new Map([oldSmall, large].map((model) => [join(root, model.name), model.bytes]))
  const original = fs.lstatSync
  const mock = t.mock.method(fs, 'lstatSync', (path, ...args) => {
    const s = original(path, ...args)
    if (s?.size === 1 && sizes.has(path)) s.size = sizes.get(path)
    return s
  })
  syncBuiltinESMExports()
  t.after(() => {
    mock.mock.restore()
    syncBuiltinESMExports()
  })
  for (const path of sizes.keys()) writeFileSync(path, 'x')
}

test('Mac 和 Linux x64 新装默认使用固定的 0.6B，Windows 保留 8B', async (t) => {
  const home = temp(t)
  assert.equal(modelFor('darwin', 7 * gib, home), fast)
  assert.equal(modelFor('darwin', 16 * gib, home), fast)
  assert.equal(modelFor('darwin', 64 * gib, home), fast)
  assert.equal(modelFor('win32', 8 * gib, home), large)
  assert.equal(modelFor('linux', 8 * gib, home, 'x64'), fast)
  assert.equal(modelFor('linux', 64 * gib, home, 'x64'), fast)
  assert.equal(modelFor('linux', 8 * gib, home, 'arm64'), large)
  assert.deepEqual(readdirSync(home), [])
  assert.equal(
    selectedModel,
    modelFor(
      process.platform,
      totalmem(),
      process.env.MARKETVERSE_TEST !== '1' ? homedir() : undefined,
    ),
  )
  assert.deepEqual(fast, {
    name: 'Qwen3-0.6B-Q8_0.gguf',
    url: 'https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/Qwen3-0.6B-Q8_0.gguf',
    bytes: 639446688,
    sha: '9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031',
    label: 'Qwen3 0.6B · Q8_0',
  })
  assert.deepEqual(large, {
    name: 'Qwen3-8B-Q4_K_M.gguf',
    url: 'https://huggingface.co/Qwen/Qwen3-8B-GGUF/resolve/7c41481f57cb95916b40956ab2f0b139b296d974/Qwen3-8B-Q4_K_M.gguf',
    bytes: 5027783488,
    sha: 'd98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785',
    label: 'Qwen3 8B · Q4_K_M',
  })
  for (const [weights, platform, hint, source] of [
    [fast, 'darwin-arm64', /660 MB.*2 GB/, 'Qwen3-0.6B-GGUF'],
    [fast, 'linux-x64', /660 MB.*2 GB/, 'Qwen3-0.6B-GGUF'],
    [large, 'win32-x64', /5\.1 GB.*6 GB/, 'Qwen3-8B-GGUF'],
  ]) {
    const { options } = modelOnly(t)
    const reports = []
    let requested
    await assert.rejects(
      setup({
        ...options,
        platform,
        weights: undefined,
        freeSpace: () => 1e10,
        report: (line) => reports.push(line),
        request: async (url) => {
          requested = url.href
          return new globalThis.Response(null, { status: 404 })
        },
      }),
      SetupError,
    )
    assert.equal(requested, weights.url)
    assert.match(reports.join('\n'), hint)
    assert.ok(reports.some((line) => line.includes(source)))
  }
})

test('仅沿用内存对应的完整 Mac 旧模型，断点缓存不切换模型，正式文件始终优先', (t) => {
  const { root, options } = modelOnly(t)
  const { home } = options
  legacyFiles(t, root)
  assert.deepEqual(modelFor('darwin', 16 * gib - 1, home), oldSmall)
  assert.equal(modelFor('darwin', 16 * gib, home), large)
  const old = join(root, oldSmall.name)
  const duplicate = join(root, 'duplicate')
  linkSync(old, duplicate)
  assert.equal(modelFor('darwin', 8 * gib, home), fast)
  unlinkSync(duplicate)
  writeFileSync(old, 'bad length')
  assert.equal(modelFor('darwin', 8 * gib, home), fast)
  writeFileSync(old, 'x')
  const path = join(root, fast.name)
  writeFileSync(path + '.part', 'pending')
  assert.deepEqual(modelFor('darwin', 8 * gib, home), oldSmall)
  writeFileSync(path, 'must verify')
  assert.equal(modelFor('darwin', 8 * gib, home), fast)
  assert.equal(modelFor('darwin', 32 * gib, home), fast)
  assert.equal(modelFor('win32', 8 * gib, home), large)
  assert.equal(modelFor('linux', 8 * gib, home, 'x64'), fast)
})

test('Linux x64 只沿用正常的 8B 旧文件，不借用 Mac 的 4B 或未完成的轻量模型', (t) => {
  const { root, options } = modelOnly(t)
  legacyFiles(t, root)
  const linux = (gigs) => modelFor('linux', gigs * gib, options.home, 'x64')
  const old = join(root, large.name)
  writeFileSync(join(root, fast.name + '.part'), 'pending')
  assert.equal(linux(7), large)
  assert.equal(linux(64), large)
  const duplicate = join(root, 'duplicate')
  linkSync(old, duplicate)
  assert.equal(linux(8), fast)
  unlinkSync(duplicate)
  writeFileSync(old, 'wrong length')
  assert.equal(linux(8), fast)
  unlinkSync(old)
  assert.equal(linux(8), fast)
  assert.deepEqual(modelFor('darwin', 8 * gib, options.home), oldSmall)
})

for (const platform of ['darwin-arm64', 'linux-x64']) {
  test(platform + ' --fast 经确认后独立安装，保留旧文件，检查模式仍验证所选模型', async (t) => {
    const { root, options } = modelOnly(t)
    legacyFiles(t, root)
    const [system, arch] = platform.split('-')
    const active = () => modelFor(system, totalmem(), options.home, arch)
    const local = {
      ...options,
      weights: undefined,
      platform,
      confirm: assert.fail,
      request: assert.fail,
      freeSpace: () => 1e10,
    }
    const before = active()
    assert.notEqual(before, fast)
    if (system === 'linux') assert.equal(before, large)
    await assert.rejects(
      setup({ ...local, check: true }),
      (e) => e.message.includes(before.name) && e.message.includes('SHA-256'),
    )
    await assert.rejects(setup({ ...local, fast: true, check: true }), /不能与 --check/)
    const messages = []
    const upgrade = { ...local, fast: true, report: (line) => messages.push(line) }
    await setup({ ...upgrade, confirm: () => false })
    assert.match(messages.join('\n'), /保留原模型/)
    assert.equal(existsSync(join(root, fast.name)), false)
    let requested
    await assert.rejects(
      setup({
        ...upgrade,
        confirm: () => true,
        request: async (url) => {
          requested = url.href
          return new globalThis.Response(null, { status: 404 })
        },
      }),
      /响应无效/,
    )
    assert.equal(requested, fast.url)
    assert.equal(active(), before)
    const fixture = spec(fast.name, weights)
    await setup({
      ...upgrade,
      weights: fixture,
      confirm: () => true,
      request: async () => new globalThis.Response(weights),
    })
    assert.match(messages.at(-1), /重启 MarketVerse/)
    assert.equal(active(), fast)
    assert.deepEqual(readFileSync(join(root, fast.name)), weights)
    for (const name of [large.name, oldSmall.name])
      assert.equal(readFileSync(join(root, name), 'utf8'), 'x')
    await setup({ ...local, check: true, weights: fixture })
    await assert.rejects(setup({ ...local, check: true }), /0\.6B.*长度/)
    linkSync(join(root, fast.name), join(root, 'other'))
    await assert.rejects(setup(local), /链接/)
    await assert.rejects(setup(upgrade), /链接/)
  })
}

test('--fast 仅允许 Mac 和 Linux x64 交互安装，拒绝额外参数与其他平台', async (t) => {
  const home = temp(t)
  const options = { home, fast: true, report: silent, request: assert.fail, confirm: assert.fail }
  for (const platform of ['win32-x64', 'linux-arm64', 'freebsd-x64'])
    await assert.rejects(setup({ ...options, platform }), /仅用于 Mac 和 Linux x64/)
  const supported = ['darwin-arm64', 'darwin-x64', 'linux-x64'].includes(
    process.platform + '-' + process.arch,
  )
  for (const args of [['--fast'], ['--fast', '--check'], ['--check', '--fast'], ['--fast=1']]) {
    const child = spawnSync(process.execPath, [cli, ...args], {
      env: { ...process.env, HOME: home, USERPROFILE: home },
      input: 'y\n',
      windowsHide: true,
      encoding: 'utf8',
    })
    assert.equal(child.status, 1)
    if (args.length > 1 || args[0] !== '--fast') assert.match(child.stderr, /用法/)
    else assert.match(child.stderr, supported ? /交互式终端/ : /仅用于 Mac 和 Linux x64/)
  }
  assert.deepEqual(readdirSync(home), [])
})

test('重启只读本机缓存进度，按平台合并引擎与模型，不重复计算', (t) => {
  const home = temp(t)
  assert.equal(pendingBytes(home), 0)
  assert.equal(pendingBytes('.'), 0)
  assert.deepEqual(readdirSync(home), [])
  const host = platforms.find(([id]) => id === process.platform + '-' + process.arch)
  if (!host) return
  const [, build, name, bytes] = host
  const root = join(home, '.marketverse', 'dottie')
  const archive = join(root, 'llama-' + build + '-bin-' + name + '.part')
  const model = join(root, selectedModel.name)
  mkdirSync(root, { recursive: true })
  writeFileSync(join(root, 'unrelated.part'), 'ignored')
  const other = selectedModel === fast ? large : fast
  writeFileSync(join(root, other.name + '.part'), 'ignored')
  assert.equal(pendingBytes(home), 0)
  writeFileSync(archive, 'five!')
  assert.equal(pendingBytes(home), 5)
  writeFileSync(model + '.part', 'seven!!')
  assert.equal(pendingBytes(home), 12)
  truncateSync(archive, bytes + 1)
  assert.equal(pendingBytes(home), 0)
  unlinkSync(archive)
  assert.equal(pendingBytes(home), 7)
  mkdirSync(join(root, build))
  assert.equal(pendingBytes(home), 0)
  writeFileSync(join(root, build, engineEntry), 'offline stub', { mode: 0o700 })
  assert.equal(pendingBytes(home), bytes + 7)
  assert.equal(readFileSync(model + '.part', 'utf8'), 'seven!!')
  unlinkSync(model + '.part')
  assert.equal(pendingBytes(home), bytes)
  writeFileSync(model, 'offline stub')
  assert.equal(pendingBytes(home), 0)
})

test('重启读取进度遇到目录链接或多重硬链接时不返回文件长度', (t) => {
  const home = temp(t)
  const outside = temp(t)
  const root = join(home, '.marketverse', 'dottie')
  const name = selectedModel.name + '.part'
  writeFileSync(join(outside, name), 'hidden')
  mkdirSync(join(home, '.marketverse'))
  symlinkSync(outside, root, 'junction')
  try {
    assert.equal(pendingBytes(home), 0)
  } finally {
    unlinkSync(root)
  }
  mkdirSync(root)
  linkSync(join(outside, name), join(root, name))
  assert.equal(pendingBytes(home), 0)
})

test('四个平台使用固定 HTTPS 来源、不同归档和正确总量，接口拒绝透传中止原因', async (t) => {
  const home = temp(t)
  for (const [platform, build, name, bytes] of platforms) {
    let source, progress, init
    await assert.rejects(
      setup({
        home,
        platform,
        report: silent,
        confirm: () => true,
        freeSpace: () => 1e10,
        onProgress: (e) => {
          progress = e
        },
        request: async (url, options) => {
          source = url.href
          init = options
          return new globalThis.Response(null, { status: 404 })
        },
      }),
      SetupError,
    )
    assert.equal(
      source,
      'https://github.com/ggml-org/llama.cpp/releases/download/' +
        build +
        '/llama-' +
        build +
        '-bin-' +
        name,
    )
    assert.equal(init.credentials, 'omit')
    assert.equal(init.redirect, 'manual')
    assert.deepEqual(init.headers, { 'Accept-Encoding': 'identity' })
    const total = (platform === 'win32-x64' ? large : fast).bytes + bytes
    assert.deepEqual(progress, { stage: 'engine', downloaded: 0, total })
    if (platform === process.platform + '-' + process.arch)
      assert.deepEqual(installerInfo(), { supported: true, total: selectedModel.bytes + bytes })
  }
  await assert.rejects(
    installDottie({
      signal: globalThis.AbortSignal.abort(Error('private')),
      onProgress: assert.fail,
    }),
    (err) =>
      err instanceof SetupError && err.name === 'AbortError' && !err.message.includes('private'),
  )
})

test('容量不足时不访问网络，续传按尚缺字节计算磁盘空间和整体进度', async (t) => {
  const { root, part, options } = modelOnly(t)
  let calls = 0
  const request = async () => {
    calls++
    return resumed(7)
  }
  const freeSpace = () => 64000000 + weights.length - 7
  await assert.rejects(setup({ ...options, request, freeSpace }), /空间不足/)
  assert.equal(calls, 0)
  assert.deepEqual(readdirSync(root), ['b13410'])
  writeFileSync(part, weights.subarray(0, 7))
  const events = []
  await setup({ ...options, request, freeSpace, onProgress: (e) => events.push(e) })
  assert.equal(calls, 1)
  const start = events.find((e) => e.stage === 'model')
  assert.equal(start.total - start.downloaded, weights.length - 7)
  assert.equal(events.at(-1).stage, 'done')
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test(
  '取消流式下载会关闭响应，释放锁并保留已写入的字节用于下次续传',
  { timeout: 5000 },
  async (t) => {
    const { root, part, options } = modelOnly(t)
    const controller = new globalThis.AbortController()
    let cancelled = false
    const request = async () =>
      new globalThis.Response(
        new globalThis.ReadableStream({
          start(stream) {
            stream.enqueue(weights.subarray(0, 7))
          },
          cancel() {
            cancelled = true
          },
        }),
      )
    await assert.rejects(
      setup({
        ...options,
        request,
        signal: controller.signal,
        onProgress({ stage, total, downloaded }) {
          if (stage === 'model' && total - downloaded === weights.length - 7) controller.abort()
        },
      }),
      (err) => err instanceof SetupError && err.name === 'AbortError',
    )
    assert.equal(cancelled, true)
    assert.deepEqual(readFileSync(part), weights.subarray(0, 7))
    assert.equal(existsSync(join(root, model.name)), false)
    const ranges = []
    await setup({
      ...options,
      request: async (_, init) => {
        ranges.push(init.headers.Range)
        return resumed(7)
      },
    })
    assert.deepEqual(ranges, ['bytes=7-'])
    assert.deepEqual(readFileSync(join(root, model.name)), weights)
  },
)

test('校验前取消不发布文件，下次直接校验完整缓存', async (t) => {
  const { root, part, options } = modelOnly(t)
  const controller = new globalThis.AbortController()
  await assert.rejects(
    setup({
      ...options,
      signal: controller.signal,
      request: async () => new globalThis.Response(weights),
      onProgress({ stage }) {
        if (stage === 'verifying') controller.abort()
      },
    }),
    { name: 'AbortError' },
  )
  assert.equal(existsSync(join(root, model.name)), false)
  assert.deepEqual(readFileSync(part), weights)
  await setup({ ...options, request: assert.fail })
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test('网络中断自动续传，取消退避时不再发起网络请求', { timeout: 5000 }, async (t) => {
  const { options, root } = modelOnly(t)
  const ranges = []
  await setup({
    ...options,
    retries: 1,
    request: async (_, init) => {
      ranges.push(init.headers.Range)
      if (ranges.length === 1) return new globalThis.Response(weights.subarray(0, 7))
      return resumed(7)
    },
  })
  assert.deepEqual(ranges, [undefined, 'bytes=7-'])
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
  const controller = new globalThis.AbortController()
  let count = 0
  const second = modelOnly(t)
  await assert.rejects(
    setup({
      ...second.options,
      retries: 2,
      signal: controller.signal,
      request: async () => {
        count++
        return new globalThis.Response(null, { status: 503 })
      },
      report: (text) => {
        if (text.includes('重试')) controller.abort()
      },
    }),
    { name: 'AbortError' },
  )
  assert.equal(count, 1)
})

test('底层网络故障和文件系统错误不泄露本机路径或签名参数', async (t) => {
  const { options } = modelOnly(t)
  const fault = () => {
    throw Error(options.home + '?signature=private')
  }
  for (const patch of [{ request: fault }, { freeSpace: fault }]) {
    await assert.rejects(
      setup({ ...options, ...patch }),
      (err) =>
        err instanceof SetupError &&
        !err.message.includes('private') &&
        !err.message.includes(options.home),
    )
  }
})

test('错误摘要不用于安装，隔离异常缓存后允许重新下载', async (t) => {
  const { options, root } = modelOnly(t)
  const bad = Buffer.alloc(weights.length)
  let calls = 0
  await assert.rejects(
    setup({
      ...options,
      retries: 2,
      request: async () => {
        calls++
        return new globalThis.Response(bad)
      },
    }),
    /SHA-256/,
  )
  assert.equal(calls, 1)
  assert.equal(existsSync(join(root, model.name)), false)
  const quarantine = readdirSync(root).find((s) => s.startsWith('.rejected-'))
  assert.deepEqual(readFileSync(join(root, quarantine, model.name + '.part')), bad)
  await setup({ ...options, request: async () => new globalThis.Response(weights) })
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test('崩溃后回收空锁，但不清除未知内容', async (t) => {
  const { options, root } = modelOnly(t)
  const lock = join(root, '.install.lock')
  const unknown = join(lock, 'unknown')
  mkdirSync(lock)
  writeFileSync(unknown, 'keep')
  await assert.rejects(setup({ ...options, request: assert.fail }), /另一个窗口或进程/)
  assert.equal(readFileSync(unknown, 'utf8'), 'keep')
  unlinkSync(unknown)
  await setup({ ...options, request: async () => new globalThis.Response(weights) })
  assert.equal(existsSync(lock), false)
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test('进程间互斥，崩溃遗留的安装锁可回收', async (t) => {
  const { options, root } = modelOnly(t)
  const moduleUrl = new globalThis.URL('./dottie.mjs', import.meta.url).href
  const child = () =>
    spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
    import { setup } from ${JSON.stringify(moduleUrl)}
    try {
      await setup({
        home:process.env.HOME,platform:'linux-x64',report:()=>{},confirm:()=>true,
        freeSpace:()=>1e10,request:()=>{process.exit(42)}
      })
    } catch (err) {
      if (err.message.includes('进程')) process.exit(43)
      throw err
    }`,
      ],
      {
        windowsHide: true,
        timeout: 5000,
        encoding: 'utf8',
        env: { ...process.env, HOME: options.home, USERPROFILE: options.home },
      },
    )
  const crashed = child()
  assert.equal(crashed.status, 42, crashed.stderr)
  assert.equal(existsSync(join(root, '.install.lock')), true)
  let other
  await setup({
    ...options,
    request: async () => {
      other = child()
      return new globalThis.Response(weights)
    },
  })
  assert.equal(other.status, 43, other.stderr)
  assert.equal(existsSync(join(root, '.install.lock')), false)
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test('短时文件占用可以恢复，校验失败、文件缺失和取消均停止重试', async () => {
  let tries = 0
  const busy = Object.assign(Error('locked'), { code: 'EPERM' })
  const done = await settleFiles(
    () => {
      if (++tries === 1) throw busy
      return 'ok'
    },
    undefined,
    true,
  )
  assert.equal(done, 'ok')
  assert.equal(tries, 2)
  for (const error of [
    new SetupError('invalid'),
    Object.assign(Error('missing'), { code: 'ENOENT' }),
  ]) {
    tries = 0
    await assert.rejects(
      settleFiles(
        () => {
          tries++
          throw error
        },
        undefined,
        true,
      ),
      error,
    )
    assert.equal(tries, 1)
  }
  const controller = new globalThis.AbortController()
  await assert.rejects(
    settleFiles(
      () => {
        controller.abort()
        throw busy
      },
      controller.signal,
      true,
    ),
    { name: 'AbortError' },
  )
  await assert.rejects(
    settleFiles(
      () => {
        throw busy
      },
      undefined,
      false,
    ),
    busy,
  )
})
