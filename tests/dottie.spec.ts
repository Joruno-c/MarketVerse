import { selectedModel } from '../tools/dottie.mjs'
import { expect, test, type Page } from '@playwright/test'
import { chartReading, localModel, type DottieRequest } from '../packages/shared/src'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const query = (page: Page) => page.getByLabel('向 Dottie 提交行情问题')
const answer = (page: Page) => page.getByTestId('dottie-answer')
const submit = (page: Page) => button(page, '开始解读').click()
const open = async (page: Page) => {
  await button(page, 'Dottie').click()
  await button(page, 'AI 解读').click()
}
function chartReply(input: DottieRequest) {
  const selection = { focus: 1, related: 2 }
  const answer = chartReading(input)?.render(selection)
  if (!answer) throw Error('测试快照缺少可核对的图表资料')
  return { model: localModel, mode: 'chart', selection, inferenceMs: 2312, answer }
}
async function installed(page: Page) {
  await page.route('**/api/dottie/status', (r) =>
    r.fulfill({ json: { installed: true, model: localModel, busy: false } }),
  )
}

for (const period of ['日 K', '周 K']) {
  test(`Dottie 用${period} 快照逐条核对解读、依据和本机耗时`, async ({ page }) => {
    await installed(page)
    const weekly = period === '周 K'
    let facts: string[] = []
    let tamper = false
    await page.route('**/api/dottie/ask', (route) => {
      const input: DottieRequest = route.request().postDataJSON()
      facts = input.market
      const reply = chartReply(input)
      // Missing mode must not opt a valid chart snapshot out of the chart checks.
      if (tamper && !weekly) return route.fulfill({ json: { ...reply, mode: undefined } })
      if (tamper) {
        // Keep every date, price, percentage and citation. Only flip the conclusion.
        const point = reply.answer.points.find((p) => p.text.startsWith('相邻收盘比较'))
        if (!point || !/收盘价(上涨|下跌)/.test(point.text)) throw Error('缺少相邻周涨跌方向')
        point.text = point.text.replace(/收盘价(上涨|下跌)/, (_, move) =>
          move === '上涨' ? '收盘价下跌' : '收盘价上涨',
        )
      }
      return route.fulfill({ json: reply })
    })
    await page.goto('/?renderer=cpu')
    await button(page, '专业 K 线').click()
    await page.getByLabel('图表证券').selectOption('NASDAQ:stock:AAPL:USD')
    await page.getByTestId('pro-chart').getByRole('button', { name: period, exact: true }).click()
    if (weekly) await page.getByTestId('pro-plot').press('Home')
    await page.getByTitle('询问 Dottie').click()
    await button(page, 'AI 解读').click()
    const question = weekly
      ? '光标与图表末点有何区别？上期到本期的周涨跌幅是多少？周 K 怎样合并？'
      : '末根日 K 和前一根的收盘价、成交量有什么变化？'
    await query(page).fill(question)
    await submit(page)
    const reading = page.getByTestId('dottie-chart-reading')
    await expect(reading).toContainText('按快照核对')
    await expect(reading).toContainText('本机用时 2.3 秒')
    await expect(answer(page)).toContainText(period)
    const sources = weekly
      ? ['光标与图表末点分属不同周期', '相邻收盘比较 · 周 K', '每根蜡烛合并']
      : ['末根日 K 较前一根']
    for (const prefix of sources) {
      const index = facts.findIndex((line) => line.startsWith(prefix))
      expect(index).toBeGreaterThanOrEqual(0)
      const section = answer(page).locator('section').filter({ hasText: prefix })
      await expect(section.locator('p')).toHaveText(facts[index])
      await expect(section.locator('summary')).toHaveText('查看依据 · ' + (index + 1))
      await section.locator('summary').click()
      await expect(section.locator('li')).toBeVisible()
      await expect(section.locator('li')).toHaveText(facts[index])
    }
    tamper = true
    await query(page).fill(question)
    await submit(page)
    await expect(page.getByTestId('dottie').getByRole('alert')).toContainText('未通过核对')
    await expect(answer(page)).toBeHidden()
    await expect(reading).toBeHidden()
  })
}

test('分时沿用普通引用核对，不要求或展示 K 线模式', async ({ page }) => {
  await installed(page)
  await page.route('**/api/dottie/ask', (route) => {
    const input: DottieRequest = route.request().postDataJSON()
    const index = input.market.findIndex((line) => line.startsWith('分时 · '))
    expect(index).toBeGreaterThanOrEqual(0)
    expect(chartReading(input)).toBeUndefined()
    return route.fulfill({
      json: {
        model: localModel,
        answer: {
          overview: '模拟分时走势。',
          points: [{ text: input.market[index], refs: [index + 1] }],
          guide: '打开分时图核对样本。',
        },
      },
    })
  })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  await query(page).fill('请说明分时走势的样本范围。')
  await submit(page)
  await expect(answer(page)).toContainText('模拟分时走势。')
  await expect(page.getByTestId('dottie-chart-reading')).toBeHidden()
  await answer(page).locator('summary').click()
  await expect(answer(page).locator('li')).toContainText('分时 · ')
})

