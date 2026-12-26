import { test, expect } from '@playwright/test'
import { KrakenTicker } from '../packages/market-engine/src/server'
import { FeedDiagnostics } from '../apps/gateway/src/feedDiagnostics'

// Opt in via playwright.public.ts. No credentials, raw captures or minute cache.
test('Kraken 前台观察 · 公开源，仅汇总', async ({ page }) => {
  test.setTimeout(390000)
  if (process.env.MARKETVERSE_PUBLIC_OBSERVE !== '1') throw new Error('请显式启用公开观察')
  const ticker = new KrakenTicker()
  const d = new FeedDiagnostics('CRYPTO', 'Kraken', true, Date.now())
  ticker.observer = d.observe
  try {
    await page.route('**/api/**', async (route) => {
      if (!route.request().url().endsWith('/markets/CRYPTO'))
        return route.fulfill({ status: 503, json: {} })
      try {
        const rows = await ticker.read()
        await route.fulfill({ json: { rows, diagnostics: d.payload(rows), expected: 48 } })
      } catch {
        await route.fulfill({ status: 503, json: { code: 'offline' } })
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
    console.log(new Date(start).toISOString(), new Date().toISOString(), d.summary(), stats)
    expect(count).toBeGreaterThanOrEqual(100)
    const match = stats?.match(/目标 P95 (\d+) 毫秒/)
    expect(match ? Number(match[1]) : Infinity).toBeLessThanOrEqual(2000)
  } finally {
    ticker.close()
  }
})
