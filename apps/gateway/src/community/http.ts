import type { IncomingMessage, ServerResponse } from 'node:http'
import { parseCityPost, removalKey, type CityPost } from '@marketverse/shared'
import { pageSize } from './store'

type Destination = { origin: string | null; namespace: string }
export type Selection = {
  targets: (localPort?: number) => {
    local: Destination
    official: Destination
    custom?: Destination
    invalidCustom: boolean
  }
  relay: (origin: string, action: Action, cancelled: () => boolean) => Promise<unknown>
}
export type Action =
  | { kind: 'list'; limit: number; before?: string }
  | { kind: 'detail'; id: string }
  | { kind: 'publish'; post: CityPost }
  | { kind: 'withdraw'; id: string; token: string }

export const root = '/api/community/cities'
const page = /^\/api\/community\/cities(?:\?limit=([1-9]|1\d|2[0-4])(?:&before=([0-9a-f]{32}))?)?$/
const single = /^\/api\/community\/cities\/([0-9a-f]{32})$/
export const json = /^application\/json(?:\s*;\s*charset=utf-8)?$/i
const maxBody = 1024
const invalid = '仅接受符合格式的匿名城市快照。'

export class Failure extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly retry?: number,
  ) {
    super(message)
  }
}

// Aggregate budgets, deliberately independent of IP addresses and identity.
// Exhausting the publication budget must never prevent a withdrawal.
function quota(limit: number) {
  const attempts: number[] = []
  return () => {
    const now = performance.now()
    while (attempts.length && now - attempts[0] >= 60000) attempts.shift()
    if (attempts.length >= limit)
      throw new Failure(
        429,
        '社区操作过于频繁，请稍后重试。',
        Math.max(1, Math.ceil((attempts[0] + 60000 - now) / 1000)),
      )
    attempts.push(now)
  }
}

function checkAccess(req: IncomingMessage) {
  const host = '127.0.0.1:' + req.socket.localPort
  const h = req.headers
  if (
    req.socket.remoteAddress !== '127.0.0.1' ||
    h.host !== host ||
    h['x-marketverse'] !== '1' ||
    (h.origin !== undefined && h.origin !== 'http://' + host) ||
    (h['sec-fetch-site'] !== undefined && h['sec-fetch-site'] !== 'same-origin') ||
    [
      'host',
      'origin',
      'x-marketverse',
      'x-marketverse-community',
      'sec-fetch-site',
      'authorization',
      'content-type',
    ].some((key) => (req.headersDistinct[key]?.length ?? 0) > 1) ||
    (req.method !== 'DELETE' && h.authorization !== undefined)
  )
    throw new Failure(403, '请从受信的应用访问社区。')
  if (h['content-encoding'] !== undefined) throw new Failure(415, invalid)
  if (
    req.method !== 'POST' &&
    (h['transfer-encoding'] !== undefined ||
      (h['content-length'] !== undefined && h['content-length'] !== '0'))
  )
    throw new Failure(400, '此操作不接收请求正文。')
}

// A length header is optional. Enforce the same byte budget for streamed
// requests, with a deadline independent of the server's keep-alive timeout.
function body(req: IncomingMessage): Promise<Buffer> {
  if (!json.test(req.headers['content-type'] ?? '')) throw new Failure(415, invalid)
  const oversized = new Failure(413, '城市快照超过大小上限。')
  if (Number(req.headers['content-length']) > maxBody) throw oversized
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    const timer = setTimeout(() => finish(new Failure(408, '读取快照超时。')), 8000)
    timer.unref()
    function finish(error?: Failure) {
      clearTimeout(timer)
      req.off('data', read)
      req.off('end', end)
      req.off('error', abort)
      req.off('aborted', abort)
      if (error) reject(error)
      else resolve(Buffer.concat(chunks, size))
    }
    function abort() {
      finish(new Failure(400, invalid))
    }
    function end() {
      finish()
    }
    function read(chunk: Buffer) {
      size += chunk.length
      if (size > maxBody) finish(oversized)
      else chunks.push(chunk)
    }
    req.once('error', abort)
    req.once('aborted', abort)
    req.once('end', end)
    req.on('data', read)
  })
}

