import { test, expect } from '@playwright/test'
test('合成收件只计已提交目标，合并两次，不将动画计入延迟', async ({ page }) => {
  const now = Date.parse('2026-12-11T15:00:00Z')
  await page.clock.setFixedTime(new Date(now))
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
  await expect(page.getByTestId('city')).toHaveAttribute('data-settled', 'true')
  await expect(output).toContainText(/最近完成的场景收敛 \d+ 毫秒/)
  await page.getByTestId('live').click()
  await expect(output).toHaveCount(0)
})
