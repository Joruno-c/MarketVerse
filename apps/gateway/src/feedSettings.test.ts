import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { editSettings, localSettings, validCredential, parseLocalEnv } from './feedSettings'
import { manageFeeds, parseFlags, runCheck } from './feedConsole'

let dir: string, path: string
const example = 'SENSITIVE-LOCAL-VALUE'
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'marketverse-配置 '))
  path = join(dir, '.env')
  for (const key of [
    'FINNHUB_API_KEY',
    'EODHD_API_TOKEN',
    'TUSHARE_TOKEN',
    'MARKETVERSE_HK_EODHD',
    'HK_LIVE_API_KEY',
    'MARKETVERSE_HK_LIVE',
    'MARKETVERSE_HK_OPEND',
  ])
    vi.stubEnv(key, undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(dir, { recursive: true, force: true })
})

function consoleInput(answers: string[]) {
  const lines: string[] = []
  const ask = vi.fn(async (prompt: string, hidden?: boolean) => {
    lines.push(prompt)
    if (!answers.length) throw new Error('提示与交互步骤不匹配')
    const answer = answers.shift()!
    if (answer === example) expect(hidden).toBe(true)
    return answer
  })
  const check = vi.fn(async () => 0 as const)
  return { io: { out: (s: string) => lines.push(s), ask }, lines, check }
}

test('OpenD 必须显式确认，关闭时可还原延迟源，不动令牌或其他配置', async () => {
  const before =
    '# 本机\r\nEODHD_API_TOKEN=' + example + '\r\nMARKETVERSE_HK_EODHD=true # 原来源\r\n'
  writeFileSync(path, before)
  const cancel = consoleInput(['o', '', '0'])
  await manageFeeds(dir, cancel.io, true, cancel.check)
  expect(readFileSync(path, 'utf8')).toBe(before)
  const on = consoleInput(['O', 'Y', '0'])
  await manageFeeds(dir, on.io, true, on.check)
  expect(localSettings(dir)).toMatchObject({ hkEod: false, hkLiveEnabled: true, hkOpenD: true })
  expect(await runCheck(dir, on.io.out, 'personal')).toBe(1)
  expect(on.lines.join(' ')).toContain('--only=hk-live')
  expect(on.check).not.toHaveBeenCalled()
  const off = consoleInput(['O', 'E', '0'])
  await manageFeeds(dir, off.io, true, off.check)
  expect(localSettings(dir)).toMatchObject({ hkEod: true, hkLiveEnabled: false, hkOpenD: false })
  expect(readFileSync(path, 'utf8')).toContain(before)
  expect([...on.lines, ...off.lines].join(' ')).not.toContain(example)
})

test('旧密钥、系统覆盖或后置开关重复时不能部分写入', () => {
  for (const line of [
    'HK_LIVE_API_KEY=' + example,
    'MARKETVERSE_HK_OPEND=false\nMARKETVERSE_HK_OPEND=true',
  ]) {
    writeFileSync(path, line)
    expect(() => localSettings(dir).selectHK('opend')).toThrow()
    expect(readFileSync(path, 'utf8')).toBe(line)
  }
  writeFileSync(path, '# 原配置')
  expect(() => localSettings(dir, { MARKETVERSE_HK_OPEND: 'false' }).selectHK('opend')).toThrow()
  expect(readFileSync(path, 'utf8')).toBe('# 原配置')
  expect(readdirSync(dir)).toEqual(['.env'])
})

test('离线配置检查不写文件，不要求用户输入，不暴露环境变量', async () => {
  vi.stubEnv('FINNHUB_API_KEY', example)
  const { io, lines, check } = consoleInput([])
  await manageFeeds(dir, io, false, check)
  expect(io.ask).not.toHaveBeenCalled()
  expect(check).not.toHaveBeenCalled()
  expect(existsSync(path)).toBe(false)
  expect(lines.join(' ')).toContain('系统环境变量优先')
  expect(lines.join(' ')).not.toContain(example)
})

test('配置首项紧接 UTF-8 BOM 也能识别，只将 EODHD 的 demo 视为公开样本', () => {
  const raw = '\uFEFFFINNHUB_API_KEY=demo\r\nTUSHARE_TOKEN=DEMO\r\nEODHD_API_TOKEN=demo\r\n'
  writeFileSync(path, raw)
  expect(parseLocalEnv(raw).FINNHUB_API_KEY).toBe('demo')
  const state = localSettings(dir)
  expect(state.report().filter((s) => s.includes('公开样本'))).toEqual([
    expect.stringContaining('EODHD'),
  ])
  expect(state.report().filter((s) => s.includes('占位值'))).toHaveLength(2)
  state.save('us', example)
  expect(parseLocalEnv(readFileSync(path, 'utf8')).FINNHUB_API_KEY).toBe(example)
})

test('只更新目标行，保留中文、引号、注释、空行、BOM 和换行格式', () => {
  const before =
    '\uFEFF# 配置\r\nexport FINNHUB_API_KEY = "old"  # 说明\r\n\r\nWORLD_QUOTES_FILE="C:\\Program Files\\行情#1.csv"'
  writeFileSync(path, before)
  localSettings(dir).save('us', example)
  expect(readFileSync(path, 'utf8')).toBe(before.replace('old', example))
  expect(localSettings(dir).keys.us).toBe(example)
  localSettings(dir).save('hkVendor', 'true')
  expect(readFileSync(path, 'utf8')).toBe(
    before.replace('old', example) + '\r\nMARKETVERSE_HK_EODHD=true\r\n',
  )
  expect(readdirSync(dir)).toEqual(['.env'])
})

