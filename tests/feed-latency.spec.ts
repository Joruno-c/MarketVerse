import { test, expect } from '@playwright/test'
test('合成收件只计已提交目标，合并两次，不将动画计入延迟', async ({ page }) => {
  const now = Date.parse('2026-12-11T15:00:00Z')
  // Freeze the synthetic market timestamp only. Keep the browser's native
  // animation callbacks, monotonic clock and timer scheduling intact.
  await page.addInitScript((timestamp) => {
    Date.now = () => timestamp
  }, now)
  let tick = false
  await page.route('**/api/**', (route) => {
    if (!route.request().url().endsWith('/markets/US'))
      return route.fulfill({ status: 503, json: {} })
    const q = {
      id: 'NASDAQ:stock:AAPL:USD',
      mode: 'live',
      source: 'Finnhub',
      price: tick ? 105 : 100,
      change: 1,
      timestamp: new Date(now - (tick ? 400 : 1500)).toISOString(),
    }
    return route.fulfill({
      json: {
        rows: [q],
        diagnostics: {
          session: '9c18792e-3fd7-41b1-a1f9-12cb00ef002f',
          startedAtMs: now - 3000,
          updates: [{ ...q, generation: 1, seq: tick ? 4 : 1, receivedAtMs: now - 125 }],
        },
      },
    })
  })
  await page.goto('/')
  await page.getByTestId('live').click()
  const label = page.getByTestId('label-AAPL')
  await expect(label).toHaveAttribute('data-height', /\d+/)
  const height = await label.getAttribute('data-height')
  const output = page.getByTestId('feed-latency')
  await expect(output).toHaveAttribute('data-count', '0')
  tick = true
  await expect(output).toHaveAttribute('data-count', '1')
  await expect(output).toContainText('125 毫秒')
  await expect(output).toContainText('合并 2')
  await expect(label).not.toHaveAttribute('data-height', height!)
  // A 5% rise crosses the finish threshold. Do not accept the brief pause
  // after the height tween but before the 5-second grade confirmation.
  const city = page.getByTestId('city')
  await expect(city.and(page.locator('[data-drawn-grade="3.00000"]'))).toHaveAttribute(
    'data-settled',
    'true',
  )
  await expect(label).toHaveAttribute('data-grade', '3')
  await expect(output).toHaveAttribute('data-count', '1')
  await expect(output).toContainText(/最近完成的场景收敛 \d+ 毫秒/)
  await page.getByTestId('live').click()
  await expect(output).toHaveCount(0)
})
