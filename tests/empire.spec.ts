import { expect, test, type Page } from '@playwright/test'

async function enterEmpire(page: Page) {
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await expect(page.getByTestId('portfolio')).toBeVisible()
  await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true', { timeout: 45_000 })
}

async function save(page: Page) {
  const submit = page.getByTestId('save')
  await submit.click()
  await expect(submit).toBeHidden()
}

async function createCity(page: Page, name: string, cash = '0') {
  await page.getByTestId('new-city').click()
  await page.getByTestId('city-name').fill(name)
  await page.getByTestId('initial-cash').fill(cash)
  await save(page)
  await expect(page.getByTestId('portfolio').locator('option:checked')).toHaveText(name)
}

async function setHolding(page: Page, quantity: string, edit = false) {
  await page.getByTestId(edit ? 'edit-NVDA' : 'add-asset').click()
  await expect(page.getByTestId('asset')).toHaveValue(/:NVDA:/)
  await page.getByTestId('quantity').fill(quantity)
  await page.getByTestId('price').fill('140')
  await save(page)
}

async function reloadCity(page: Page, name: string) {
  await page.reload()
  await enterEmpire(page)
  await page.getByTestId('portfolio').selectOption({ label: name })
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await enterEmpire(page)
})

test('演示组合可打开个人城市并查看资产分布', async ({ page }, testInfo) => {
  await expect(page.getByTestId('label-NVDA')).toBeVisible()
  await expect(page.getByTestId('total')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const path =
    process.env.MARKETVERSE_CAPTURE === '1'
      ? 'docs/screenshots/empire.png'
      : testInfo.outputPath('empire.png')
  await page.screenshot({ path, animations: 'disabled' })
  await testInfo.attach('empire.png', { path, contentType: 'image/png' })
  await page.getByTestId('dashboard').click()
  await expect(page.getByTestId('profit')).toBeVisible()
})

test('创建城市、调整持仓、建筑成长、刷新恢复与移除', async ({ page }) => {
  const name = '星海城'
  const total = page.getByTestId('total')
  const city = page.getByTestId('city')
  const label = page.getByTestId('label-NVDA')
  await createCity(page, name, '1000')
  await expect(total).toContainText('$1,000.00')
  await expect(city).toHaveAttribute('data-count', '1')
  await setHolding(page, '10')
  await expect(total).toContainText('$2,846.20')
  await expect(city).toHaveAttribute('data-count', '2')
  await expect(label).toHaveAttribute('data-height', /[0-9]/)
  const initialHeight = Number(await label.getAttribute('data-height'))
  await setHolding(page, '200', true)
  await expect(total).toContainText('$37,924.00')
  await expect
    .poll(async () => Number(await label.getAttribute('data-height')))
    .toBeGreaterThan(initialHeight)

  await reloadCity(page, name)
  await expect(total).toContainText('$37,924.00')
  await page.getByTestId('remove-NVDA').click()
  await save(page)
  await expect(total).toContainText('$1,000.00')
  await expect(city).toHaveAttribute('data-count', '1')
  await expect(label).toHaveCount(0)
})

test('存取款不计入损益，交易、股息及费用影响净值', async ({ page }) => {
  await createCity(page, '南湾', '1000')
  const total = page.getByTestId('total')
  async function record(type: string, price: string, quantity?: string) {
    await page.getByTestId('record').click()
    await page.getByTestId('operation').selectOption(type)
    if (quantity) {
      await expect(page.getByTestId('asset')).toHaveValue(/:NVDA:/)
      await page.getByTestId('quantity').fill(quantity)
    }
    await page.getByTestId('price').fill(price)
    await save(page)
  }
  await record('deposit', '500')
  await record('withdrawal', '100')
  await expect(total).toContainText('$1,400.00')
  await page.getByTestId('dashboard').click()
  await expect(page.getByTestId('profit')).toContainText('$0.00')
  await page.keyboard.press('Escape')
  await record('buy', '100', '4')
  await expect(total).toContainText('$1,738.48')
  await record('sell', '120', '2')
  await expect(total).toContainText('$1,609.24')
  await record('dividend', '30')
  await record('fee', '5')
  await expect(total).toContainText('$1,634.24')
  await page.getByTestId('dashboard').click()
  // $40 realized + $169.24 unrealized + $30 dividend - $5 fee.
  await expect(page.getByTestId('profit')).toContainText('$234.24')
})

test('导入备份创建独立副本，损坏的文件不会覆盖已有组合', async ({ page }) => {
  await createCity(page, '云港', '1000')
  await setHolding(page, '10')
  const portfolio = page.getByTestId('portfolio')
  const originalID = await portfolio.inputValue()
  const options = portfolio.locator('option')
  const count = await options.count()
  const download = page.waitForEvent('download')
  await page.getByTestId('export').click()
  const backup = await download
  const file = page.getByTestId('import')
  await file.setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"transactions": ['),
  })
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(options).toHaveCount(count)
  await expect(portfolio).toHaveValue(originalID)

  const stream = await backup.createReadStream()
  const data: Buffer[] = []
  for await (const chunk of stream) data.push(chunk)
  await file.setInputFiles({
    name: backup.suggestedFilename(),
    mimeType: 'application/json',
    buffer: Buffer.concat(data),
  })
  await expect(options).toHaveCount(count + 1)
  await expect(portfolio).not.toHaveValue(originalID)
  await expect(page.getByTestId('total')).toContainText('$2,846.20')
  await setHolding(page, '200', true)
  await expect(page.getByTestId('total')).toContainText('$37,924.00')
  await portfolio.selectOption(originalID)
  await expect(page.getByTestId('total')).toContainText('$2,846.20')
})

test('拖动楼体后保留手动布局并可复位', async ({ page }) => {
  const name = '临江城'
  await createCity(page, name)
  await setHolding(page, '100')
  await page.getByTestId('layout').click()
  const label = page.getByTestId('label-NVDA')
  await expect(label).toBeVisible()
  await expect(label).toHaveAttribute('data-grid', /-?\d+,-?\d+/)
  const initial = (await label.getAttribute('data-grid'))!
  const roof = await label.boundingBox()
  if (!roof) throw new Error('未找到英伟达大楼')
  const x = roof.x + roof.width / 2
  const y = roof.y + roof.height + 90
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 170, y + 110, { steps: 8 })
  await page.mouse.up()
  await expect(label).not.toHaveAttribute('data-grid', initial)
  const moved = (await label.getAttribute('data-grid'))!
  await reloadCity(page, name)
  await expect(label).toHaveAttribute('data-grid', moved)
  await page.getByTestId('reset-layout').click()
  await expect(label).toHaveAttribute('data-grid', initial)
})
