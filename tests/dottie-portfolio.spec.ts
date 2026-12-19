import { expect, test, type Page } from '@playwright/test'
import { chartReading, localModel, type DottieRequest } from '../packages/shared/src'

test.use({ contextOptions: { reducedMotion: 'reduce' } })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const permission = (page: Page) => page.getByRole('checkbox', { name: '结合组合' })
const answer = (page: Page) => page.getByTestId('dottie-answer')
const question = (page: Page) => page.getByLabel('向 Dottie 提交行情问题')
const position = (page: Page, symbol: string) =>
  page.locator(`[data-asset*=":${symbol}:"] .holding-main`)
const weight = (page: Page, symbol: string) =>
  position(page, symbol).locator('small').last().innerText()

// Only the local inference service is mocked. The UI creates, selects and
// updates real IndexedDB records in Playwright's isolated browser context.
async function mockModel(page: Page, wait?: Promise<void>) {
  const requests: DottieRequest[] = []
  await page.route('**/api/dottie/status', (route) =>
    route.fulfill({ json: { installed: true, model: localModel, busy: false } }),
  )
  await page.route('**/api/dottie/ask', async (route) => {
    const body: DottieRequest = route.request().postDataJSON()
    requests.push(body)
    if (wait) await wait
    const selection = { focus: 1, related: 2 }
    const answer = chartReading(body)?.render(selection)
    if (!answer) throw Error('缺少可核对的测试快照')
    await route.fulfill({
      json: { model: localModel, mode: 'chart', selection, inferenceMs: 2312, answer },
    })
  })
  return requests
}

async function enterCity(page: Page) {
  await button(page, '我的帝国').click()
  await expect(page.getByTestId('portfolio')).toBeVisible()
  await expect(page.getByTestId('total')).toBeVisible()
}

async function openAnalysis(page: Page) {
  await button(page, 'Dottie').click()
  await button(page, 'AI 解读').click()
  await expect(permission(page)).toBeVisible()
  await expect(permission(page)).not.toBeChecked()
  await expect(answer(page)).toBeHidden()
}

async function askRisk(page: Page) {
  await button(page, '组合风险').click()
  await expect(question(page)).toHaveValue(/\S/)
  await button(page, '开始解读').click()
}

test('从个人城市选股解读，关闭后清空，全球市场重新授权才读取同一组合', async ({ page }) => {
  const requests = await mockModel(page)
  await page.goto('/?renderer=cpu')
  await enterCity(page)
  const pageWeight = await weight(page, 'NVDA')
  const cityId = await page.getByTestId('portfolio').inputValue()
  await position(page, 'AAPL').click()
  await openAnalysis(page)
  await permission(page).check()
  const stock = page.getByLabel('解读证券')
  await expect(stock.locator('option:checked')).toContainText('AAPL')
  const nvda = await stock.locator('option').filter({ hasText: 'NVDA' }).getAttribute('value')
  await stock.selectOption(nvda!)
  await askRisk(page)
  await expect(answer(page)).toContainText('当前标的占总资产 ' + pageWeight)
  await expect(answer(page)).toContainText('前三项合计占')
  expect(requests).toHaveLength(1)
  const withCity = requests[0]
  expect(withCity.market.join('')).toContain('NVDA')
  expect(withCity.market.join('')).toContain('日 K')
  const brief = withCity.portfolio!.join('')
  expect(brief).toContain('共 7 项持仓')
  expect(brief).toContain('当前标的占总资产 ' + pageWeight)
  expect(brief).toMatch(/现金占总资产 [\d.]+%/)
  expect(brief).toContain('前三项合计占')
  expect(brief).not.toMatch(
    /星港金融城|NVDA|AAPL|BTC|VOO|TSLA|0700\.HK|600519\.SH|15000|151\.61|USD/,
  )
  expect(JSON.stringify(withCity)).not.toContain(cityId)
  await permission(page).uncheck()
  await expect(answer(page)).toBeHidden()
  await page.keyboard.press('Escape')
  await button(page, '全球市场').click()
  await expect(page.getByTestId('portfolio')).toBeHidden()

  const transactions = await page.evaluateHandle(() => {
    const modes: string[] = []
    const transaction = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args) {
      if (this.name === 'MarketVerse') modes.push(args[1] ?? 'readonly')
      return transaction.apply(this, args)
    }
    return modes
  })
  await openAnalysis(page)
  await question(page).fill('当前模拟行情有哪些局限？')
  await button(page, '开始解读').click()
  await expect(answer(page)).toContainText('模拟行情')
  await expect(answer(page)).not.toContainText(/当前标的占总资产|前三项合计占/)
  expect(requests[1]).not.toHaveProperty('portfolio')
  expect(requests[1]).not.toHaveProperty('previous')
  expect(await transactions.jsonValue()).toEqual([])
  await permission(page).check()
  await askRisk(page)
  await expect(answer(page)).toContainText('当前标的占总资产 ' + pageWeight)
  expect(requests[2].portfolio).toEqual(withCity.portfolio)
  expect([...new Set(await transactions.jsonValue())]).toEqual(['readonly'])
})

