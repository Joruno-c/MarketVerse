import { expect, test, type Page } from '@playwright/test'
import type { FxSnapshot, RealRow } from '../packages/shared/src'

// Intercept the local gateway, including unexpected requests, before the app starts.
// The test controls when the next poll changes so slow rendering cannot skip the first price.
async function openOffline(page: Page) {
  const state = { tick: false, hkEnabled: false, calls: [] as string[] }
  const now = Math.floor(Date.now() / 1000) - 30
  const day = Math.floor(now / 86400) * 86400
  const iso = (seconds: number) => new Date(seconds * 1000).toISOString()
  const fx: FxSnapshot = {
    source: 'ECB（经 Frankfurter）每日参考汇率 · 交叉折算',
    asOf: iso(day).slice(0, 10),
    rates: { USD: 1, CNY: 1 / 7.125, HKD: 1 / 7.812 },
  }
  const coin = (symbol: string, price: number, change: number): RealRow => ({
    id: 'DEMO:crypto:' + symbol + ':USD',
    source: 'Kraken',
    mode: 'live',
    price,
    change,
    timestamp: iso(now + Number(state.tick)),
    volume: 120,
    turnover24h: price * 120,
  })
  const apple: RealRow = {
    id: 'NASDAQ:stock:AAPL:USD',
    price: 201.77,
    change: -1.41,
    volume: 50000,
    source: 'EODHD · 公开样本',
    timestamp: iso(now - 900),
    mode: 'delayed',
  }
  const tencent: RealRow = {
    id: 'HKEX:stock:0700.HK:HKD',
    price: 505.75,
    change: 1.08,
    volume: 85000,
    source: 'Tushare · 港股日终',
    timestamp: iso(day),
    mode: 'delayed',
  }

  await page.route('**/*', async (route) => {
    const request = route.request()
    const { hostname, pathname, search } = new URL(request.url())
    if (hostname !== '127.0.0.1') return route.abort()
    if (!pathname.startsWith('/api/')) return route.continue()
    if (pathname.startsWith('/api/corporate/')) return route.fulfill({ status: 503, json: {} })
    state.calls.push(pathname)
    expect(request.method()).toBe('GET')
    expect(request.headers()['x-marketverse']).toBe('1')
    if (/^\/api\/world\/(US|CN|HK)\/board$/.test(pathname)) {
      expect(search).toBe('?mode=public&since=0')
      return route.fulfill({ status: 503, json: { error: '目录暂不可用' } })
    }
    expect(search).toBe('')
    const snapshot = (rows: RealRow[], expected: number) =>
      route.fulfill({ json: { rows, expected } })
    switch (pathname) {
      case '/api/markets/CRYPTO':
        return snapshot(
          [
            state.tick ? coin('BTC', 69500, 2.15) : coin('BTC', 67450, -2.25),
            ...(state.tick ? [coin('ETH', 2350, 1.81)] : []),
            coin('SOL', 142.32, -0.62),
          ],
          48,
        )
      case '/api/markets/FX':
        return route.fulfill({ json: fx })
      case '/api/markets/US':
        return snapshot([apple], 4)
      case '/api/markets/HK':
      case '/api/markets/CN': {
        const hk = pathname.endsWith('/HK')
        if (hk && state.hkEnabled) return snapshot([tencent], 6)
        const key = hk ? 'TUSHARE_TOKEN' : 'EODHD_API_TOKEN'
        return route.fulfill({
          status: 503,
          json: {
            code: 'unconfigured',
            error: '需要有效的数据授权。请在本机 .env 中填写 ' + key + ' 并重启。',
          },
        })
      }
      case '/api/history/CRYPTO/BTC/1D':
        return route.fulfill({
          json: {
            points: [
              { time: now - 600, value: 68000 },
              { time: now - 300, value: 67300 },
            ],
          },
        })
      case '/api/history/US/AAPL/1Y':
        return route.fulfill({
          json: {
            points: [
              { time: day - 172800, value: 199.4 },
              { time: day - 86400, value: 201.3 },
            ],
          },
        })
      default:
        throw new Error('未预期的本机请求 ' + pathname)
    }
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  return state
}

test('离线模拟无需行情请求，按市值与按价格切换保留原有地块', async ({ page }) => {
  const state = await openOffline(page)
  const height = page.getByTestId('height')
  const nvda = page.getByTestId('label-NVDA')
  await expect(height).toHaveText('按价格')
  await expect(nvda).toBeVisible()
  const grid = (await nvda.getAttribute('data-grid'))!
  const priceHeight = (await nvda.getAttribute('data-height'))!
  await height.click()
  await expect(height).toHaveText('按市值')
  await expect(nvda).not.toHaveAttribute('data-height', priceHeight)
  await expect(nvda).toHaveAttribute('data-grid', grid)
  await height.click()
  await expect(nvda).toHaveAttribute('data-height', priceHeight)
  await page.getByRole('button', { name: '1M', exact: true }).click()
  await expect(page.getByRole('img', { name: /1M 价格走势/ })).toBeVisible()
  expect(state.calls).toEqual([])
})

test('实时轮询更新价格、图表和楼高，新增资产不挤占地块，汇率可核对', async ({ page }) => {
  const state = await openOffline(page)
  await page.getByTestId('market-CRYPTO').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('BTC')
  expect(state.calls).toEqual([])
  await page.getByTestId('live').click()
  const btc = page.getByTestId('label-BTC')
  const sol = page.getByTestId('label-SOL')
  const badge = page.getByTestId('feed-status')
  await expect(badge).toContainText('Kraken 实时 · 2/48')
  await expect(page.getByTestId('asset-symbol')).toHaveText('BTC')
  await expect(page.getByTestId('height')).toHaveCount(0)
  await expect(page.getByRole('img', { name: /1D 价格走势.*68,000.00 至 67,450.00/ })).toBeVisible()
  const before = Number(await btc.getAttribute('data-height'))
  const btcGrid = (await btc.getAttribute('data-grid'))!
  const solGrid = (await sol.getAttribute('data-grid'))!
  state.tick = true
  await expect(badge).toContainText('Kraken 实时 · 3/48')
  await expect(page.locator('.detail .price')).toContainText('$69,500.00')
  await expect(page.getByRole('img', { name: /1D 价格走势.*68,000.00 至 69,500.00/ })).toBeVisible()
  expect(Number(await btc.getAttribute('data-height'))).toBeGreaterThan(before)
  await expect(btc).toHaveAttribute('data-grid', btcGrid)
  await expect(sol).toHaveAttribute('data-grid', solGrid)
  await badge.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('行情与外汇')
  await expect(dialog).toContainText('ECB')
  await expect(dialog).toContainText('7.12500')
  await expect(dialog).toContainText('7.81200')
  expect(state.calls).not.toContain('/api/markets/US')
})

test('股票按需加载日线，缺少授权时清空行情，恢复后可返回模拟', async ({ page }) => {
  const state = await openOffline(page)
  const live = page.getByTestId('live')
  const symbol = page.getByTestId('asset-symbol')
  const source = page.locator('.detail .source')
  await expect(symbol).toHaveText('NVDA')
  await live.click()
  // The public sample has no NVDA. Stay on US and show the first priced stock.
  await expect(page.getByTestId('market-US')).toHaveAttribute('aria-pressed', 'true')
  await expect(symbol).toHaveText('AAPL')
  await expect(page.getByTestId('quote-fallback')).toContainText(/NVDA.*AAPL/)
  await expect(source).toContainText('EODHD · 公开样本 · 延迟行情')
  await expect(page.locator('.detail .price')).toContainText('$201.77')
  expect(state.calls).not.toContain('/api/history/US/AAPL/1Y')
  await page.getByRole('button', { name: '加载日线图' }).click()
  await expect(page.getByRole('img', { name: /1Y 价格走势.*199.40 至 201.30/ })).toBeVisible()
  for (const [market, key] of [
    ['CN', 'EODHD_API_TOKEN'],
    ['HK', 'TUSHARE_TOKEN'],
  ]) {
    await page.getByTestId('market-' + market).click()
    await expect(page.getByRole('status')).toContainText(key)
    await expect(page.getByTestId('city')).toHaveAttribute('data-count', '0')
    await expect(symbol).toHaveCount(0)
    await expect(page.locator('footer button')).toHaveCount(0)
  }
  state.hkEnabled = true
  await page.getByTestId('feed-status').click()
  await page.getByRole('button', { name: '刷新股票与外汇' }).click()
  await page.keyboard.press('Escape')
  await expect(symbol).toHaveText('0700.HK')
  await expect(source).toContainText('Tushare · 港股日终 · 收盘行情')
  await expect(page.locator('.detail .price')).toContainText('HK$505.75')
  await live.click()
  await expect(live).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('market-HK')).toHaveAttribute('aria-pressed', 'true')
  await expect(symbol).toHaveText('0700.HK')
  await expect(source).toContainText('模拟数据')
  await expect(page.getByTestId('feed-status')).toHaveCount(0)
  expect(state.calls.some((path) => path.includes('/CRYPTO'))).toBe(false)
})

test('美股切换行情保留选股，只更新已订阅报价，不调用延迟源的日线', async ({ page }) => {
  const state = await openOffline(page)
  const tradingTime = '2026-12-11T15:00:00.000Z'
  await page.clock.setFixedTime(new Date(tradingTime))
  let price = 211
  await page.route('**/api/markets/US', (route) =>
    route.fulfill({
      json: {
        expected: 6,
        rows: [
          {
            id: 'NASDAQ:stock:NVDA:USD',
            mode: 'live',
            source: 'Finnhub',
            price: 189,
            change: 1,
            timestamp: tradingTime,
          },
          {
            id: 'NASDAQ:stock:AAPL:USD',
            mode: 'live',
            source: 'Finnhub',
            price,
            change: price - 210,
            timestamp: tradingTime,
          },
        ],
      },
    }),
  )
  const search = page.getByPlaceholder('搜索资产代码或名称')
  const selected = page.getByTestId('asset-symbol')
  const live = page.getByTestId('live')
  await search.fill('AAPL')
  await search.press('Enter')
  await expect(selected).toHaveText('AAPL')
  expect(state.calls).toEqual([])
  await live.click()
  await expect(page.getByTestId('feed-status')).toContainText('Finnhub 实时 · 2/6')
  await page.getByTestId('feed-status').click()
  await expect(page.getByTestId('missing-us')).toContainText('一分钟后尝试补取缺失的快照')
  await page.keyboard.press('Escape')
  await expect(selected).toHaveText('AAPL')
  await expect(page.getByTestId('quote-fallback')).toHaveCount(0)
  await expect(page.locator('.detail .price')).toContainText('$211.00')
  const apple = page.getByTestId('label-AAPL')
  const original = Number(await apple.getAttribute('data-height'))
  expect(original).toBeGreaterThan(0)
  price = 213
  await expect(page.locator('.detail .price')).toContainText('213.00')
  expect(Number(await apple.getAttribute('data-height'))).toBeGreaterThan(original)
  await expect(page.getByText(/此来源未接入历史日线/)).toBeVisible()
  expect(state.calls.some((path) => path.startsWith('/api/history/US/'))).toBe(false)
  expect(state.calls.some((path) => path.includes('/CRYPTO'))).toBe(false)
  await live.click()
  await expect(page.locator('.detail .source')).toContainText('模拟数据')
  await expect(selected).toHaveText('AAPL')
})

test('加密推送离线时说明如何恢复，重连后清除告警且不要求个人密钥', async ({ page }) => {
  await openOffline(page)
  let offline = true
  await page.route('**/api/markets/CRYPTO', (r) =>
    offline
      ? r.fulfill({ status: 503, json: { code: 'offline', stream: true, retryAfterMs: 3000 } })
      : r.fallback(),
  )
  await page.getByTestId('market-CRYPTO').click()
  await page.getByTestId('live').click()
  const badge = page.getByTestId('feed-status')
  await expect(badge).toContainText('等待重连')
  await badge.click()
  await expect(page.getByTestId('kraken-reconnect')).toContainText('无需填写密钥')
  await expect(page.getByTestId('quote-setup')).toBeHidden()
  await expect(
    page.getByRole('region', { name: '精选行情' }).getByTestId('quote-setup'),
  ).toHaveCount(0)
  offline = false
  await expect(page.getByTestId('quote-mode')).toHaveText('实时')
  await expect(page.getByTestId('kraken-reconnect')).toHaveCount(0)
  await expect(page.getByTestId('quote-coverage')).toContainText('2/48')
})

async function visibility(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: next })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
}

