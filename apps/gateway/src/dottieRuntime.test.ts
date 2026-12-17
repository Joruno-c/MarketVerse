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
import { LocalRuntime } from './dottieRuntime'

const home = vi.hoisted(() => vi.fn<() => string>())
const spawn = vi.hoisted(() =>
  vi.fn(() => {
    throw Error('unexpected launch')
  }),
)
vi.mock('node:child_process', () => ({ spawn }))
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
      if (path.endsWith('.gguf') && stat.size === 1) stat.size = 5027783488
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
  const build = join(parent, 'dottie', 'b13410')
  mkdirSync(build, { recursive: true })
  const engine = join(build, process.platform === 'win32' ? 'llama-server.exe' : 'llama-server')
  const model = join(parent, 'dottie', 'Qwen3-8B-Q4_K_M.gguf')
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