test('重新载入只分析已选城市，解读过程中另一标签改账后丢弃旧结果', async ({ page, context }) => {
  let release!: () => void
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  const requests = await mockModel(page, wait)
  const name = '私密测试城市'
  const initial = '14837.29'
  const quantity = '4.253798746'
  const cost = '183.456789123'
  const save = async (tab: Page) => {
    await tab.getByTestId('save').click()
    await expect(tab.getByTestId('save')).toBeHidden()
  }
  await page.goto('/?renderer=cpu')
  await enterCity(page)
  await page.getByTestId('new-city').click()
  await page.getByTestId('city-name').fill(name)
  await page.getByTestId('initial-cash').fill(initial)
  await save(page)
  await page.getByTestId('add-asset').click()
  await expect(page.getByTestId('asset')).toHaveValue(/:NVDA:/)
  await page.getByTestId('quantity').fill(quantity)
  await page.getByTestId('price').fill(cost)
  await save(page)
  const cityId = await page.getByTestId('portfolio').inputValue()
  const before = await weight(page, 'NVDA')
  await page.reload()
  const other = await context.newPage()
  await other.goto('/?renderer=cpu')
  await enterCity(other)
  await expect(other.getByTestId('portfolio')).toHaveValue(cityId)
  await page.bringToFront()
  await openAnalysis(page)
  await permission(page).check()
  await askRisk(page)
  try {
    await expect.poll(() => requests.length).toBe(1)
    expect(requests[0].portfolio!.join('')).toContain('共 1 项持仓')
    expect(requests[0].portfolio!.join('')).toContain('当前标的占总资产 ' + before)
    for (const privateValue of [cityId, name, initial, quantity, cost])
      expect(JSON.stringify(requests[0])).not.toContain(privateValue)
    await other.bringToFront()
    await other.getByTestId('record').click()
    await other.getByTestId('operation').selectOption('deposit')
    await other.getByTestId('price').fill('21700.01')
    await save(other)
  } finally {
    release()
    await page.bringToFront()
  }
  await expect(page.getByTestId('dottie').getByRole('alert')).toContainText(
    '组合已变更或报价已过期',
  )
  await expect(answer(page)).toBeHidden()
  await expect(permission(page)).not.toBeChecked()
  const after = await weight(other, 'NVDA')
  expect(after).not.toBe(before)
  await permission(page).check()
  await askRisk(page)
  await expect(answer(page)).toContainText('当前标的占总资产 ' + after)
  await expect(answer(page)).not.toContainText('当前标的占总资产 ' + before)
  expect(requests[1].portfolio!.join('')).toContain('当前标的占总资产 ' + after)
  expect(JSON.stringify(requests[1])).not.toContain('21700.01')
})
