import { expect, test } from '@playwright/test'

test.use({ contextOptions: { reducedMotion: 'reduce' } })

test('看盘和漫游保留筛选与镜头，帝国展示独立的组合表现，只有主动选楼才淡化背景', async ({
  page,
}) => {
  await page.goto('/?renderer=cpu')
  const id = (name: string) => page.getByTestId(name)
  const city = id('city')
  const panel = page.locator('#market-asset-panel')
  await expect(id('mode-desk')).toHaveAttribute('aria-pressed', 'true')
  await expect(city).toHaveAttribute('data-other-opacity', '1')
  await id('sector').click()
  await page.getByRole('button', { name: '信息技术', exact: true }).click()
  await expect(city).toHaveAttribute('data-other-opacity', '1')
  await id('label-NVDA').click()
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  const prior = await city.getAttribute('data-camera')
  await id('rotate').click()
  await expect(city).not.toHaveAttribute('data-camera', prior!)
  await expect(city).toHaveAttribute('data-settled', 'true')
  const camera = await city.getAttribute('data-camera')
  expect(camera).toBeTruthy()
  await id('mode-roam').click()
  await expect(city).toHaveAttribute('data-camera', camera!)
  await expect(id('sector')).toContainText('信息技术')
  await expect(panel).toHaveCount(0)
  await expect(page.locator('footer')).toHaveCount(0)
  await id('label-NVDA').click()
  await expect(panel).toBeVisible()
  await id('mode-empire').click()
  await expect(id('portfolio-strip')).toContainText('累计投资损益')
  await id('mode-desk').click()
  await expect(city).toHaveAttribute('data-camera', camera!)
  await expect(id('sector')).toContainText('信息技术')
  await expect(id('asset-symbol')).toHaveText('NVDA')
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  await id('reset-camera').click()
  await expect(city).toHaveAttribute('data-other-opacity', '1')
  await panel.getByTitle('定位建筑').click()
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  await panel.getByRole('button', { name: '恢复全城', exact: true }).click()
  await expect(city).toHaveAttribute('data-other-opacity', '1')
  await id('label-NVDA').click()
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  await panel.getByTitle('关闭详情').click()
  await expect(city).toHaveAttribute('data-other-opacity', '1')
  await expect(panel).toHaveCount(0)
  await id('full').click()
  await expect(id('labels')).toBeDisabled()
  await expect(page.locator('.tower-label')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(id('labels')).toBeEnabled()
})

test('三页详情复用本地行情、模型和成长档案，支持键盘切换及独立观察与历史入口', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/api/**', (route) => {
    requests.push(new URL(route.request().url()).pathname)
    return route.abort()
  })
  await page.goto('/?renderer=cpu')
  const panel = page.locator('#market-asset-panel')
  const tab = (name: string) => panel.getByRole('tab', { name, exact: true })
  await expect(panel.getByText('今日最高')).toBeVisible()
  await expect(tab('概览')).toHaveAttribute('aria-selected', 'true')
  await tab('概览').press('ArrowRight')
  await expect(tab('图表')).toBeFocused()
  await expect(panel.getByRole('img', { name: /模拟日 K 与成交量/ })).toBeVisible()
  await expect(panel).toContainText('MA20')
  await expect(panel.getByTestId('read-vwap')).toBeVisible()
  await tab('图表').press('End')
  await expect(tab('建筑')).toBeFocused()
  await expect(panel).toContainText('活跃度')
  await expect(panel).toContainText('并行算芯塔')
  await expect(panel).toContainText('起始楼高')
  await panel.getByTitle('向右旋转 45 度').click()
  await expect(panel.getByRole('img')).toHaveAccessibleName(/45 度/)
  for (const [action, title] of [
    ['独立观察', '独立观察'],
    ['查看历史', '建筑历史'],
  ]) {
    await panel.getByRole('button', { name: action, exact: true }).click()
    const modal = page.getByRole('dialog', { name: title, exact: true })
    await expect(modal.getByTestId('building-studio')).toBeVisible()
    await expect(modal.getByRole('button', { name: title, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await modal.getByTitle('关闭', { exact: true }).click()
    await expect(tab('建筑')).toHaveAttribute('aria-selected', 'true')
  }
  await page.getByTestId('market-HK').click()
  await expect(tab('建筑')).toHaveAttribute('aria-selected', 'true')
  await expect(panel).toContainText('滨海连廊双塔')
  expect(requests).toEqual([])
})

test('手机底栏仅有五项，更多入口和行情详情在 320 像素宽度可用', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/?renderer=cpu')
  const rail = page.locator('.rail')
  await expect(rail.getByRole('button')).toHaveCount(5)
  expect(await rail.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await rail.getByRole('button', { name: '更多' }).click()
  const more = page.getByRole('dialog', { name: '更多' })
  for (const name of ['行情表', '全市场版图', '市值 500', '动态城市', 'Dottie', '图例', '帮助']) {
    await expect(more.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 })
  }
  await more.getByTestId('mode-roam').click()
  await expect(page.locator('main.app')).toHaveAttribute('data-workspace', 'roam')
  await expect(page.locator('#market-asset-panel')).toHaveCount(0)
  await rail.getByRole('button', { name: '全球市场' }).click()
  await page.getByRole('tab', { name: '建筑', exact: true }).click()
  await expect(page.getByRole('button', { name: '收起行情' })).toBeVisible()
  await expect(page.locator('.asset-architecture canvas')).toBeVisible()
  expect(
    await page.locator('#market-asset-panel').evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true)
})
