import { expect, test } from '@playwright/test'

test('Dorothy 根据当前市场定位图表，输入问题不触发外部请求和交易', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/**', (r) => {
    calls.push(r.request().url())
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Dorothy').click()
  const guide = page.getByTestId('dorothy')
  const field = guide.getByRole('textbox')
  await expect(guide).toContainText('NVDA')
  await field.fill('能推荐一只股票吗')
  await field.press('Enter')
  await expect(guide).toContainText('不提供买卖建议')
  await field.fill('苹果的 K 线怎么看')
  await field.press('Enter')
  await btn('AAPL · 打开专业图表').click()
  await expect(page.getByLabel('图表证券')).toHaveValue(/:AAPL:/)
  await expect(page.getByTestId('pro-plot')).toBeVisible()
  await page.getByTitle('询问 Dorothy').click()
  await expect(guide).toContainText('AAPL')
  await field.fill('找不到图上的资金流向')
  await guide.getByRole('button', { name: '提问', exact: true }).click()
  await btn('查看行业资金流向').click()
  await expect(page.getByTestId('fund-flows')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 320, height: 650 })
  await btn('Dorothy').click()
  await field.fill('怎么回放建造过程')
  await field.press('Enter')
  await expect(guide).toContainText('拉动时间轴')
  expect(await page.getByRole('dialog').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await btn('进入我的帝国').click()
  await expect(page.getByTestId('total')).toBeVisible()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('苹果的 K 线怎么看')
  expect(calls).toEqual([])
})

test('手机自选规则校验、刷新恢复、停用和移除，模拟提醒不混入真实行情', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.route('**/api/**', (r) => r.fulfill({ status: 503, json: {} }))
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const watch = page.getByTestId('watchlist')
  await btn('自选列表').click()
  await btn('加入 NVDA').click()
  await page.getByLabel('价格上穿').fill('180')
  await page.getByLabel('价格下穿').fill('185')
  await btn('保存提醒').click()
  await expect(watch.getByRole('alert')).toContainText('上限必须高于下限')
  await page.getByLabel('价格上穿').fill('190.55')
  await page.getByLabel('价格下穿').fill('150')
  await page.getByLabel('涨跌幅绝对值').fill('5')
  await btn('保存提醒').click()
  await expect(watch).toContainText('已启用提醒')
  expect(await watch.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await page.reload()
  await btn('自选列表').click()
  await expect(watch).toContainText('190.55')
  await page.keyboard.press('Escape')
  await page.getByTestId('live').click()
  await btn('自选列表').click()
  await expect(watch).toContainText('等待报价')
  await expect(watch).not.toContainText('190.55')
  await page.keyboard.press('Escape')
  await page.getByTestId('live').click()
  await btn('自选列表').click()
  await btn('修改NVDA提醒').click()
  await expect(page.getByLabel('价格下穿')).toHaveValue('150')
  await btn('停用提醒').click()
  await expect(watch).toContainText('已停用提醒')
  await btn('设置NVDA提醒').click()
  await page.getByLabel('价格上穿').fill('200')
  await btn('保存提醒').click()
  await page.keyboard.press('Escape')
  await page.getByTitle('取消自选').click()
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('marketverse.watch.1')))
    .toBe('{}')
})

test('监控在面板关闭时接收新成交，首次不报、跨价只报一次，按原始报价计时', async ({ page }) => {
  let step = 0
  const time = Date.parse('2026-12-11T15:00:00Z')
  await page.clock.setFixedTime(new Date(time + 10000))
  const paths = new Set<string>()
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    paths.add(path)
    if (path !== '/api/markets/US') return route.fulfill({ status: 503, json: {} })
    return route.fulfill({
      json: {
        expected: 1,
        rows: [
          {
            id: 'NASDAQ:stock:NVDA:USD',
            mode: 'live',
            source: 'Finnhub',
            price: [100, 105, 106, 92][step],
            timestamp: new Date(time + step * 1000).toISOString(),
          },
        ],
      },
    })
  })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await page.getByTestId('live').click()
  await expect(page.locator('.detail .price')).toContainText('100.00')
  await btn('自选列表').click()
  await btn('加入 NVDA').click()
  await page.getByLabel('价格上穿').fill('105')
  await page.getByLabel('价格下穿').fill('95')
  await btn('保存提醒').click()
  await page.keyboard.press('Escape')
  const toast = page.locator('.wl-toast')
  await expect(toast).toHaveCount(0)
  step = 1
  await expect(toast).toContainText('上穿 105')
  step = 2
  await expect(page.locator('.detail .price')).toContainText('106.00')
  await expect(toast).toContainText('1 条新提醒')
  step = 3
  await expect(toast).toContainText('下穿 95')
  await toast.getByRole('button', { name: /2 条新提醒/ }).click()
  await expect(page.locator('.wl-event')).toHaveCount(2)
  await expect(page.locator('.wl-event').first()).toContainText('15:00:03 UTC')
  await btn('清空记录').click()
  await expect(page.locator('.wl-event')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(toast).toHaveCount(0)
  expect([...paths].filter((p) => p.startsWith('/api/markets/')).sort()).toEqual([
    '/api/markets/FX',
    '/api/markets/US',
  ])
})

test('延迟快照过期只暂停展示，手动刷新后可回看同日分时并比较两次快照', async ({ page }) => {
  const now = Date.parse('2026-12-11T15:00:00Z')
  await page.clock.install({ time: new Date(now) })
  let count = 0
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path !== '/api/markets/US') return route.fulfill({ status: 503, json: {} })
    const i = count++
    return route.fulfill({
      json: {
        expected: 1,
        expires: now + (i + 1) * 900000,
        rows: [
          {
            id: 'NASDAQ:stock:AAPL:USD',
            mode: 'delayed',
            source: 'EODHD · 公开样本',
            price: i ? 102 : 100,
            change: 1,
            timestamp: new Date(now + (i - 1) * 900000).toISOString(),
          },
        ],
      },
    })
  })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await page.getByTestId('live').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
  await btn('自选列表').click()
  await btn('加入 AAPL').click()
  await page.getByLabel('价格上穿').fill('101')
  await btn('保存提醒').click()
  await page.keyboard.press('Escape')
  await page.clock.fastForward(900000)
  await expect(page.getByTestId('quote-frozen')).toBeVisible()
  await expect(page.locator('.wl-toast')).toHaveCount(0)
  await page.getByTitle('行情与外汇', { exact: true }).first().click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /刷新股票/ })
    .click()
  await expect(page.locator('.detail .price')).toContainText('102.00')
  await page.keyboard.press('Escape')
  await expect(page.locator('.wl-toast')).toContainText(/快照.*上穿 101/)
  await btn('分时').click()
  await expect(page.getByTestId('pro-plot')).toHaveAttribute('aria-valuemax', '2')
  expect(count).toBe(2)
})
