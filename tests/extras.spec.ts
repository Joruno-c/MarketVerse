import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
})

test('刷新后保留自选和红涨绿跌，楼顶标签同步换色', async ({ page }) => {
  const rise = page.getByTestId('label-NVDA').locator('span')
  const fall = page.getByTestId('label-AAPL').locator('span')
  await expect(fall).toBeVisible()
  const green = await rise.evaluate((el) => getComputedStyle(el).color)
  const red = await fall.evaluate((el) => getComputedStyle(el).color)
  expect(red).not.toBe(green)
  await page.getByTitle('加入自选').click()
  await page.getByTitle('显示设置').click()
  await page.getByRole('checkbox', { name: '红涨绿跌' }).check()
  await page.reload()
  await expect(rise).toHaveCSS('color', red)
  await expect(fall).toHaveCSS('color', green)
  await expect(page.getByTitle('取消自选')).toBeVisible()
  await page.getByRole('button', { name: '自选列表' }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: /NVDA.*英伟达/ })).toBeVisible()
})

test('从全球市场添加已有资产时保留原持仓和成本', async ({ page }) => {
  await page.getByRole('button', { name: '添加至持仓' }).click()
  await expect(page.getByRole('heading', { name: '编辑持仓' })).toBeVisible()
  await expect(page.getByTestId('asset')).toHaveValue(/:NVDA:/)
  await expect(page.getByTestId('quantity')).toHaveValue('170')
  await expect(page.getByTestId('price')).toHaveValue('151.61')
})

test('异常 CSV 整批拒绝，有效流水预览后才追加', async ({ page }) => {
  await page.getByRole('button', { name: '我的帝国' }).click()
  const total = page.getByTestId('total')
  const before = await total.innerText()
  const csv =
    'timestamp,type,assetId,currency,quantity,price,fee,fxRate\n2026-01-01T00:00:00Z,deposit,,USD,1,125,0,1'
  const upload = (text: string) =>
    page.getByTestId('import').setInputFiles({
      name: 'ledger.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(text),
    })
  await upload(csv + '\ninvalid')
  await expect(page.getByRole('alert')).toContainText('第 3 行')
  await expect(total).toHaveText(before)
  await upload(csv)
  await expect(page.getByRole('dialog')).toContainText('追加 1 条记录')
  await expect(total).toHaveText(before)
  await page.getByRole('button', { name: '确认追加' }).click()
  await expect(page.getByRole('button', { name: /现金储备/ })).toContainText('$15,125.00')
})

test('禁止超卖和透支，失败的记录不改变组合净值', async ({ page }) => {
  await page.getByRole('button', { name: '我的帝国' }).click()
  const total = page.getByTestId('total')
  const before = await total.innerText()
  for (const [type, field, amount, error] of [
    ['sell', 'quantity', '171', '持仓不足'],
    ['withdrawal', 'price', '15001', '现金余额不足'],
  ]) {
    await page.getByTestId('record').click()
    await page.getByTestId('operation').selectOption(type)
    await page.getByTestId(field).fill(amount)
    await page.getByTestId('save').click()
    await expect(page.getByRole('alert')).toContainText(error)
    await page.keyboard.press('Escape')
    await expect(total).toHaveText(before)
  }
})
