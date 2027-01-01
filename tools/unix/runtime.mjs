import { Buffer } from 'node:buffer'
import { setTimeout as sleep } from 'node:timers/promises'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { sha, tarMembers } from './archives.mjs'

// Archive pins from https://nodejs.org/dist/v24.24.0/SHASUMS256.txt.
// Also pin the exact executable and license inside the verified archives.
const version = 'v24.24.0'
const licenseHash = '0d3371e921ea91519c5fb046f169eb2fb3ac3a9cee53d06a7e87604425dc491b'
const pins = {
  'linux-x64': [
    'dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937',
    '33a44002e9325102d5c6b62ded489d780fa5de598991538bc3c83187718ce48f',
  ],
  'macos-arm64': [
    'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14',
    '83f766c7d54f39f0f8f99bf6ae4364c1db505399c2fb270155d3d975d2789c37',
  ],
  'macos-x64': [
    '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272',
    '2e7ddcf69ddc3c213d7bf1e9d01cfa979e8b2d55473968f74c3f2f8d7de987b1',
  ],
}
export const targets = Object.keys(pins)
const nameOf = (target) => 'node-' + version + '-' + target.replace('macos-', 'darwin-')
const limit = 64 << 20

export function verifiedRuntime(bytes, target) {
  if (!targets.includes(target) || sha(bytes) !== pins[target][0])
    throw new Error('Node.js 归档 SHA-256 不匹配。')
  const root = nameOf(target)
  const result = {}
  for (const { name, type, extended, data } of tarMembers(bytes)) {
    if (name !== root + '/bin/node' && name !== root + '/LICENSE') continue
    const key = name.endsWith('LICENSE') ? 'license' : 'node'
    if (
      result[key] ||
      type !== 48 ||
      extended ||
      sha(data) !== (key === 'license' ? licenseHash : pins[target][1])
    )
      throw new Error('Node.js 运行时或许可文件不匹配。')
    result[key] = Buffer.from(data)
  }
  if (!result.node || !result.license) throw new Error('Node.js 运行时不完整。')
  return result
}

export function ensureDirectory(path) {
  if (!existsSync(path)) mkdirSync(path)
  if (!lstatSync(path).isDirectory() || realpathSync(path) !== path)
    throw new Error('拒绝使用链接目录：' + path)
}

const archives = new Set([
  'node-' + version + '-win-x64.zip',
  ...targets.map((target) => nameOf(target) + '.tar.gz'),
])
const temporary = new Set([
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
  'ECONNRESET',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'EPIPE',
])
const statuses = new Set([408, 429, 500, 502, 503, 504])
function retryDelay(header, backoff) {
  if (header === null) return backoff
  const seconds = /^\d+$/.test(header)
  const parsed = seconds ? undefined : new Date(header)
  if (parsed && (parsed.toUTCString() !== header || !Number.isFinite(parsed.getTime()))) return
  const ms = seconds ? Number(header) * 1000 : parsed.getTime() - Date.now()
  // Do not shorten a requested wait or leave CI sleeping indefinitely.
  if (!Number.isFinite(ms) || ms > 15000) return
  return Math.max(ms, backoff)
}
async function readArchive(response) {
  if (!response.body || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel()
    throw Error('Node.js 官方归档没有内容或超过大小限制。')
  }
  const parts = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > limit) throw Error('Node.js 下载超过大小限制。')
    parts.push(chunk)
  }
  return Buffer.concat(parts, size)
}

// Three attempts at the same pinned URL share one deadline. Read failures
// restart at byte zero. Verification and exclusive cache writes stay outside
// the loop, so no retry ever accepts or persists a partial archive.
export async function downloadRuntime(name, wait = sleep) {
  if (!archives.has(name)) throw Error('不支持的 Node.js 归档。')
  const signal = globalThis.AbortSignal.timeout(name.endsWith('.zip') ? 120000 : 180000)
  const url = 'https://nodejs.org/dist/' + version + '/' + name
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted()
    let delay = 600 * (attempt + 1)
    try {
      const response = await globalThis.fetch(url, { redirect: 'error', signal })
      if (response.status === 200) return await readArchive(response)
      await response.body?.cancel()
      const ms = retryDelay(response.headers.get('retry-after'), delay)
      if (attempt >= 2 || !statuses.has(response.status) || ms === undefined)
        throw Error('无法下载 Node.js 官方归档（HTTP ' + response.status + '）。')
      delay = ms
    } catch (error) {
      if (attempt >= 2 || !temporary.has(error?.cause?.code ?? error?.code)) throw error
    }
    signal.throwIfAborted()
    await wait(delay, undefined, { signal })
  }
}

export async function runtime(artifacts, target, offline) {
  if (!targets.includes(target)) throw new Error('不支持的 Node.js 运行时目标。')
  const cache = join(artifacts, 'node')
  if (offline && !existsSync(cache)) throw new Error('请保留已校验的运行时缓存。')
  ensureDirectory(cache)
  const name = nameOf(target) + '.tar.gz'
  const path = join(cache, name)
  if (existsSync(path)) {
    const file = lstatSync(path)
    if (!file.isFile() || file.nlink !== 1 || file.size > limit || realpathSync(path) !== path)
      throw new Error('Node.js 缓存类型或长度错误。')
    return verifiedRuntime(readFileSync(path), target)
  }
  if (offline) throw new Error('离线复核缺少已校验的官方归档：' + name)
  const bytes = await downloadRuntime(name)
  const result = verifiedRuntime(bytes, target)
  writeFileSync(path, bytes, { flag: 'wx' })
  return result
}
