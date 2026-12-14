import { expect, test, type Page } from '@playwright/test'
import type { WorldItem, WorldBatch, WorldHistory } from '../packages/shared/src'

async function enter(page: Page, cn = false, beijing = false, previousXD = false) {
  const now = '2026-12-14T01:14:30.000Z'
  await page.clock.install({ time: new Date(now) })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const id = cn ? 'SSE:stock:600001.SH:CNY' : 'NASDAQ:stock:EXAMPLE:USD'
  const stock: WorldItem = {
    id,
    market: cn ? 'CN' : 'US',
    kind: 'stock',
    currency: cn ? 'CNY' : 'USD',
    exchange: cn ? 'SSE' : 'NASDAQ',
    symbol: cn ? '600001.SH' : 'EXAMPLE',
    category: '股票',
    sector: '信息技术',
    name: '示例芯片 · 模拟',
    referenceShares: { date: '2026-12-11', count: 50000, source: 'AlphaDojo' },
    ...(cn
      ? { cnPrevious: { date: '2026-12-11', price: 15.18, asOf: now } }
      : { quote: { price: 26.36, id, mode: 'delayed', timestamp: now, source: '模拟报价' } }),
  }
  if (beijing) {
    stock.id = 'BSE:stock:920001.BJ:CNY'
    stock.exchange = 'BSE'
    stock.symbol = '920001.BJ'
    stock.ref = '0.920001'
    delete stock.referenceShares
    delete stock.cnPrevious
    stock.quote = {
      id: stock.id,
      price: 25.91,
      mode: 'delayed',
      source: 'MoneyTree · 交易日参考价',
      volume: 130253,
      turnover: 3300000,
      timestamp: '2026-12-11T00:00:00.000Z',
    }
  }
  if (previousXD) {
    delete stock.cnPrevious
    stock.symbol = '601988.SH'
    stock.id = 'SSE:stock:601988.SH:CNY'
    stock.alias = 'XD中国银'
    stock.name = '中国银行'
    stock.quote = {
      id: stock.id,
      price: 26,
      mode: 'delayed',
      source: '上交所 · 沪深快照',
      volume: 123456,
      turnover: 3100100,
      timestamp: now,
    }
  }
  const batch: WorldBatch = {
    market: stock.market,
    source: '本机模拟',
    items: [stock],
    asOf: now,
    notes: [],
    count: 1,
    priced: cn && !beijing && !previousXD ? 0 : 1,
    referenceBars: beijing || previousXD,
    classified: 1,
    canHistory: !cn,
    canRefresh: false,
    loading: false,
    reset: true,
    cursor: 1,
  }
  const calls: string[] = []
  const days = [2, 3, 4, 7, 8, 9, 10, 11]
  const bars = days.map((day, k) => ({
    time: Date.UTC(2026, 11, day) / 1000,
    open: [24, 23.6, 24.24, 24.5, 25.48, 25.12, 24.9, 25][k],
    close: [23.75, 24.3, 24.43, 25.33, 25.1, 24.85, 25.24, 25.91][k],
    high: [24.3, 24.6, 24.7, 25.55, 25.62, 25.5, 25.58, 26.22][k],
    low: [23.62, 23.4, 24.15, 24.11, 24.77, 24.31, 24.61, 24.91][k],
    volume: [82903, 101029, 55021, 125826, 92332, 110191, 67424, 130253][k],
  }))
  const series: WorldHistory = {
    source: 'AlphaDojo · 独立日线（模拟数据）',
    daily: true,
    points: bars.map((q) => ({ time: q.time, value: q.close })),
    bars,
  }
  if (beijing || previousXD) {
    series.source = previousXD ? 'MoneyTree · 沪市未复权日线' : 'MoneyTree · 北交所未复权日线'
    series.points = series.points.slice(-4)
    series.bars = bars.slice(-4)
  }
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/board')) return route.fulfill({ json: batch })
    calls.push(path)
    if (path.endsWith('/history')) return route.fulfill({ json: series })
    return route.abort()
  })
  await page.goto('/?renderer=cpu#atlas-' + stock.market)
  await page.getByTestId('view-directory').click()
  return { id: (s: string) => page.getByTestId(s), calls }
}