test('Dottie 保留当前图表、周 K、指标和光标，用原始引用核对并在切换证券时清空上下文', async ({
  page,
}) => {
  const requests: DottieRequest[] = []
  await installed(page)
  await page.route('**/api/dottie/ask', (r) => {
    const req = r.request()
    expect(req.method()).toBe('POST')
    expect(req.headers()['x-marketverse']).toBe('1')
    const input = req.postDataJSON()
    requests.push(input)
    return r.fulfill({ json: chartReply(input) })
  })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByLabel('图表证券').selectOption('NASDAQ:stock:AAPL:USD')
  const chart = page.getByTestId('pro-chart')
  for (const name of ['周 K', 'BOLL', 'RSI'])
    await chart.getByRole('button', { name, exact: true }).click()
  await page.getByTestId('pro-plot').press('Home')
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  await expect(page.getByLabel('解读证券')).toHaveValue(/:AAPL:/)
  await button(page, '核对指标').click()
  const first = await query(page).inputValue()
  await submit(page)
  await expect(answer(page)).toBeVisible()
  expect(Object.keys(requests[0]).sort()).toEqual(['market', 'question'])
  for (const value of [
    '模拟数据',
    'AAPL',
    '周 K',
    '所选指标 · BOLL、RSI',
    '最近光标定位',
    '图表末点',
  ])
    expect(requests[0].market.join()).toContain(value)
  const cursor = requests[0].market.find((line) => line.startsWith('光标与图表末点'))!
  const evidence = answer(page).locator('section').filter({ hasText: cursor })
  await evidence.locator('summary').click()
  await expect(evidence.locator('li')).toHaveText(cursor)
  await query(page).fill('那有哪些数据限制？')
  await query(page).press('Control+Enter')
  await expect.poll(() => requests.length).toBe(2)
  await expect(answer(page)).toBeVisible()
  expect(requests[1].previous).toBe(first)
  const stock = page.getByLabel('解读证券')
  await stock.selectOption(
    (await stock.locator('option').filter({ hasText: 'NVDA' }).getAttribute('value'))!,
  )
  await expect(answer(page)).toBeHidden()
  await query(page).fill('AAPL 的近期变化怎样？')
  await submit(page)
  await expect(page.getByTestId('dottie').getByRole('alert')).toContainText('请先切换解读证券')
  await button(page, '量价解读').click()
  await submit(page)
  await expect(answer(page)).toBeVisible()
  expect(requests).toHaveLength(3)
  expect(requests[2].market.join()).toContain('NVDA')
  expect(requests[2].market.join()).not.toMatch(/AAPL|光标定位|周 K/)
  expect(requests[2].previous).toBeUndefined()
  await button(page, '清空').click()
  await expect(answer(page)).toBeHidden()
  await button(page, '查看图表').click()
  await expect(page.getByLabel('图表证券')).toHaveValue(/:NVDA:/)
})

test('无需模型时使用本机向导，安装提示仅在主动打开 AI 后显示，窄屏可重查', async ({ page }) => {
  const calls: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/api/')) calls.push(req.method() + ' ' + new URL(req.url()).pathname)
  })
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/?renderer=cpu')
  await button(page, 'Dottie').click()
  await expect(page.getByTestId('dottie')).toContainText('你好，我是 Dottie')
  expect(calls).toEqual([])
  await button(page, 'AI 解读').click()
  await expect(page.getByText('尚未安装本机模型')).toBeVisible()
  const panel = page.getByTestId('dottie-install')
  const sizes = selectedModel.label === localModel ? ['5.1 GB', '6 GB'] : ['2.6 GB', '4 GB']
  for (const detail of [...sizes, 'Hugging Face', 'GitHub'])
    await expect(panel).toContainText(detail)
  await expect(button(page, '一键安装')).toBeInViewport()
  await expect(page.getByText('pnpm setup:dottie')).toBeHidden()
  await panel.locator('summary').click()
  await expect(page.getByText('pnpm setup:dottie')).toBeVisible()
  await expect(query(page)).toBeHidden()
  const modal = page.getByRole('dialog')
  expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await installed(page)
  await button(page, '重新检查').click()
  await expect(query(page)).toBeVisible()
  expect(calls).toEqual([
    'GET /api/dottie/status',
    'GET /api/dottie/install',
    'GET /api/dottie/status',
  ])
  expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  const consent = page.getByRole('checkbox', { name: '结合组合' })
  await consent.click()
  await expect(consent).not.toBeChecked()
  await expect(modal.getByRole('alert')).toContainText('我的帝国')
  await button(page, '操作向导').click()
  await expect(page.getByLabel('向 Dottie 提问')).toBeVisible()
})

test('Dottie 中断、错误恢复与无依据数字保护，输入凭证或交易请求不发起推理', async ({ page }) => {
  await installed(page)
  let count = 0
  let release!: () => void
  const waiting = new Promise<void>((r) => {
    release = r
  })
  await page.route('**/api/dottie/ask', async (r) => {
    count++
    if (count === 1) await waiting
    if (count === 2) return r.fulfill({ status: 429, json: { code: 'busy' } })
    const reply = chartReply(r.request().postDataJSON())
    if (count === 3) reply.answer.overview = '报价为 99999.98765。'
    return r.fulfill({ json: reply })
  })
  await page.goto('/?renderer=cpu')
  await open(page)
  const alert = page.getByTestId('dottie').getByRole('alert')
  for (const text of ['密码：测试', '我该买入吗？']) {
    await query(page).fill(text)
    await submit(page)
    await expect(alert).toBeVisible()
  }
  expect(count).toEqual(0)
  await button(page, '量价解读').click()
  await submit(page)
  await expect.poll(() => count).toBe(1)
  await button(page, '停止解读').click()
  release()
  await expect(answer(page)).toBeHidden()
  await button(page, '量价解读').click()
  await submit(page)
  await expect(alert).toContainText('另一条提问')
  await submit(page)
  await expect(alert).toContainText('未通过核对')
  await expect(page.getByTestId('dottie')).not.toContainText('99999.98765')
  await submit(page)
  await expect(answer(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await open(page)
  await expect(answer(page)).toBeHidden()
  await expect(query(page)).toHaveValue('')
})
