// A separate public Worker. No ledger, market credentials, local files, or desktop routes.
import {
  parseCityPost,
  parsePublicCity,
  postId,
  removalKey,
  type CityPost,
} from '@marketverse/shared'

export type Statement = {
  bind(...args: (string | number)[]): Statement
  all<T>(): Promise<{ results: T[] }>
  first<T>(): Promise<T | null>
}
export type ExhibitDatabase = { prepare(sql: string): Statement }
type RecordRow = { id: string; published: number; design: string }
const root = '/api/community/cities'
const page = /^\/api\/community\/cities(?:\?limit=([1-9]|1\d|2[0-4])(?:&before=([0-9a-f]{32}))?)?$/
const detail = /^\/api\/community\/cities\/([0-9a-f]{32})$/
const errors: Record<number, string> = {
  400: '只接受匿名外观文件，请检查格式。',
  403: '访问被拒绝，请检查来源或撤回码。',
  404: '作品不存在或已撤回。',
  405: '不支持此操作。',
  413: '外观文件超过大小上限。',
  415: '请使用 JSON 格式。',
  429: '当前发布较多，请稍后再试。',
  503: '展馆正在维护，请稍后再试。',
  507: '展馆已满，仍可浏览和撤回。',
}
export const publicHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Cache-Control': 'private, no-store, no-transform',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}
function reply(status: number, data: object = { error: errors[status] }) {
  return Response.json(data, {
    status,
    headers: { ...publicHeaders, ...(status === 429 ? { 'Retry-After': '60' } : {}) },
  })
}
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('')
const random = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)))
async function digest(id: string, code: string) {
  const bytes = new TextEncoder().encode(id + ':' + code)
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}
function city(row: RecordRow) {
  const value = parsePublicCity({
    id: row.id,
    date: new Date(row.published * 60000).toISOString().slice(0, 10),
    post: JSON.parse(row.design),
  })
  if (!value) throw Error('无效作品')
  return value
}
async function body(req: Request) {
  if (!req.body) return
  const reader = req.body.getReader()
  const bytes = new Uint8Array(1024)
  let used = 0
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      if (used + part.value.length > bytes.length) {
        void reader.cancel().catch(() => {})
        return 'large'
      }
      bytes.set(part.value, used)
      used += part.value.length
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used))
    // No valid string values or nested objects. Reject duplicate keys before normalization.
    if (text.split(':').length !== 6) return
    return parseCityPost(JSON.parse(text))
  } catch {
    return
  }
}
async function publish(db: ExhibitDatabase, post: CityPost) {
  const id = random(16)
  const code = random(32)
  const minute = Math.floor(Date.now() / 60000)
  const design = JSON.stringify(post)
  // The two quotas and insertion run in one SQL statement. Withdrawal is independent.
  const created = await db
    .prepare(
      'INSERT INTO gallery (id,published,design,removal) SELECT ?,?,?,? ' +
        'WHERE (SELECT COUNT(*) FROM gallery WHERE published>=?) < 24 ' +
        'AND NOT EXISTS (SELECT 1 FROM gallery LIMIT 1 OFFSET 4095) RETURNING id',
    )
    .bind(id, minute, design, await digest(id, code), minute)
    .first<{ id: string }>()
  if (!created) {
    const full = await db.prepare('SELECT 1 AS full FROM gallery LIMIT 1 OFFSET 4095').first()
    return reply(full ? 507 : 429)
  }
  return reply(201, { city: city({ id, published: minute, design }), token: code })
}
async function list(db: ExhibitDatabase, limit: number, cursor?: string) {
  let until = Number.MAX_SAFE_INTEGER
  if (cursor) {
    const row = await db
      .prepare('SELECT seq FROM gallery WHERE id=?')
      .bind(cursor)
      .first<{ seq: number }>()
    if (!row) return reply(404)
    until = row.seq
  }
  const rows = await db
    .prepare('SELECT id,published,design FROM gallery WHERE seq < ? ORDER BY seq DESC LIMIT ?')
    .bind(until, limit + 1)
    .all<RecordRow>()
  return reply(200, {
    cities: rows.results.slice(0, limit).map(city),
    more: rows.results.length > limit,
  })
}

