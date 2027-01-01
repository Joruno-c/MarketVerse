import { selectedModel } from '../../../tools/dottie.mjs'
import { createHash } from 'node:crypto'
import type { ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import {
  chmodSync,
  constants,
  linkSync,
  mkdirSync,
  mkdtempDisposableSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { chartReading } from '@marketverse/shared'
import { chartPrompt } from './dottie'
import {
  completionJob,
  completionText,
  engineVersion,
  candleFocus,
  lightIntelMac,
  installedReader,
  LocalRuntime,
  modelDigest,
  modelStartup,
  nativeCompletionJob,
  runnerEnv,
  type CliAttempt,
  fixedFocus,
  type LocalPrompt,
} from './dottieRuntime'

const home = vi.hoisted(() => vi.fn<() => string>())
const spawn = vi.hoisted(() =>
  vi.fn<() => ChildProcess>(() => {
    throw Error('unexpected launch')
  }),
)
vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  spawn,
}))
vi.mock('node:os', async (original) => ({
  ...(await original<typeof import('node:os')>()),
  homedir: home,
}))
vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>()
  return {
    ...fs,
    access: vi.fn(fs.access),
    // Avoid creating gigabytes of test data. Preserve the real file type,
    // inode, permissions, paths and hard-link counts from the temp directory.
    async lstat(path: string) {
      const stat = await fs.lstat(path)
      if (path.endsWith('.gguf') && stat.size === 1) stat.size = selectedModel.bytes
      return stat
    },
  }
})

