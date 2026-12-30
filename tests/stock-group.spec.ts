import { test, expect, type Page } from '@playwright/test'
const day = '2026-12-18'
const timestamp = day + 'T00:00:00.000Z'
const symbols = ['AAPL', 'MSFT', 'NVDA', 'EXA', 'EXB', 'EXC', 'EXD', 'NVDAA', 'V', 'DJI']
const id = (symbol: string) => 'NASDAQ:stock:' + symbol + ':USD'
const snapshot = (symbol: string, price = 89.37) => ({
  day,
  quote: {
    id: id(symbol),
    price,
    source: 'AShareAPI · 交易日日线（仅日期）',
    mode: 'delayed',
    timestamp,
  },
  history: {
    daily: true,
    source: 'AShareAPI · 日线（复权口径未列）',
    points: [{ time: Date.parse(day) / 1000, value: price }],
  },
})
async function board(page: Page, wrong = false) {
  const calls: string[] = []
  const group = page.getByRole('dialog', { name: '美股 · 多股查价' })
  const table = page.getByTestId('stock-table')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.startsWith('/api/world/')) calls.push(url.pathname + url.search)
    if (url.pathname === '/api/world/US/board') {
      const items = symbols.map((symbol, n) => ({
        id: id(symbol),
        market: 'US',
        currency: 'USD',
        kind: 'stock',
        exchange: 'NASDAQ',
        symbol,
        ref: symbol,
        name: ['苹果', '微软', '英伟达'][n] ?? '用于测试窄屏的长公司名称与英文 Listing ' + n,
        sector: '信息技术',
        category: '股票',
        quote:
          n === 0
            ? {
                id: id(symbol),
                mode: 'live',
                timestamp: day + 'T20:49:00Z',
                source: '示例时点行情',
                price: 178.46,
              }
            : undefined,
      }))
      return route.fulfill({
        json: {
          market: 'US',
          source: '测试目录',
          asOf: timestamp,
          notes: [],
          reset: true,
          cursor: 1,
          loading: false,
          count: items.length,
          priced: 1,
          items,
          canRefresh: false,
          canHistory: true,
          classified: items.length,
        },
      })
    }
    if (url.pathname === '/api/world/US/stocks')
      return route.fulfill({
        json: {
          results: [snapshot('NVDA'), snapshot(wrong ? 'EXA' : 'AAPL')],
          gaps: [{ id: id('MSFT'), reason: 'range' }],
        },
      })
    return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
  })
  await page.goto('/?renderer=cpu#stocks-US')
  const open = table.getByRole('button', { name: '多股查价' })
  await open.click()
  await expect(group).toBeVisible()
  const pick = async (symbol: string) => {
    await group.getByLabel('搜索待查股票').fill(symbol)
    const top = group.locator('.sg-options button').first()
    await expect(top.locator('b')).toHaveText(symbol)
    await top.click()
  }
  const send = async () => {
    for (const code of ['MSFT', 'NVDA', 'AAPL']) await pick(code)
    expect(calls.filter((c) => !c.includes('/board'))).toEqual([])
    await group.getByRole('button', { name: '查询 3 只' }).click()
  }
  return { group, table, open, calls, send, pick }
}
test('从多股日线进入专业图表，各期保留开高低收，未确认量纲时禁用成交量', async ({ page }) => {
  const { group, send } = await board(page)
  const quote = snapshot('NVDA')
  const priceBars = [84.54, 91.05, 89.37].map((close, i) => ({
    time: Date.parse(['2026-12-04', '2026-12-11', day][i]) / 1000,
    open: close - 1,
    high: close + 3,
    low: close - 2,
    close,
  }))
  await page.route('**/api/world/US/stocks?*', (route) =>
    route.fulfill({
      json: {
        results: [
          {
            ...quote,
            ignoredUnopened: true,
            history: {
              ...quote.history,
              points: priceBars.map(({ time, close }) => ({ time, value: close })),
              priceBars,
            },
          },
          snapshot('AAPL'),
        ],
        gaps: [{ id: id('MSFT'), reason: 'range' }],
      },
    }),
  )
  await send()
  await expect(group).toContainText('跳过未开市的重复记录')
  await group.getByRole('button', { name: '查看 NVDA 的日线参考' }).click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await page.getByRole('button', { name: '专业 K 线', exact: true }).click()
  const chart = page.getByTestId('pro-chart')
  const plot = chart.getByRole('slider', { name: 'NVDA 开高低收' })
  await expect(plot).toHaveAttribute('aria-valuemax', '3')
  await expect(plot).toHaveAttribute('aria-valuetext', /开 88\.37.*高 92\.37.*低 87\.37.*收 89\.37/)
  await plot.press('Home')
  await expect(plot).toHaveAttribute('aria-valuetext', /2026-12-04.*收 84\.54/)
  await plot.press('ArrowRight')
  await expect(plot).toHaveAttribute('aria-valuetext', /2026-12-11.*收 91\.05/)
  const volume = chart.getByRole('button', { name: '成交量', exact: true })
  await expect(volume).toBeDisabled()
  await chart.getByRole('button', { name: '周 K', exact: true }).click()
  await expect(plot).toHaveAttribute('aria-valuemax', '3')
  await expect(volume).toBeDisabled()
  await expect(chart).toContainText('该期不汇总成交量')
  await expect(plot).not.toHaveAttribute('aria-valuetext', /，量 /)
})

