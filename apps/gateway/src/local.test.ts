import { createServer } from 'node:http'
import { once } from 'node:events'
import { afterEach, it, expect, vi } from 'vitest'
import { createLocalApi } from './local'
import { Feeds } from './feeds'

const headers = { 'X-MarketVerse': '1' }
const cleanup: Array<() => void> = []
afterEach(() => {
  for (const stop of cleanup.splice(0)) stop()
})
async function setup(request: typeof fetch) {
  const api = createLocalApi(new Feeds({ eod: '', hk: '', full: false }, request))
  const server = createServer(api.handle).listen(0, '127.0.0.1')
  cleanup.push(() => {
    api.close()
    server.close()
  })
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('未监听')
  return 'http://127.0.0.1:' + address.port + '/api/'
}
it('guards the gateway, exposes only allowlisted feeds and never sends secrets to clients', async () => {
  const mock = vi.fn(async () => {
    throw new Error('secret_token=private')
  })
  const base = await setup(mock)
  expect(await (await fetch(base + 'health')).json()).toEqual({
    app: 'MarketVerse',
    version: '2.0.0-rc.7',
  })
  const path = base + 'markets/US'
  expect((await fetch(path)).status).toBe(403)
  expect(
    (await fetch(path, { headers: { ...headers, Origin: 'https://example.org' } })).status,
  ).toBe(403)
  expect((await fetch(path, { method: 'POST', headers })).status).toBe(405)
  expect((await fetch(path + '?extra=1', { headers })).status).toBe(404)
  expect((await fetch(base + 'history/US/OTHER/1Y', { headers })).status).toBe(503)
  expect(await (await fetch(base + 'markets/HK', { headers })).json()).toMatchObject({
    code: 'unconfigured',
  })
  expect(await (await fetch(base + 'markets/CN', { headers })).json()).toMatchObject({
    code: 'unconfigured',
  })
  expect(mock).not.toHaveBeenCalled()
  const result = await fetch(path, { headers })
  expect(result.status).toBe(503)
  expect(await result.text()).not.toContain('private')
})
it('coalesces reads and caches a partial market without fabricating missing listings', async () => {
  const request = vi.fn(async () =>
    Response.json([
      { code: 'AAPL.US', timestamp: Math.floor(Date.now() / 1000), close: 180, previousClose: 175 },
    ]),
  )
  const path = (await setup(request)) + 'markets/US'
  const [a, b] = await Promise.all([fetch(path, { headers }), fetch(path, { headers })])
  expect(await a.json()).toMatchObject({ expected: 4, rows: [{ price: 180, mode: 'delayed' }] })
  expect((await b.json()).rows).toHaveLength(1)
  await fetch(path, { headers })
  expect(request).toHaveBeenCalledOnce()
})
it('respects upstream limits across history and snapshots', async () => {
  const request = vi.fn(
    async () => new Response(null, { status: 429, headers: { 'Retry-After': '60' } }),
  )
  const base = await setup(request)
  expect((await fetch(base + 'markets/US', { headers })).status).toBe(429)
  const retry = await fetch(base + 'history/US/AAPL/1Y', { headers })
  expect(retry.status).toBe(429)
  expect(Number(retry.headers.get('retry-after'))).toBeGreaterThan(55)
  expect(request).toHaveBeenCalledOnce()
})
