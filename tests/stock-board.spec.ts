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
        history: {
          daily: true,
          source: 'AShareAPI · 日线（复权口径未列）',
          points: [7, 2, 1, 0].map((offset, i) => ({
            time: Date.parse(stamp) / 1000 - offset * 86400,
            value: [15, 40, 32, 32.5][i],
          })),
        },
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
  const row = panel.locator('tbody tr').filter({ hasText: 'MV02' })
  await expect(row).toContainText('AShareAPI')
  const trace = row.getByTestId('table-trace')
  await expect(trace.getByRole('img')).toHaveAccessibleName(
    /MV02 · 3 个连续收盘点，2026-12-09 至 2026-12-11/,
  )
  await expect(trace).toContainText('日线有缺口')
  await expect(trace).toContainText('+1.56%')
  await expect(row.locator('td').nth(1)).toHaveText('—')
  expect(calls.filter((c) => c.endsWith('/history'))).toHaveLength(0)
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

for (const [width, height] of [
  [390, 844],
  [1280, 780],
]) {
  test('港股首批目录等待期间可以先筛选，到达后沿用原输入 · ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const seen = await intercept(page)
    let release!: () => void
    const allow = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/api/**', async (route) => {
      if (new URL(route.request().url()).pathname.endsWith('/board')) await allow
      await route.fallback()
    })
    try {
      await page.goto('/?renderer=cpu#stocks-HK')
      const table = page.getByTestId('stock-table')
      const input = table.getByLabel('搜索全部股票')
      const status = table.locator('.stk-loading')
      await expect(status).toContainText('正在读取港股挂牌目录')
      await expect(table.locator('.stk-summary')).not.toContainText(/\d/)
      await input.fill('HK00700')
      await expect(status).toContainText('自动筛选')
      await expect(input).toBeFocused()
      expect(await table.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
      release()
      await expect(table.locator('tbody tr')).toHaveCount(1)
      await expect(table.locator('tbody')).toContainText('0700.HK')
      await expect(input).toHaveValue('HK00700')
      await expect(input).toBeFocused()
      await expect(status).toHaveCount(0)
      expect(seen.some((u) => u.endsWith('/stock'))).toBe(false)
    } finally {
      release()
    }
  })
}

test('港股历史成交与个人核查分开，补价只影响原币同一柜台', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const seen: string[] = []
  const items = ['0018.HK', '0090.HK', '0700.HK'].map((symbol, index) => {
    const id = 'HKEX:stock:' + symbol + ':HKD'
    return {
      market: 'HK',
      id,
      kind: 'stock',
      symbol,
      exchange: 'HKEX',
      currency: 'HKD',
      ref: '0' + symbol.slice(0, 4),
      name: '测试港股' + index,
      sector: '金融',
      category: '股票',
      hkIndication:
        index === 0
          ? {
              date: '2026-12-11',
              source: 'AlphaDojo',
              basis: 'noVolume',
              price: 1.235,
              priorTrade: { date: '2026-12-10', volume: 450, price: 1.235, amount: 556 },
            }
          : index === 1
            ? { date: '2026-12-11', source: 'AlphaDojo', basis: 'outsideRange', price: 9.9 }
            : undefined,
      quote: index === 2 ? { id, price: 88, mode: 'delayed', timestamp: stamp, source } : undefined,
    }
  })
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/world/HK/board')
      return route.fulfill({
        json: {
          market: 'HK',
          source: '样例',
          asOf: stamp,
          notes: [],
          reset: true,
          cursor: 1,
          loading: false,
          count: 3,
          priced: 1,
          items,
          classified: 3,
          personalQuote: 'EODHD',
          stockDay: '2026-12-11',
        },
      })
    if (url.pathname.endsWith('/personal')) {
      const id = url.searchParams.get('ids')
      seen.push(id!)
      return route.fulfill({
        json: { id, price: 1.655, mode: 'delayed', source: 'EODHD · 单股收盘', timestamp: stamp },
      })
    }
    return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
  })
  await page.goto('/?renderer=cpu#stocks-HK')
  const panel = page.getByTestId('stock-table')
  await expect(panel).toContainText('33.33%')
  await panel.getByRole('button', { name: '历史成交 1' }).click()
  const rows = panel.locator('tbody tr')
  await expect(rows).toHaveCount(1)
  await expect(rows.locator('td').first()).toHaveText('—HKD')
  await expect(rows).toContainText('2026-12-10')
  await expect(rows).toContainText('1.235 HKD')
  await page.setViewportSize({ width: 390, height: 840 })
  await expect(rows.locator('.stk-history')).toBeInViewport()
  expect(
    await panel.locator('.stk-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true)
  await page.setViewportSize({ width: 1280, height: 840 })
  await expect(rows.getByRole('button', { name: /用EODHD核查/ })).toHaveCount(0)
  await panel.getByLabel('报价来源或缺价原因').selectOption('gap:价格超出日内区间')
  expect(seen).toEqual([])
  await rows.getByRole('button', { name: '用EODHD核查 0090.HK' }).click()
  await expect(panel).toContainText('66.67%')
  await panel.getByLabel('报价来源或缺价原因').selectOption('source:EODHD · 单股收盘')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('0090.HK')
  await expect(rows).toContainText('1.655')
  await expect(rows).toContainText('2026-12-11 · 交易日')
  expect(seen).toEqual([items[1].id])
})

test('手动扩展只查公开缺价，切换后看到来源，保留已核实的同日收盘', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const calls: string[] = []
  const day = '2026-12-11'
  const items = ['AAA', 'BBB', 'CCC'].map((symbol, n) => {
    const id = 'NASDAQ:stock:' + symbol + ':USD'
    return {
      id,
      symbol,
      market: 'US',
      category: '股票',
      currency: 'USD',
      exchange: 'NASDAQ',
      name: '测试' + symbol,
      sector: '金融',
      kind: 'stock',
      ref: symbol,
      quote: n === 0 ? { id, price: 101, timestamp: stamp, mode: 'delayed', source } : undefined,
      usGap: n === 2 ? { reason: 'noVolume', source: 'AlphaDojo', date: day } : undefined,
    }
  })
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url())
    const send = (json: unknown) => route.fulfill({ json })
    if (url.pathname.endsWith('/board'))
      return send({
        market: 'US',
        cursor: 91,
        stockDay: day,
        reset: true,
        loading: false,
        count: 3,
        priced: 1,
        items,
        source: '测试',
        notes: [],
        canRefresh: false,
        canHistory: false,
        classified: 3,
        asOf: stamp,
      })
    if (url.pathname.endsWith('/supplement')) {
      calls.push(url.search)
      return send({
        market: 'US',
        day,
        cursor: 91,
        eligible: 1,
        attempted: 1,
        partial: false,
        rows: [
          {
            id: url.searchParams.get('id') ?? items[1].id,
            source: '腾讯财经 · 美股延迟快照',
            mode: 'delayed',
            price: 35.69,
            volume: 2100,
            timestamp: day + 'T18:02:01.000Z',
          },
        ],
      })
    }
    return route.fulfill({ status: 503, json: { error: 'unconfigured' } })
  })
  await page.goto('/?renderer=cpu#stocks-US')
  const panel = page.getByTestId('stock-table')
  await expect(panel).toContainText('33.33%')
  await panel.getByRole('button', { name: '扩展快照' }).click()
  await panel.getByLabel('搜索全部股票').fill('CCC')
  await expect(panel.locator('.stk-actions')).not.toContainText('只查')
  expect(calls).toEqual([])
  await panel.getByRole('button', { name: '核查缺价' }).click()
  await expect(panel.locator('.stk-summary')).toContainText('66.67%')
  const rows = panel.locator('tbody tr')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('BBB')
  await expect(rows).toContainText('35.69')
  await expect(rows).toContainText('延迟快照')
  expect(calls).toEqual(['?mode=tencent&since=91'])
  await panel.getByRole('button', { name: '全部', exact: true }).click()
  await panel.getByLabel('搜索全部股票').fill('AAA')
  await panel.getByRole('button', { name: '扩展快照' }).click()
  await panel.getByRole('button', { name: '只查 AAA' }).click()
  await expect(panel.locator('.stk-bottom')).toContainText('已保留原记录')
  await expect(rows).toContainText('101.00')
  expect(calls[1]).toBe('?mode=tencent&since=91&id=' + encodeURIComponent(items[0].id))
})
test('逐笔成交在明确点击后跟踪，结束后单列最近成交时间且不把旧价标成实时', async ({ page }) => {
  const now = new Date().toISOString(),
    day = now.slice(0, 10)
  const symbol = 'TEST',
    id = 'NASDAQ:stock:TEST:USD'
  let seen = 0
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url())
    if (u.pathname.endsWith('/board'))
      return route.fulfill({
        json: {
          market: 'US',
          stockDay: day,
          cursor: 12,
          reset: true,
          loading: false,
          count: 1,
          priced: 0,
          classified: 1,
          personalQuote: 'Finnhub',
          items: [
            {
              symbol,
              id,
              ref: symbol,
              name: '测试公司',
              kind: 'stock',
              exchange: 'NASDAQ',
              sector: '工业',
              category: '股票',
              currency: 'USD',
              market: 'US',
            },
          ],
          notes: [],
          source: '样例',
          asOf: now,
        },
      })
    if (u.pathname.endsWith('/observe')) {
      seen++
      expect(u.searchParams.get('id')).toBe(id)
      return route.fulfill({
        json: {
          cursor: 12,
          day,
          open: true,
          quote: {
            id,
            timestamp: new Date().toISOString(),
            price: 75.51,
            source: 'Finnhub · 逐笔成交',
            mode: 'live',
          },
        },
      })
    }
    return route.fulfill({ status: 503, json: { error: 'unconfigured' } })
  })
  await page.goto('/?renderer=cpu#stocks-US')
  const p = page.getByTestId('stock-table')
  await p.getByLabel('搜索全部股票').fill('TEST')
  await p.getByRole('button', { name: '扩展快照' }).click()
  const watch = p.getByRole('button', { name: '跟踪成交 · TEST' })
  await expect(watch).toBeVisible()
  expect(await p.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
  expect(seen).toBe(0)
  await watch.click()
  await expect(p.locator('.stk-stream')).toContainText('最近成交 75.51')
  await p.getByRole('button', { name: '停止跟踪 · TEST' }).click()
  await expect(p.locator('tbody')).toContainText('成交时间')
  await expect(p.locator('tbody')).not.toContainText('实时')
  await p.getByLabel('搜索全部股票').clear()
  await expect(p.locator('.stk-stream')).toHaveCount(0)
  expect(seen).toBeGreaterThan(0)
})

test('Dottie 跨市看楼，先看本机模型，再按需前往该挂牌核对报价', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const calls = await intercept(page)
  await page.goto('/?renderer=cpu')
  await page.getByTestId('live').click()
  await expect(page.getByTestId('stocks-open')).toContainText('64 / 65')
  await page.getByRole('button', { name: 'Dottie', exact: true }).click()
  const ask = page.getByLabel('向 Dottie 提问', { exact: true })
  await ask.fill('港股腾讯的总部')
  await ask.press('Enter')
  const answer = page.getByTestId('dottie').locator('.dg-reply')
  await expect(answer.getByTestId('dottie-landmark')).toContainText('0700.HK')
  await expect(page.getByTestId('market-US')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('stock-table')).toHaveCount(0)
  await answer.getByRole('button', { name: '去行情表核对挂牌', exact: true }).click()
  const panel = page.getByTestId('stock-table')
  await expect(panel.getByLabel('搜索全部股票')).toHaveValue('0700.HK')
  await expect(panel.locator('tbody')).toContainText('0700.HK')
  expect(calls.filter((x) => /\/(?:stock|stocks|history)$/.test(x))).toEqual([])
})

test('Dottie 真实模式跨市先打开准确挂牌，历史记录不代替新报价', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const calls = await intercept(page)
  await page.goto('/?renderer=cpu')
  await page.getByTestId('live').click()
  await expect(page.getByTestId('stocks-open')).toContainText('64 / 65')
  const ask = async (text: string) => {
    await page.getByRole('button', { name: 'Dottie', exact: true }).click()
    const field = page.getByLabel('向 Dottie 提问')
    await field.fill(text)
    await field.press('Enter')
    const answer = page.getByTestId('dottie').locator('.dg-reply')
    await expect(answer).not.toContainText('打开专业图表')
    await answer.getByRole('button', { name: '在行情表核对挂牌' }).click()
  }
  await ask('看港股腾讯的K线')
  const panel = page.getByTestId('stock-table')
  await expect(panel.getByLabel('搜索全部股票')).toHaveValue('0700.HK')
  await expect(panel.locator('tbody')).toContainText('0700.HK')
  await page.keyboard.press('Escape')
  await ask('看港股工行的K线')
  await expect(panel.getByLabel('搜索全部股票')).toHaveValue('1398.HK')
  await expect(panel).toContainText('这份行情目录没有该挂牌')
  await expect(panel.locator('tbody')).not.toContainText('0700.HK')
  expect(calls.filter((x) => /\/(?:stock|stocks|history)$/.test(x))).toEqual([])
})