test('行情请求未完成时反复切前台也只有一条轮询，返回后不用等待后台十秒间隔', async ({ page }) => {
  await openOffline(page)
  const requests: number[] = []
  let resume!: () => void
  const pause = new Promise<void>((ok) => {
    resume = ok
  })
  await page.route('**/api/markets/US', async (route) => {
    const call = requests.push(Date.now())
    if (call === 1) await pause
    await route.fulfill({
      json: {
        expected: 6,
        rows: [
          {
            id: 'NASDAQ:stock:NVDA:USD',
            price: call === 1 ? 189 : 192,
            source: 'Finnhub',
            mode: 'live',
            timestamp: new Date().toISOString(),
            change: 1,
          },
        ],
      },
    })
  })
  await page.getByTestId('live').click()
  await expect.poll(() => requests.length).toBe(1)
  for (const hidden of [true, false, true, false, true]) await visibility(page, hidden)
  resume()
  await expect(page.locator('.detail .price')).toContainText('189.00')
  expect(requests.length).toBe(1)
  const returned = Date.now()
  await visibility(page, false)
  await expect.poll(() => requests.length, { timeout: 7000 }).toBeGreaterThan(1)
  expect(requests[1] - returned).toBeLessThan(7000)
  await expect(page.locator('.detail .price')).toContainText('192.00')
})

test('限流不会重复轮询，重试只接收恢复后的新价', async ({ page }) => {
  await openOffline(page)
  let calls = 0
  let throttled = 0
  let recovered = 0
  await page.route('**/api/markets/US', (route) => {
    calls++
    if (calls === 2) {
      throttled = Date.now()
      return route.fulfill({
        status: 429,
        json: { stream: true, code: 'throttled', retryAfterMs: 4500 },
      })
    }
    if (calls === 3) recovered = Date.now()
    return route.fulfill({
      json: {
        expected: 6,
        rows: [
          {
            id: 'NASDAQ:stock:NVDA:USD',
            price: calls === 1 ? 189 : 191,
            source: 'Finnhub',
            mode: 'live',
            timestamp: new Date().toISOString(),
            change: 1,
          },
        ],
      },
    })
  })
  await page.getByTestId('live').click()
  await expect(page.locator('.detail .price')).toContainText('189.00')
  await expect.poll(() => throttled).toBeGreaterThan(0)
  for (const hidden of [true, false, true, false]) await visibility(page, hidden)
  await expect(page.locator('.detail .price')).toContainText('191.00')
  expect(recovered - throttled).toBeGreaterThanOrEqual(4500)
})
