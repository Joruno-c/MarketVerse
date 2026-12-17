import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: 'reduce' } })

test('手机行情展开走势图，保留所选区间和自选，收起后恢复镜头', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  const panel = page.locator('#market-asset-panel')
  const show = panel.getByRole('button', { name: '展开行情' })
  const hide = panel.getByRole('button', { name: '收起行情' })
  const camera = page.locator('.camera')
  await expect(show).toBeInViewport({ ratio: 1 })
  await show.click()
  await expect(hide).toHaveAttribute('aria-expanded', 'true')
  await expect(camera).toBeHidden()
  await expect(panel.getByRole('img', { name: /1D 价格走势/ })).toBeInViewport({ ratio: 1 })
  await panel.getByTitle('加入自选').click()
  await panel.getByRole('button', { name: '1M', exact: true }).click()
  const chart = panel.getByRole('img', { name: /1M 价格走势/ })
  await expect(chart).toBeInViewport({ ratio: 1 })
  await panel.getByTitle('定位建筑').scrollIntoViewIfNeeded()
  await expect(hide).toBeInViewport({ ratio: 1 })
  await hide.click()
  await expect(camera).toBeVisible()
  await expect(show).toHaveAttribute('aria-expanded', 'false')
  await expect(panel.getByTitle('取消自选')).toBeInViewport({ ratio: 1 })
  await show.click()
  await expect(chart).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(show).toBeFocused()
  await expect(camera).toBeVisible()

  await page.setViewportSize({ width: 320, height: 640 })
  await page.getByTestId('market-CN').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('600519.SH')
  await show.click()
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await panel.getByTestId('building-study').locator('summary').click()
  await expect(panel.getByTitle('显示楼体标识')).toBeVisible()
  await hide.click()
  await expect(camera).toBeVisible()
  await panel.getByTitle('关闭详情').click()
  await expect(panel).toHaveCount(0)
})

test('手机展开行情不会自动消耗日线额度，报价过期后保留旧价提示并收起图表', async ({ page }) => {
  const time = Date.parse('2026-12-11T15:00:00Z')
  await page.clock.install({ time: new Date(time) })
  const rows = [
    {
      id: 'NASDAQ:stock:NVDA:USD',
      source: 'EODHD · 公开样本',
      mode: 'delayed',
      price: 142,
      timestamp: '2026-12-11T14:45:00.000Z',
    },
  ]
  const history: string[] = []
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.startsWith('/api/history/')) history.push(path)
    return path === '/api/markets/US'
      ? route.fulfill({ json: { rows, expected: 1, expires: time + 300_000 } })
      : route.fulfill({ status: 503, json: {} })
  })
  await page.goto('/?renderer=cpu')
  await page.getByTestId('live').click()
  const panel = page.locator('#market-asset-panel')
  await expect(panel.locator('.source')).toContainText('延迟行情')
  await panel.getByRole('button', { name: '展开行情' }).click()
  await expect(panel.getByRole('button', { name: '加载日线图' })).toBeInViewport({ ratio: 1 })
  await page.clock.fastForward(300_000)
  await expect(page.getByTestId('quote-frozen')).toBeInViewport({ ratio: 1 })
  await expect(panel.locator('.source')).toContainText('旧报价')
  await expect(panel.locator('.chart')).toHaveCount(0)
  await panel.getByRole('button', { name: '收起行情' }).click()
  await expect(page.locator('.camera')).toBeVisible()
  expect(history).toEqual([])
})
