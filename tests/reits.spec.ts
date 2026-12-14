import { test, expect } from '@playwright/test'
import { reitBoard } from './reitBoard'

const board = reitBoard(25)

test('公募 REIT 按名称主题分街区，只读地块不会调用股票资料、日历或记账', async ({ page }) => {
  const id = (key: string) => page.getByTestId(key)
  const calls: string[] = []
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/world/CN/board') return route.fulfill({ json: board })
    calls.push(path)
    return route.fulfill({ status: 503, json: { error: '本机模拟' } })
  })
  await page.goto('/#atlas-CN')
  await page.locator('[data-name="房地产"]').click()
  await expect(id('city')).toHaveAttribute('data-count', '25')
  await expect(id('city')).toHaveAttribute('data-settled', 'true')
  await expect(id('atlas-detail')).toContainText('不动产投资信托')
  for (const key of [
    'atlas-add',
    'atlas-history',
    'calendar-open',
    'stock-snapshot',
    'atlas-consult',
  ]) {
    await expect(id(key)).toHaveCount(0)
  }
  if (process.env.MARKETVERSE_CAPTURE === '1') {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: '.cache/082-reits.png' })
  }
  await page.getByLabel('细分行业').selectOption('名称主题 · 高速公路')
  await expect(id('city')).toHaveAttribute('data-count', '3')
  await expect(id('atlas-detail')).toContainText('高速公路（模拟）')
  expect(calls).toEqual([])
})
