import { randomUUID } from 'node:crypto'
import {
  closeSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'

export const accounts = {
  us: { name: 'Finnhub 美股推送', field: 'FINNHUB_API_KEY' },
  eod: { name: 'EODHD 美股和 A 股', field: 'EODHD_API_TOKEN' },
  hk: { name: 'Tushare 港股日线', field: 'TUSHARE_TOKEN' },
} as const
export type Account = keyof typeof accounts
export const accountIds = Object.keys(accounts) as Account[]
const hkSwitch = 'MARKETVERSE_HK_EODHD'
type Setting = Account | 'hkVendor'
const maxBytes = 64 * 1024

export function parseLocalEnv(text: string) {
  return parseEnv(text.replace(/^\uFEFF/, ''))
}

function readLocal(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return undefined
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxBytes)
    throw new Error('请在本机使用普通的 .env 文件。')
  const fd = openSync(path, 'r')
  try {
    const handle = fstatSync(fd)
    if (!handle.isFile() || handle.ino !== stat.ino || handle.dev !== stat.dev)
      throw new Error('配置已变化，请重试。')
    const bytes = readFileSync(fd)
    const body = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    if (bytes.length > maxBytes || body.includes('\0')) throw new Error('配置文件无效。')
    return body
  } finally {
    closeSync(fd)
  }
}

export function validCredential(value: string) {
  return /^[A-Za-z0-9._-]{8,256}$/.test(value) && !/^(?:demo|undefined|null)$/i.test(value)
}

export function editSettings(original: string, id: Setting, value: string) {
  if (id === 'hkVendor' ? !['true', 'false'].includes(value) : !validCredential(value))
    throw new Error('配置格式不支持。')
  const field = id === 'hkVendor' ? hkSwitch : accounts[id].field
  const bom = original.startsWith('\uFEFF') ? '\uFEFF' : ''
  const body = original.slice(bom.length)
  const eol = body.includes('\r\n') ? '\r\n' : '\n'
  // The wizard edits only a simple single-line file. Never interpret a line of
  // a quoted multi-line value as a setting or erase an adjacent comment.
  const lines = body.split(/(\r?\n)/)
  let found = false
  const updated = lines
    .map((line) => {
      if (/^(?:[ \t]*(?:#.*)?|\r?\n)$/.test(line)) return line
      const entry =
        /^([ \t]*(?:export[ \t]+)?([a-zA-Z_][\w]*)[ \t]*=[ \t]*)("[^\r\n"]*"|'[^\r\n']*'|[^#\r\n"'\x60]*?)([ \t]*(?:#.*)?)$/.exec(
          line,
        )
      if (!entry) throw new Error('请手动编辑复杂格式的 .env。')
      if (entry[2].toUpperCase() !== field) return line
      if (found || entry[2] !== field) throw new Error('配置名称重复或大小写冲突。')
      found = true
      const quote = /^["']/.test(entry[3]) ? entry[3][0] : ''
      return entry[1] + quote + value + quote + entry[4]
    })
    .join('')
  const result = found
    ? updated
    : updated + (body && !body.endsWith('\n') ? eol : '') + field + '=' + value + eol
  const parsed = parseEnv(result)
  const expected = { ...parseEnv(body), [field]: value }
  if (
    Buffer.byteLength(bom + result) > maxBytes ||
    Object.keys(parsed).length !== Object.keys(expected).length ||
    Object.entries(expected).some(([name, v]) => parsed[name] !== v)
  )
    throw new Error('无法保留其他配置。')
  return bom + result
}

export function localSettings(dir: string, env: NodeJS.ProcessEnv = process.env) {
  const path = join(dir, '.env')
  const original = readLocal(path)
  const file = parseLocalEnv(original ?? '')
  const fromEnv = (id: Setting) =>
    env[id === 'hkVendor' ? hkSwitch : accounts[id].field] !== undefined
  const read = (id: Account) => {
    const key = accounts[id].field
    return (env[key] ?? file[key] ?? '').trim()
  }
  const keys = { us: read('us'), hk: read('hk'), eod: read('eod') }
  const hkEod = (env[hkSwitch] ?? file[hkSwitch] ?? '').trim() === 'true'
  return {
    keys,
    hkEod,
    hkLiveEnabled: (env.MARKETVERSE_HK_LIVE ?? file.MARKETVERSE_HK_LIVE ?? '').trim() === 'true',
    hkLiveKey: (env.HK_LIVE_API_KEY ?? file.HK_LIVE_API_KEY ?? '').trim(),
    fromEnv,
    report: () =>
      accountIds.map((id) => {
        const key = keys[id]
        const source = fromEnv(id) ? '系统环境变量优先 · ' : ''
        const state = !key
          ? '未配置'
          : key.toLowerCase() === 'demo'
            ? id === 'eod'
              ? '仅美股公开样本'
              : '占位值不可用于个人行情'
            : '本机已配置，权限待实测'
        return accounts[id].name + '  ' + source + state
      }),
    save(id: Setting, value: string) {
      if (fromEnv(id)) throw new Error('系统变量优先，未修改本机文件。')
      const next = editSettings(original ?? '', id, value)
      const tmp = join(dir, '.env.' + randomUUID())
      const fd = openSync(tmp, 'wx', 0o600)
      try {
        try {
          writeFileSync(fd, next, 'utf8')
          fsyncSync(fd)
        } finally {
          closeSync(fd)
        }
        if (readLocal(path) !== original || readLocal(tmp) !== next)
          throw new Error('文件已变化，请重新检查。')
        renameSync(tmp, path)
      } finally {
        if (lstatSync(tmp, { throwIfNoEntry: false })) unlinkSync(tmp)
      }
    },
  }
}
