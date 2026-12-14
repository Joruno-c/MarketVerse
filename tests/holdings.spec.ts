import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('按持仓价值建楼，模拟拆股创建独立副本，数量与成本在重载、回放及备份中保持一致', async ({
  page,
}, testInfo) => {
  const id = (s: string) => page.getByTestId(s)
  const enter = () => page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await enter()
  await id('new-city').click()
  await id('city-name').fill('体验城')
  await id('initial-cash').fill('2000')
  await id('save').click()
  const cash = id('label-现金')
  await expect(cash).toHaveAttribute('data-height', /[0-9]/)
  const initialCashHeight = Number(await cash.getAttribute('data-height'))
  await id('record').click()
  await id('quantity').fill('10')
  await id('price').fill('184.62')
  await id('save').click()
  await expect(id('total')).toHaveText('$2,000.00')
  await expect
    .poll(async () => Number(await cash.getAttribute('data-height')))
    .toBeLessThan(initialCashHeight)
  await expect(id('position-causes')).toContainText('持仓数量$1,846.20')
  await expect(id('quality')).toContainText('分钟量')
  const base = await id('label-NVDA').getAttribute('data-height')
  expect(base).toMatch(/[0-9]/)
  await page.screenshot({
    path:
      process.env.MARKETVERSE_CAPTURE === '1'
        ? 'docs/screenshots/holding-value.png'
        : testInfo.outputPath('holding-value.png'),
  })
  const original = await id('portfolio').inputValue()
  await id('split-NVDA').click()
  await expect(id('split-preview')).toContainText('10 → 20')
  await expect(id('split-save')).toBeDisabled()
  await id('already-adjusted').check()
  await expect(id('split-preview')).toContainText('10 → 10')
  await id('already-adjusted').uncheck()
  await id('split-confirm').check()
  await expect(id('split-save')).toBeInViewport()
  expect((await id('split-confirm').boundingBox())!.width).toBeLessThan(30)
  await page.screenshot({
    path:
      process.env.MARKETVERSE_CAPTURE === '1'
        ? 'docs/screenshots/split.png'
        : testInfo.outputPath('split.png'),
  })
  await id('split-save').click()
  await expect(id('portfolio')).not.toHaveValue(original)
  await expect(id('total')).toHaveText('$2,000.00')
  await expect(id('label-NVDA')).toHaveAttribute('data-height', base!)
  await page.reload()
  await enter()
  await expect(id('portfolio').locator('option:checked')).toContainText('拆股演示')
  await id('label-NVDA').click()
  await expect(id('held-NVDA')).toContainText('20 份 · 均价 92.31 USD')
  await id('replay').click()
  await expect(id('event-info')).toContainText('1 拆 2')
  await expect(id('replay-total')).toHaveText('$2,000.00')
  await expect(id('replay-profit')).toHaveText('$0.00')
  await page.getByTitle('上一步').click()
  await expect(id('event-info')).toContainText('10 份')
  await id('replay-close').click()
  const download = page.waitForEvent('download')
  await id('export').click()
  const backup = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(backup.version).toBe(3)
  expect(backup.portfolio.transactions).toHaveLength(3)
  expect(backup.portfolio.transactions[2].split).toMatchObject({ mode: 'demo', factor: '2' })
  await id('portfolio').selectOption(original)
  await id('label-NVDA').click()
  await expect(id('held-NVDA')).toContainText('10 份 · 均价 184.62 USD')
})

test('本机网关测试报价下确认真实持仓拆股，保留拆股后单价，拒绝重复登记', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  const timestamp = new Date(Date.now() - 30000).toISOString()
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (!['/api/markets/US', '/api/markets/CRYPTO'].includes(path))
      return route.fulfill({ status: 503, json: { error: '无测试报价' } })
    return route.fulfill({
      json: {
        expected: 1,
        rows: [
          {
            id: path.endsWith('/US') ? 'NASDAQ:stock:NVDA:USD' : 'DEMO:crypto:BTC:USD',
            mode: 'live',
            source: '本地测试报价',
            price: 50,
            change: 0,
            timestamp,
          },
        ],
      },
    })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await id('live').click()
  await id('market-US').click()
  await expect(id('asset-symbol')).toHaveText('NVDA')
  await page.getByRole('button', { name: '添加至持仓' }).click()
  await id('create-priced-city').click()
  await id('city-name').fill('测试拆股')
  await id('save').click()
  await expect(id('asset')).toHaveValue(/:NVDA:/)
  await id('quantity').fill('10')
  await id('price').fill('100')
  await id('event-time').fill('2025-05-10T09:30')
  await id('save').click()
  await expect(id('total')).toHaveText('$500.00')
  const original = await id('portfolio').inputValue()
  await id('split-NVDA').click()
  await expect(id('split-preview')).toContainText('10 → 20')
  await id('split-code').fill('test-event')
  await id('split-confirm').check()
  await id('split-save').click()
  await expect(id('portfolio')).toHaveValue(original)
  await expect(id('total')).toHaveText('$1,000.00')
  await expect(id('held-NVDA')).toContainText('20 份 · 均价 50 USD')
  await id('split-NVDA').click()
  await id('split-code').fill('test-event')
  await id('split-confirm').check()
  await id('split-save').click()
  await expect(page.getByRole('alert')).toContainText('不会重复调整')
  await page.keyboard.press('Escape')
  await id('dashboard').click()
  await expect(id('profit')).toHaveText('$0.00')
  await expect(page.locator('.ledger')).toContainText('test-event')
})
