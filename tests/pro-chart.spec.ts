import { expect, test, type Page } from '@playwright/test'
import type { RealRow } from '../packages/shared/src'

const now = Date.parse('2026-12-11T15:00:00Z')
const apple: RealRow = {
  id: 'NASDAQ:stock:AAPL:USD',
  mode: 'delayed',
  source: 'EODHD · 公开样本',
  price: 202,
  timestamp: '2026-12-11T14:45:00Z',
}
const amazon: RealRow = { ...apple, id: 'NASDAQ:stock:AMZN:USD', price: 221 }
const bars = Array.from({ length: 35 }, (_, i) => ({
  time: now / 1000 - 15 * 3600 - (35 - i) * 86400,
  open: 100 + i,
  high: 106 + i,
  low: 97 + i,
  close: 103 + i,
  volume: 2500 + i,
}))
const points = bars.map(({ time, close }) => ({ time, value: close }))

test('加密日线在 UTC 跨日后仍冻结未收盘的末柱，手动更新失败保留旧图，重试加载已结算日', async ({
  page,
}) => {
  const { button, plot, panel, errors } = await open(page)
  let clock = Date.parse('2026-12-11T23:59:30Z')
  const boundary = Date.parse('2026-12-11') / 1000
  const full = [...bars, { time: boundary, open: 138, high: 142, low: 134, close: 140, volume: 86 }]
  await page.clock.setFixedTime(new Date(clock))
  let loads = 0
  await page.route('**/api/markets/CRYPTO', (route) =>
    route.fulfill({
      json: {
        expected: 48,
        rows: [
          {
            id: 'DEMO:crypto:BTC:USD',
            mode: 'live',
            source: 'Kraken',
            price: 150,
            timestamp: new Date(clock).toISOString(),
          },
        ],
      },
    }),
  )
  await page.route('**/api/history/CRYPTO/BTC/1D', (route) =>
    route.fulfill({
      json: {
        points: [
          { time: boundary - 600, value: 139 },
          { time: boundary - 300, value: 143 },
        ],
      },
    }),
  )
  await page.route('**/api/history/CRYPTO/BTC/1Y', (route) => {
    loads++
    if (loads === 2) return route.fulfill({ status: 503, json: { code: 'offline' } })
    return route.fulfill({
      json: {
        closedBefore: loads === 1 ? boundary : boundary + 86400,
        bars: full,
        points: full.map(({ time, close }) => ({ time, value: close })),
      },
    })
  })
  await page.getByTestId('market-CRYPTO').click()
  await page.getByTestId('live').click()
  await expect(page.getByTestId('feed-status')).toContainText('Kraken')
  await page.getByRole('button', { name: '专业 K 线', exact: true }).click()
  await button('加载日线').click()
  await expect(plot).toHaveAttribute('aria-valuemax', '35')
  clock += 90000
  await page.clock.setFixedTime(new Date(clock))
  await expect(plot).toHaveAttribute('aria-valuemax', '35')
  expect(loads).toBe(1)
  await button('检查更新').click()
  await expect(panel).toContainText('已保留上次结果')
  await expect(plot).toHaveAttribute('aria-valuemax', '35')
  await button('检查更新').click()
  await expect(plot).toHaveAttribute('aria-valuemax', '36')
  await plot.press('End')
  await expect(plot).toHaveAttribute('aria-valuetext', /收 140\.00/)
  expect(loads).toBe(3)
  expect(errors).toEqual([])
})

