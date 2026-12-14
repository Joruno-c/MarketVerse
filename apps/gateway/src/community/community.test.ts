import { once } from 'node:events'
import { execFile } from 'node:child_process'
import { mkdtempDisposableSync, readFileSync, readdirSync } from 'node:fs'
import { createServer, request, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { CityPost, PublicCity } from '@marketverse/shared'
import { createCommunity, type CommunityOptions } from './index'
import { startCommunity } from './server'
import { CityStore } from './store'

const headers = { 'X-MarketVerse': '1' }
const json = { ...headers, 'Content-Type': 'application/json' }
const post: CityPost = { version: 1, title: 5, theme: 2, day: true, levels: [1, 2, 2, 5] }
const path = '/api/community/cities'
let temp: ReturnType<typeof mkdtempDisposableSync>
const servers = new Set<Server>()
beforeEach(() => {
  temp = mkdtempDisposableSync(join(tmpdir(), 'MarketVerse 社区 '))
})
async function stop(server: Server) {
  if (!servers.delete(server)) return
  await new Promise<void>((resolve, reject) => {
    server.close((e) => (e ? reject(e) : resolve()))
    server.closeAllConnections()
  })
}
afterEach(async () => {
  await Promise.all([...servers].map(stop))
  temp.remove()
})

async function open(options: CommunityOptions = {}, embedded = false) {
  const config = { ...options, directory: temp.path }
  let server: Server
  if (embedded) {
    const api = createCommunity(config)
    server = createServer(api.handle).on('close', api.close).listen(0, '127.0.0.1')
  } else server = startCommunity({ ...config, port: 0 })
  servers.add(server)
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error()
  expect(address.address).toBe('127.0.0.1')
  const origin = 'http://127.0.0.1:' + address.port
  const endpoint = origin + path
  const get = (suffix = '') => fetch(endpoint + suffix, { headers })
  const publish = (data = post) =>
    fetch(endpoint, {
      method: 'POST',
      headers: { ...json, Origin: origin },
      body: JSON.stringify(data),
    })
  const revoke = (id: string, token: string) =>
    fetch(endpoint + '/' + id, {
      method: 'DELETE',
      headers: { ...headers, Authorization: 'Bearer ' + token },
    })
  async function upload(data = post) {
    const reply = await publish(data)
    expect(reply.status).toBe(201)
    expect(reply.headers.get('Cache-Control')).toBe('no-store')
    const value: { city: PublicCity; token: string } = await reply.json()
    expect(value).toEqual({
      city: {
        id: expect.stringMatching(/^[a-f0-9]{32}$/),
        date: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
        post: data,
      },
      token: expect.stringMatching(/^[a-f0-9]{64}$/),
    })
    return value
  }
  return { server, origin, endpoint, get, publish, revoke, upload }
}

describe('本机城市社区', () => {
  it('两个独立客户端浏览同一城市，重启后凭原始密钥撤回', async () => {
    const a = await open({}, true)
    expect(readdirSync(temp.path)).toEqual([])
    const { city, token } = await a.upload()
    const b = await open()
    expect(await (await b.get('?limit=24')).json()).toEqual({ cities: [city], more: false })
    const detail = await b.get('/' + city.id)
    expect(detail.status).toBe(200)
    expect(detail.headers.get('Cache-Control')).toBe('no-store')
    expect(await detail.json()).toEqual({ city })
    const other = await b.upload({ ...post, day: false })
    expect((await a.revoke(city.id, other.token)).status).toBe(403)
    expect((await b.revoke(other.city.id, token)).status).toBe(403)
    await stop(a.server)
    await stop(b.server)
    const stored = readFileSync(join(temp.path, 'cities.sqlite'))
    for (const secret of [token, other.token, '127.0.0.1', 'MarketVerse:delete', 'Bearer '])
      expect(stored.includes(secret)).toBe(false)
    const c = await open()
    const withdrawn = await c.revoke(city.id, token)
    expect(withdrawn.status).toBe(200)
    expect(await withdrawn.json()).toEqual({ removed: true })
    expect((await c.get('/' + city.id)).status).toBe(404)
    expect((await c.revoke(city.id, token)).status).toBe(403)
    expect(await (await c.get()).json()).toEqual({ cities: [other.city], more: false })
  })

  it('按提交次序翻页，新增不会重复旧页，游标撤回后提示刷新', async () => {
    const a = await open()
    const first = await a.upload()
    const second = await a.upload()
    const third = await a.upload({ ...post, levels: Array(100).fill(3) })
    expect(first.city.id).not.toBe(second.city.id)
    const page = await a.get('?limit=2')
    expect(await page.json()).toEqual({ cities: [third.city, second.city], more: true })
    await a.upload()
    const cursor = '?limit=2&before=' + second.city.id
    expect(await (await a.get(cursor)).json()).toEqual({ cities: [first.city], more: false })
    await a.revoke(second.city.id, second.token)
    expect((await a.get(cursor)).status).toBe(404)
    for (const value of [
      '?limit=25',
      '?limit=0',
      '?limit=2&before=x',
      '?limit=1&limit=1',
      '?token=' + first.token,
      '/' + first.city.id + '?x=1',
    ]) {
      const response = await a.get(value)
      expect(response.status).toBe(404)
      expect(await response.text()).not.toContain(first.token)
    }
  })

  it('同一数据库的并发写入遵守总量上限，暂停与满额均不妨碍撤回', async () => {
    const a = await open({ capacity: 2 }),
      b = await open({ capacity: 2 })
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, n) => (n % 2 ? a : b).publish({ ...post, title: n })),
    )
    expect(results.map((r) => r.status).sort()).toEqual([201, 201, 507, 507, 507, 507, 507, 507])
    const one = await results.find((v) => v.status === 201)!.json()
    const c = await open({ pausePublishing: true })
    expect((await c.publish()).status).toBe(503)
    expect((await c.revoke(one.city.id, one.token)).status).toBe(200)
    expect((await b.publish()).status).toBe(201)
  })

  it('按服务进程分别限制发布和撤回，不按访问者地址建档', async () => {
    const a = await open({ postsPerMinute: 1 })
    const { city, token } = await a.upload()
    const blocked = await a.publish()
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
    expect((await a.revoke(city.id, token)).status).toBe(200)
    expect(await (await a.get()).json()).toEqual({ cities: [], more: false })
    expect(() => createCommunity({ postsPerMinute: 0 })).toThrow()
    expect(() => createCommunity({ capacity: 4097 })).toThrow()
  })

  it('拒绝跨站、错误 Host、非预期凭证和管理接口，不创建数据库', async () => {
    const a = await open()
    for (const init of [
      {},
      { headers: { ...headers, Origin: 'null' } },
      { headers: { ...headers, Origin: 'https://outside.invalid' } },
      { headers: { ...headers, 'Sec-Fetch-Site': 'cross-site' } },
      { headers: { ...headers, Authorization: 'Bearer ' + '0'.repeat(64) } },
    ]) {
      const response = await fetch(a.endpoint, init)
      expect(response.status).toBe(403)
      expect(response.headers.has('Access-Control-Allow-Origin')).toBe(false)
    }
    const status = await new Promise((resolve, reject) => {
      request(a.endpoint, { headers: { ...headers, Host: 'outside.invalid' } }, (res) => {
        res.resume()
        resolve(res.statusCode)
      })
        .on('error', reject)
        .end()
    })
    expect(status).toBe(403)
    expect((await fetch(a.endpoint, { method: 'OPTIONS', headers })).status).toBe(405)
    expect(
      (
        await fetch(a.endpoint, {
          method: 'POST',
          headers: { ...json, Origin: 'https://outside.invalid' },
          body: JSON.stringify(post),
        })
      ).status,
    ).toBe(403)
    expect((await fetch(a.origin + '/api/community/admin', { headers })).status).toBe(404)
    expect((await fetch(a.origin + '/api/health', { headers })).status).toBe(404)
    expect(readdirSync(temp.path)).toEqual([])
  })

  it('严格校验匿名字段，拒绝重复字段、附加持仓、非法编码或正文过大', async () => {
    const a = await open()
    const canary = 'PRIVATE-PORTFOLIO-EXAMPLE'
    const raw = JSON.stringify(post)
    for (const body of [
      JSON.stringify({ ...post, holdings: [canary] }),
      JSON.stringify({ ...post, levels: [4, 3, 2, 1] }),
      JSON.stringify({ ...post, title: canary }),
      JSON.stringify({ ...post, version: 2 }),
      raw.replace('5,', '"' + canary + '","title":5,'),
      raw.replace('5,', '5,"ti\\u0074le":5,'),
      raw.replace('{', '{"__proto__":{},'),
      'null',
      '{}',
      '[]',
      '{',
      Uint8Array.from([0xff, 0x01]),
    ]) {
      const result = await fetch(a.endpoint, { method: 'POST', headers: json, body })
      expect(result.status).toBe(400)
      const reply = await result.json()
      expect(reply).toEqual({ error: expect.any(String) })
      expect(JSON.stringify(reply)).not.toContain(canary)
    }
    for (const h of [
      { ...headers, 'Content-Type': 'text/plain' },
      { ...json, 'Content-Encoding': 'gzip' },
    ]) {
      expect((await fetch(a.endpoint, { method: 'POST', headers: h, body: raw })).status).toBe(415)
    }
    expect(
      (await fetch(a.endpoint, { method: 'POST', headers: json, body: raw + ' '.repeat(1025) }))
        .status,
    ).toBe(413)
    const status = await new Promise((resolve, reject) => {
      const stream = request(a.endpoint, { method: 'POST', headers: json }, (res) => {
        res.resume()
        resolve(res.statusCode)
      }).on('error', reject)
      stream.write(raw)
      stream.end(' '.repeat(1025))
    })
    expect(status).toBe(413)
    expect(readdirSync(temp.path)).toEqual([])
  })

  it('本机管理命令可查阅、下架，输出不含撤回密钥', async () => {
    const a = await open()
    const { city, token } = await a.upload()
    const script = fileURLToPath(new URL('./standalone.ts', import.meta.url))
    const cli = (...args: string[]) =>
      promisify(execFile)(
        process.execPath,
        ['--import', 'tsx', script, ...args, '--directory', temp.path],
        { windowsHide: true, timeout: 10000 },
      )
    const result = await cli('list')
    expect(JSON.parse(result.stdout)).toEqual({ cities: [city], more: false })
    expect(result.stdout + result.stderr).not.toContain(token)
    await cli('remove', city.id)
    expect((await a.get('/' + city.id)).status).toBe(404)
  }, 25000)

  it('数据库损坏或外部表不得泄露，拒绝写入无效快照', async () => {
    const store = await CityStore.open(temp.path)
    expect(() => store.publish({ ...post, day: 12 } as unknown as CityPost, 1)).toThrow()
    store.publish(post, 1)
    store.close()
    const db = new DatabaseSync(join(temp.path, 'cities.sqlite'))
    db.exec("UPDATE cities SET levels=X'00000000'")
    db.close()
    const a = await open()
    const bad = await a.get()
    expect(bad.status).toBe(503)
    expect(await bad.text()).not.toContain(temp.path)
    await stop(a.server)
    const wrong = new DatabaseSync(join(temp.path, 'cities.sqlite'))
    wrong.exec('PRAGMA application_id=77')
    wrong.close()
    await expect(CityStore.open(temp.path)).rejects.toThrow()
  })
})
