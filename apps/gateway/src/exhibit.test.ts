import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { exhibit, type ExhibitDatabase, type Statement } from './exhibit'

const host = 'https://gallery.example'
const path = host + '/api/community/cities'
const post = { version: 1, title: 6, theme: 3, day: false, levels: [1, 2, 3, 5] }
const json = JSON.stringify(post)
let db: DatabaseSync
const source: ExhibitDatabase = {
  prepare(sql) {
    const stmt = db.prepare(sql)
    let args: (string | number)[] = []
    const query: Statement = {
      bind(...values) {
        args = values
        return query
      },
      async first<T>() {
        return (stmt.get(...args) ?? null) as T | null
      },
      async all<T>() {
        return { results: stmt.all(...args) as T[] }
      },
    }
    return query
  },
}
function ask(suffix = '', method = 'GET', payload?: string, headers: Record<string, string> = {}) {
  return exhibit(
    new Request(path + suffix, {
      method,
      headers: {
        'X-MarketVerse': '1',
        ...(payload && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: payload,
    }),
    source,
  )
}
async function upload() {
  const response = await ask('', 'POST', json)
  expect(response.status).toBe(201)
  return (await response.json()) as {
    city: { id: string; post: typeof post; date: string }
    token: string
  }
}
describe('公网展馆独立数据库', () => {
  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec(readFileSync(new URL('../exhibit.sql', import.meta.url), 'utf8'))
  })
  afterEach(() => db.close())
  test('跨设备读取、分页、撤回、凭据隔离和无缓存', async () => {
    const first = await upload()
    const next = await upload()
    expect(first.city.post).toEqual(post)
    expect(first.token).toMatch(/^[a-f0-9]{64}$/)
    const stored = db.prepare('SELECT * FROM gallery').all()
    expect(JSON.stringify(stored)).not.toContain(first.token)
    expect(Object.keys(stored[0])).toEqual(['seq', 'id', 'published', 'design', 'removal'])
    const list = await ask('?limit=1')
    expect(list.headers.get('cache-control')).toContain('no-store')
    expect(await list.json()).toEqual({ cities: [next.city], more: true })
    const following = '?limit=1&before=' + next.city.id
    expect(await (await ask(following)).json()).toEqual({ cities: [first.city], more: false })
    const target = '/' + next.city.id
    expect(await (await ask(target)).json()).toEqual({ city: next.city })
    const remove = (token: string) =>
      ask(target, 'DELETE', undefined, { authorization: 'Bearer ' + token })
    expect((await remove(first.token)).status).toBe(403)
    expect(await (await remove(next.token)).json()).toEqual({ removed: true })
    expect((await remove(next.token)).status).toBe(403)
    expect((await ask(following)).status).toBe(404)
    expect((await ask(target)).status).toBe(404)
    expect(await (await ask()).json()).toEqual({ cities: [first.city], more: false })
  })
  test('拒绝个人字段、重复键、跨站、无效身份和超限内容', async () => {
    for (const text of [
      JSON.stringify({ ...post, cash: 1 }),
      json.replace('{', '{"day":true,'),
      json.replace('[1,2,3,5]', '[2,1,3,5]'),
      '{',
      '[]',
    ]) {
      expect((await ask('', 'POST', text)).status).toBe(400)
    }
    expect((await ask('', 'POST', json, { origin: 'https://another.example' })).status).toBe(403)
    expect((await ask('', 'POST', json, { 'sec-fetch-site': 'cross-site' })).status).toBe(403)
    expect((await ask('', 'POST', json, { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await ask('', 'POST', json + ' '.repeat(1024))).status).toBe(413)
    expect((await ask('?limit=25')).status).toBe(404)
    expect((await ask('', 'GET', undefined, { 'x-marketverse': '0' })).status).toBe(403)
    expect(await (await ask()).json()).toEqual({ cities: [], more: false })
  })
  test('仅允许桌面来源直连，不允许第三方预检与跨展馆误发', async () => {
    const origin = 'http://127.0.0.1:5173'
    const headers = { origin, 'sec-fetch-site': 'cross-site' }
    const preflight = (from: string) =>
      ask('', 'OPTIONS', undefined, { origin: from, 'access-control-request-method': 'POST' })
    const allowed = await preflight(origin)
    expect(allowed.status).toBe(204)
    expect(allowed.headers.get('access-control-allow-origin')).toBe(origin)
    expect(allowed.headers.has('access-control-allow-credentials')).toBe(false)
    for (const denied of ['null', 'http://127.0.0.1:5174', 'https://gallery.example.net']) {
      expect((await preflight(denied)).headers.has('access-control-allow-origin')).toBe(false)
    }
    expect((await ask('', 'POST', json, headers)).status).toBe(403)
    const selected = { ...headers, 'x-marketverse-community': 'eb4a65422fba2a21c1ef791e806fcdfb' }
    const created = await ask('', 'POST', json, selected)
    expect(created.status).toBe(201)
    expect(created.headers.get('access-control-allow-origin')).toBe(origin)
    const { city, token } = (await created.json()) as { city: { id: string }; token: string }
    const remove = (body: string) =>
      ask('/' + city.id, 'DELETE', body, { ...selected, authorization: 'Bearer ' + token })
    expect((await remove(' ')).status).toBe(400)
    expect((await remove('')).status).toBe(200)
  })
  test('同分钟限流和展馆总量限制不阻止撤回', async () => {
    const owner = await upload()
    const insert = db.prepare('INSERT INTO gallery (id,published,design,removal) VALUES (?,?,?,?)')
    const minute = Math.floor(Date.now() / 60000)
    for (let i = 0; i < 24; i++)
      insert.run(i.toString(16).padStart(32, '0'), minute + 1, json, '0'.repeat(64))
    expect((await ask('', 'POST', json)).status).toBe(429)
    expect(
      (
        await ask('/' + owner.city.id, 'DELETE', undefined, {
          authorization: 'Bearer ' + owner.token,
        })
      ).status,
    ).toBe(200)
    for (let i = 24; i < 4096; i++)
      insert.run(i.toString(16).padStart(32, '0'), 1, json, '0'.repeat(64))
    expect((await ask('', 'POST', json)).status).toBe(507)
    expect((await ask()).status).toBe(200)
  })
  test('损坏数据不回显，缺少迁移时拒绝操作', async () => {
    const entry = await upload()
    db.exec("UPDATE gallery SET design='{}'")
    expect((await ask('/' + entry.city.id)).status).toBe(503)
    db.exec('DROP TABLE gallery')
    expect((await ask()).status).toBe(503)
  })
})