async function open(page: Page, rows?: RealRow[]) {
  const calls: string[] = []
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/*', (route) => {
    const { hostname, pathname } = new URL(route.request().url())
    if (hostname !== '127.0.0.1') return route.abort()
    if (!pathname.startsWith('/api/')) return route.continue()
    calls.push(pathname)
    if (pathname === '/api/markets/US' && rows)
      return route.fulfill({ json: { rows, expected: 4 } })
    if (pathname === '/api/markets/FX')
      return route.fulfill({
        json: { source: 'ECB', asOf: '2026-12-11', rates: { USD: 1, CNY: 0.14, HKD: 0.128 } },
      })
    if (pathname === '/api/history/US/AAPL/1Y') return route.fulfill({ json: { points, bars } })
    if (pathname === '/api/history/US/AMZN/1Y') return route.fulfill({ json: { points } })
    return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
  })
  await page.goto('/?renderer=cpu')
  if (rows) {
    await page.getByTestId('live').click()
    await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
  }
  const panel = page.getByTestId('pro-chart')
  return {
    panel,
    errors,
    calls,
    plot: panel.getByTestId('pro-plot'),
    button: (name: string) => panel.getByRole('button', { name, exact: true }),
    histories: () => calls.filter((path) => path.startsWith('/api/history/')),
  }
}

test('离线 K 线切换周期、主副指标与十字线，键盘可读取每个数据点', async ({ page }) => {
  const { panel, button, plot, errors, calls } = await open(page)
  await page.getByRole('button', { name: '专业 K 线', exact: true }).click()
  await expect(panel).toContainText('离线模拟')
  await expect(plot).toHaveAttribute('aria-valuemax', '252')
  await expect(plot.locator('canvas').first()).toBeVisible()
  await plot.press('Home')
  await expect(plot).toHaveAttribute('aria-valuenow', '1')
  await plot.press('ArrowRight')
  await expect(plot).toHaveAttribute('aria-valuenow', '2')
  await button('MACD').click()
  await expect(plot).toHaveAttribute('aria-valuenow', '2')
  await button('成交量').click()
  await plot.press('ArrowLeft')
  await expect(plot).toHaveAttribute('aria-valuenow', '1')
  await plot.press('End')
  await expect(plot).toHaveAttribute('aria-valuenow', '252')
  await button('放大图表').click()
  await button('全部').click()
  await button('BOLL').click()
  await expect(panel).toContainText('上轨')
  await button('MACD').click()
  await expect(panel).toContainText('DEA')
  await button('周 K').click()
  await expect(panel).toContainText('首尾周期')
  await button('RSI').click()
  await expect(panel).toContainText('RSI14')
  await button('月 K').click()
  await expect(button('RSI')).toBeDisabled()
  await button('日 K').click()
  await button('成交量').click()
  await expect(button('成交量')).toHaveAttribute('aria-pressed', 'true')
  expect(calls).toEqual([])
  expect(errors).toEqual([])
})

test('手机从分时直接打开模拟曲线，切换均价和日线，图表不横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { panel, button, plot, errors, calls } = await open(page)
  await page.getByRole('button', { name: '展开行情' }).click()
  await page.getByRole('button', { name: '分时', exact: true }).click()
  await expect(button('分时')).toHaveAttribute('aria-pressed', 'true')
  await expect(plot).toHaveAttribute('aria-valuemax', '96')
  await expect(panel).toContainText('样本均价')
  await button('均价').click()
  await expect(panel).not.toContainText('样本均价')
  await button('日 K').click()
  await expect(plot).toHaveAttribute('aria-valuemax', '252')
  await page.setViewportSize({ width: 320, height: 680 })
  await expect.poll(() => panel.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
  expect(calls).toEqual([])
  expect(errors).toEqual([])
})

test('模拟网关按需读取 OHLCV，不拼接延迟报价，缺量价降级收盘线，分时无样本不补价', async ({
  page,
}) => {
  const { panel, button, plot, histories, errors } = await open(page, [apple, amazon])
  await page.getByRole('button', { name: '专业 K 线', exact: true }).click()
  await expect(button('加载日线')).toBeVisible()
  expect(histories()).toEqual([])
  await button('加载日线').click()
  await expect(plot).toHaveAttribute('aria-valuemax', '35')
  await expect(plot).toHaveAccessibleName(/AAPL 开高低收/)
  await button('检查更新').click()
  await expect(panel).toContainText('未发起新请求')
  expect(histories()).toEqual(['/api/history/US/AAPL/1Y'])
  await page.setViewportSize({ width: 320, height: 680 })
  await expect(button('检查更新')).toBeVisible()
  await expect.poll(() => panel.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
  await page.setViewportSize({ width: 1600, height: 960 })
  await plot.press('End')
  await expect(plot).toHaveAttribute('aria-valuetext', /收 137\.00/)
  await expect(plot).toHaveAttribute('aria-valuetext', /量 2,?534/)
  await button('周 K').click()
  await expect(panel).toContainText('首尾周期')
  await button('分时').click()
  await expect(panel).toContainText('两次不同时间报价')
  await expect(plot).toHaveCount(0)
  expect(histories()).toEqual(['/api/history/US/AAPL/1Y'])
  await page.getByLabel('图表证券').selectOption(amazon.id)
  await button('加载日线').click()
  await expect(plot).toHaveAccessibleName(/AMZN 收盘走势/)
  await expect(panel).toContainText('仅显示收盘线')
  await expect(button('成交量')).toBeDisabled()
  await page.getByLabel('图表证券').selectOption(apple.id)
  await expect(plot).toHaveAccessibleName(/AAPL 开高低收/)
  expect(histories()).toEqual(['/api/history/US/AAPL/1Y', '/api/history/US/AMZN/1Y'])
  expect(errors).toEqual([])
})

test('模拟 Finnhub 完成分钟与当前成交可以联动，日线不可用时不自动换源', async ({ page }) => {
  const { panel, button, plot, histories, errors } = await open(page, [
    {
      ...apple,
      mode: 'live',
      source: 'Finnhub',
      timestamp: new Date(now).toISOString(),
      recent: {
        id: apple.id,
        market: 'US',
        source: 'Finnhub',
        unit: 'shares',
        coverage: 'Finnhub:US:trades-v1',
        basis: 'raw',
        bars: [
          { start: now - 120000, close: 198, volume: 150 },
          { start: now - 60000, close: 199, volume: 200 },
        ],
      },
    },
  ])
  await page.getByRole('button', { name: '分时', exact: true }).click()
  await expect(plot).toHaveAttribute('aria-valuemax', '3')
  await plot.press('Home')
  await expect(plot).toHaveAttribute('aria-valuetext', /09:58:00.*198\.00.*150/)
  await plot.press('End')
  await expect(plot).toHaveAttribute('aria-valuetext', /10:00:00.*202\.00/)
  await button('日 K').click()
  await expect(panel).toContainText('没有接入历史日线')
  expect(histories()).toEqual([])
  expect(errors).toEqual([])
})
