import { expect, test, type Page } from '@playwright/test'
import {
  chartReading,
  localModel,
  type DottieAnswer,
  type DottieRequest,
} from '../packages/shared/src'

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
async function mockModel(
  page: Page,
  wait?: Promise<void>,
  change?: (answer: DottieAnswer) => void,
) {
  const requests: DottieRequest[] = []
  await page.route('**/api/dottie/status', (route) =>
    route.fulfill({ json: { installed: true, model: localModel, busy: false } }),
  )
  await page.route('**/api/dottie/ask', async (route) => {
    const body: DottieRequest = route.request().postDataJSON()
    requests.push(body)
    if (wait) await wait
    const selection = { focus: 1, related: 1 }
    const reading = chartReading(body)
    const answer = reading?.render(selection)
    if (!reading || !answer) throw Error('缺少可核对的测试快照')
    change?.(answer)
    await route.fulfill({
      json: {
        model: localModel,
        mode: reading.direct ? 'snapshot' : 'chart',
        inferenceMs: reading.direct ? 0 : 2312,
        timing: reading.direct ? undefined : { verifyMs: 149, loadMs: 0, generateMs: 2163 },
        selection,
        answer,
      },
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

test('切换本机核对和大模型必须重新授权，之前的组合和追问不随模式带入', async ({ page }) => {
  const requests = await mockModel(page)
  const routes: string[] = []
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname
    if (path.startsWith('/api/dottie/')) routes.push(path)
  })
  await page.goto('/?renderer=cpu')
  await enterCity(page)
  await position(page, 'NVDA').click()
  const held = await weight(page, 'NVDA')
  await button(page, 'Dottie').click()
  await button(page, '本机核对').click()
  await expect(permission(page)).not.toBeChecked()
  await permission(page).check()
  await askRisk(page)
  await expect(answer(page)).toContainText('当前标的占总资产 ' + held)
  await expect(answer(page)).toContainText('直接核对 · 未调用模型')
  expect(routes).toEqual([])
  await button(page, 'AI 解读').click()
  await expect(permission(page)).toBeEnabled()
  await expect(permission(page)).not.toBeChecked()
  await expect(answer(page)).toHaveCount(0)
  await expect(question(page)).toHaveValue('')
  await button(page, '量价解读').click()
  await button(page, '开始解读').click()
  await expect(answer(page)).toBeVisible()
  expect(requests).toHaveLength(1)
  expect(requests[0].portfolio).toBeUndefined()
  expect(requests[0].previous).toBeUndefined()
  await permission(page).check()
  await button(page, '本机核对').click()
  await expect(permission(page)).not.toBeChecked()
  await expect(answer(page)).toHaveCount(0)
})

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
  await expect(answer(page)).toContainText('本机用时 2.3 秒')
  await expect(answer(page)).not.toContainText('未调用模型')
  await expect(answer(page)).toContainText('前三项合计占')
  await expect(answer(page)).toContainText('当前标的占持仓市值')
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
  const lines = [...withCity.market, ...withCity.portfolio!]
  for (const prefix of ['当前标的占总资产', '当前标的占持仓市值', '按持仓市值计算']) {
    const index = lines.findIndex((line) => line.startsWith(prefix))
    expect(index).toBeGreaterThanOrEqual(withCity.market.length)
    const observation = answer(page).locator('section').filter({ hasText: prefix })
    await expect(observation.locator('p')).toHaveText(lines[index])
    await expect(observation.locator('summary')).toHaveText('查看依据 · ' + (index + 1))
    await observation.locator('summary').click()
    await expect(observation.getByText('已授权的组合摘要')).toBeVisible()
    await expect(observation.locator('li')).toHaveText(lines[index])
  }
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

test('仅看组合时区分现金、行业和集中度，保留百分比却替换分母或次序也不显示', async ({ page }) => {
  let tamper = ''
  const requests = await mockModel(page, undefined, (answer) => {
    if (tamper === 'basis') {
      const point = answer.points[0]
      expect(point.text).toContain('现金占总资产')
      point.text = point.text.replace('现金占总资产', '现金占持仓市值')
    }
    if (tamper === 'order') {
      expect(answer.points.length).toBeGreaterThan(1)
      answer.points.reverse()
    }
  })
  await page.goto('/?renderer=cpu')
  await enterCity(page)
  await position(page, 'NVDA').click()
  await openAnalysis(page)
  await expect(button(page, '现金占比')).toBeHidden()
  await permission(page).check()
  await expect(button(page, '组合风险')).toBeEnabled()
  const stock = page.getByLabel('解读证券')
  await stock.selectOption('')
  await expect(button(page, '量价解读')).toBeHidden()
  for (const [label, prefix] of [
    ['组合风险', '按持仓市值计算'],
    ['行业占比', '行业或资产类别中'],
    ['现金占比', '现金占总资产'],
  ]) {
    await button(page, label).click()
    await expect(page.getByTestId('dottie-preview')).toHaveText(/^将核对 · .+/)
    await button(page, '开始解读').click()
    await expect(answer(page).locator('section').first().locator('p')).toContainText(prefix)
    const body = requests.at(-1)!
    expect(body.market.join()).not.toMatch(/NVDA|AAPL|日 K/)
    expect(body.portfolio!.join()).not.toContain('当前标的占')
    await expect(answer(page).locator('section').first().locator('p')).toHaveText(
      body.portfolio!.find((text) => text.startsWith(prefix))!,
    )
  }
  await expect(answer(page)).not.toContainText(/前三项合计占|行业或资产类别中/)
  await expect(answer(page)).toContainText('直接核对 · 未调用模型')
  await expect(answer(page)).not.toContainText('本机用时')
  tamper = 'basis'
  await button(page, '现金占比').click()
  await button(page, '开始解读').click()
  await expect(page.getByTestId('dottie').getByRole('alert')).toContainText('未通过核对')
  await expect(answer(page)).toBeHidden()
  tamper = 'order'
  await stock.selectOption('NASDAQ:stock:NVDA:USD')
  await askRisk(page)
  await expect(page.getByTestId('dottie').getByRole('alert')).toContainText('未通过核对')
  await expect(answer(page)).toBeHidden()
})

test('从组合切换到分时问题时只看分时依据，取消授权后不再附带上个问题', async ({ page }) => {
  const requests = await mockModel(page)
  await page.goto('/?renderer=cpu')
  await enterCity(page)
  await button(page, '全球市场').click()
  await button(page, '专业 K 线').click()
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  await permission(page).check()
  await button(page, '现金占比').click()
  await button(page, '开始解读').click()
  await expect(answer(page)).toContainText('现金占总资产')
  await expect(answer(page)).toContainText('直接核对 · 未调用模型')
  await button(page, '分时均价').click()
  await button(page, '开始解读').click()
  await expect(answer(page)).toContainText('分时均价 ·')
  await expect(answer(page)).not.toContainText(/现金|持仓|集中度/)
  expect(requests[1].previous).toBe(requests[0].question)
  expect(requests[1].portfolio).toBeDefined()
  await permission(page).uncheck()
  await expect(answer(page)).toBeHidden()
  await expect(page.getByTestId('dottie')).not.toContainText('现金占总资产')
  await button(page, '分时涨跌').click()
  await button(page, '开始解读').click()
  await expect(answer(page)).toContainText('分时首尾比较')
  expect(requests[2].portfolio).toBeUndefined()
  expect(requests[2].previous).toBeUndefined()
})

test('组合问题自相矛盾时在本机澄清，改写后按优先顺序核对组合与分时的三条依据', async ({ page }) => {
  const requests = await mockModel(page)
  await page.goto('/?renderer=cpu')
  await enterCity(page)
  await button(page, '全球市场').click()
  await button(page, '专业 K 线').click()
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  await permission(page).check()
  await expect(button(page, '现金占比')).toBeEnabled()
  await page.setViewportSize({ width: 320, height: 680 })
  const field = question(page)
  const blocked = page.getByTestId('dottie-clarification')
  const preview = page.getByTestId('dottie-preview')
  const submit = button(page, '开始解读')
  await field.fill('只看现金占比，又不要看现金占比')
  await expect(blocked).toBeVisible()
  await expect(preview).toBeHidden()
  await expect(submit).toBeDisabled()
  await field.press('Control+Enter')
  expect(requests).toHaveLength(0)
  await field.fill('不是不看现金占比，别讲行业')
  await expect(blocked).toBeHidden()
  await expect(preview).toContainText('现金')
  await expect(preview).not.toContainText('行业')
  await submit.click()
  await expect(answer(page).locator('section p')).toHaveText([/现金占总资产/])
  expect(requests[0].previous).toBeUndefined()
  const combined = '先讲现金占比，再看分时均价，最后看分钟成交量'
  await field.fill(combined)
  await expect(preview).toHaveText(/将核对 · .*现金.*均价.*成交量/)
  const title = (await preview.innerText()).replace('将核对', '解读重点')
  expect(requests).toHaveLength(1)
  await submit.click()
  await expect(page.getByTestId('dottie-focus')).toHaveText(title)
  const { market, portfolio } = requests[1]
  const lines = [...market, ...portfolio!]
  const sections = answer(page).locator('section')
  await expect(sections).toHaveCount(3)
  for (const [i, prefix] of ['现金占总资产', '分时均价 ·', '分时成交量 ·'].entries()) {
    const index = lines.findIndex((line) => line.startsWith(prefix))
    expect(index).toBeGreaterThanOrEqual(0)
    expect(index >= market.length).toBe(i === 0)
    const section = sections.nth(i)
    await expect(section.locator('p')).toHaveText(lines[index])
    await expect(section.locator('summary')).toHaveText('查看依据 · ' + (index + 1))
    await section.locator('summary').click()
    await expect(section.locator('li')).toHaveText(lines[index])
    await expect(section.locator('small')).toHaveText(
      i === 0 ? '已授权的组合摘要' : '提问时的行情与图表',
    )
  }
  await page.getByTestId('dottie-timing').locator('summary').click()
  const modal = page.getByRole('dialog')
  expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await permission(page).uncheck()
  await expect(answer(page)).toBeHidden()
  await expect(page.getByTestId('dottie')).not.toContainText(combined)
  await button(page, '分时均价').click()
  await submit.click()
  await expect(answer(page)).toContainText('分时均价 ·')
  expect(requests[2].previous).toBeUndefined()
  expect(requests[2].portfolio).toBeUndefined()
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
    await expect(page.getByTestId('dottie-checked')).toHaveCount(0)
    await expect(answer(page)).toHaveCount(0)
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
