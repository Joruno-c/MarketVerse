import { selectedModel } from '../tools/dottie.mjs'
import { expect, test, type Page } from '@playwright/test'
import { localModel, type DottieRequest } from '../packages/shared/src/dottie'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const query = (page: Page) => page.getByLabel('向 Dottie 提交行情问题')
const answer = (page: Page) => page.getByTestId('dottie-answer')
const submit = (page: Page) => button(page, '开始解读').click()
const open = async (page: Page) => {
  await button(page, 'Dottie').click()
  await button(page, 'AI 解读').click()
}
const valid = {
  model: localModel,
  answer: {
    overview: '当前为模拟数据。',
    points: [{ text: '报价包含模拟时点。', refs: [1] }],
    guide: '打开专业图表核对样本。',
  },
}
async function installed(page: Page) {
  await page.route('**/api/dottie/status', (r) =>
    r.fulfill({ json: { installed: true, model: localModel, busy: false } }),
  )
}

test('Dottie 保留当前图表、周 K、指标和光标，用原始引用核对并在切换证券时清空上下文', async ({
  page,
}) => {
  const requests: DottieRequest[] = []
  await installed(page)
  await page.route('**/api/dottie/ask', (r) => {
    const req = r.request()
    expect(req.method()).toBe('POST')
    expect(req.headers()['x-marketverse']).toBe('1')
    requests.push(req.postDataJSON())
    return r.fulfill({ json: valid })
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
  await answer(page).locator('summary').click()
  await expect(answer(page).locator('li')).toHaveText(requests[0].market[0])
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
    if (count === 3)
      return r.fulfill({
        json: { ...valid, answer: { ...valid.answer, overview: '报价为 99999.98765。' } },
      })
    return r.fulfill({ json: valid })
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
