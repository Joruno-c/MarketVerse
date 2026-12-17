import { expect, test } from '@playwright/test'

test('真实行情下新建组合、断线后保留持仓并恢复估值', async ({ page }) => {
  let price = 42000
  const paths = new Set<string>()
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    paths.add(url.pathname + url.search)
    if (url.pathname === '/api/markets/CRYPTO' && price) {
      return route.fulfill({
        json: {
          expected: 1,
          rows: [
            {
              id: 'DEMO:crypto:BTC:USD',
              price,
              mode: 'live',
              source: '测试报价',
              timestamp: new Date().toISOString(),
              change: 2.8,
            },
          ],
        },
      })
    }
    return route.fulfill({ status: 503, json: { error: '当前测试数据缺失' } })
  })
  await page.goto('/')
  await page.getByTestId('market-CRYPTO').click()
  await page.getByTestId('live').click()
  await expect(page.locator('.detail .source')).toContainText('测试报价 · 实时行情')
  expect(paths.has('/api/markets/US')).toBe(false)
  await page.getByRole('button', { name: '添加至持仓' }).click()
  const pending = page.getByTestId('valuation-pending')
  const total = page.getByTestId('total')
  await expect(pending).toBeVisible()
  await expect(total).toHaveCount(0)
  await page.getByTestId('create-priced-city').click()
  await page.getByTestId('city-name').fill('比特币城')
  await page.getByTestId('save').click()
  await expect(page.getByTestId('asset')).toHaveValue(/:BTC:/)
  await expect(page.getByTestId('asset').locator('option')).toHaveCount(1)
  await expect(page.getByTestId('price')).toHaveValue('42000')
  await page.getByTestId('quantity').fill('0.25')
  await page.getByTestId('save').click()
  await expect(total).toHaveText('$10,500.00')
  await page.getByTestId('save-snapshot').click()
  await expect(page.getByText('立即回看')).toBeVisible()
  const before = new Set(paths)
  price = 0
  await expect(pending).toBeVisible()
  await expect(total).toHaveCount(0)
  await expect(page.locator('.quote-status')).toContainText('0.25 份')
  await expect(page.getByTestId('save-snapshot')).toBeDisabled()
  await page.getByTestId('replay').click()
  await expect(page.getByTestId('replay-total')).toHaveText('$10,500.00')
  await page.getByTestId('track-shots').click()
  await expect(page.getByTestId('frame-title')).toHaveText('行情估值')
  price = 44000
  await expect(page.getByTestId('replay-total')).toHaveText('$10,500.00')
  await page.getByTestId('replay-close').click()
  await expect(total).toHaveText('$11,000.00')
  await page.getByTestId('dashboard').click()
  await expect(page.getByTestId('profit')).toHaveText('$500.00')
  expect(paths).toEqual(before)
})
