import { once } from 'node:events'
import { request } from 'node:http'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { startGateway } from './server'

let gateway: ReturnType<typeof startGateway>
let address: string

beforeAll(async () => {
  gateway = startGateway(0)
  await once(gateway, 'listening')
  const bound = gateway.address()
  if (!bound || typeof bound === 'string') throw new Error('缺少本机网关地址')
  expect(bound.address).toBe('127.0.0.1')
  address = 'http://' + bound.address + ':' + bound.port
})

afterAll(() => {
  gateway.close()
})

it('serves only explicitly simulated data on loopback', async () => {
  const result = await fetch(address + '/v1/demo/US')
  expect(result.status).toBe(200)
  expect(result.headers.has('Access-Control-Allow-Origin')).toBe(false)
  const data = await result.json()
  expect(data.mode).toBe('demo')
  expect(data.quotes).toHaveLength(48)
  const fx = await fetch(address + '/v1/demo/FX')
  expect(await fx.json()).toMatchObject({ market: 'FX', rates: { USD: 1 } })
})

it('refuses unknown feeds, cross-origin requests and writes', async () => {
  expect((await fetch(address + '/v1/live/US')).status).toBe(404)
  expect((await fetch(address + '/v1/demo/US?extra=1')).status).toBe(404)
  const url = address + '/v1/demo/US'
  expect((await fetch(url, { method: 'POST' })).status).toBe(405)
  expect((await fetch(url, { headers: { Origin: 'https://example.org' } })).status).toBe(403)
  const status = await new Promise((resolve, reject) => {
    request(url, { headers: { Host: 'example.org' } }, (res) => {
      res.resume()
      resolve(res.statusCode)
    })
      .on('error', reject)
      .end()
  })
  expect(status).toBe(403)
})
