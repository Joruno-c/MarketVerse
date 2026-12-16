import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempDisposableSync, readdirSync } from 'node:fs'
import { createServer, request, type RequestOptions, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCommunityGateway } from './relay'
import { startCommunity } from './server'

const clients = new Set<Server>()
const header = { 'X-MarketVerse': '1' }
const post = { version: 1, title: 6, theme: 3, day: false, levels: [1, 2, 3, 3] }
const city = { id: '4'.repeat(32), date: '2026-12-05', post }
const token = '9'.repeat(64)
const canary = 'SENSITIVE-LOCAL-VALUE'
const root = '/api/community/cities'
const config = '/api/community/config'
const targets = '/api/community/targets'
const official = 'https://marketverse-cities.perfectcube2.chatgpt.site'
// Fail closed in every test. Mock HTTPS at the transport boundary, leaving
// request reconstruction and response validation in the real relay.
const https = vi.hoisted(() =>
  vi.fn<(url: string, options: RequestOptions) => ReturnType<typeof request>>(),
)
vi.mock('node:https', () => ({ request: https }))
const namespace = (name: string) => createHash('sha256').update(name).digest('hex').slice(0, 32)
let temp: ReturnType<typeof mkdtempDisposableSync>
beforeEach(() => {
  https.mockReset()
  temp = mkdtempDisposableSync(join(tmpdir(), 'MarketVerse 中继 '))
})
afterEach(async () => {
  await Promise.all(
    [...clients].map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve())
          server.closeAllConnections()
        }),
    ),
  )
  clients.clear()
  temp.remove()
})
async function listen(server: Server) {
  clients.add(server)
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error()
  return 'http://127.0.0.1:' + address.port
}
async function gateway(upstream?: string) {
  const api = createCommunityGateway({ directory: join(temp.path, 'local'), upstream })
  const origin = await listen(
    createServer(api.handle).on('close', api.close).listen(0, '127.0.0.1'),
  )
  const response = await fetch(origin + config, { headers: header })
  expect(response.status).toBe(200)
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  const settings = await response.json()
  const headers = { ...header, 'X-MarketVerse-Community': settings.namespace }
  const endpoint = origin + root
  const list = (query = '') => fetch(endpoint + query, { headers })
  const publish = (value = post) =>
    fetch(endpoint, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    })
  const revoke = (id: string, key: string) =>
    fetch(endpoint + '/' + id, {
      method: 'DELETE',
      headers: { ...headers, Authorization: 'Bearer ' + key },
    })
  return { origin, endpoint, settings, headers, list, publish, revoke, close: api.close }
}
describe('社区网关的本机和可选中继模式', () => {
  it('按每次选择隔离本机、自定义和公网展馆，读取目标不联网', async () => {
    const custom = await listen(startCommunity({ port: 0, directory: join(temp.path, 'custom') }))
    const app = await gateway(custom)
    expect((await fetch(app.origin + targets)).status).toBe(403)
    const choices = await (await fetch(app.origin + targets, { headers: header })).json()
    expect(choices).toEqual({
      local: { origin: null, namespace: namespace('local') },
      official: { origin: official, namespace: namespace(official) },
      custom: app.settings,
      invalidCustom: false,
    })
    expect(readdirSync(temp.path)).toEqual([])
    const local = { ...header, 'X-MarketVerse-Community': choices.local.namespace }
    const online = { ...header, 'X-MarketVerse-Community': choices.official.namespace }
    const get = (headers: Record<string, string>) => fetch(app.endpoint, { headers })
    expect(await (await get(local)).json()).toEqual({ cities: [], more: false })
    expect((await get({ ...online, 'X-MarketVerse-Community': official })).status).toBe(409)
    expect((await fetch(app.endpoint + '?url=' + official, { headers: online })).status).toBe(404)
    expect(
      (await fetch(app.endpoint, { headers: online, method: 'POST', body: canary })).status,
    ).toBe(415)
    expect(https).not.toHaveBeenCalled()
    expect(readdirSync(temp.path)).toEqual(['local'])

    const server = await listen(startCommunity({ port: 0, directory: join(temp.path, 'official') }))
    https.mockImplementation((url, options) =>
      request(server + url.slice(official.length), options),
    )
    const publish = await fetch(app.endpoint, {
      headers: { ...online, 'Content-Type': 'application/json' },
      method: 'POST',
      body: JSON.stringify(post),
    })
    expect(publish.status).toBe(201)
    const saved = await publish.json()
    expect(await (await get(online)).json()).toEqual({ cities: [saved.city], more: false })
    expect(await (await get(local)).json()).toEqual({ cities: [], more: false })
    expect(await (await app.list()).json()).toEqual({ cities: [], more: false })
    expect(https.mock.calls.map(([url]) => url)).toEqual([
      official + root,
      official + root + '?limit=24',
    ])
    expect(JSON.stringify(https.mock.calls)).not.toContain(saved.token)
    const removed = await fetch(app.endpoint + '/' + saved.city.id, {
      headers: { ...online, Authorization: 'Bearer ' + saved.token },
      method: 'DELETE',
    })
    expect(removed.status).toBe(200)
    expect(https.mock.calls.at(-1)).toMatchObject([
      official + root + '/' + saved.city.id,
      { method: 'DELETE', headers: { Authorization: 'Bearer ' + saved.token } },
    ])
  })
  it('空配置使用本地库，配置只读且每个城市请求检查来源标识', async () => {
    const local = await gateway('  ')
    expect(local.settings).toEqual({ origin: null, namespace: namespace('local') })
    expect((await fetch(local.origin + config)).status).toBe(403)
    expect((await fetch(local.endpoint, { headers: header })).status).toBe(409)
    expect(readdirSync(temp.path)).toEqual([])
    const result = await local.publish()
    expect(result.status).toBe(201)
    const saved = await result.json()
    expect(await (await local.list()).json()).toEqual({ cities: [saved.city], more: false })
    expect((await local.revoke(saved.city.id, saved.token)).status).toBe(200)
  })
  it('两个独立应用共享同一个独立社区，能发布、翻页和撤回', async () => {
    const service = await listen(startCommunity({ port: 0, directory: join(temp.path, 'service') }))
    const a = await gateway(service + '/'),
      b = await gateway(service)
    expect(a.settings).toEqual({ origin: service, namespace: namespace(service) })
    expect(b.settings).toEqual(a.settings)
    expect(readdirSync(temp.path)).toEqual([])
    const result = await a.publish()
    expect(result.status).toBe(201)
    const saved = await result.json()
    const more = await (await b.publish({ ...post, day: true })).json()
    expect(await (await b.list('?limit=1')).json()).toEqual({ cities: [more.city], more: true })
    expect(await (await b.list('?limit=1&before=' + more.city.id)).json()).toEqual({
      cities: [saved.city],
      more: false,
    })
    expect(await (await b.list('/' + saved.city.id)).json()).toEqual({ city: saved.city })
    expect((await b.revoke(saved.city.id, more.token)).status).toBe(403)
    expect((await a.revoke(saved.city.id, saved.token)).status).toBe(200)
    expect((await b.list('/' + saved.city.id)).status).toBe(404)
    expect(readdirSync(temp.path)).toEqual(['service'])
  })
  it('关闭网关时中断未完成的上游连接，不用本地数据替代失败回复', async () => {
    const pending = createServer((req, res) => {
      req.resume()
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.write('{"cities":[')
    })
    const remote = await listen(pending.listen(0, '127.0.0.1'))
    const app = await gateway(remote)
    const outgoing = once(pending, 'request')
    const result = app.list()
    await outgoing
    app.close()
    expect((await result).status).toBe(502)
    expect((await app.list()).status).toBe(502)
    expect(readdirSync(temp.path)).toEqual([])
  })
  it('HTTPS 仅限固定来源。无效配置和指向本机应用自身均停用社区', async () => {
    const secure = await gateway(' HTTPS://Community.Example.org:8443/ ')
    expect(secure.settings).toEqual({
      origin: 'https://community.example.org:8443',
      namespace: namespace('https://community.example.org:8443'),
    })
    let selected = createCommunityGateway()
    const own = await listen(
      createServer((req, res) => selected.handle(req, res)).listen(0, '127.0.0.1'),
    )
    for (const upstream of [
      own,
      'http://127.0.0.1',
      'http://127.1:8790',
      'http://localhost:8790',
      'http://example.org',
      'https://example.org/@private',
      'https://a:b@example.org',
      'https://example.org:0',
      'https://example.org:65536',
      'https://example.org/path/..',
      'https://example.org/?',
      'https://example.org#',
      'https://127.0.0.1',
      'https://[::1]',
      'https://example.org\\evil.org',
      'https://example.org' + '\n' + 'extra.invalid',
    ]) {
      selected.close()
      selected = createCommunityGateway({ directory: temp.path, upstream })
      expect((await fetch(own + config, { headers: header })).status).toBe(503)
      expect((await fetch(own + root, { headers: header })).status).toBe(503)
      const choices = await (await fetch(own + targets, { headers: header })).json()
      expect(choices.invalidCustom).toBe(true)
      expect(choices.custom).toBeUndefined()
      expect(choices.local.origin).toBeNull()
    }
    selected.close()
    expect(readdirSync(temp.path)).toEqual([])
  })
  it('非法请求无出站，合法请求只发送重建的正文和必要头', async () => {
    const seen: { method?: string; path?: string; headers: unknown; body: string }[] = []
    const remote = await listen(
      createServer(async (req, res) => {
        let body = ''
        for await (const chunk of req) body += chunk
        seen.push({ method: req.method, path: req.url, headers: req.headers, body })
        res.writeHead(req.method === 'POST' ? 201 : 200, {
          'Content-Type': 'application/json',
          'Set-Cookie': canary,
          'X-Server': canary,
        })
        res.end(
          JSON.stringify(
            req.method === 'POST'
              ? { city, token }
              : req.method === 'DELETE'
                ? { removed: true }
                : { cities: [city], more: false },
          ),
        )
      }).listen(0, '127.0.0.1'),
    )
    const client = await gateway(remote)
    const headers = { ...client.headers, 'Content-Type': 'application/json' }
    const authorization = 'Bearer ' + token
    const postInit = { method: 'POST', headers, body: JSON.stringify(post) }
    for (const [suffix, init] of [
      ['', { ...postInit, body: JSON.stringify({ ...post, holdings: [canary] }) }],
      ['', { ...postInit, body: JSON.stringify(post).replace('{', '{"title":"' + canary + '",') }],
      ['', { ...postInit, body: JSON.stringify(post) + ' '.repeat(1025) }],
      ['', { ...postInit, headers: { ...headers, Authorization: authorization } }],
      ['', { ...postInit, headers: { ...headers, Origin: 'https://outside.invalid' } }],
      [
        '',
        { ...postInit, headers: { ...headers, 'X-MarketVerse-Community': namespace('unknown') } },
      ],
      ['?limit=2&before=' + canary, { headers }],
      ['?url=' + remote, { headers }],
      [
        '/' + city.id,
        { method: 'DELETE', headers: { ...headers, Authorization: 'Bearer ' + canary } },
      ],
      [
        '/' + city.id,
        { method: 'DELETE', headers: { ...headers, Authorization: authorization }, body: '{}' },
      ],
      [
        '/' + city.id,
        {
          method: 'DELETE',
          headers: {
            ...headers,
            Authorization: authorization,
            'X-MarketVerse-Community': namespace('https://other.invalid'),
          },
        },
      ],
      [
        '/' + city.id + '?token=' + token,
        { method: 'DELETE', headers: { ...headers, Authorization: authorization } },
      ],
    ] as const) {
      const r = await fetch(client.endpoint + suffix, init)
      expect(r.status).toBeGreaterThanOrEqual(400)
      expect(await r.text()).not.toContain(canary)
    }
    expect(seen).toEqual([])
    const result = await fetch(client.endpoint, {
      method: 'POST',
      headers: {
        ...headers,
        'X-Extra': canary,
        'X-Forwarded-For': '192.0.2.13',
        Cookie: 'id=' + canary,
        'User-Agent': canary,
        Origin: client.origin,
        Referer: client.origin + '/account?value=' + canary,
      },
      body: ' { "levels": [1,2,3,3], "theme":3,"day":false, "title":6, "version":1 } ',
    })
    expect(result.status).toBe(201)
    expect(result.headers.get('Set-Cookie')).toBeNull()
    expect(result.headers.get('X-Server')).toBeNull()
    expect(await result.json()).toEqual({ city, token })
    expect(await (await client.list()).json()).toEqual({ cities: [city], more: false })
    expect(await (await client.revoke(city.id, token)).json()).toEqual({ removed: true })
    expect(seen).toHaveLength(3)
    expect(seen[0]).toMatchObject({ method: 'POST', path: root, body: JSON.stringify(post) })
    expect(seen[1]).toMatchObject({ method: 'GET', path: root + '?limit=24', body: '' })
    expect(seen[2]).toMatchObject({
      method: 'DELETE',
      path: root + '/' + city.id,
      headers: { authorization },
      body: '',
    })
    for (const marker of [canary, '192.0.2.13', client.origin, client.settings.namespace])
      expect(JSON.stringify(seen)).not.toContain(marker)
    expect(JSON.stringify(seen.slice(0, 2))).not.toContain(token)
    expect(readdirSync(temp.path)).toEqual([])
  })
  it('不跟随重定向、不传任意头和错误文本，限定响应大小和对应身份', async () => {
    let count = 0,
      status = 200,
      response = '',
      type = 'application/json'
    const remote = await listen(
      createServer((req, res) => {
        req.resume()
        count++
        res.writeHead(status, { 'Content-Type': type, Location: '/redirected', 'X-Other': canary })
        res.write(response)
        res.end()
      }).listen(0, '127.0.0.1'),
    )
    const a = await gateway(remote)
    for (const [code, raw, expected, query] of [
      [307, { error: canary }, 502, ''],
      [429, { error: canary }, 429, ''],
      [200, { cities: [city], more: false, additional: canary }, 502, ''],
      [200, { cities: [city, city], more: false }, 502, ''],
      [200, { cities: [city], more: true }, 502, ''],
      [200, { cities: [{ ...city, post: { ...post, name: canary } }], more: false }, 502, ''],
      [200, { cities: [{ ...city, date: '2026-02-30' }], more: false }, 502, ''],
      [200, { cities: [city], more: false }, 502, '?limit=2&before=' + city.id],
      [200, { city }, 502, '/' + '0'.repeat(32)],
      [200, { city, token }, 502, '/' + city.id],
      [200, ' '.repeat(17000) + JSON.stringify({ cities: [], more: false }), 502, ''],
      [200, '{"cities":[],"more":false,"more":false}', 502, ''],
    ] as const) {
      const before = count
      status = code
      response = typeof raw === 'string' ? raw : JSON.stringify(raw)
      const result = await a.list(query)
      expect(result.status).toBe(expected)
      expect(result.headers.get('Location')).toBeNull()
      expect(result.headers.get('X-Other')).toBeNull()
      expect(await result.text()).not.toContain(canary)
      expect(count - before).toBe(1)
    }
    status = 201
    response = JSON.stringify({ city, token: canary })
    expect((await a.publish()).status).toBe(502)
    response = JSON.stringify({ city, token })
    expect((await a.publish({ ...post, title: 2 })).status).toBe(502)
    status = 200
    response = JSON.stringify({ removed: false })
    expect((await a.revoke(city.id, token)).status).toBe(502)
    type = 'text/plain'
    response = JSON.stringify({ cities: [city], more: false })
    expect((await a.list()).status).toBe(502)
    expect(readdirSync(temp.path)).toEqual([])
  })
})
