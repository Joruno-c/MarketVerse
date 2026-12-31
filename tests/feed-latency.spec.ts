import { test, expect } from '@playwright/test'
test('合成收件只计已提交目标，合并两次，不将动画计入延迟', async ({ page }) => {
  const now = Date.parse('2026-12-11T15:00:00Z')
  // Freeze the synthetic market timestamp only. Keep the browser's native
  // animation callbacks, monotonic clock and timer scheduling intact.
  await page.addInitScript((timestamp) => {
    Date.now = () => timestamp
  }, now)
  let tick = 0
  await page.route('**/api/**', (route) => {
    if (!route.request().url().endsWith('/markets/US'))
      return route.fulfill({ status: 503, json: {} })
    const q = {
      id: 'NASDAQ:stock:AAPL:USD',
      mode: 'live',
      source: 'Finnhub',
      price: tick === 2 ? 106 : tick ? 105 : 100,
      change: 1,
      timestamp: new Date(now - (tick === 2 ? 10 : tick ? 400 : 1500)).toISOString(),
    }
    return route.fulfill({
      json: {
        rows: [q],
        diagnostics: {
          session: '9c18792e-3fd7-41b1-a1f9-12cb00ef002f',
          startedAtMs: now - 3000,
          updates: [{ ...q, generation: 1, seq: tick ? 3 + tick : 1, receivedAtMs: now - 125 }],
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
  tick = 1
  await expect(output).toHaveAttribute('data-count', '1')
  await expect(output).toContainText('125 毫秒')
  await expect(output).toContainText('合并 2')
  await expect(output).toContainText('供应商到收件 P95 275 毫秒')
  await expect(output).toHaveAttribute('data-provider-count', '1')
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
  tick = 2
  await expect(output).toHaveAttribute('data-count', '2')
  await expect(output).toHaveAttribute('data-provider-count', '1')
  await expect(output).toContainText('来源负时差 1')
  await expect(output).toContainText('有效时差 1/2')
  await expect(output).toContainText('供应商到收件 P95 275 毫秒')
  await expect(output).toContainText('目标 P95 125 毫秒')
  await page.getByTestId('live').click()
  await expect(output).toHaveCount(0)
})

for (const diagnostic of [false, true])
  test(
    (diagnostic ? '开启诊断' : '默认设置') + '下只加快活跃推送，切区、慢请求与限流不会启动重复查询',
    async ({ page }) => {
      const now = Date.parse('2026-12-11T15:00:00Z')
      await page.clock.install({ time: new Date(now - 60000) })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      let calls = 0
      let release!: () => void
      const held = new Promise<void>((resolve) => {
        release = resolve
      })
      await page.route('**/api/**', async (route) => {
        if (!route.request().url().endsWith('/markets/US'))
          return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
        const seq = ++calls
        if (seq === 3) await held
        if (seq === 4)
          return route.fulfill({
            status: 429,
            json: { code: 'throttled', stream: true, retryAfterMs: 12000 },
          })
        const item = {
          id: 'NASDAQ:stock:AAPL:USD',
          mode: 'live',
          source: 'Finnhub',
          price: 100 + seq,
          timestamp: new Date(now - 1250 + seq * 50).toISOString(),
        }
        return route.fulfill({
          json: {
            rows: [item],
            expected: 6,
            diagnostics: diagnostic
              ? {
                  session: '9c18792e-3fd7-41b1-a1f9-12cb00ef002f',
                  startedAtMs: now - 3000,
                  updates: [{ ...item, generation: 1, seq, receivedAtMs: now - 100 }],
                }
              : undefined,
          },
        })
      })
      await page.goto('/?renderer=cpu')
      const id = (s: string) => page.getByTestId(s)
      const click = (s: string) => id(s).dispatchEvent('click')
      await expect(id('asset-symbol')).toHaveText('NVDA')
      await page.clock.pauseAt(new Date(now))
      await click('live')
      await expect(id('asset-symbol')).toHaveText('AAPL')
      await expect(page.locator('.detail')).toContainText('101.00')
      await expect(id('feed-latency')).toHaveCount(diagnostic ? 1 : 0)
      // One response is a baseline. A second, advancing source stamp enables
      // the fast interval with or without the opt-in receipt diagnostics.
      await page.clock.fastForward(1100)
      expect(calls).toBe(1)
      await page.clock.fastForward(120)
      await expect(page.locator('.detail')).toContainText('102.00')
      try {
        await page.clock.fastForward(500)
        await click('market-HK')
        await expect(id('market-HK')).toHaveAttribute('aria-pressed', 'true')
        await page.clock.fastForward(200)
        expect(calls).toBe(2)
        await click('market-US')
        await expect(id('market-US')).toHaveAttribute('aria-pressed', 'true')
        await page.clock.fastForward(10)
        await expect.poll(() => calls).toBe(3)
        await page.clock.fastForward(3000)
        expect(calls).toBe(3)
      } finally {
        release()
      }
      await expect(page.locator('.detail')).toContainText('103.00')
      await page.clock.fastForward(1100)
      expect(calls).toBe(3)
      await page.clock.fastForward(120)
      await expect.poll(() => calls).toBe(4)
      await click('feed-status')
      await expect(id('quote-recovery')).toContainText('后自动重连')
      await page.keyboard.press('Escape')
      await click('market-HK')
      await expect(id('market-HK')).toHaveAttribute('aria-pressed', 'true')
      await page.clock.fastForward(10900)
      await click('market-US')
      await expect(id('market-US')).toHaveAttribute('aria-pressed', 'true')
      await page.clock.fastForward(1000)
      expect(calls).toBe(4)
      await page.clock.fastForward(160)
      await expect.poll(() => calls).toBe(5)
      await expect(page.locator('.detail')).toContainText('105.00')
      await click('live')
      await page.clock.fastForward(30000)
      expect(calls).toBe(5)
    },
  )
