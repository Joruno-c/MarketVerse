import { createHash } from 'node:crypto'
import { request as http, type ClientRequest, type IncomingMessage } from 'node:http'
import { request as https } from 'node:https'
import { isIP } from 'node:net'
import { parsePublicCity, postId, removalKey } from '@marketverse/shared'
import { createCommunity } from './index'
import { Failure, json, root, type Action, type Selection } from './http'

const responseLimit = 16 * 1024
const officialOrigin = 'https://marketverse-cities.perfectcube2.chatgpt.site'

// Reject paths before URL normalization can erase them. Nothing in a client
// request gets to choose a server, port, scheme or arbitrary subpath.
function configuredOrigin(raw: string): string | null | undefined {
  const value = raw.trim()
  if (!value) return null
  const loop = /^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})\/?$/.exec(value)
  if (loop && Number(loop[1]) <= 65535) return new URL(value).origin
  const match = /^https:\/\/([a-z0-9.-]{1,253})(?::([1-9]\d{0,4}))?\/?$/i.exec(value)
  if (!match || Number(match[2]) > 65535) return
  const labels = match[1].toLowerCase().split('.')
  if (
    labels.length < 2 ||
    labels.at(-1) === 'localhost' ||
    labels.some((label) => !/^(?!-)[a-z0-9-]{1,63}(?<!-)$/.test(label))
  )
    return
  try {
    const url = new URL(value)
    if (url.hostname === labels.join('.') && !isIP(url.hostname)) return url.origin
  } catch {
    // Invalid configuration disables this API, never the rest of the app.
  }
}

function fail() {
  return new Failure(502, '无法连接或核验指定的社区，请先检查城市列表再重试。')
}

function failureForStatus(action: Action, code?: number) {
  if (code === 429) return new Failure(429, '该社区操作过于频繁，请稍后重试。', 60)
  if (code === 403 && action.kind === 'withdraw')
    return new Failure(403, '撤回密钥不匹配或城市已撤回。')
  if (code === 404 && action.kind === 'detail')
    return new Failure(404, '未找到该城市，可能已撤回。')
  if (code === 404 && action.kind === 'list' && action.before)
    return new Failure(404, '分页位置已失效，请刷新城市列表。')
  if (code === 507 && action.kind === 'publish') return new Failure(507, '社区已满，暂时无法发布。')
  if (code === 503) return new Failure(503, '该社区暂时无法受理，请稍后再试。')
  return fail()
}

// Only reconstruct known response shapes. Match the requested ID or the
// submitted post before returning the result to the local client.
function validate(action: Action, raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw fail()
  const value = raw as Record<string, unknown>
  const count = Object.keys(value).length
  if (action.kind === 'list') {
    const { cities, more } = value
    if (
      count !== 2 ||
      !Array.isArray(cities) ||
      cities.length > action.limit ||
      typeof more !== 'boolean' ||
      (more && cities.length !== action.limit)
    )
      throw fail()
    const ids = new Set<string>()
    const verified = cities.map((item) => {
      const city = parsePublicCity(item)
      if (!city || ids.has(city.id) || city.id === action.before) throw fail()
      ids.add(city.id)
      return city
    })
    return { cities: verified, more }
  }
  if (action.kind === 'withdraw') {
    if (count !== 1 || value.removed !== true) throw fail()
    return { removed: true }
  }
  const city = parsePublicCity(value.city)
  if (!city) throw fail()
  if (action.kind === 'detail') {
    if (count !== 1 || city.id !== action.id) throw fail()
    return { city }
  }
  const token = value.token
  if (
    count !== 2 ||
    typeof token !== 'string' ||
    !removalKey.test(token) ||
    JSON.stringify(city.post) !== JSON.stringify(action.post)
  )
    throw fail()
  return { city, token }
}

