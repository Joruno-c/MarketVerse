import { selectedModel } from '../tools/dottie.mjs'
import { expect, test, type Page } from '@playwright/test'
import {
  chartReading,
  compactModel,
  fastModel,
  localModel,
  type DottieRequest,
} from '../packages/shared/src'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const query = (page: Page) => page.getByLabel('向 Dottie 提交行情问题')
const answer = (page: Page) => page.getByTestId('dottie-answer')
const submit = (page: Page) => button(page, '开始解读').click()
const open = async (page: Page) => {
  await button(page, 'Dottie').click()
  await button(page, 'AI 解读').click()
}
function chartReply(input: DottieRequest, selection = { focus: 1, related: 1 }) {
  const reading = chartReading(input)
  const answer = reading?.render(selection)
  if (!reading || !answer) throw Error('测试快照缺少可核对的图表资料')
  const loadMs = input.market.some((line) => line.startsWith('周 K · ')) ? 301 : 0
  return {
    model: localModel,
    mode: reading.direct ? 'snapshot' : 'chart',
    inferenceMs: reading.direct ? 0 : 2312,
    timing: reading.direct ? undefined : { verifyMs: 149, loadMs, generateMs: 2163 - loadMs },
    selection,
    answer,
  }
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
    const timing = page.getByTestId('dottie-timing')
    await expect(timing.locator('dl')).toBeHidden()
    await timing.locator('summary').click()
    await expect(timing.locator('dt')).toHaveText(['文件校验', '独立服务启动', '本机问答'])
    await expect(timing.locator('dd')).toHaveText([
      '149 毫秒',
      weekly ? '301 毫秒' : '未单列',
      weekly ? '1862 毫秒' : '2163 毫秒',
    ])
    await expect(timing.locator('small')).toContainText('单次进程')
    await timing.locator('summary').press('Enter')
    await expect(timing.locator('dl')).toBeHidden()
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

test('分时按问题区分首尾、相邻、均价与成交量，小屏可核对原文，拒绝换方向、换引用和降级', async ({
  page,
}) => {
  await installed(page)
  const requests: DottieRequest[] = []
  let tamper = ''
  await page.route('**/api/dottie/ask', (route) => {
    const input: DottieRequest = route.request().postDataJSON()
    requests.push(input)
    const reply = chartReply(input)
    const point = reply.answer.points[0]
    if (tamper === 'direction') {
      expect(point.text).toMatch(/价格(高于|低于|等于)样本算术均价/)
      point.text = point.text.replace(/价格(高于|低于|等于)样本算术均价/, (_, direction) =>
        direction === '高于' ? '价格低于样本算术均价' : '价格高于样本算术均价',
      )
    }
    if (tamper === 'source') point.refs = [1]
    if (tamper === 'mode')
      return route.fulfill({ json: { model: localModel, answer: reply.answer } })
    if (tamper === 'focus')
      return route.fulfill({ json: chartReply({ ...input, question: '分时成交量有哪些？' }) })
    return route.fulfill({ json: reply })
  })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByLabel('图表证券').selectOption('NASDAQ:stock:AAPL:USD')
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTestId('pro-plot').press('Home')
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  await page.setViewportSize({ width: 320, height: 680 })
  await expect(button(page, '量价解读')).toBeHidden()
  const cases: [string, string[]][] = [
    ['分时涨跌', ['分时首尾比较', '分时相邻比较']],
    ['光标对比', ['光标与图表末点']],
    ['分钟量', ['分时成交量']],
    ['分时均价', ['分时均价']],
  ]
  for (const [i, [label, prefixes]] of cases.entries()) {
    await button(page, label).click()
    const preview = page.getByTestId('dottie-preview')
    await expect(preview).toHaveText(/^将核对 · .+/)
    const title = (await preview.innerText()).replace('将核对', '解读重点')
    expect(requests).toHaveLength(i)
    await submit(page)
    await expect(page.getByTestId('dottie-focus')).toHaveText(title)
    const status = page.getByTestId('dottie-chart-reading')
    await expect(status).toContainText('按快照核对')
    if (label === '分时均价') {
      await expect(status).toContainText('直接核对 · 未调用模型')
      await expect(status).not.toContainText('本机用时')
      await expect(page.getByTestId('dottie-timing')).toHaveCount(0)
    }
    if (label === '分时涨跌') {
      await expect(status).toContainText('本机用时 2.3 秒')
      await expect(status).not.toContainText('未调用模型')
    }
    expect(requests[i].previous).toBe(requests[i - 1]?.question)
    expect(requests[i].portfolio).toBeUndefined()
    const facts = requests[i].market
    for (const prefix of prefixes) {
      const index = facts.findIndex((line) => line.startsWith(prefix))
      expect(index).toBeGreaterThanOrEqual(0)
      const section = answer(page).locator('section').filter({ hasText: prefix })
      await expect(section.locator('p')).toHaveText(facts[index])
      await expect(section.locator('summary')).toHaveText('查看依据 · ' + (index + 1))
      await section.locator('summary').click()
      await expect(section.getByText('提问时的行情与图表')).toBeVisible()
      await expect(section.locator('li')).toHaveText(facts[index])
    }
    const dialog = page.getByRole('dialog')
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  }
  for (tamper of ['direction', 'source', 'mode', 'focus']) {
    await button(page, '分时均价').click()
    await submit(page)
    await expect(page.getByTestId('dottie').getByRole('alert')).toContainText('未通过核对')
    await expect(answer(page)).toBeHidden()
    await expect(page.getByTestId('dottie-chart-reading')).toBeHidden()
  }
})

test('桌面本机核对无需下载，窄屏可查分时、取消追问或按问题打开向导', async ({ page }) => {
  const traffic: string[] = []
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname
    if (path.startsWith('/api/dottie/')) traffic.push(path)
  })
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  for (const name of ['操作向导', '本机核对', 'AI 解读'])
    await expect(button(page, name)).toBeInViewport({ ratio: 0.99 })
  await button(page, '本机核对').click()
  await expect(page.getByTestId('dottie')).toContainText('无需模型')
  await expect(button(page, '直接提问')).toBeInViewport({ ratio: 0.99 })
  await button(page, '直接提问').click()
  await expect(query(page)).toBeFocused()
  await expect(query(page)).toBeInViewport({ ratio: 0.99 })
  await query(page).fill('末点相对首个观测点、前一个观测点各涨跌多少？')
  await submit(page)
  await expect(answer(page).locator('strong')).toBeInViewport({ ratio: 0.99 })
  await expect(page.getByRole('dialog').getByTitle('关闭')).toBeInViewport({ ratio: 0.99 })
  await expect(button(page, '继续追问')).toBeAttached()
  await expect(answer(page)).toContainText('直接核对 · 未调用模型')
  await expect(answer(page)).toContainText('分时首尾比较')
  await expect(answer(page)).toContainText('分时相邻比较')
  await expect(page.getByTestId('dottie-timing')).toHaveCount(0)
  await expect(page.getByTestId('dottie-install')).toHaveCount(0)
  const modal = page.getByRole('dialog')
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await button(page, '清空').click()
  await query(page).fill('先看什么？')
  await submit(page)
  await expect(page.getByTestId('dottie').getByRole('alert')).toContainText('请说清')
  await expect(answer(page)).toHaveCount(0)
  await query(page).fill('怎么用本机核对？')
  await button(page, '查看指引').click()
  await expect(button(page, '操作向导')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('dottie')).toContainText('无需下载模型')
  expect(traffic).toEqual([])
})

