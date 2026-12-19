import { selectedModel } from '../../../tools/dottie.mjs'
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
import { chartPrompt, composePrompt } from './dottie'
import { completionJob, completionText, engineVersion, LocalRuntime } from './dottieRuntime'

const home = vi.hoisted(() => vi.fn<() => string>())
const spawn = vi.hoisted(() =>
  vi.fn(() => {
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
  expect(compact.stdin).toContain('184.62')
  const size = (args: string[]) => Number(args[args.indexOf('--ctx-size') + 1])
  expect(size(compact.args)).toBe(2048)
  const large = chartPrompt(
    { ...request, question: '问'.repeat(400), previous: '题'.repeat(400) },
    reading,
    false,
  )
  const extended = completionJob('model', large, true)
  expect(size(extended.args)).toBeGreaterThan(Buffer.byteLength(extended.stdin))
  expect(size(extended.args)).toBeLessThanOrEqual(6144)
})

it('Windows 与 Mac 只将行情、组合和问题写入一次性标准输入，输出按完整 JSON 交给网关校验', () => {
  const input = composePrompt(
    {
      market: ['模拟行情', '行情样本甲'],
      portfolio: ['组合样本乙'],
      question: '如何理解日 K？\n第二行问题',
    },
    false,
  )
  const { args, stdin } = completionJob('weights.gguf', input)
  for (const value of ['行情样本甲', '组合样本乙', '第二行问题']) {
    expect(stdin).toContain(value)
    expect(args.join(' ')).not.toContain(value)
  }
  expect(stdin.split('\n')).toHaveLength(2)
  expect(args).toContain('-n')
  expect(args[args.indexOf('-n') + 1]).toBe('-2')
  const compact = completionJob('weights.gguf', input, true)
  expect(compact.stdin).toBe(stdin)
  expect(compact.args).toEqual(
    expect.arrayContaining([
      '--device',
      'none',
      '--gpu-layers',
      '0',
      '--cache-type-k',
      'q8_0',
      '6144',
    ]),
  )
  expect(completionJob('weights.gguf', input, false).args).not.toContain('--device')
  expect(args).toEqual(
    expect.arrayContaining(['--single-turn', '--offline', '--no-display-prompt', '--json-schema']),
  )
  expect(completionText('\r\n> {"回答":"模拟"} [end of text]\r\n')).toBe('{"回答":"模拟"}')
  expect(() => completionText('NOTICE {"回答":true}')).toThrow()
  expect(() => completionText('{"回答":"未完成')).toThrow()
  expect(() => completionText('{' + '1'.repeat(6000) + '}')).toThrow()
})