// The hosting proxy may pass a body stream of length zero for a DELETE.
// Require it to actually be empty, including when Content-Length is absent.
async function empty(req: Request) {
  if (Number(req.headers.get('content-length')) !== 0) return false
  if (!req.body) return true
  const reader = req.body.getReader()
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) return true
    if (chunk.value.byteLength) {
      void reader.cancel().catch(() => {})
      return false
    }
  }
}
const desktopOrigin = 'http://127.0.0.1:5173'
const desktopId = 'eb4a65422fba2a21c1ef791e806fcdfb'
const cors = {
  'Access-Control-Allow-Origin': desktopOrigin,
  'Access-Control-Allow-Methods': 'GET, POST, DELETE',
  'Access-Control-Allow-Headers':
    'X-MarketVerse, X-MarketVerse-Community, Content-Type, Authorization',
  Vary: 'Origin',
}
export async function exhibit(req: Request, db: ExhibitDatabase) {
  const desktop = req.headers.get('origin') === desktopOrigin
  if (!desktop) return route(req, db, false)
  if (req.method === 'OPTIONS') {
    const method = req.headers.get('access-control-request-method') ?? ''
    const url = new URL(req.url)
    const path = url.pathname + url.search
    if (!(
      (method === 'GET' && (page.test(path) || detail.test(path))) ||
      (method === 'POST' && path === root) ||
      (method === 'DELETE' && detail.test(path))
    ))
      return reply(403)
    return new Response(null, { status: 204, headers: { ...publicHeaders, ...cors } })
  }
  const response = await route(req, db, true)
  for (const [key, value] of Object.entries(cors)) response.headers.set(key, value)
  return response
}

async function route(req: Request, db: ExhibitDatabase, desktop: boolean) {
  try {
    const url = new URL(req.url)
    const path = url.pathname + url.search
    const h = req.headers
    const origin = h.get('origin')
    const site = h.get('sec-fetch-site')
    if (
      h.get('x-marketverse') !== '1' ||
      (desktop && h.get('x-marketverse-community') !== desktopId) ||
      (!desktop && origin !== null && origin !== url.origin) ||
      (!desktop && site !== null && site !== 'same-origin') ||
      (req.method !== 'DELETE' && h.has('authorization'))
    )
      return reply(403)
    if (h.has('content-encoding')) return reply(415)
    if (req.method !== 'POST' && !(await empty(req))) return reply(400)
    if (req.method === 'GET') {
      const match = page.exec(path)
      if (match) return await list(db, Number(match[1] ?? 24), match[2])
      const id = detail.exec(path)?.[1]
      if (!id) return reply(404)
      const row = await db
        .prepare('SELECT id,published,design FROM gallery WHERE id=?')
        .bind(id)
        .first<RecordRow>()
      return row ? reply(200, { city: city(row) }) : reply(404)
    }
    if (req.method === 'POST' && path === root) {
      if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h.get('content-type') ?? ''))
        return reply(415)
      if (Number(h.get('content-length')) > 1024) return reply(413)
      const post = await body(req)
      if (post === 'large') return reply(413)
      return post ? await publish(db, post) : reply(400)
    }
    if (req.method === 'DELETE') {
      const id = detail.exec(path)?.[1]
      const auth = h.get('authorization') ?? ''
      const code = auth.startsWith('Bearer ') ? auth.slice(7) : ''
      if (!id || !postId.test(id) || !removalKey.test(code)) return reply(403)
      const removed = await db
        .prepare('DELETE FROM gallery WHERE id=? AND removal=? RETURNING id')
        .bind(id, await digest(id, code))
        .first()
      return removed ? reply(200, { removed: true }) : reply(403)
    }
    return reply(405)
  } catch {
    return reply(503)
  }
}
