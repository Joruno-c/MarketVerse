import { expect, test, type Page } from '@playwright/test'
import { localModel, chartReading, type DottieRequest } from '../packages/shared/src'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page) => page.getByLabel('向 Dottie 提交行情问题')
const prompt = (page: Page) => page.getByLabel('向 Dottie 提问', { exact: true })
const offered = (page: Page) => page.getByRole('region', { name: '待核对的行情问题' })
const question = '这只股票比上一期涨了多少？'
const submitGuide = async (page: Page, text: string) => {
  await prompt(page).fill(text)
  await button(page, '提问').click()
}

async function readPair(page: Page, n: number) {
  const pair = page.getByTestId('dottie-answer').getByTestId('dottie-pair')
  await expect(pair).toHaveCount(n)
  for (const p of await pair.all()) {
    await expect(p.locator('.da-pair-row')).toHaveCount(2)
    await expect(p.locator('.da-delta')).toHaveText(/^[+-]?\d+\.\d\d%$/)
    const section = p.locator('..')
    await section.locator('summary').click()
    expect(await p.textContent()).toBe(await section.locator('li').textContent())
    expect(await p.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  }
}

test('320 像素从向导到本机核对，分时两段对照各自对应原始快照', async ({ page }) => {
  const calls: string[] = []
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname
    if (path.startsWith('/api/dottie/')) calls.push(path)
  })
  await page.setViewportSize({ width: 320, height: 650 })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  const text = '末点相对首个观测点、前一个观测点各涨跌多少？'
  await submitGuide(page, text)
  await expect(offered(page)).toContainText('NVDA')
  await expect(offered(page)).toContainText('模拟行情')
  await button(page, '改写问题').click()
  await expect(prompt(page)).toHaveValue(text)
  await expect(prompt(page)).toBeFocused()
  await submitGuide(page, text)
  await page.setViewportSize({ width: 650, height: 320 })
  await expect(offered(page)).toContainText(text)
  await offered(page)
    .getByRole('button', { name: /带到本机核对/ })
    .click()
  await page.setViewportSize({ width: 320, height: 650 })
  await expect(field(page)).toHaveValue(text)
  await expect(page.getByTestId('dottie-answer')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: /结合组合/ })).not.toBeChecked()
  await button(page, '查看问题').click()
  await expect(field(page)).toBeFocused()
  await button(page, '开始解读').click()
  await readPair(page, 2)
  await expect(page.getByTestId('dottie-pair').last()).toContainText('间隔内可能缺报')
  expect(calls).toEqual([])
  expect(
    await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true)
})

test('向导不自动提交或读取组合，AI 仅按确认后的问题核对当前日 K', async ({ page }) => {
  const requests: DottieRequest[] = []
  await page.route('**/api/dottie/status', (r) =>
    r.fulfill({ json: { installed: true, model: localModel, busy: false } }),
  )
  await page.route('**/api/dottie/ask', async (r) => {
    const input = r.request().postDataJSON() as DottieRequest
    requests.push(input)
    const reading = chartReading(input)
    const answer = reading?.render({ focus: 1, related: 1 })
    if (!reading || !answer) throw Error('缺失日线依据')
    const direct = reading.direct
    await r.fulfill({
      json: {
        model: localModel,
        mode: direct ? 'snapshot' : 'chart',
        answer,
        inferenceMs: direct ? 0 : 2000,
        selection: { focus: 1, related: 1 },
        timing: direct ? undefined : { verifyMs: 12, loadMs: 0, generateMs: 1988 },
      },
    })
  })
  await page.goto('/?renderer=cpu')
  await button(page, 'Dottie').click()
  await submitGuide(page, question)
  await offered(page)
    .getByRole('button', { name: /带到 AI 解读/ })
    .click()
  await expect(field(page)).toHaveValue(question)
  await expect(page.getByLabel('解读证券')).toHaveValue('NASDAQ:stock:NVDA:USD')
  expect(requests).toHaveLength(0)
  const edit = '末根日 K 和前一根的收盘价、成交量有什么变化？'
  await field(page).fill(edit)
  await button(page, '开始解读').click()
  await expect(page.getByTestId('dottie-answer')).toContainText('按快照核对')
  expect(requests).toHaveLength(1)
  expect(requests[0].question).toBe(edit)
  expect(requests[0].portfolio).toBeUndefined()
  expect(requests[0].previous).toBeUndefined()
  expect(Object.keys(requests[0]).sort()).toEqual(['market', 'question'])
  await readPair(page, 1)
  const daily = page.getByTestId('dottie-pair')
  await expect(daily.locator('.da-pair-title')).toBeHidden()
  await expect(daily.locator('.da-pair-row').last().locator('.da-digits')).toHaveCount(3)
  const line = await daily.textContent()
  expect(requests[0].market).toContain(line)
})

test('换证券、切走、关窗都清除草稿，其他挂牌与个人信息不进入核对', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  await button(page, 'Dottie').click()
  for (const other of [
    '这只股票和 AAPL 的涨幅差多少',
    '当前持仓有多少？',
    '请分析这只股票，联系人 test@example.invalid',
  ]) {
    await submitGuide(page, other)
    await expect(offered(page)).toHaveCount(0)
    await expect(prompt(page)).toHaveValue('')
  }
  const carry = async () => {
    await submitGuide(page, question)
    await offered(page)
      .getByRole('button', { name: /带到本机核对/ })
      .click()
    await expect(field(page)).toHaveValue(question)
  }
  await carry()
  const picker = page.getByLabel('解读证券')
  await picker.selectOption('NASDAQ:stock:AAPL:USD')
  await expect(field(page)).toHaveValue('')
  await picker.selectOption('NASDAQ:stock:NVDA:USD')
  await expect(field(page)).toHaveValue('')
  await button(page, '操作向导').click()
  await carry()
  await button(page, '操作向导').click()
  await button(page, '本机核对').click()
  await expect(field(page)).toHaveValue('')
  await button(page, '操作向导').click()
  await carry()
  await page.keyboard.press('Escape')
  await button(page, 'Dottie').click()
  await button(page, '本机核对').click()
  await expect(field(page)).toHaveValue('')
  expect(
    await page.evaluate(
      (text) =>
        [localStorage, sessionStorage].some((s) =>
          Object.values(s).some((x) => String(x).includes(text)),
        ),
      question,
    ),
  ).toBe(false)
})