test('等待真实分类返回时仅展示锁定的原句，补充信息不破坏已打开的依据', async ({ page }) => {
  await installed(page)
  const unblocks: Array<() => void> = []
  let asked = 0
  const inputs: DottieRequest[] = []
  await page.route('**/api/dottie/ask', async (route) => {
    const i = asked++
    const input: DottieRequest = route.request().postDataJSON()
    inputs.push(input)
    await new Promise<void>((r) => {
      unblocks[i] = r
    })
    const plan = chartReading(input)!
    const reply = chartReply(input, {
      focus: 1,
      related: plan.focusLabel ? plan.options.length : 1,
    })
    await route.fulfill({ json: reply })
  })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  const first = page.getByTestId('dottie-checked')
  try {
    await query(page).fill('末点相对首个观测点、前一个观测点各涨跌多少？')
    await submit(page)
    await expect.poll(() => unblocks.length).toBe(1)
    await expect(first).toContainText('本机模型正在选择补充信息')
    await expect(answer(page)).toHaveCount(0)
    await expect(first.locator('section')).toHaveCount(2)
    await expect(page.getByTestId('dottie-timing')).toHaveCount(0)
    const expected = await first.locator('section p').allTextContents()
    expect(expected.every((line) => inputs[0].market.includes(line))).toBe(true)
    await first.locator('summary').first().click()
    unblocks[0]()
    await expect(first).toHaveCount(0)
    await expect(answer(page)).toContainText('本机用时 2.3 秒')
    await expect(answer(page).locator('section details').first()).toHaveAttribute('open', '')
    for (const line of expected) await expect(answer(page)).toContainText(line)
    await button(page, '清空').click()
    await query(page).fill('先看什么？')
    await submit(page)
    await expect.poll(() => unblocks.length).toBe(2)
    await expect(first).toHaveCount(0)
    await expect(answer(page)).toHaveCount(0)
    unblocks[1]()
    await expect(answer(page)).toBeVisible()
  } finally {
    for (const release of unblocks) release()
  }
})

