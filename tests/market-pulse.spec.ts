import { expect, test } from '@playwright/test'

test('模拟市场按行业查看涨跌分布、切换排行和选股，自选优先展示且不请求行情', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/api/**', (route) => {
    requests.push(new URL(route.request().url()).pathname)
    return route.abort()
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu')
  const id = (name: string) => page.getByTestId(name)
  const summary = id('market-breadth')
  await expect(summary).toContainText('模拟 48/48')
  await expect(page.locator('.rail button').nth(1)).toHaveText('自选列表')
  await expect(page.locator('.rail button').nth(2)).toHaveText('行情表')
  await expect(page.locator('.rail')).not.toContainText('社区')
  await id('sector').click()
  await page.getByRole('button', { name: '信息技术', exact: true }).click()
  const count = Number(await id('city').getAttribute('data-count'))
  expect(count).toBeGreaterThan(1)
  expect(count).toBeLessThan(48)
  await expect(summary).toContainText('模拟 ' + count + '/' + count)
  const scope = await summary.innerText()
  await page.getByRole('button', { name: '全部涨跌' }).click()
  await page.getByRole('button', { name: '仅看上涨' }).click()
  expect(await summary.innerText()).toBe(scope)
  await summary.click()
  const rank = id('quote-ranking')
  await expect(rank).toContainText('信息技术')
  const rows = rank.locator('tbody tr')
  await expect(rows).toHaveCount(count)
  const changes = async () => (await rows.locator('.qt-change b').allTextContents()).map(parseFloat)
  const first = await changes()
  expect(first).toEqual([...first].sort((a, b) => b - a))
  await rank.getByRole('button', { name: '跌幅优先' }).click()
  expect(await changes()).toEqual([...first].reverse())
  const pick = rows.first()
  const symbol = await pick.locator('.qt-asset strong').innerText()
  const price = await pick.locator('.qt-price').innerText()
  await pick.click()
  await expect(id('asset-symbol')).toHaveText(symbol)
  await expect(id('sector')).toContainText('信息技术')
  await expect(page.locator('.detail .price')).toContainText(price)
  await page.getByTitle('加入自选').click()
  await expect(page.locator('footer button').first()).toContainText(symbol)
  await id('market-HK').click()
  await expect(page.locator('footer')).toContainText('港股')
  await expect(page.locator('footer button').first()).toContainText('0700.HK')
  await expect(page.locator('.detail .source')).toContainText('模拟数据')
  expect(requests).toEqual([])
})

test('手机行情仅统计有涨跌幅的当批报价，平盘和缺报分开，过期后清空排行', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  const now = Date.parse('2026-12-11T15:00:00Z')
  await page.clock.install({ time: new Date(now) })
  const snapshot = {
    mode: 'delayed',
    source: 'EODHD · 公开样本',
    timestamp: '2026-12-11T14:46:00.000Z',
    price: 100,
  }
  const rows = [
    { ...snapshot, id: 'NASDAQ:stock:AAPL:USD', change: 0 },
    { ...snapshot, id: 'NASDAQ:stock:AMZN:USD', change: -2 },
    { ...snapshot, id: 'NASDAQ:stock:TSLA:USD' },
  ]
  const requests: string[] = []
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    requests.push(path)
    return path === '/api/markets/US'
      ? route.fulfill({ json: { rows, expected: 4, expires: now + 300000 } })
      : route.fulfill({ status: 503, json: {} })
  })
  await page.goto('/?renderer=cpu')
  const id = (name: string) => page.getByTestId(name)
  await id('live').click()
  const summary = id('market-breadth')
  await expect(summary).toContainText('精选 2/3')
  await expect(summary).toContainText(/涨 0.*平 1.*跌 1/)
  await expect(summary).toBeInViewport({ ratio: 1 })
  await summary.click()
  const ranking = id('quote-ranking')
  await expect(ranking.locator('tbody tr')).toHaveCount(2)
  await expect(ranking).toContainText('有 1 项缺少涨跌幅')
  await expect(ranking).not.toContainText('TSLA')
  await ranking.getByRole('button', { name: '全部行情' }).click()
  await expect(ranking.locator('tbody tr')).toHaveCount(3)
  await expect(ranking.locator('tbody tr').last()).toContainText('TSLA')
  await expect(ranking.locator('tbody tr').last().locator('.qt-change')).toHaveText('—')
  await ranking.getByRole('button', { name: '按涨跌幅排序' }).click()
  await expect(ranking.locator('tbody tr').last()).toContainText('TSLA')
  await ranking.getByRole('button', { name: '跌幅优先' }).click()
  expect(await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )
  await page.clock.fastForward(300000)
  await expect(summary).toHaveCount(0)
  await expect(ranking.locator('tbody tr')).toHaveCount(0)
  await expect(ranking).toContainText('当前没有可排序的涨跌幅')
  await page.keyboard.press('Escape')
  const compactQuote = id('phone-snapshot')
  await expect(compactQuote).toContainText('旧报价')
  await expect(compactQuote.getByRole('status')).toHaveText('不计入排行和估值')
  await expect(compactQuote.getByRole('status')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: '专业 K 线', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '展开行情' }).click()
  await expect(id('quote-frozen')).toBeVisible()
  await expect(page.getByRole('button', { name: '添加至持仓' })).toBeDisabled()
  expect([...new Set(requests)].sort()).toEqual([
    '/api/corporate/US/NASDAQ%3Astock%3AAAPL%3AUSD',
    '/api/markets/FX',
    '/api/markets/US',
    '/api/world/US/board',
  ])
})

test('行情表检索和自选不改变选中股票，按价格和市值排序后可定位到楼', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  const show = page.getByRole('button', { name: '行情表', exact: true })
  await show.click()
  const table = page.getByTestId('quote-ranking')
  const rows = table.locator('tbody tr')
  await expect(rows).toHaveCount(48)
  const sortPrice = table.getByRole('button', { name: '按价格排序' })
  const prices = async () =>
    (await rows.locator('.qt-price').allTextContents()).map((p) => Number(p.replace(/[$,]/g, '')))
  await sortPrice.click()
  const highestFirst = await prices()
  expect(highestFirst).toEqual([...highestFirst].sort((a, b) => b - a))
  await sortPrice.click()
  expect(await prices()).toEqual([...highestFirst].reverse())
  await table.getByRole('button', { name: '按市值排序' }).click()
  await expect(table.getByRole('columnheader', { name: /市值/ })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  const query = table.getByRole('searchbox')
  await query.fill(' aapl ')
  await expect(rows).toHaveCount(1)
  await table.getByRole('button', { name: '加入自选 AAPL' }).click()
  await query.clear()
  await table.getByRole('button', { name: '仅自选' }).click()
  await expect(rows).toHaveCount(1)
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await rows.first().locator('.qt-asset').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
  await expect(page.getByTestId('label-AAPL')).toBeVisible()
  await show.click()
  await expect(table.getByRole('button', { name: '取消自选 AAPL' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})
