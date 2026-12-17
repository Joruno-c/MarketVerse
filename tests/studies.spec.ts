import { expect, test, type Page } from '@playwright/test'

async function openStudies(page: Page) {
  await page.getByRole('button', { name: '行情分析', exact: true }).click()
  await expect(page.getByTestId('desk-heat')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('stock-heatmap')).toBeVisible()
}

test('热力图联动行业和报价，多股对比支持键盘查看基准及五股上限，模拟模式全程离线', async ({
  page,
}) => {
  const requests: string[] = []
  await page.route('**/api/**', (route) => {
    requests.push(new URL(route.request().url()).pathname)
    return route.abort()
  })
  await page.goto('/?renderer=cpu')
  await openStudies(page)
  const heat = page.getByTestId('stock-heatmap')
  const cells = heat.locator('[data-heat-id]')
  await expect(cells).toHaveCount(48)
  await heat.getByRole('button', { name: '只看信息技术' }).click()
  await expect(cells).toHaveCount(4)
  await heat.getByRole('button', { name: '等权' }).click()
  const apple = 'NASDAQ:stock:AAPL:USD'
  await heat.locator('[data-heat-id="' + apple + '"]').click()
  await page.mouse.move(1, 1)
  await expect(heat.getByLabel('热力图证券')).toHaveValue(apple)
  await expect(heat.getByTestId('heat-detail')).toContainText('信息技术')
  await page.getByTestId('desk-compare').click()
  const compare = page.getByTestId('stock-compare')
  const list = compare.locator('[data-compare-id]')
  const add = compare.getByLabel('添加对比证券')
  await expect(list).toHaveCount(3)
  await add.selectOption({ index: 1 })
  await add.selectOption({ index: 1 })
  await expect(list).toHaveCount(5)
  await expect(add).toBeDisabled()
  await compare.getByRole('button', { name: '1D' }).click()
  await expect(compare.getByTestId('compare-chart').locator('path')).toHaveCount(5)
  const slider = compare.getByLabel('对比时间')
  await slider.press('Home')
  await expect(list.locator('b')).toHaveText(Array(5).fill('0.00%'))
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('1')
  await compare
    .getByRole('button', { name: /^移除 / })
    .last()
    .click()
  await expect(list).toHaveCount(4)
  await page.getByTestId('desk-heat').click()
  await expect(heat.getByLabel('热力图行业')).toHaveValue('信息技术')
  await heat.getByRole('button', { name: '查看行情' }).click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
  expect(requests).toEqual([])
})

