import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45_000 })
  await expect(city.locator('canvas')).toBeVisible()
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
})

test('无需密钥即可浏览四座模拟城市', async ({ page }, testInfo) => {
  await expect(page.locator('body')).toContainText('模拟')
  await expect(page.getByTestId('label-AAPL')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const path =
    process.env.MARKETVERSE_CAPTURE === '1'
      ? 'docs/screenshots/market.png'
      : testInfo.outputPath('market.png')
  await page.screenshot({ path, animations: 'disabled' })
  await testInfo.attach('market.png', { path, contentType: 'image/png' })
  for (const [market, symbol] of [
    ['HK', '0700.HK'],
    ['CN', '600519.SH'],
    ['CRYPTO', 'BTC'],
    ['US', 'NVDA'],
  ]) {
    await page.getByTestId('market-' + market).click()
    await expect(page.getByTestId('asset-symbol')).toHaveText(symbol)
    await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true')
  }
})

test('选择资产标签、搜索和筛选行业', async ({ page }) => {
  const selected = page.getByTestId('asset-symbol')
  await page.getByTestId('label-AAPL').click()
  await expect(selected).toHaveText('AAPL')
  await expect(page.locator('body')).toContainText('苹果')

  await page.getByPlaceholder('搜索资产代码或名称').fill('MSFT')
  await page.getByRole('button', { name: /MSFT.*微软/ }).click()
  await expect(selected).toHaveText('MSFT')

  const sector = page.getByTestId('sector')
  await sector.click()
  await page.getByRole('button', { name: '信息技术', exact: true }).click()
  await expect(sector).toContainText('信息技术')
})

test('直接点击三维楼体可更新资产面板', async ({ page }) => {
  const canvas = page.getByTestId('city').locator('canvas')
  const target = await page.getByTestId('label-AAPL')
  await expect(target).toBeVisible()
  const label = await target.boundingBox()
  if (!label) throw new Error('找不到苹果楼宇的标签')
  // Aim below the roof label, never at an HTML button or the chart canvas.
  const point = await canvas.evaluate((node, rect) => {
    const x = Math.floor(rect.x + rect.width / 2)
    for (const offset of [70, 95, 55, 120]) {
      const y = Math.floor(rect.y + rect.height + offset)
      if (document.elementFromPoint(x, y) === node) return { x, y }
    }
    throw new Error('苹果楼宇被遮挡')
  }, label)
  await page.mouse.click(point.x, point.y)
  await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
  await expect(page.getByTestId('city')).toHaveAttribute('data-other-opacity', '0.5')
})

async function drag(page: Page, button: 'left' | 'right') {
  const point = await page
    .getByTestId('city')
    .locator('canvas')
    .evaluate((canvas) => {
      const box = canvas.getBoundingClientRect()
      // Exclude labels and floating panels that intercept pointer events.
      for (const u of [0.35, 0.45, 0.25, 0.55]) {
        for (const v of [0.6, 0.7, 0.5, 0.4]) {
          const x = Math.floor(box.x + box.width * u)
          const y = Math.floor(box.y + box.height * v)
          if (document.elementFromPoint(x, y) === canvas) return { x, y }
        }
      }
      throw new Error('找不到可以拖拽的画布位置')
    })
  await page.mouse.move(point.x, point.y)
  await page.mouse.down({ button })
  await page.mouse.move(point.x + 130, point.y + 50, { steps: 6 })
  await page.mouse.up({ button })
}

test('相机可旋转、平移、缩放并复位', async ({ page }) => {
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-camera', /.+/)
  const initial = (await city.getAttribute('data-camera'))!
  for (const action of [
    () => drag(page, 'left'),
    () => drag(page, 'right'),
    () => page.getByTestId('zoom-in').click(),
  ]) {
    await action()
    await expect(city).not.toHaveAttribute('data-camera', initial)
    await page.getByTestId('reset-camera').click()
    await expect(city).toHaveAttribute('data-camera', initial)
  }
})
