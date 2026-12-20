import { test, expect, type Page } from '@playwright/test'
const source = 'AlphaDojo · 交易日参考价'
const stamp = '2026-12-11T00:00:00.000Z'
async function intercept(page: Page) {
  const seen: string[] = []
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url())
    seen.push(url.pathname)
    const market = url.pathname.split('/')[3]
    const send = (json: unknown) => route.fulfill({ json })
    if (url.pathname.endsWith('/board')) {
      const items = Array.from({ length: market === 'US' ? 65 : 1 }, (_, n) => {
        const [symbol, exchange, currency] =
          market === 'US'
            ? ['MV' + String(n).padStart(2, '0'), 'NASDAQ', 'USD']
            : market === 'HK'
              ? ['0700.HK', 'HKEX', 'HKD']
              : ['600519.SH', 'SSE', 'CNY']
        const id = [exchange, 'stock', symbol, currency].join(':')
        return {
          market,
          id,
          kind: 'stock',
          symbol,
          exchange,
          currency,
          name: '示例公司' + n,
          sector: '信息技术',
          category: '股票',
          quote:
            n === 2
              ? undefined
              : { id, price: 10 + n, source, mode: 'delayed', timestamp: stamp, change: n - 5 },
          note: n === 2 ? '当日无成交' : undefined,
        }
      })
      return send({
        market,
        source: '测试目录',
        asOf: stamp,
        notes: [],
        reset: true,
        cursor: 1,
        loading: false,
        count: items.length,
        priced: items.filter((i) => i.quote).length,
        items,
        canRefresh: false,
        canHistory: true,
        classified: items.length,
      })
    }
    if (url.pathname.endsWith('/stock'))
      return send({
        day: '2026-12-11',
        quote: {
          id: url.searchParams.get('ids'),
          price: 32.5,
          mode: 'delayed',
          source: 'AShareAPI · 交易日日线（仅日期）',
          timestamp: stamp,
        },
      })
    if (url.pathname.endsWith('/history')) {
      const points = Array.from({ length: 12 }, (_, i) => ({
        time: Date.parse(stamp) / 1000 - (11 - i) * 86400,
        value: 63 + i,
      }))
      return send({
        daily: true,
        source: 'AlphaDojo · 独立日线',
        points,
        bars: points.map(({ time, value }) => ({
          time,
          open: value,
          close: value,
          high: value + 1,
          low: value - 2,
          volume: 12000,
        })),
      })
    }
    return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
  })
  return seen
}
test('全市场按挂牌柜台计数，逐只核查缺价后更新统计和筛选', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const calls = await intercept(page)
  await page.goto('/?renderer=cpu')
  const open = page.getByTestId('stocks-open')
  await page.getByTestId('live').click()
  await expect(open).toContainText('64 / 65')
  await open.click()
  const panel = page.getByTestId('stock-table')
  await expect(panel).toContainText('98.46%')
  await expect(panel.locator('tbody tr')).toHaveCount(50)
  await panel.getByRole('button', { name: '缺价', exact: true }).click()
  await expect(panel.locator('tbody tr')).toHaveCount(1)
  await expect(panel).toContainText('当日无成交')
  await panel.getByRole('button', { name: '查询报价 MV02' }).click()
  await expect(panel).toContainText('100.00%')
  await expect(panel.locator('tbody tr')).toHaveCount(0)
  expect(calls.filter((c) => c.endsWith('/stock'))).toHaveLength(1)
  await panel.getByRole('button', { name: '全部', exact: true }).click()
  await expect(panel.locator('tbody tr')).toHaveCount(50)
  await expect(panel.locator('tbody tr').filter({ hasText: 'MV02' })).toContainText('AShareAPI')
})

test('跨页选股联动建筑、专业图表和可复核日线，切回模拟时恢复有效选股', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const calls = await intercept(page)
  await page.goto('/?renderer=cpu#stocks-US')
  const panel = page.getByTestId('stock-table')
  await expect(panel.locator('tbody tr')).toHaveCount(50)
  await panel.getByLabel('股票下一页').click()
  await panel.getByRole('button', { name: /^MV64/ }).click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('MV64')
  await expect(page.getByTestId('city')).toHaveAttribute('data-count', '48')
  await expect(page.locator('.detail .source')).toContainText('2026-12-11 交易日')
  await page.getByRole('button', { name: '专业 K 线', exact: true }).first().click()
  await page.getByRole('button', { name: '加载日线', exact: true }).click()
  await expect(page.getByTestId('pro-values')).toBeVisible()
  expect(calls).toContain('/api/world/US/history')
  expect(calls.filter((c) => c.endsWith('/stock'))).toHaveLength(0)
  await page.keyboard.press('Escape')
  await page.getByTestId('live').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
})
test('手机股票表直接进入，三地切换与缺价过滤不跨市场', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 })
  await intercept(page)
  await page.goto('/?renderer=cpu#stocks-HK')
  const panel = page.getByTestId('stock-table')
  await panel.getByLabel('搜索全部股票').fill('HK00700')
  await expect(panel.locator('tbody')).toContainText('0700.HK')
  await panel.getByRole('button', { name: 'A 股', exact: true }).click()
  await expect(panel.locator('tbody')).toContainText('600519.SH')
  await expect(panel.locator('tbody')).not.toContainText('0700.HK')
  await expect(panel.getByRole('button', { name: '查询报价 600519.SH' })).toBeEnabled()
  expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
  await panel.locator('.stk-name').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('600519.SH')
})
