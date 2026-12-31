import { expect, test } from '@playwright/test'

// Synthetic local receipts. Never query a configured gateway, even in preview.
// Each listing changes at an offset within a reproducible sequence of 24 ticks.
const tickMs = [1613, 1597, 1643, 1681, 1657, 1627]
const steps = [0]
for (let i = 1; i <= 24; i++) steps.push(steps[i - 1] + tickMs[i % tickMs.length])
const duration = steps[24] + 2160
const symbols = ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA']

for (const diagnostics of [false, true]) {
  test(
    diagnostics ? '合成行情到六栋楼的楼高目标' : '默认设置下合成行情到个股卡片价格',
    async ({ page, baseURL, browser }) => {
      test.setTimeout(135000)
      const unexpected: string[] = []
      const reads: number[] = []
      const origin = new URL(baseURL!).origin
      await page.setViewportSize({ width: 1366, height: 906 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      page.on('pageerror', (err) => unexpected.push(err.name))
      await page.clock.install({ time: new Date('2026-12-11T15:00:00Z') })
      await page.routeWebSocket(
        (url) => url.hostname !== '127.0.0.1',
        (socket) => {
          unexpected.push('外部订阅')
          void socket.close()
        },
      )
      let start = 0,
        wall = 0,
        delta = 0
      await page.route('**/*', (route) => {
        const { origin: host, pathname } = new URL(route.request().url())
        if (host !== origin) {
          unexpected.push('外部请求')
          return route.abort()
        }
        if (!pathname.startsWith('/api/')) return route.continue()
        if (pathname === '/api/markets/FX')
          return route.fulfill({
            json: {
              source: 'ECB',
              asOf: '2026-12-11',
              rates: { USD: 1, CNY: 1 / 7.125, HKD: 1 / 7.812 },
            },
          })
        if (
          pathname === '/api/world/US/board' ||
          pathname === '/api/corporate/US/NASDAQ%3Astock%3ANVDA%3AUSD'
        )
          return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
        if (pathname !== '/api/markets/US') {
          unexpected.push(pathname)
          return route.abort()
        }
        const at = Date.now()
        if (!wall) {
          wall = at
          start = Math.round(wall + delta)
        }
        reads.push(at - wall)
        const data = symbols.map((symbol, i) => {
          const id = 'NASDAQ:stock:' + symbol + ':USD'
          const offset = i * 87
          let seq = steps.length - 1
          while (seq > 0 && steps[seq] + offset > at - wall) seq--
          const receivedAtMs = start + (seq ? steps[seq] + offset : -500)
          const price = diagnostics ? 99 + 5 * i + ((seq * 7 + i) % 13) / 6 : 300 + 5 * i + seq
          const q = {
            id,
            mode: 'live',
            source: 'Finnhub',
            price,
            change: 1,
            timestamp: new Date(receivedAtMs - 150).toISOString(),
          }
          return {
            q,
            u: {
              id,
              source: q.source,
              timestamp: q.timestamp,
              price,
              seq: seq + 1,
              generation: 1,
              receivedAtMs,
            },
          }
        })
        return route.fulfill({
          json: {
            rows: data.map((d) => d.q),
            expected: data.length,
            ...(diagnostics
              ? {
                  diagnostics: {
                    session: '9c18792e-3fd7-41b1-a1f9-12cb00ef002f',
                    startedAtMs: start - 1000,
                    updates: data.map((d) => d.u),
                  },
                }
              : {}),
          },
        })
      })
      await page.goto('/?renderer=cpu')
      await page.getByTestId('city').waitFor()
      await page.evaluate(() => document.fonts.ready)
      const events = await page.evaluateHandle((enabled) => {
        const changes: { value: number; at: number }[] = []
        if (!enabled) {
          const watcher = new MutationObserver(() => {
            const node = document.querySelector('.asset-quote .price')
            if (
              !node ||
              document.querySelector('[data-testid="asset-symbol"]')?.textContent !== 'NVDA'
            )
              return
            const value = Number(node.textContent?.replace(/[^.0-9]/g, ''))
            if (value >= 300 && value < 400 && value !== changes.at(-1)?.value)
              changes.push({ value, at: Date.now() })
          })
          watcher.observe(document.body, { childList: true, characterData: true, subtree: true })
        }
        return changes
      }, diagnostics)
      const a = Date.now()
      const local = await page.evaluate(() => Date.now())
      delta = local - (a + Date.now()) / 2
      await page.getByTestId('live').click()
      await expect.poll(() => reads.length).toBeGreaterThan(0)
      const panel = page.getByTestId('feed-latency')
      if (diagnostics) await expect(panel).toBeAttached()
      else await expect(page.locator('.asset-quote .price').first()).toContainText(/3[0-9][0-9]/)
      // Observe a fixed feed window. A slower reader must not get extra samples.
      await page.waitForTimeout(Math.max(0, duration - (Date.now() - wall)))
      expect(unexpected).toEqual([])
      const gaps = reads
        .slice(1)
        .map((t, i) => t - reads[i])
        .sort((a, b) => a - b)
      const expected = 24 * (diagnostics ? 6 : 1)
      let observed: number, p95: number
      if (diagnostics) {
        observed = Number(await panel.getAttribute('data-count'))
        p95 = Number((await panel.textContent())?.match(/目标 P95\s*(\d+) 毫秒/)?.[1])
      } else {
        await expect(panel).toHaveCount(0)
        const visible = (await events.jsonValue()).filter((t) => t.value > 300 && t.value <= 324)
        const samples = visible
          .map((t) => t.at - start - steps[t.value - 300])
          .sort((a, b) => a - b)
        expect(new Set(visible.map((t) => t.value)).size).toBe(visible.length)
        observed = samples.length
        p95 = samples[Math.ceil(observed * 0.95) - 1]
      }
      await events.dispose()
      console.log(
        '本机刷新对照',
        JSON.stringify({
          browser: browser.version(),
          diagnostics,
          expected,
          observed,
          p95,
          reads: reads.length,
          interval: gaps[Math.floor(gaps.length / 2)],
        }),
      )
      expect(observed).toBeGreaterThan(0)
      expect(observed).toBeLessThanOrEqual(expected)
      expect(Number.isFinite(p95)).toBe(true)
      expect(p95).toBeGreaterThanOrEqual(0)
    },
  )
}