test('由提问时的快照决定是否需要模型，拒绝不匹配的模式、用时和选项', async ({ page }) => {
  await installed(page)
  const mean = '分时末点价格和样本算术均价相比怎样？'
  const moves = '末点相对首个观测点、前一个观测点各涨跌多少？'
  const openQuestion = '先看什么？'
  const attempts = [
    [mean, 'snapshot', 1, 1, 1],
    [mean, 'chart', 2312, 1, 1],
    [mean, 'snapshot', 0, 1, 2],
    [moves, 'snapshot', 0, 1, 1],
    [moves, 'chart', 0, 1, 1],
    [moves, 'chart', 2312, 2, 1],
    [openQuestion, 'chart', 2312, 1, 2],
  ] as const
  let index = 0
  await page.route('**/api/dottie/ask', (route) => {
    const input: DottieRequest = route.request().postDataJSON()
    const [question, mode, inferenceMs, focus, related] = attempts[index++]
    expect(input.question).toBe(question)
    const selection = { focus, related }
    // Keep the response consistent with its own selection where possible.
    // Even a valid observation must obey the question's ranking contract.
    const answer = chartReading(input)?.render(selection) ?? chartReply(input).answer
    const timing =
      mode === 'chart' ? { verifyMs: 0, loadMs: 0, generateMs: inferenceMs } : undefined
    return route.fulfill({
      json: { model: localModel, mode, inferenceMs, timing, selection, answer },
    })
  })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  for (const [question] of attempts) {
    await query(page).clear()
    await query(page).fill(question)
    await submit(page)
    await expect(page.getByTestId('dottie').getByRole('alert')).toContainText('未通过核对')
    await expect(answer(page)).toBeHidden()
  }
  expect(index).toBe(attempts.length)
})

test('分时口语改口、双重否定和连续追问按最后的明确目标解读，只有排除条件时不提交', async ({
  page,
}) => {
  await installed(page)
  const requests: DottieRequest[] = []
  let serverClarification = false
  await page.route('**/api/dottie/ask', (route) => {
    const body = route.request().postDataJSON()
    requests.push(body)
    return serverClarification
      ? route.fulfill({ status: 422, json: { code: 'clarify', message: '本机私有诊断信息' } })
      : route.fulfill({ json: chartReply(body) })
  })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByLabel('图表证券').selectOption('NASDAQ:stock:NVDA:USD')
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  const field = query(page)
  const clarification = page.getByTestId('dottie-clarification')
  const send = button(page, '开始解读')
  await field.fill('先别看成交量，也不要看均价')
  await expect(clarification).toContainText('请改写问题')
  await expect(send).toBeDisabled()
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await field.press('Control+Enter')
  await field.press('Meta+Enter')
  await expect(answer(page)).toBeHidden()
  expect(requests).toHaveLength(0)
  const correction = '等等，刚才说错了，先别看均价，改看最近两个点的涨跌'
  const cases = [
    ['我不是不想看均价，别讲成交量', '分时均价 ·', undefined],
    [correction, '分时相邻比较 ·', '我不是不想看均价，别讲成交量'],
    ['那具体呢？', '分时相邻比较 ·', correction],
    ['再具体一点呢？', '分时相邻比较 ·', correction],
    ['先别讲 AAPL，改看分时均价', '分时均价 ·', correction],
    ['先别谈 V 型反转，只看分时成交量', '分时成交量 ·', '先别讲 AAPL，改看分时均价'],
  ] as const
  for (const [i, [text, prefix, previous]] of cases.entries()) {
    await field.fill(text)
    await expect(clarification).toBeHidden()
    await expect(send).toBeEnabled()
    await expect(page.getByTestId('dottie-preview')).toHaveText(/^将核对 · .+/)
    await field.press('Control+Enter')
    await expect(field).toHaveValue('')
    expect(requests).toHaveLength(i + 1)
    expect(requests[i].question).toBe(text)
    expect(requests[i].previous).toBe(previous)
    expect(requests[i].portfolio).toBeUndefined()
    const line = requests[i].market.find((s) => s.startsWith(prefix))
    expect(line).toBeDefined()
    await expect(answer(page).locator('section p')).toHaveText([line!])
  }
  const warning = page.getByTestId('dottie').getByRole('alert')
  await field.fill('我不是不看 AAPL 的分时均价')
  await submit(page)
  await expect(warning).toContainText('请先切换解读证券')
  expect(requests).toHaveLength(cases.length)
  serverClarification = true
  await button(page, '分时均价').click()
  await submit(page)
  await expect(warning).toContainText('请说清这次想核对的内容')
  await expect(warning).not.toContainText('私有诊断')
  await expect(answer(page)).toBeHidden()
})