let temp: ReturnType<typeof mkdtempDisposableSync>
let root: string
const runtime = new LocalRuntime()
beforeEach(() => {
  temp = mkdtempDisposableSync(join(tmpdir(), 'MarketVerse Dottie '))
  // Match fs.promises.realpath in the runtime. Native resolution expands
  // the 8.3 Windows TEMP alias used by the GitHub hosted runner.
  root = realpathSync.native(temp.path)
  home.mockReturnValue(root)
  vi.stubEnv('MARKETVERSE_TEST', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
  temp.remove()
  expect(spawn).not.toHaveBeenCalled()
})

function fixture(parent = join(root, '.marketverse')) {
  const build = join(parent, 'dottie', engineVersion)
  mkdirSync(build, { recursive: true })
  const engine = join(
    build,
    process.platform === 'win32'
      ? 'llama-completion.exe'
      : process.platform === 'darwin'
        ? 'llama-completion'
        : 'llama-server',
  )
  const model = join(parent, 'dottie', selectedModel.name)
  writeFileSync(engine, 'inert fixture', { mode: 0o700 })
  writeFileSync(model, 'x')
  return { engine, model }
}

it('家目录本身可以是链接，但不能加载多重硬链接中的模型', async () => {
  const canonical = join(root, 'home')
  const alias = join(root, 'alias')
  const { model } = fixture(join(canonical, '.marketverse'))
  symlinkSync(canonical, alias, 'junction')
  home.mockReturnValue(alias)
  expect(await runtime.installed()).toBe(true)
  linkSync(model, join(root, 'duplicate'))
  expect(await runtime.installed()).toBe(false)
})

it('不接受家目录内的替代安装目录，普通文件不能作为家目录', async () => {
  const parent = join(root, 'elsewhere')
  const { model } = fixture(parent)
  symlinkSync(parent, join(root, '.marketverse'), 'junction')
  expect(await runtime.installed()).toBe(false)
  home.mockReturnValue(model)
  expect(await runtime.installed()).toBe(false)
})

it('测试模式或模型长度不符时不启用引擎', async () => {
  const { model } = fixture()
  expect(await runtime.installed()).toBe(true)
  vi.stubEnv('MARKETVERSE_TEST', '1')
  expect(await runtime.installed()).toBe(false)
  vi.stubEnv('MARKETVERSE_TEST', '')
  writeFileSync(model, 'bad size')
  expect(await runtime.installed()).toBe(false)
})

it('家目录缺失、为相对路径或无法查询时，仍能进入离线版', async () => {
  for (const value of ['', '.', join(root, 'missing')]) {
    home.mockReturnValue(value)
    expect(await runtime.installed()).toBe(false)
  }
  home.mockImplementationOnce(() => {
    throw Error('no home')
  })
  expect(await runtime.installed()).toBe(false)
})

it('拒绝没有执行权限的引擎，Unix 使用实际权限，Windows 模拟拒绝访问', async () => {
  const { engine } = fixture()
  expect(await runtime.installed()).toBe(true)
  vi.mocked(access).mockClear()
  if (process.platform === 'win32') vi.mocked(access).mockRejectedValueOnce(Error('access denied'))
  else chmodSync(engine, 0o600)
  expect(await runtime.installed()).toBe(false)
  expect(access).toHaveBeenCalledWith(engine, constants.X_OK)
})

it('K 线推理只在标准输入提供资料，短题使用小上下文，长题保留足够空间', () => {
  const request = {
    question: '比较收盘价',
    market: ['模拟行情', '日 K · 3 根', '图表末点较上期收盘 +4.71% · 184.62'],
  }
  const reading = chartReading(request)!
  const prompt = chartPrompt(request, reading, false)
  const compact = completionJob('model', prompt, true)
  expect(compact.args.join(' ')).not.toMatch(/4\.71|184\.62|比较收盘价/)
  expect(compact.stdin).not.toContain('184.62')
  expect(compact.stdin).toContain(request.question)
  const size = (args: string[]) => Number(args[args.indexOf('--ctx-size') + 1])
  expect(size(compact.args)).toBe(512)
  const large = chartPrompt(
    { ...request, question: '问'.repeat(400), previous: '题'.repeat(400) },
    reading,
    false,
  )
  const extended = completionJob('model', large, true)
  expect(size(extended.args)).toBeGreaterThan(Buffer.byteLength(extended.stdin))
  expect(size(extended.args)).toBeLessThanOrEqual(6144)
})

it('Windows 与 Mac 只将问题和候选标签写入一次性标准输入，单行处理，限制输出格式', () => {
  const input = {
    market: ['模拟行情', '分时 · 3 个点', '分时均价 · 样本算术均价 123.45。'],
    portfolio: ['现金占总资产 21.00%。'],
    question: '分时均价？\n第二行问题',
  }
  const prompt = chartPrompt(input, chartReading(input)!, false)
  const { args, stdin } = completionJob('weights.gguf', prompt)
  expect(stdin.split('\n')).toHaveLength(2)
  expect(stdin).toContain('第二行问题')
  expect(args.join(' ')).not.toContain('分时均价')
  expect([args, stdin].join(' ')).not.toMatch(/123\.45|21\.00/)
  const compact = completionJob('weights.gguf', prompt, true)
  expect(compact.stdin).toBe(stdin)
  expect(compact.args).toEqual(
    expect.arrayContaining([
      '--device',
      'none',
      '--gpu-layers',
      '0',
      '--cache-type-k',
      'q8_0',
      '512',
    ]),
  )
  expect(completionJob('weights.gguf', prompt, false).args).not.toContain('--device')
  expect(args).toEqual(
    expect.arrayContaining([
      '--single-turn',
      '--offline',
      '--no-display-prompt',
      '--json-schema',
      '--no-warmup',
    ]),
  )
  expect(args[args.indexOf('-n') + 1]).toBe('-2')
  expect(completionText('\r\n> {"id":1} [end of text]\r\n')).toBe('{"id":1}')
  for (const raw of ['0', 'NOTICE 1', '{"id":1', '1 1', '01', '1'.repeat(6001)])
    expect(() => completionText(raw)).toThrow()
})

it('小批量实验只识别日周蜡烛资料，排除未确定重点、混合周期、重试及组合，不向引擎发送实验标记', () => {
  const q = {
    question: '请解释收盘价和短期均线的位置。',
    market: ['模拟行情', '日 K · 252 根 · 演示量价', '图表末点按显示精度比较，收盘价高于 MA5。'],
  }
  const period = chartReading(q)!
  expect(period.focusLabel).toBeTruthy()
  const prompt = chartPrompt(q, period, false)
  expect(prompt[candleFocus]).toBe(true)
  expect(JSON.stringify(prompt)).not.toContain('candleFocus')
  expect(chartPrompt(q, period, true)[candleFocus]).toBe(false)
  expect(chartPrompt(q, { ...period, focusLabel: undefined! }, false)[candleFocus]).toBe(false)
  expect(
    chartPrompt({ ...q, portfolio: ['个人组合（模拟估值）'] }, period, false)[candleFocus],
  ).toBe(false)
  const withFrame = (frame: string) =>
    chartPrompt({ ...q, market: [frame] }, period, false)[candleFocus]
  expect(withFrame('周 K · 52 根 · 演示量价')).toBe(true)
  for (const frame of [
    '日 K · 数据缺失',
    '日 K · 0 根 · 样本',
    '月 K · 12 根 · 样本',
    '分时 · 2 个点 · 昨收',
    '引文：日 K · 2 根 · 样本',
  ])
    expect(withFrame(frame)).toBe(false)
  expect(
    chartPrompt({ ...q, market: [...q.market, '分时 · 3 个点'] }, period, false)[candleFocus],
  ).toBe(false)
})

it('小内存 Apple 芯片新模型关闭 Metal 注册，不改变问题、约束、校验方式或旧平台参数', () => {
  const input = {
    question: '看看分时均价',
    market: [
      '模拟行情',
      '分时 · 3 个点',
      '分时均价 · 样本算术均价 123.45。',
      '分时首尾比较 · USD，涨跌幅 +10.00%。',
    ],
  }
  const prompt = chartPrompt(input, chartReading(input)!, false)
  const file = 'model.gguf'
  const gb = 1024 ** 3
  const tiny = 'Qwen3 0.6B · Q8_0'
  const compact = completionJob(file, prompt, true)
  const normal = completionJob(file, prompt, false)
  const lightCompact = completionJob(file, prompt, true, false, true)
  const lightNormal = completionJob(file, prompt, false, false, true)
  const fast = nativeCompletionJob(file, prompt, 'darwin', 'arm64', 7 * gb, tiny)
  expect(nativeCompletionJob(file, prompt, 'darwin', 'arm64', 8 * gb, tiny)).toEqual(fast)
  expect(fast.stdin).toBe(lightCompact.stdin)
  expect(fast.args.join(' ')).not.toMatch(/首尾涨幅|123\.45/)
  expect(fast.env).toEqual({ GGML_METAL_DEVICES: '0' })
  expect(fast.args).toEqual(expect.arrayContaining(['--offline', '--no-warmup']))
  expect(fast.args).toContain('--no-repack')
  const unchanged = fast.args.filter((arg) => arg !== '--no-repack')
  unchanged.splice(unchanged.indexOf('--fit'), 2)
  expect(unchanged).toEqual(lightCompact.args.filter((arg) => arg !== '--no-repack'))
  const arg = (args: string[], flag: string) => args[args.indexOf(flag) + 1]
  expect(arg(fast.args, '--fit')).toBe('off')
  expect(arg(fast.args, '--device')).toBe('none')
  expect(arg(fast.args, '--gpu-layers')).toBe('0')
  expect(arg(fast.args, '--ubatch-size')).toBe('64')
  for (const flag of ['--ctx-size', '--cache-type-k', '--json-schema', '--temp', '--top-p'])
    expect(arg(fast.args, flag)).toBe(arg(compact.args, flag))
  vi.stubEnv('GGML_METAL_DEVICES', '10')
  expect(runnerEnv()).not.toHaveProperty('GGML_METAL_DEVICES')
  expect(nativeCompletionJob(file, prompt, 'darwin', 'arm64', 8 * gb + 1, tiny)).toEqual(
    lightNormal,
  )
  expect(nativeCompletionJob(file, prompt, 'win32', 'x64', 7 * gb, tiny)).toEqual(normal)
  for (const label of ['Qwen3 4B · Q4_K_M', 'Qwen3 8B · Q4_K_M'] as const) {
    expect(nativeCompletionJob(file, prompt, 'darwin', 'arm64', 7 * gb, label)).toEqual(compact)
    expect(nativeCompletionJob(file, prompt, 'darwin', 'x64', 7 * gb, label)).toEqual(compact)
    expect(nativeCompletionJob(file, prompt, 'darwin', 'x64', 14 * gb, label)).toEqual(normal)
  }
})

it('Intel Mac 轻量模型只在零温度下精简采样器，不缩短提示或改变精度和批次', () => {
  const request = {
    question: '看看分时均价和相邻变化',
    market: [
      '模拟行情',
      '分时 · 3 个点',
      '分时均价 · 样本算术均价 110.00。',
      '分时相邻比较 · USD，涨跌幅 -8.33%。',
    ],
  }
  const prompt = chartPrompt(request, chartReading(request)!, false)
  const tiny = 'Qwen3 0.6B · Q8_0'
  const file = 'weights.gguf'
  const gb = 1024 ** 3
  vi.stubEnv('VECLIB_MAXIMUM_THREADS', '64')
  expect(runnerEnv()).not.toHaveProperty('VECLIB_MAXIMUM_THREADS')
  for (const [slots, limit] of [
    [1, 1],
    [2, 1],
    [4, 3],
    [8, 4],
    [128, 4],
    [NaN, 1],
  ]) {
    for (const memory of [8 * gb, 14 * gb]) {
      const previous = completionJob(file, prompt, memory <= 8 * gb)
      const job = nativeCompletionJob(file, prompt, 'darwin', 'x64', memory, tiny, slots)
      expect(job).toEqual({
        stdin: previous.stdin,
        args: [
          ...previous.args,
          '--threads',
          String(limit),
          '--threads-batch',
          String(limit),
          '--poll',
          '0',
          '--poll-batch',
          '0',
          '--fit',
          'off',
          '--samplers',
          'temperature',
        ],
        env: { VECLIB_MAXIMUM_THREADS: String(limit) },
      })
      expect(job.args).toEqual(expect.arrayContaining(['--offline', '--no-warmup']))
      expect(job.args).not.toContain('--no-repack')
    }
  }
  for (const change of [{ temperature: 0.1 }, { top_p: 0.9 }]) {
    const other = nativeCompletionJob(
      file,
      { ...prompt, ...change },
      'darwin',
      'x64',
      8 * gb,
      tiny,
      4,
    )
    expect(other.args).not.toContain('--samplers')
    expect(other.args).toContain('--threads')
    expect(other.stdin).toEqual(completionJob(file, prompt, true).stdin)
  }
  expect(lightIntelMac('darwin', 'x64', tiny)).toBe(true)
  for (const platform of ['linux', 'win32'] as const) {
    expect(lightIntelMac(platform, 'x64', tiny)).toBe(false)
    expect(nativeCompletionJob(file, prompt, platform, 'x64', 8 * gb, tiny, 4)).toEqual(
      completionJob(file, prompt, false),
    )
  }
  expect(lightIntelMac('darwin', 'arm64', tiny)).toBe(false)
  expect(lightIntelMac('darwin', 'x64', 'Qwen3 4B · Q4_K_M')).toBe(false)
  expect(lightIntelMac('darwin', 'x64', 'Qwen3 8B · Q4_K_M')).toBe(false)
})

it('Intel 常规内存配置只为已验证的初次分类使用同一输入管道，参数和环境不加入问句', () => {
  const input = {
    question: '不要只说最后一根\n比较上一根 --file=本机问题\\末尾',
    market: ['模拟行情', '日 K · 3 根', '图表末点较上期收盘 +4.71% · 184.62'],
  }
  const reading = chartReading(input)!
  const first = chartPrompt(input, reading, false)
  const again = chartPrompt(input, reading, true)
  const target = 'Qwen3 0.6B · Q8_0'
  const gb = 1024 ** 3
  const options = ['darwin', 'x64', 14 * gb, target, 4] as const
  const file = 'fixture.gguf'
  const prior = nativeCompletionJob(file, first, ...options)
  const current = modelStartup.completion(file, first, ...options)
  expect(current).toEqual({ ...prior, args: [...prior.args, '--file', '/dev/fd/0'] })
  expect(current.stdin).toContain('本机问题')
  expect(current.stdin.split('\n')).toHaveLength(2)
  expect(JSON.stringify([current.args, current.env])).not.toMatch(/本机问题|上一根|184\.62/)
  const [system, user] = first.messages
  const cases: LocalPrompt[] = [
    again,
    { ...first, temperature: 0.1 },
    { ...first, top_p: 0.9 },
    { ...first, max_tokens: 12 },
    { ...first, messages: [user] },
    { ...first, messages: [system, user, user] },
    { ...first, messages: [system, { ...user, role: 'assistant' }] },
    { ...first, messages: [{ ...system, role: 'user' }, user] },
    { ...first, messages: [{ ...system, content: system.content + ' ' }, user] },
    { ...first, messages: [system, { ...user, content: '任意输入' }] },
    { ...first, messages: [system, { ...user, content: '\u0000' + user.content }] },
    { ...first, [fixedFocus]: undefined },
  ]
  for (const prompt of cases)
    expect(modelStartup.completion(file, prompt, ...options)).toEqual(
      nativeCompletionJob(file, prompt, ...options),
    )
  for (const [platform, arch, memory, label] of [
    ['win32', 'x64', 14 * gb, target],
    ['linux', 'x64', 14 * gb, target],
    ['darwin', 'arm64', 14 * gb, target],
    ['darwin', 'x64', 8 * gb, target],
    ['darwin', 'x64', NaN, target],
    ['darwin', 'x64', 14 * gb, 'Qwen3 4B · Q4_K_M'],
    ['darwin', 'x64', 14 * gb, 'Qwen3 8B · Q4_K_M'],
  ] as const) {
    expect(modelStartup.completion(file, first, platform, arch, memory, label, 4)).toEqual(
      nativeCompletionJob(file, first, platform, arch, memory, label, 4),
    )
  }
  expect(modelStartup.completion(file, first, ...options, 'b13410')).toEqual(prior)
})

it('Intel 管道进程空输出退出只给原有重试一次机会，失败输出不能当成可用回答', async () => {
  const request = {
    question: '比较收盘价',
    market: ['模拟行情', '日 K · 3 根', '图表末点较上期收盘 +4.71% · 184.62'],
  }
  const reading = chartReading(request)!
  const digest = vi.fn(async () => selectedModel.sha)
  const engine = new LocalRuntime({
    ...modelStartup,
    digest,
    completion: (file, prompt) =>
      modelStartup.completion(
        file,
        prompt,
        'darwin',
        'x64',
        14 * 1024 ** 3,
        'Qwen3 0.6B · Q8_0',
        4,
      ),
  })
  const timing = { verifyMs: 0, loadMs: 0, cliAttempts: [] as CliAttempt[] }
  vi.stubGlobal(
    'process',
    Object.create(process, { platform: { value: 'darwin' }, arch: { value: 'x64' } }),
  )
  try {
    fixture()
    async function run(retry: boolean, code: number, output: string) {
      spawn.mockImplementationOnce(() => {
        const proc = Object.assign(new EventEmitter(), {
          stdin: new PassThrough(),
          stdout: new PassThrough(),
          exitCode: code,
        })
        queueMicrotask(() => {
          proc.emit('spawn')
          proc.stdout.end(output)
          proc.emit('close', code)
        })
        return proc as unknown as ChildProcess
      })
      return engine.complete(
        chartPrompt(request, reading, retry),
        new AbortController().signal,
        timing,
      )
    }
    await expect(run(false, 1, '')).resolves.toBe('')
    await expect(run(true, 0, '{"id":1}')).resolves.toBe('{"id":1}')
    expect(timing.cliAttempts).toHaveLength(2)
    expect(digest).toHaveBeenCalledOnce()
    const calls = spawn.mock.calls as unknown as [string, string[]][]
    expect(calls[0][1].slice(-2)).toEqual(['--file', '/dev/fd/0'])
    expect(calls[1][1]).not.toContain('--file')
    await expect(run(true, 1, '')).rejects.toThrow('engine')
    await expect(run(false, 1, '{"id":1}')).rejects.toThrow('engine')
    await expect(run(false, 2, '')).rejects.toThrow('engine')
    expect(spawn).toHaveBeenCalledTimes(5)
  } finally {
    engine.close()
    vi.unstubAllGlobals()
    spawn.mockClear()
  }
})

it('轻量 Apple 芯片 Mac 只对已明确重点的问题合并首轮指令，开放排序和重试保留原文', () => {
  const request = {
    question: '各个采样值平均起来是多少？',
    previous: '上次询问的内容',
    market: [
      '模拟行情',
      '分时 · 3 个点',
      '分时均价 · 样本算术均价 110.00。',
      '分时首尾比较 · USD，涨跌幅 +10.00%。',
      '分时相邻比较 · USD，涨跌幅 -8.33%。',
    ],
  }
  const openReading = chartReading(request)!
  expect(openReading.focusLabel).toBeUndefined()
  expect(openReading.options).toHaveLength(3)
  const open = chartPrompt(request, openReading, false)
  expect(open.messages[1].content).toContain(request.previous)
  const question = { ...request, question: '比较末点和前一观测点，再说说分时均价。' }
  const reading = chartReading(question)!
  expect(reading.focusLabel).toBeTruthy()
  const full = chartPrompt(question, reading, false)
  const retry = chartPrompt(question, reading, true)
  expect(JSON.stringify(full)).not.toContain('fixedFocus')
  for (const arch of ['arm64', 'x64'] as const) {
    const native = (input: typeof full) =>
      nativeCompletionJob('file', input, 'darwin', arch, 7 * 1024 ** 3, 'Qwen3 0.6B · Q8_0')
    const original = (input: typeof full) => completionJob('file', input, true, arch === 'arm64')
    if (arch === 'x64') {
      for (const input of [open, full, retry]) {
        const { stdin, args } = native(input)
        const prior = original(input)
        expect(stdin).toBe(prior.stdin)
        expect(args.slice(0, prior.args.length)).toEqual(prior.args)
      }
      continue
    }
    expect(native(open)).toEqual(original(open))
    const job = native(full)
    expect(job.stdin).toBe(full.messages[1].content.replaceAll('\n', '  ') + '\n')
    expect(job.stdin.length).toBeLessThan(original(full).stdin.length)
    expect(job.args[job.args.indexOf('--system-prompt') + 1]).toBe(
      '按问句选最匹配的类别编号 id，返回 JSON。',
    )
    expect(job.args.join(' ')).not.toMatch(/各个采样|上次询问|首尾变化|观测点|样本算术均价/)
    expect(job.args[job.args.indexOf('--json-schema') + 1]).toBe(
      JSON.stringify(full.response_format.json_schema.schema),
    )
    expect(native(retry)).toEqual(original(retry))
    const other = {
      ...full,
      messages: [{ role: 'system', content: '其他系统指令' }, full.messages[1]],
    }
    expect(native(other)).toEqual(original(other))
    const userOnly = { ...full, messages: full.messages.slice(1) }
    expect(native(userOnly)).toEqual(original(userOnly))
  }
})

it('只有 Intel Mac 的轻量模型使用独立校验线程，四个系统的其余组合保留原读取方式', () => {
  const light = 'Qwen3 0.6B · Q8_0'
  expect(installedReader('darwin', 'x64', light)).toBe('worker')
  for (const label of ['Qwen3 4B · Q4_K_M', 'Qwen3 8B · Q4_K_M'] as const)
    expect(installedReader('darwin', 'x64', label)).toBe('stream')
  for (const [platform, arch] of [
    ['darwin', 'arm64'],
    ['linux', 'x64'],
    ['linux', 'arm64'],
    ['win32', 'x64'],
  ] as const)
    expect(installedReader(platform, arch, light)).toBe('prefetch')
})
it('后台读取遇到硬链接、目录或移动后失效的路径不返回摘要', async () => {
  const path = join(root, '权重.bin'),
    copy = join(root, '副本.bin')
  const signal = new AbortController().signal
  writeFileSync(path, 'bytes')
  linkSync(path, copy)
  for (const target of [path, copy, root, join(root, 'missing')]) {
    await expect(modelDigest(target, signal, 'worker')).rejects.toThrow('模型校验未完成')
  }
})
it.each([
  ['worker', 4096],
  ['stream', 4096],
  ['prefetch', 256],
  ['prefetch', 1024],
  ['prefetch', 4096],
  ['single', 1024],
  ['single', 4096],
] as const)('完整校验覆盖整块、非整块尾部与取消，%s，%i KiB', async (reader, kib) => {
  const path = join(root, 'sample.bin')
  const mb = 1024 * 1024
  for (const bytes of [0, 1, kib * 1024 - 1, kib * 1024, kib * 1024 + 1, 4 * mb, 4 * mb + 9]) {
    const data = Buffer.alloc(bytes)
    for (let i = 0; i < data.length; i += mb) data.fill(1 + i / mb, i, Math.min(i + mb, bytes))
    writeFileSync(path, data)
    const expected = createHash('sha256').update(data).digest('hex')
    expect(await modelDigest(path, new AbortController().signal, reader, kib)).toBe(expected)
  }
  const controller = new AbortController()
  const reading = modelDigest(path, controller.signal, reader, kib)
  controller.abort()
  await expect(reading).rejects.toMatchObject({ name: 'AbortError' })
  await expect(modelDigest(path, controller.signal, reader, kib)).rejects.toMatchObject({
    name: 'AbortError',
  })
})

it('引擎启动前拒绝尺寸正确但摘要不符的权重，不缓存失败的校验', async () => {
  fixture()
  const input = {
    question: '比较收盘价',
    market: ['模拟行情', '日 K · 3 根', '图表末点较上期收盘 +4.71% · 184.62'],
  }
  const prompt = chartPrompt(input, chartReading(input)!, false)
  const digest = vi.fn(modelDigest)
  const engine = new LocalRuntime({ ...modelStartup, digest })
  for (let i = 0; i < 2; i++)
    await expect(engine.complete(prompt, new AbortController().signal)).rejects.toThrow('weights')
  expect(digest).toHaveBeenCalledTimes(2)
})

it('单次进程按启动、首个输出块、退出分段，重试不重复计入权重校验', async () => {
  const request = {
    question: '比较收盘价',
    market: ['模拟行情', '日 K · 3 根', '图表末点较上期收盘 +4.71% · 184.62'],
  }
  const prompt = chartPrompt(request, chartReading(request)!, false)
  const digest = vi.fn(async () => selectedModel.sha)
  const engine = new LocalRuntime({ ...modelStartup, digest })
  const timing = { verifyMs: 0, loadMs: 0, cliAttempts: [] as CliAttempt[] }
  // Exercise the native CLI branch on all hosts without starting a process.
  vi.stubGlobal(
    'process',
    Object.create(process, { platform: { value: 'darwin' }, arch: { value: 'x64' } }),
  )
  try {
    fixture()
    for (const answer of ['invalid', '{"id":1}']) {
      spawn.mockImplementationOnce(() => {
        const proc = Object.assign(new EventEmitter(), {
          stdin: new PassThrough(),
          stdout: new PassThrough(),
          exitCode: 0,
        })
        queueMicrotask(() => {
          proc.emit('spawn')
          proc.stdout.write('> ')
          proc.stdout.end(answer)
          proc.emit('close', 0)
        })
        return proc as unknown as ChildProcess
      })
      const raw = await engine.complete(prompt, new AbortController().signal, timing)
      expect(raw).toBe(answer === 'invalid' ? '' : answer)
    }
    expect(spawn).toHaveBeenCalledTimes(2)
    expect(digest).toHaveBeenCalledOnce()
    expect(timing.cliAttempts).toHaveLength(2)
    expect(timing.cliAttempts[0].verifyMs).toBe(Math.round(timing.verifyMs))
    expect(timing.cliAttempts[1].verifyMs).toBe(0)
    for (const row of timing.cliAttempts) {
      expect(Object.keys(row).sort()).toEqual(['finishMs', 'firstOutputMs', 'spawnMs', 'verifyMs'])
      expect(Object.values(row).every((ms) => Number.isSafeInteger(ms) && ms >= 0)).toBe(true)
    }
  } finally {
    engine.close()
    vi.unstubAllGlobals()
    spawn.mockClear()
  }
})