function decode(bytes: Buffer): CityPost {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    const post = parseCityPost(JSON.parse(text))
    // All five allowed fields are numeric, boolean or numeric arrays. Any
    // extra separator is a duplicate or nested field hidden by JSON.parse.
    if (post && text.split(':').length === Object.keys(post).length + 1) return post
  } catch {
    // Never copy client input, parser text, or file paths into a reply.
  }
  throw new Failure(400, invalid)
}

// The standalone and embedded services, including the optional relay, share
// the entire inbound validator. Only rebuilt, typed actions reach storage or
// the remote transport. Neither receives the original headers, path or body.
export function communityHandler(
  dispatch: (action: Action, cancelled: () => boolean) => Promise<unknown>,
  select?: Selection,
  perMinute = 30,
  pausePublishing = false,
) {
  const publishing = quota(perMinute),
    withdrawals = quota(120)
  let reading = 0
  return async function handle(req: IncomingMessage, res: ServerResponse) {
    function send(status: number, value: unknown) {
      if (res.destroyed || res.writableEnded) return
      if (!req.complete) res.setHeader('Connection', 'close')
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      })
      res.end(JSON.stringify(value))
    }
    try {
      checkAccess(req)
      const url = req.url ?? ''
      let run = dispatch
      if (select) {
        const targets = select.targets(req.socket.localPort)
        if (req.method === 'GET' && url === '/api/community/targets') return send(200, targets)
        const { local, official, custom, invalidCustom } = targets
        const namespace = req.headers['x-marketverse-community']
        const target = [local, official, custom].find((t) => t && t.namespace === namespace)
        // Keep the original single-target configuration endpoint for older clients.
        const config = req.method === 'GET' && url === '/api/community/config'
        if (invalidCustom && (config || !target))
          throw new Failure(503, '社区地址配置无效，请检查本机设置。')
        if (config) return send(200, custom ?? local)
        if (!target) throw new Failure(409, '社区配置已变化，请重新打开社区。')
        // Bind the destination before awaiting a request body. Another tab
        // selecting a different gallery cannot affect this operation.
        const { origin } = target
        if (origin) run = (action, cancelled) => select.relay(origin, action, cancelled)
      }
      const execute = async (action: Action) => {
        const result = await run(action, () => req.aborted || res.destroyed)
        if (result !== undefined) send(action.kind === 'publish' ? 201 : 200, result)
      }
      const listing = page.exec(url)
      const id = single.exec(url)?.[1]
      if (req.method === 'GET' && listing) {
        return await execute({
          kind: 'list',
          limit: Number(listing[1] ?? pageSize),
          before: listing[2],
        })
      }
      if (req.method === 'GET' && id) {
        return await execute({ kind: 'detail', id })
      }
      if (req.method === 'POST' && url === root) {
        if (pausePublishing) throw new Failure(503, '社区已暂停新发布。')
        if (reading >= 8) throw new Failure(429, '正在接收其他快照，请稍后再试。', 2)
        publishing()
        reading++
        try {
          const post = decode(await body(req))
          return await execute({ kind: 'publish', post })
        } finally {
          reading--
        }
      }
      if (req.method === 'DELETE' && id) {
        withdrawals()
        const authorization = req.headers.authorization
        if (!authorization?.startsWith('Bearer ') || !removalKey.test(authorization.slice(7)))
          throw new Failure(403, '请提供该城市的撤回密钥。')
        return await execute({ kind: 'withdraw', id, token: authorization.slice(7) })
      }
      if (!id && !listing) throw new Failure(404, '未找到社区接口。')
      res.setHeader('Allow', id ? 'GET, DELETE' : url === root ? 'GET, POST' : 'GET')
      throw new Failure(405, '此接口不支持该操作。')
    } catch (error) {
      if (error instanceof Failure) {
        if (error.retry) res.setHeader('Retry-After', String(error.retry))
        return send(error.status, { error: error.message })
      }
      send(503, { error: '社区存储暂不可用，请稍后再试。' })
    }
  }
}
