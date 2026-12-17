import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function openFlows(page: Page) {
  await page.getByRole('button', { name: '行情分析', exact: true }).click()
  await page.getByTestId('desk-flow').click()
  const panel = page.getByTestId('fund-flows')
  await expect(panel).toBeVisible()
  return panel
}

const csv = (rows: string[]) => ({
  name: 'flows.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from(['日期,市场,币种,代码,行业,主动买入额,主动卖出额', ...rows].join('\r\n')),
})

test('行业排行按净额与占比切换，示例 CSV 按日分开，市场和页签互相隔离', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/**', (route) => {
    calls.push(new URL(route.request().url()).pathname)
    return route.abort()
  })
  await page.goto('/?renderer=cpu')
  const panel = await openFlows(page)
  const sectors = panel.getByTestId('flow-sector')
  const button = (name: string) => panel.getByRole('button', { name, exact: true })
  await expect(panel).toContainText('模拟成交')
  await expect(panel).toContainText('44 只 · USD')
  await expect(sectors).toHaveCount(11)
  await expect(sectors.first()).toContainText('+')
  await button('净占比').click()
  await button('流出优先').click()
  await expect(sectors.first()).toContainText(/−.*%/)
  await expect(sectors.last()).toContainText(/\+.*%/)
  const pending = page.waitForEvent('download')
  await button('示例 CSV').click()
  const sample = await pending
  expect(sample.suggestedFilename()).toMatch(/US-flows-demo\.csv$/)
  await panel.getByTestId('flow-input').setInputFiles({
    name: sample.suggestedFilename(),
    mimeType: 'text/csv',
    buffer: await readFile(await sample.path()),
  })
  await expect(panel).toContainText('示例 CSV · 模拟')
  await expect(sectors).toHaveCount(3)
  const date = panel.getByLabel('资金流日期')
  await expect(date).toHaveValue('2024-06-04')
  await expect(panel.getByTestId('flow-net')).toHaveText('−11.00 万')
  await date.selectOption('2024-06-03')
  await expect(panel.getByTestId('flow-net')).toHaveText('+11.00 万')
  await page.getByTestId('desk-heat').click()
  await page.getByTestId('desk-flow').click()
  await expect(date).toHaveValue('2024-06-03')
  await page.getByLabel('分析市场').selectOption('HK')
  await page.getByTestId('desk-flow').click()
  await expect(panel).toContainText('模拟成交')
  await expect(panel).toContainText('HKD')
  await page.getByLabel('分析市场').selectOption('US')
  await page.getByTestId('desk-flow').click()
  await expect(panel).toContainText('示例 CSV · 模拟')
  await button('清除导入').click()
  await expect(panel).toContainText('模拟成交')
  await sectors.filter({ hasText: '信息技术' }).click()
  await panel.getByTestId('flow-quote').filter({ hasText: 'AAPL' }).click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
  expect(calls).toEqual([])
})

test('真实模式中价格和量不生成流向，自备 CSV 仅关联有效报价，错误不覆盖，刷新清空', async ({
  page,
}) => {
  const time = Date.parse('2026-12-11T15:00:00Z')
  await page.clock.setFixedTime(new Date(time))
  const row = {
    id: 'NASDAQ:stock:AAPL:USD',
    mode: 'delayed',
    source: 'EODHD · 公开样本',
    timestamp: '2026-12-11T14:46:00.000Z',
    price: 100,
    change: -8,
    volume: 98000,
  }
  await page.route('**/api/**', (route) =>
    new URL(route.request().url()).pathname === '/api/markets/US'
      ? route.fulfill({ json: { rows: [row], expected: 1, expires: time + 300000 } })
      : route.fulfill({ status: 503, json: {} }),
  )
  await page.goto('/?renderer=cpu')
  await page.getByTestId('live').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
  const panel = await openFlows(page)
  await expect(panel).toContainText('需要主动买卖成交额')
  await expect(panel.getByTestId('flow-sector')).toHaveCount(0)
  const input = panel.getByTestId('flow-input')
  const a = '2024-06-03,US,USD,AAPL,信息技术,100.01,80'
  await input.setInputFiles(csv([a, '2024-06-03,US,USD,OTHER,信息技术,0,9.99']))
  await expect(panel).toContainText('自备 CSV · 未核验')
  await expect(panel).toContainText('1 只可查看当前行情')
  await expect(panel.getByTestId('flow-net')).toHaveText('+10.02')
  await expect(panel.getByTestId('flow-quote')).toHaveCount(1)
  await expect(panel.getByTestId('flow-quote')).toContainText('AAPL')
  await expect(panel).toContainText('OTHER')
  await input.setInputFiles(csv([a, a]))
  await expect(panel.getByRole('alert')).toContainText('第 3 行同日代码重复')
  await expect(panel.getByTestId('flow-net')).toHaveText('+10.02')
  await page.reload()
  await openFlows(page)
  await expect(panel).not.toContainText('自备 CSV')
})

test('窄屏可键盘下钻并返回行业，导入大额及长行业名称后无横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/?renderer=cpu')
  const panel = await openFlows(page)
  const row = panel.getByTestId('flow-sector').first()
  await row.press('Enter')
  const back = panel.getByRole('button', { name: '返回行业' })
  await expect(back).toBeFocused()
  await expect(panel.getByTestId('flow-quote').first()).toBeVisible()
  await back.press('Enter')
  await expect(row).toBeFocused()
  await panel
    .getByTestId('flow-input')
    .setInputFiles(
      csv(['2024-06-03,US,USD,AAPL,电子元器件和半导体集成电路制造,987654321098765.12,1.11']),
    )
  await expect(panel).toContainText('自备 CSV')
  await expect(panel.getByTestId('flow-quote')).toHaveCount(0)
  const fits = () => panel.evaluate((el) => el.scrollWidth <= el.clientWidth)
  expect(await fits()).toBe(true)
  await row.click()
  await expect(back).toBeVisible()
  expect(await fits()).toBe(true)
  await back.click()
  await panel.getByRole('button', { name: '清除导入' }).click()
  await expect(panel).toContainText('模拟成交')
})