test('320 像素手机可按证券选中小色块，切换市场后对比区不横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/?renderer=cpu')
  await openStudies(page)
  const heat = page.getByTestId('stock-heatmap')
  const security = heat.getByLabel('热力图证券')
  await security.selectOption('NASDAQ:stock:MSFT:USD')
  await expect(heat.locator('[data-heat-id="NASDAQ:stock:MSFT:USD"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(await heat.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.getByLabel('分析市场').selectOption('CN')
  await expect(heat.locator('[data-heat-id]').first()).toHaveAttribute('data-heat-id', /:CNY$/)
  await page.getByTestId('desk-compare').click()
  const compare = page.getByTestId('stock-compare')
  await expect(compare.getByTestId('compare-chart')).toBeVisible()
  await expect(compare.locator('[data-compare-id]').first()).toHaveAttribute(
    'data-compare-id',
    /:CNY$/,
  )
  await compare.getByRole('button', { name: '1Y' }).click()
  await expect(compare.getByLabel('对比时间')).toBeEnabled()
  expect(await compare.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('延迟源保留未知涨幅且不捏造市值，显式加载后拒绝错日，移除缺数据证券复用缓存', async ({
  page,
}) => {
  const time = Date.parse('2026-12-11T15:00:00Z')
  await page.clock.install({ time: new Date(time) })
  const quote = {
    mode: 'delayed',
    source: 'EODHD · 公开样本',
    timestamp: '2026-12-11T14:46:00.000Z',
    price: 100,
  }
  const rows = [
    { ...quote, id: 'NASDAQ:stock:AAPL:USD', change: 0, marketCap: 123456 },
    { ...quote, id: 'NASDAQ:stock:AMZN:USD', change: -2 },
    { ...quote, id: 'NASDAQ:stock:TSLA:USD' },
  ]
  const history: string[] = []
  const day = (n: number, value: number) => ({ time: Date.UTC(2026, 11, n) / 1000, value })
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/markets/US')
      return route.fulfill({ json: { rows, expected: 4, expires: time + 300000 } })
    if (path.startsWith('/api/history/US/')) {
      const symbol = path.split('/')[4]
      history.push(symbol)
      const points =
        symbol === 'TSLA'
          ? [day(7, 10), day(8, 20)]
          : symbol === 'AAPL'
            ? [day(8, 10), day(9, 12), day(10, 15)]
            : [day(8, 100), day(10, 80)]
      return route.fulfill({ json: { points } })
    }
    return route.fulfill({ status: 503, json: {} })
  })
  await page.goto('/?renderer=cpu')
  await page.getByTestId('live').click()
  await expect(page.getByTestId('market-breadth')).toContainText('精选 2/3')
  await openStudies(page)
  const heat = page.getByTestId('stock-heatmap')
  await expect(heat.locator('[data-heat-id]')).toHaveCount(1)
  await expect(heat).toContainText('缺市值')
  await heat.getByRole('button', { name: '等权' }).click()
  await expect(heat.locator('[data-heat-id]')).toHaveCount(3)
  await expect(heat).toContainText('涨跌幅未知')
  await page.getByTestId('desk-compare').click()
  const compare = page.getByTestId('stock-compare')
  await expect(compare).toContainText('至少两个共同分钟')
  await compare.getByRole('button', { name: '历史走势' }).click()
  await expect(compare).toContainText('按需查询')
  expect(history).toEqual([])
  await compare.getByRole('button', { name: '加载所选历史' }).click()
  await expect(compare).toContainText('共同时间点不足')
  await expect(compare.getByTestId('compare-chart')).toHaveCount(0)
  await compare.getByRole('button', { name: '移除 TSLA' }).click()
  await expect(compare.getByTestId('compare-chart')).toBeVisible()
  await expect(compare).toContainText('2 个共同点')
  await expect(compare.locator('[data-compare-id*="AAPL"] b')).toHaveText('+50.00%')
  await expect(compare.locator('[data-compare-id*="AMZN"] b')).toHaveText('-20.00%')
  expect(history.sort()).toEqual(['AAPL', 'AMZN', 'TSLA'])
})

test('Finnhub 会话按分钟对齐异步采样，缺分钟时断开曲线，不请求历史', async ({ page }) => {
  const history: string[] = []
  let step = 0
  await page.clock.setFixedTime(new Date('2026-12-11T15:02:00Z'))
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.startsWith('/api/history/')) history.push(path)
    if (path !== '/api/markets/US') return route.fulfill({ status: 503, json: {} })
    const minute = ['14:58', '14:59', '15:01'][step]
    const rows = ['NVDA', 'AAPL'].map((symbol, i) => ({
      id: 'NASDAQ:stock:' + symbol + ':USD',
      mode: 'live',
      source: 'Finnhub',
      price: i ? 100 - step * 5 : 50 + step * 5,
      timestamp: '2026-12-11T' + minute + (i ? ':50Z' : ':05Z'),
    }))
    return route.fulfill({ json: { rows, expected: 2 } })
  })
  await page.goto('/?renderer=cpu')
  await page.getByTestId('live').click()
  await expect(page.getByTestId('feed-status')).toContainText('Finnhub 实时 · 2/2')
  await openStudies(page)
  const heat = page.getByTestId('stock-heatmap')
  await expect(heat.getByRole('button', { name: '市值' })).toBeDisabled()
  await expect(heat.getByRole('button', { name: '等权' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('desk-compare').click()
  const compare = page.getByTestId('stock-compare')
  await expect(compare).toContainText('至少两个共同分钟')
  await expect(compare.getByRole('button', { name: '历史走势' })).toHaveCount(0)
  step = 1
  await expect(compare).toContainText('2 个共同点')
  await expect(compare.locator('[data-compare-id*="NVDA"] b')).toHaveText('+10.00%')
  step = 2
  await expect(compare).toContainText('3 个共同点')
  await expect(compare.locator('[data-compare-id*="AAPL"] b')).toHaveText('-10.00%')
  await expect(compare.getByTestId('compare-chart').locator('path').first()).toHaveAttribute(
    'd',
    /^M[^M]+L[^M]+M/,
  )
  expect(history).toEqual([])
})