async function receive(action: Action, response: IncomingMessage) {
  if (response.statusCode !== (action.kind === 'publish' ? 201 : 200))
    throw failureForStatus(action, response.statusCode)
  const h = response.headers
  if (
    !json.test(h['content-type'] ?? '') ||
    response.headersDistinct['content-type']?.length !== 1 ||
    h['content-encoding'] !== undefined ||
    Number(h['content-length']) > responseLimit
  )
    throw fail()
  const parts: Buffer[] = []
  let total = 0
  for await (const chunk of response) {
    total += chunk.length
    if (total > responseLimit) throw fail()
    parts.push(chunk)
  }
  if (!response.complete) throw fail()
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts, total))
  const result = validate(action, JSON.parse(text))
  // These messages have no colon-bearing string values. Also reject hidden
  // duplicate members, including those expressed with JSON escapes.
  if (text.split(':').length !== JSON.stringify(result).split(':').length) throw fail()
  return result
}

function outbound(action: Action) {
  let path = root,
    method = 'GET'
  const headers: Record<string, string> = {
    'X-MarketVerse': '1',
    Accept: 'application/json',
    'Accept-Encoding': 'identity',
  }
  let body: string | undefined
  if (action.kind === 'list') {
    path += '?limit=' + action.limit
    if (action.before) path += '&before=' + action.before
  } else if (action.kind === 'publish') {
    method = 'POST'
    body = JSON.stringify(action.post)
    headers['Content-Type'] = 'application/json'
    headers['Content-Length'] = String(Buffer.byteLength(body))
  } else {
    if (!postId.test(action.id)) throw fail()
    path += '/' + action.id
    if (action.kind === 'withdraw') {
      method = 'DELETE'
      headers.Authorization = 'Bearer ' + action.token
    }
  }
  return { path, method, headers, body }
}

function destination(origin: string | null) {
  const namespace = createHash('sha256')
    .update(origin ?? 'local')
    .digest('hex')
    .slice(0, 32)
  return { origin, namespace }
}

export function createCommunityGateway(options: { directory?: string; upstream?: string } = {}) {
  const local = destination(null)
  const official = destination(officialOrigin)
  const configured = configuredOrigin(options.upstream ?? '')
  const custom = configured ? destination(configured) : undefined
  const localPort = configured?.startsWith('http:')
    ? Number(new URL(configured).port || 80)
    : undefined
  const targets: Selection['targets'] = (port) => {
    const invalidCustom =
      configured === undefined || (localPort !== undefined && localPort === port)
    return { local, official, custom: invalidCustom ? undefined : custom, invalidCustom }
  }
  const active = new Set<ClientRequest>()
  let closed = false
  async function relay(origin: string, action: Action, cancelled: () => boolean) {
    if (closed) throw fail()
    if (cancelled()) return
    if (active.size >= 12) throw new Failure(429, '社区请求较多，请稍后重试。', 2)
    const { path, method, headers, body } = outbound(action)
    const loopback = origin.startsWith('http:')
    const send = loopback ? http : https
    if (loopback) headers.Host = '127.0.0.1:' + localPort
    // Native HTTP requests have no redirect or cookie handling. Never forward
    // the user's headers, original JSON, source address, or a browser URL.
    const req = send(origin + path, {
      method,
      headers,
      agent: false,
      maxHeaderSize: 8192,
      rejectUnauthorized: true,
    })
    active.add(req)
    const timer = setTimeout(() => req.destroy(fail()), 8000)
    timer.unref()
    let response: IncomingMessage | undefined
    try {
      response = await new Promise<IncomingMessage>((resolve, reject) => {
        req.on('error', reject)
        req.once('response', resolve)
        req.end(body)
      })
      return await receive(action, response)
    } catch (error) {
      throw error instanceof Failure ? error : fail()
    } finally {
      clearTimeout(timer)
      response?.destroy()
      req.destroy()
      active.delete(req)
    }
  }
  const community = createCommunity({ directory: options.directory }, { targets, relay })
  function close() {
    closed = true
    community.close()
    for (const req of active) req.destroy(fail())
  }
  return { handle: community.handle, close }
}
