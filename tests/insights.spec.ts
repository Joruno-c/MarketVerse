import { expect, test, type Page } from '@playwright/test'

function checkGraphics(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 300))
  })
  return errors
}
async function snap(page: Page, name: string) {
  if (process.env.MARKETVERSE_CAPTURE === '1')
    await page.screenshot({ path: 'docs/screenshots/' + name + '.png' })
}
test('三个金融图层独立变化，拆股可比高度稳定，缺量与断线不会伪造数值', async ({ page }) => {
  const errors = checkGraphics(page)
  const requests: string[] = []
  page.on('request', (r) => {
    if (!r.url().startsWith('http://127.0.0.1:') || r.url().includes('/api/'))
      requests.push(r.url())
  })
  const id = (k: string) => page.getByTestId(k)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#insights')
  const city = id('city')
  await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await expect(id('study-volatility')).toHaveText('1.25%')
  await expect(id('study-turnover')).toHaveText('3.25%')
  await expect(id('study-vwap')).toHaveText('≈ $90.32')
  await expect(page.locator('.vwap-flag')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await snap(page, 'insights')
  const data = async (k: string) => Number(await city.getAttribute('data-' + k))
  const height = await data('drawn-height'),
    activity = await data('drawn-busy'),
    line = await data('vwap')
  expect(line).toBeGreaterThan(height)
  await id('indicator-method').click()
  await expect(id('indicator-details')).toContainText('14 个对数收益率样本')
  await expect(id('indicator-details')).toContainText('总股本')
  await expect(id('indicator-details')).toContainText('近似')
  await snap(page, 'indicators-detail')
  await page.keyboard.press('Escape')
  await id('demo-volatility').fill('0')
  await expect(id('study-volatility')).toHaveText('0.00%')
  expect(await data('vwap')).toBeCloseTo(line)
  await id('demo-turnover').fill('0')
  await expect(city).toHaveAttribute('data-turnover', '0')
  await id('demo-deviation').fill('5')
  await expect(id('study-vwap')).toHaveText('≈ $80.00')
  const ref = await data('vwap')
  expect(ref).toBeLessThan(height)
  expect(await data('drawn-height')).toEqual(height)
  expect(await data('drawn-busy')).toEqual(activity)
  await id('layer-vwap').click()
  await expect(page.locator('.vwap-flag')).toHaveCount(0)
  await id('layer-vwap').click()
  await id('lab-advanced').click()
  await id('lab-split').click()
  await id('lab-insights').click()
  await expect(id('study-vwap')).toHaveText('≈ $40.00')
  expect(await data('vwap')).toBeCloseTo(ref)
  await id('lab-advanced').click()
  await page.getByLabel('字段状态').selectOption('volume')
  await id('lab-insights').click()
  await expect(id('study-vwap')).toHaveText('—')
  await expect(id('study-volatility')).toHaveText('0.00%')
  await id('lab-advanced').click()
  await page.getByRole('button', { name: '断线', exact: true }).click()
  await id('lab-insights').click()
  await expect(id('study-volatility')).toHaveText('—')
  await expect(id('demo-volatility')).toBeDisabled()
  await expect(city).not.toHaveAttribute('data-volatility', /.+/)
  expect(requests).toEqual([])
  expect(errors).toEqual([])
})
test('市场切换市值不显示价格参考线，俯看光环，摄影隐藏图层，个人城市估值独立', async ({ page }) => {
  const errors = checkGraphics(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const id = (k: string) => page.getByTestId(k)
  const city = id('city')
  await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await expect(city).toHaveAttribute('data-vwap', /.+/)
  const start = await city.getAttribute('data-camera')
  await id('inspect-layers').click()
  await expect(city).not.toHaveAttribute('data-camera', start!)
  await snap(page, 'inspect')
  await id('height').click()
  await expect(city).not.toHaveAttribute('data-vwap', /.+/)
  await id('insights').click()
  await expect(id('layer-vwap')).toBeDisabled()
  await id('layer-volatility').click()
  await expect(city).not.toHaveAttribute('data-volatility', /.+/)
  await id('layer-volatility').click()
  await page.keyboard.press('Escape')
  await id('height').click()
  await id('photo').click()
  await expect(city).not.toHaveAttribute('data-vwap', /.+/)
  await id('leave-view').click()
  await expect(city).toHaveAttribute('data-vwap', /.+/)
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await page.getByRole('button', { name: /^NVDA 英伟达/ }).click()
  await expect(id('held-NVDA')).toBeVisible()
  await expect(id('insights')).toBeVisible()
  await expect(city).not.toHaveAttribute('data-vwap', /.+/)
  const total = await id('total').textContent()
  await id('insights').click()
  await id('layer-turnover').click()
  await page.keyboard.press('Escape')
  await expect(id('total')).toHaveText(total!)
  expect(errors).toEqual([])
})
test('同一标签页可在实验室、分红、回放和版图之间跳转', async ({ page }) => {
  const id = (key: string) => page.getByTestId(key)
  await page.goto('/#growth')
  await expect(id('lab-insights')).toBeVisible()
  await page.goto('/#insights')
  await expect(id('study-volatility')).toHaveText('1.25%')
  await page.goto('/#replay')
  await expect(id('replay-total')).toBeVisible()
  await page.goto('/#dividend')
  await expect(id('frame-title')).toHaveText('股息 · NVDA')
  await page.goto('/#atlas')
  await expect(id('atlas-CN')).toBeVisible()
  await page.goBack()
  await expect(id('play-dividend')).toBeVisible()
  await expect(id('city')).toHaveAttribute('data-view', 'city')
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0)
})
test('小屏可在图层间切换且数据来源和时间可查', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#insights')
  await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await snap(page, 'insights-mobile')
  await page.getByTitle('展开调试面板').click()
  await page.getByTestId('indicator-method').click()
  await expect(page.getByTestId('indicator-details')).toContainText('UTC')
  await page.keyboard.press('Escape')
  await page.getByTestId('demo-deviation').fill('0')
  await expect(page.getByTestId('study-vwap')).toHaveText('≈ $84.00')
  await page.getByTitle('收起调试面板').click()
  await expect(page.locator('.vwap-flag')).toBeVisible()
})
test('带日期的真实行情测试快照可核对股数和换手率，不改行情，刷新后丢弃手工股本', async ({
  page,
}) => {
  const id = (k: string) => page.getByTestId(k)
  const at = '2026-12-11T21:00:00.000Z'
  await page.clock.setFixedTime(new Date('2026-12-12T00:05:00.000Z'))
  await page.route('**/api/**', (r) => {
    const name = r.request().url().split('/').at(-1)
    if (name === 'FX')
      return r.fulfill({
        json: {
          asOf: '2026-12-11',
          source: 'ECB（经 Frankfurter）每日参考汇率 · 交叉折算',
          rates: { USD: 1, CNY: 1 / 7.125, HKD: 1 / 7.812 },
        },
      })
    const rows =
      name === 'US'
        ? [
            {
              id: 'NASDAQ:stock:AAPL:USD',
              price: 125,
              change: 2,
              volume: 10000,
              mode: 'delayed',
              source: 'EODHD · 公开样本',
              timestamp: at,
            },
          ]
        : []
    return r.fulfill({ json: { rows, expected: 1 } })
  })
  const launch = async () => {
    await page.goto('/')
    await id('live').click()
    await expect(id('market-US')).toHaveAttribute('aria-pressed', 'true')
    await expect(id('asset-symbol')).toHaveText('AAPL')
    await expect(id('read-turnover')).toHaveText('—')
  }
  await launch()
  await id('insights').click()
  await page.getByText('补充同期股本计算换手率').click()
  const submit = page.getByRole('button', { name: '计算换手率', exact: true })
  await page.getByLabel('同期股数或份额').fill('200000')
  await expect(submit).toBeDisabled()
  await page.getByLabel('股本口径').selectOption('float')
  await page.getByLabel(/已核对当日/).check()
  await submit.click()
  await expect(id('indicator-details')).toContainText('5.00%')
  await expect(id('indicator-details')).toContainText('流通股本口径')
  await page.keyboard.press('Escape')
  await expect(id('city')).toHaveAttribute('data-turnover', '1')
  await expect(page.locator('.detail .price')).toContainText('$125.00')
  await launch()
})
