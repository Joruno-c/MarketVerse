import { test, expect } from '@playwright/test'
import { KrakenTicker } from '../packages/market-engine/src/server'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { Feeds, gatewayOptions } from '../apps/gateway/src/feeds'
import { MinuteArchive } from '../apps/gateway/src/minuteArchive'
import { createLocalApi } from '../apps/gateway/src/local'
import { World } from '../apps/gateway/src/world'

class MemoryOnly extends MinuteArchive {
  override attach(rows: Parameters<MinuteArchive['attach']>[0]) {
    return Promise.resolve(rows)
  }
}

// Opt in via playwright.public.ts. No credentials, raw captures or minute cache.
test('Kraken 前台观察 · 公开源，仅汇总', async ({ page }) => {
  test.setTimeout(390000)
  if (process.env.MARKETVERSE_PUBLIC_OBSERVE !== '1') throw new Error('请显式启用公开观察')
  const ticker = new KrakenTicker()
  const options = gatewayOptions((k) => (k === 'MARKETVERSE_FEED_DIAGNOSTICS' ? 'true' : ''))
  const deny = async () => {
    throw new Error('仅允许公开 Kraken')
  }
  const feeds = new Feeds(options, deny, ticker, undefined, new MemoryOnly('CRYPTO'))
  const api = createLocalApi(feeds, new World(options, deny))
  const path = '/api/markets/CRYPTO'
  const server = createServer((req, res) => {
    if (req.url !== path || req.method !== 'GET') {
      res.writeHead(404)
      res.end()
      return
    }
    void api.handle(req, res)
  })
  let last: unknown
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('回环网关未监听')
    const url = 'http://127.0.0.1:' + address.port + path
    // Only the development-server hop is forwarded. Keep HTTP handling and quote parsing intact.
    await page.route('**/api/**', async (route) => {
      if (new URL(route.request().url()).pathname !== path)
        return route.fulfill({ status: 503, json: {} })
      const response = await route.fetch({ url, maxRedirects: 0 })
      try {
        if (response.ok()) last = (await response.json()).diagnostics?.summary
        await route.fulfill({ response })
      } finally {
        await response.dispose()
      }
    })
    await page.goto('/')
    await page.bringToFront()
    await page.getByTestId('market-CRYPTO').click()
    await page.getByTestId('live').click()
    const panel = page.getByTestId('feed-latency')
    await expect(panel).toBeAttached({ timeout: 30000 })
    const start = Date.now()
    let count = 0
    while (Date.now() - start < 300000 && count < 100) {
      await page.waitForTimeout(1500)
      if (await page.evaluate(() => document.hidden)) throw new Error('非前台')
      if (await panel.count()) count = Number(await panel.getAttribute('data-count'))
    }
    const stats = await panel.textContent()
    console.log(new Date(start).toISOString(), new Date().toISOString(), last, stats)
    expect(count).toBeGreaterThanOrEqual(100)
    const match = stats?.match(/目标 P95 (\d+) 毫秒/)
    expect(match ? Number(match[1]) : Infinity).toBeLessThanOrEqual(2000)
    // Stop polling before the last HTTP handler is drained. Keep the
    // gateway alive through route.fetch, fulfill and response.dispose.
    const live = page.getByTestId('live')
    await live.click()
    await expect(live).toHaveAttribute('aria-pressed', 'false')
  } finally {
    try {
      await page.unrouteAll({ behavior: 'wait' })
    } finally {
      api.close()
      server.closeAllConnections()
      server.close()
    }
  }
})