test('未识别格式、重复字段、多行引号和超过文件限制时拒绝保存', () => {
  for (const body of [
    'A="value\nFINNHUB_API_KEY=\n"',
    'FINNHUB_API_KEY=\nFINNHUB_API_KEY=',
    'invalid',
    'finnhub_api_key=',
    '\0',
    '#'.repeat(65537),
  ]) {
    writeFileSync(path, body)
    expect(() => localSettings(dir).save('us', example)).toThrow()
    expect(readFileSync(path, 'utf8')).toBe(body)
  }
  writeFileSync(path, Buffer.from([255, 254, 65]))
  expect(() => localSettings(dir)).toThrow()
})

test('拒绝更改已有硬链接、目录或提示期间被别人改动的文件', () => {
  const state = localSettings(dir)
  writeFileSync(path, '# 新内容')
  expect(() => state.save('us', example)).toThrow()
  expect(readFileSync(path, 'utf8')).toBe('# 新内容')
  expect(readdirSync(dir)).toEqual(['.env'])
  linkSync(path, join(dir, 'ref'))
  expect(() => localSettings(dir)).toThrow()
  rmSync(path)
  mkdirSync(path)
  expect(() => localSettings(dir)).toThrow()
})

test('只允许单行令牌字符，不把无效输入放进错误或修改相邻开关', () => {
  for (const value of [
    '',
    '123',
    'demo',
    'undefined',
    'a'.repeat(257),
    example + '\nA=true',
    example + ' #comment',
    example + '\\',
    example + '@',
  ]) {
    expect(validCredential(value)).toBe(false)
    expect(() => editSettings('', 'eod', value)).toThrow('配置格式不支持')
  }
  expect(() => editSettings('', 'hkVendor', example)).toThrow()
  expect(editSettings('EODHD_API_TOKEN=   # 保留', 'eod', example)).toContain('# 保留')
})

test('先取消一次，再确认保存并切换备选来源，所有对话均不显示密钥', async () => {
  const { io, lines, check } = consoleInput([
    '2',
    example,
    'n',
    '4',
    '2',
    example,
    'Y',
    '4',
    'y',
    '0',
  ])
  await manageFeeds(dir, io, true, check)
  expect(check).not.toHaveBeenCalled()
  expect(lines.join(' ')).not.toContain(example)
  expect(lines.join(' ')).toContain('请先设置')
  expect(localSettings(dir).keys).toEqual({ us: '', hk: '', eod: example })
  expect(localSettings(dir).hkEod).toBe(true)
})

test('空值、系统级覆盖和拒绝替换保留现有配置', async () => {
  localSettings(dir).save('hk', example)
  const before = readFileSync(path)
  vi.stubEnv('FINNHUB_API_KEY', '')
  vi.stubEnv('MARKETVERSE_HK_EODHD', 'false')
  const { io, lines, check } = consoleInput(['1', '4', '3', '', '3', 'synthetic', 'N', '0'])
  await manageFeeds(dir, io, true, check)
  expect(lines.join(' ')).not.toContain(example)
  expect(readFileSync(path)).toEqual(before)
  expect(() => localSettings(dir).save('us', example)).toThrow()
})

test('选择检查需要明确确认，菜单不触发其他供应商', async () => {
  const { io, check } = consoleInput(['5', 'n', '7', '', '9', 'Y', 'p', 'y', '0'])
  await manageFeeds(dir, io, true, check)
  expect(check).toHaveBeenCalledTimes(2)
  expect(check).toHaveBeenCalledWith(dir, io.out, 'eodhd-hk')
  expect(check).toHaveBeenCalledWith(dir, io.out, 'public')
  expect(existsSync(path)).toBe(false)
})

test('参数白名单区分单项、全部、公开与离线模式，拒绝附带令牌或多重参数', () => {
  expect(parseFlags([])).toEqual({ mode: 'public' })
  expect(parseFlags(['--personal'])).toEqual({ mode: 'personal' })
  expect(parseFlags(['--setup'])).toEqual({ mode: 'setup' })
  expect(parseFlags(['--status'])).toEqual({ mode: 'status' })
  expect(parseFlags(['--only=eodhd-cn'])).toEqual({ mode: 'single', only: 'eodhd-cn' })
  for (const flags of [
    ['--only='],
    ['--only=' + example],
    ['--personal', '--status'],
    ['--only=tushare', '--personal'],
    [example],
  ])
    expect(parseFlags(flags)).toBeUndefined()
})
test('港股试点单项需显式选择，不回显密钥，不自动切换延迟来源', async () => {
  expect(parseFlags(['--only=hk-live'])).toEqual({ mode: 'single', only: 'hk-live' })
  expect(parseFlags(['--only=hk-live', '--personal'])).toBeUndefined()
  writeFileSync(path, 'MARKETVERSE_HK_LIVE=true\nHK_LIVE_API_KEY=' + example)
  const state = localSettings(dir)
  expect(state.hkLiveEnabled).toBe(true)
  expect(state.hkLiveKey).toBe(example)
  const { io, lines, check } = consoleInput(['4', 'l', 'y', '0'])
  await manageFeeds(dir, io, true, check)
  expect(check).toHaveBeenCalledExactlyOnceWith(dir, io.out, 'hk-live')
  expect(lines.join(' ')).not.toContain(example)
  expect(lines.join(' ')).toContain('未核实')
  expect(readFileSync(path, 'utf8')).toBe('MARKETVERSE_HK_LIVE=true\nHK_LIVE_API_KEY=' + example)
})