test('分项用时只在模型解读时返回，拒绝不完整、超额和格式不符的记录', async ({ page }) => {
  await installed(page)
  const timing = { verifyMs: 188, loadMs: 124, generateMs: 2000 }
  const invalid = [
    undefined,
    { verifyMs: 188, generateMs: 2000 },
    { ...timing, verifyMs: -1 },
    { ...timing, loadMs: 2.5 },
    { ...timing, generateMs: '2000' },
    { ...timing, extra: '私有信息' },
    { ...timing, generateMs: 2004 },
    { ...timing, generateMs: 1996 },
  ]
  let index = 0
  await page.route('**/api/dottie/ask', (route) => {
    const reply = chartReply(route.request().postDataJSON())
    const current = index++
    if (current < invalid.length)
      return route.fulfill({ json: { ...reply, timing: invalid[current] } })
    if (reply.mode === 'snapshot')
      return route.fulfill({
        json: { ...reply, timing: { verifyMs: 0, loadMs: 0, generateMs: 0 } },
      })
    return route.fulfill({ json: { ...reply, timing: { ...timing, generateMs: 2003 } } })
  })
  await page.goto('/?renderer=cpu')
  await button(page, '专业 K 线').click()
  await page.getByTestId('pro-chart').getByRole('button', { name: '分时', exact: true }).click()
  await page.getByTitle('询问 Dottie').click()
  await button(page, 'AI 解读').click()
  for (let i = 0; i <= invalid.length; i++) {
    await test.step('拒绝分项计时样本 ' + (i + 1), async () => {
      await button(page, i === invalid.length ? '分时均价' : '分时涨跌').click()
      const warning = page.getByTestId('dottie').getByRole('alert')
      await expect(warning).toBeHidden()
      await expect(button(page, '开始解读')).toBeEnabled()
      if (i === 0 || i === invalid.length) await submit(page)
      else await query(page).press('Control+Enter')
      await expect(warning).toContainText('未通过核对')
      await expect(answer(page)).toBeHidden()
      expect(index).toBe(i + 1)
    })
  }
  await button(page, '分时涨跌').click()
  await expect(page.getByTestId('dottie').getByRole('alert')).toBeHidden()
  await expect(button(page, '开始解读')).toBeEnabled()
  await submit(page)
  await expect(answer(page)).toBeVisible()
  await page.getByTestId('dottie-timing').locator('summary').click()
  await expect(page.getByTestId('dottie-timing').locator('dd')).toHaveText([
    '188 毫秒',
    '124 毫秒',
    '2003 毫秒',
  ])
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
  const sizes = {
    [fastModel]: ['660 MB', '2 GB'],
    [compactModel]: ['2.6 GB', '4 GB'],
    [localModel]: ['5.1 GB', '6 GB'],
  }[selectedModel.label]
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
  await expect(page.getByTestId('dottie-checked')).toBeVisible()
  await button(page, '停止解读').click()
  await expect(page.getByTestId('dottie-checked')).toHaveCount(0)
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