for (const width of [320, 1280]) {
  test(
    '主动查价保留时点报价、说明不合理开盘价、只应用核对通过的日线 ' + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 720 })
      const { group, table, calls, send, open } = await board(page)
      await send()
      await expect(group).toContainText('本次采用 1 / 3')
      await expect(group).toContainText('开盘价或最新价超出当日高低价范围')
      await expect(group).toContainText('保留较新或更精确的报价')
      await expect(group).toContainText('89.37 USD')
      expect(await group.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      expect(calls.filter((c) => !c.includes('/board'))).toEqual([
        '/api/world/US/stocks?mode=public&ids=' +
          encodeURIComponent(['MSFT', 'NVDA', 'AAPL'].map(id).join(',')),
      ])
      if (width === 320) {
        await group.getByRole('button', { name: '返回行情表' }).click()
        await expect(open).toBeFocused()
        await expect(table).toContainText('20.00%')
        await expect(table.locator('tbody tr').filter({ hasText: 'NVDA' }).first()).toContainText(
          '89.37',
        )
        await expect(table.locator('tbody tr').filter({ hasText: 'AAPL' })).toContainText('178.46')
      } else {
        await group.getByRole('button', { name: '查看 NVDA 的日线参考' }).click()
        await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
        await expect(table).toHaveCount(0)
      }
    },
  )
}
test('按代码精确优先，不查指数，限制五只，退出不会触发请求', async ({ page }) => {
  const { table, calls, pick, group } = await board(page)
  await expect(group.getByRole('button', { name: '查询日线' })).toBeDisabled()
  await group.getByLabel('搜索待查股票').fill('DJI')
  await expect(group).toContainText('未找到可查的股票')
  for (const code of ['V', 'AAPL', 'EXA', 'EXB', 'EXC']) await pick(code)
  await expect(group.locator('.sg-options button').filter({ hasText: 'MSFT' })).toBeDisabled()
  await group.getByLabel('移除 EXA').click()
  await expect(group.getByRole('button', { name: '查询 4 只' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(group).toHaveCount(0)
  await expect(table).toBeVisible()
  expect(calls.filter((c) => !c.includes('/board'))).toEqual([])
})
test('意外代码使整批无效，保留原表和本次选择供手动重试', async ({ page }) => {
  const { table, group, send } = await board(page, true)
  await send()
  await expect(group.getByRole('alert')).toContainText('已保留原数据')
  await expect(group.getByRole('button', { name: '查询 3 只' })).toBeEnabled()
  await group.getByRole('button', { name: '取消' }).click()
  await expect(table).toContainText('10.00%')
})