test('逐日 K 线可用键盘、指针和小屏查看，来回切换保留原行情', async ({ page }) => {
  const { id, calls } = await enter(page)
  const price = id('atlas-detail').locator('.at-price')
  const before = await price.innerText()
  await id('atlas-history').click()
  const plot = id('daily-candles'),
    slider = plot.getByRole('slider')
  await expect(plot).toContainText('130,253')
  await expect(slider).toHaveAttribute('aria-valuenow', '8')
  await slider.press('Home')
  await expect(plot).toContainText('2026-12-02')
  await slider.press('ArrowRight')
  await expect(plot).toContainText('101,029')
  await slider.press('End')
  await slider.click({ position: { x: 3, y: 74 } })
  await expect(plot).toContainText('2026-12-02')
  await plot.getByRole('button', { name: '回到最近' }).click()
  await expect(plot).toContainText('2026-12-11')
  await plot.scrollIntoViewIfNeeded()
  if (process.env.MARKETVERSE_CAPTURE === '1')
    await page.locator('.at-series').screenshot({ path: 'docs/screenshots/candles-089.png' })
  await page.getByRole('button', { name: '收盘走势' }).click()
  await expect(page.locator('.at-series .graph')).toBeVisible()
  await page.getByRole('button', { name: /日 K 线 · 8/ }).click()
  expect(await price.innerText()).toBe(before)
  await page.setViewportSize({ width: 320, height: 740 })
  await id('atlas-directory').locator('button').first().click()
  await expect(plot).toBeVisible()
  expect(await plot.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  expect(calls.filter((p) => p.endsWith('/history'))).toHaveLength(1)
})

test('盘前资料只在 9 点至 9 点 15 分前可见，且未改变缺价分类', async ({ page }) => {
  const { id, calls } = await enter(page, true)
  await expect(id('cn-previous')).toContainText('15.18')
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await page.clock.fastForward(32000)
  await expect(id('cn-previous')).toHaveCount(0)
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  expect(calls).toHaveLength(0)
})

test('北交所的整市文件按需打开，量按股标记，切换不改变报价', async ({ page }) => {
  const { id, calls } = await enter(page, true, true)
  const detail = id('atlas-detail')
  await expect(detail).toContainText('同批北交所股票共用')
  await expect(detail).not.toContainText('AlphaDojo')
  const before = await detail.locator('.at-price').innerText()
  expect(calls).toHaveLength(0)
  await id('atlas-history').click()
  const plot = id('daily-candles')
  await expect(plot).toContainText('价格未复权，成交量按手换算为股')
  await expect(plot).toContainText('130,253')
  await plot.getByRole('slider').press('Home')
  await expect(plot).toContainText('2026-12-08')
  await page.getByRole('button', { name: '收盘走势' }).click()
  await expect(page.locator('.at-series .graph')).toBeVisible()
  expect(await detail.locator('.at-price').innerText()).toBe(before)
  expect(calls.filter((p) => p.endsWith('/history'))).toHaveLength(1)
})

test('加密日 K 线用美元成交额，来源报零的日期仍可选择', async ({ page }) => {
  const now = '2026-12-14T01:14:30.000Z',
    id = 'COINLORE:crypto:C1234:USD'
  const item: WorldItem = {
    id,
    name: '示例 · 模拟',
    symbol: 'SIM',
    ref: '1234',
    market: 'CRYPTO',
    exchange: 'COINLORE',
    currency: 'USD',
    kind: 'crypto',
    category: '加密资产',
    sector: '金融服务',
    quote: { id, price: 32, source: '模拟', timestamp: now, mode: 'delayed' },
  }
  const batch: WorldBatch = {
    market: 'CRYPTO',
    source: '本机模拟',
    items: [item],
    asOf: now,
    notes: [],
    count: 1,
    priced: 1,
    classified: 1,
    canHistory: true,
    canRefresh: false,
    loading: false,
    reset: true,
    cursor: 1,
  }
  const bars = Array.from({ length: 31 }, (_, i) => ({
    time: Date.UTC(2026, 11, i - 17) / 1000,
    open: 12 + i / 2,
    high: 13 + i / 2,
    low: 11 + i / 2,
    close: 12.4 + i / 2,
    volume: i === 30 ? 0 : 2150.25,
  }))
  const series: WorldHistory = {
    bars,
    points: bars.map((b) => ({ time: b.time, value: b.close })),
    daily: true,
    source: 'CoinLore · UTC 已完成日线',
  }
  await page.route('**/api/**', (route) =>
    route.fulfill({ json: route.request().url().includes('/board') ? batch : series }),
  )
  await page.goto('/?renderer=cpu#atlas-CRYPTO')
  await page.getByTestId('view-directory').click()
  await page.getByTestId('atlas-history').click()
  const plot = page.getByTestId('daily-candles')
  await expect(plot).toContainText('成交额（美元） 0')
  const slider = plot.getByRole('slider')
  await expect(slider).toHaveAttribute('aria-valuetext', /成交额（美元） 0/)
  await slider.press('ArrowLeft')
  await expect(plot).toContainText('2,150.25')
  await plot.getByLabel('日 K 线窗口').selectOption('60')
  await slider.press('Home')
  await expect(plot).toContainText('2026-11-13')
  await expect(plot).not.toContainText('来源成交量')
})

test('昨日除息未复权日线列出日期和现金分红口径，行情不变', async ({ page }) => {
  const { id } = await enter(page, true, false, true)
  const detail = id('atlas-detail')
  const before = await detail.locator('.at-price').innerText()
  await expect(detail).toContainText('上个交易日含 XD')
  await id('atlas-history').click()
  await expect(id('daily-candles')).toContainText('成交量按手换算为股')
  await expect(detail.locator('.at-series')).toContainText('末日 2026-12-11 有 XD 除息标记')
  await page.getByRole('button', { name: '收盘走势' }).click()
  await expect(detail.locator('.at-series')).toContainText('跨日价差不含现金分红')
  expect(await detail.locator('.at-price').innerText()).toBe(before)
})
