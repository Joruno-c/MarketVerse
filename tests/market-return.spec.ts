import { expect, test, type Page } from '@playwright/test'
async function directory(page: Page) {
  const mode = { missing: false, delisted: false }
  await page.route('**/api/**', (route) => {
    if (!route.request().url().includes('/board'))
      return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
    const asOf = '2026-12-11T00:00:00.000Z'
    const items = Array.from({ length: 108 }, (_, i) => {
      const symbol = i === 0 ? '0700.HK' : String(1000 + i) + '.HK'
      const id = 'HKEX:stock:' + symbol + ':HKD'
      return {
        id,
        kind: 'stock',
        symbol,
        exchange: 'HKEX',
        market: 'HK',
        currency: 'HKD',
        name: i
          ? i === 1 && mode.delisted
            ? '旧代码 0700.HK 的示例公司'
            : '示例公司' + i
          : '腾讯控股',
        sector: '信息技术',
        category: '股票',
        quote:
          i === 0 && mode.missing
            ? undefined
            : {
                id,
                mode: 'delayed',
                source: 'AlphaDojo · 交易日参考价',
                price: 100 + i,
                change: 1,
                timestamp: asOf,
              },
      }
    }).slice(mode.delisted ? 1 : 0)
    return route.fulfill({
      json: {
        market: 'HK',
        source: '测试目录',
        asOf,
        items,
        notes: [],
        reset: true,
        cursor: 1,
        loading: false,
        count: items.length,
        classified: items.length,
        priced: items.filter((i) => i.quote).length,
        canRefresh: false,
        canHistory: false,
      },
    })
  })
  return mode
}

for (const width of [1360, 360]) {
  test('从个股的建筑直达原型与邻楼，返回后仍为同一股的建筑页 ' + width, async ({ page }) => {
    const calls: string[] = []
    await page.route('**/api/**', (r) => {
      calls.push(new URL(r.request().url()).pathname)
      return r.abort()
    })
    await page.setViewportSize({ width, height: width === 360 ? 760 : 852 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/?renderer=cpu')
    const panel = page.locator('#market-asset-panel')
    const tab = panel.getByRole('tab', { name: '建筑', exact: true })
    await tab.click()
    const link = panel.getByTestId('asset-rank')
    await expect(link).toContainText('英伟达总部')
    await expect(link).toContainText('2026-12-15 快照')
    await expect(link).toBeInViewport({ ratio: 0.98 })
    await link.click()
    await expect(page.locator('.lm-issuer small')).toHaveText('NASDAQ · NVDA')
    await expect(page.getByTestId('model-origin')).toContainText('英伟达总部')
    await expect(page.getByTestId('city')).toHaveAttribute('data-count', '25')
    await expect(page.getByTestId('city')).toHaveAttribute('data-other-opacity', '0.5')
    await expect(page.getByTestId('landmark-list').locator('[aria-pressed="true"]')).toContainText(
      'NVDA',
    )
    expect(await page.evaluate(() => location.hash + JSON.stringify(history.state))).not.toMatch(
      /NVDA|英伟达/,
    )
    await page.getByTitle('返回市场').click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    if (width === 360) await expect(panel).toHaveClass(/quote-expanded/)
    await expect(link).toBeInViewport({ ratio: 0.98 })
    await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(calls).toEqual([])
  })
}
test('缺价股票能按搜索结果定位建筑，保留查询并且不伪造报价', async ({ page }) => {
  const state = await directory(page)
  state.missing = true
  await page.goto('/?renderer=cpu#stocks-HK')
  const table = page.getByTestId('stock-table')
  const search = table.getByLabel('搜索全部股票')
  const link = table.getByTestId('stock-landmarks')
  await expect(link).toHaveText('市值 500')
  await search.fill('腾讯控股')
  await expect(link).toHaveAccessibleName('在市值 500 定位 0700.HK 的建筑')
  await link.click()
  await expect(page.locator('.lm-issuer small')).toHaveText('HKEX · 0700.HK')
  await expect(page.getByTestId('model-origin')).toContainText('腾讯滨海大厦')
  await page.getByTitle('返回市场').click()
  await expect(search).toHaveValue('腾讯控股')
  await expect(table.locator('tbody tr')).toHaveCount(1)
  await expect(table.locator('tbody tr')).not.toContainText('万亿')
  await search.fill('无匹配代码')
  await expect(link).toHaveText('市值 500')
})
for (const renderer of ['cpu', 'webgl']) {
  test(renderer + ' · 从实景楼查同一挂牌再返回，保留楼栋、筛选和镜头', async ({ page }) => {
    const mobile = renderer === 'cpu'
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1400, height: 880 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await directory(page)
    await page.goto('/?renderer=' + renderer + '#landmarks-HK')
    const only = page.getByRole('button', { name: '只看实景取材' })
    await only.click()
    const term = page.getByLabel('搜索公司或排名')
    await term.fill('滨海大厦')
    const city = page.getByTestId('city')
    await expect(city).toHaveAttribute('data-count', '1')
    await expect(city).toHaveAttribute('data-settled', 'true')
    await page.locator('.lm-dock').getByTitle('旋转 45 度').click()
    if (mobile) await page.locator('.lm-toggle').click()
    await expect(city).toHaveAttribute('data-settled', 'true')
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
    const before = await city.getAttribute('data-camera')
    const button = page.getByRole('button', { name: '在真实行情表查找 0700.HK' })
    await expect(button).toBeInViewport()
    await button.click()
    const table = page.getByTestId('stock-table')
    await expect(table.getByLabel('搜索全部股票')).toHaveValue('0700.HK')
    await expect(table.locator('tbody tr')).toHaveCount(1)
    await expect(table.locator('tbody tr')).toContainText('腾讯控股')
    expect(await page.evaluate(() => location.hash + JSON.stringify(history.state))).not.toMatch(
      /0700|滨海/,
    )
    if (mobile) await table.getByTestId('stock-landmarks').click()
    else {
      await table.getByRole('button', { name: /^0700.HK/ }).click()
      await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
      await page.getByTestId('landmarks').click()
    }
    await expect(button).toBeVisible()
    await expect(term).toHaveValue('滨海大厦')
    await expect(city).toHaveAttribute('data-camera', before!)
    await expect(city).toHaveAttribute('data-count', '1')
    if (mobile) {
      const detail = page.locator('.lm-toggle')
      await expect(detail).toHaveAttribute('aria-expanded', 'true')
      await detail.click()
    }
    await expect(only).toHaveAttribute('aria-pressed', 'true')
  })
}
test('从市值快照查价时不替换旧挂牌，也不会向只读证券提供单股查询', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const mode = await directory(page)
  mode.delisted = true
  await page.goto('/?renderer=cpu#landmarks-HK')
  await page.getByTestId('landmark-lookup').click()
  const table = page.getByTestId('stock-table')
  await expect(table).toContainText('这份行情目录没有该挂牌')
  await expect(table.locator('tbody tr')).toHaveCount(0)
  await table.getByLabel('搜索全部股票').fill('1001.HK')
  await expect(table.locator('tbody tr')).toHaveCount(1)
  await page.goBack()
  await page.getByRole('navigation', { name: '市值市场' }).getByRole('button').first().click()
  await page.getByLabel('搜索公司或排名').fill('TSM')
  await expect(page.getByTestId('landmark-detail')).toContainText('仅供查看市值快照')
  await expect(page.getByTestId('landmark-lookup')).toHaveCount(0)
})
test('只有主动查阅才联网，查看纽约只读挂牌后更换公司不串价', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-18T21:12:00Z'))
  const requests: string[] = []
  const item = {
    market: 'US',
    kind: 'security',
    name: 'Equinor ASA',
    id: 'NYSE:security:EQNR:USD',
    sector: '其他证券',
    category: '其他挂牌证券',
    exchange: 'NYSE',
    symbol: 'EQNR',
    currency: 'USD',
    ref: 'EQNR',
  }
  let bad = false
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    requests.push(url.pathname)
    if (url.pathname === '/api/world/US/board')
      return route.fulfill({
        json: {
          items: [item],
          market: 'US',
          source: '测试挂牌',
          asOf: '2026-12-18T00:00:00.000Z',
          notes: [],
          count: 1,
          reset: true,
          cursor: 1,
          loading: false,
          classified: 0,
          priced: 0,
          canHistory: false,
          canRefresh: false,
        },
      })
    if (url.pathname === '/api/world/US/reference') {
      expect(url.searchParams.get('ids')).toBe(item.id)
      expect(url.searchParams.get('mode')).toBe('public')
      return route.fulfill({
        json: {
          day: '2026-12-18',
          quote: {
            id: bad ? 'NYSE:security:TSM:USD' : item.id,
            timestamp: '2026-12-18T00:00:00.000Z',
            source: 'AShareAPI · 交易日日线（仅日期）',
            price: 28.12,
            mode: 'delayed',
          },
          history: {
            priceBars: [
              { time: Date.parse('2026-12-17') / 1000, close: 28.06 },
              { time: Date.parse('2026-12-18') / 1000, close: 28.12 },
            ],
          },
        },
      })
    }
    return route.abort()
  })
  await page.goto('/?renderer=cpu#landmarks-US')
  const search = page.getByLabel('搜索公司或排名')
  await search.fill('EQNR')
  const card = page.getByTestId('reference-quote')
  await expect(card).toContainText('EQNR · 美元')
  await expect(page.getByTestId('landmark-lookup')).toHaveCount(0)
  expect(requests).toEqual([])
  await card.getByRole('button').click()
  await expect(card).toContainText('28.12')
  await expect(card).toContainText('日线收盘')
  await expect(card.getByRole('img')).toHaveAccessibleName(/28.06.+28.12/)
  expect(requests.filter((r) => r.endsWith('reference'))).toHaveLength(1)
  bad = true
  await card.getByRole('button').click()
  await expect(card).toContainText('未能核对')
  await expect(card).not.toContainText('28.12')
  await search.fill('TSM')
  await expect(card).toContainText('TSM · 美元')
  await expect(card).not.toContainText('未能核对')
  expect(
    requests.every((path) => path === '/api/world/US/board' || path === '/api/world/US/reference'),
  ).toBe(true)
  expect(requests.filter((r) => r.endsWith('reference'))).toHaveLength(2)
})

async function visit(page: Page) {
  const link = page.getByTestId('landmarks')
  if (!(await link.isVisible())) await page.locator('.rail-more').click()
  await link.click()
  await expect(page.getByTestId('landmarks-page')).toBeVisible()
}
async function stable(page: Page, renderer: string) {
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-renderer', renderer)
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  await expect(city).toHaveAttribute('data-focus-center', /^-?[\d.]+,-?[\d.]+$/)
  const center = (await city.getAttribute('data-focus-center'))!.split(',').map(Number)
  const view = (await city.getAttribute('data-camera'))!.split(',').map(Number)
  return { center, zoom: view[renderer === 'cpu' ? 2 : 3] }
}
for (const renderer of ['webgl', 'cpu'])
  for (const width of [320, 390, 1280]) {
    test(renderer + ' ' + width + ' · 港股五次返回保留原挂牌、图表和视角', async ({ page }) => {
      test.setTimeout(210000)
      await page.setViewportSize({ width, height: 844 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await directory(page)
      await page.goto('/?renderer=' + renderer + '#stocks-HK')
      const table = page.getByTestId('stock-table')
      const tab = page.getByRole('tab', { name: '图表', exact: true })
      for (let i = 0; i < 5; i++) {
        if (i) {
          const open = page.getByTestId('stocks-open')
          if (await open.isVisible()) await open.click()
          else {
            await page.locator('.rail-more').click()
            await page
              .getByRole('dialog')
              .getByRole('button', { name: '行情表', exact: true })
              .click()
          }
        }
        const query = table.getByLabel('搜索全部股票')
        if (i) await expect(query).toHaveValue('0700.HK')
        await query.fill('0700.HK')
        await table.getByRole('button', { name: /^0700.HK/ }).click()
        await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
        if (width <= 800) await page.getByRole('button', { name: '展开行情' }).click()
        await tab.click()
        if (width <= 800) await page.getByRole('button', { name: '收起行情' }).click()
        const before = await stable(page, renderer)
        await visit(page)
        if (i === 0)
          await page
            .getByRole('navigation', { name: '市值市场' })
            .getByRole('button')
            .first()
            .click()
        if (i === 1) await page.goBack()
        else await page.getByTitle('返回市场').click()
        await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
        await expect(page.locator('#asset-tab-1')).toHaveAttribute('aria-selected', 'true')
        const after = await stable(page, renderer)
        const drift = Math.hypot(...after.center.map((v, j) => v - before.center[j]))
        const zoom = Math.abs(after.zoom / before.zoom - 1)
        console.log('return', renderer, width, i + 1, drift, zoom)
        expect(drift).toBeLessThanOrEqual(2)
        expect(zoom).toBeLessThanOrEqual(0.01)
        expect(page.url()).not.toMatch(/0700|腾讯/)
      }
    })
  }
test('分页和滚动跨前进后退保留，只把不透明 ID 合并到历史状态', async ({ page }) => {
  await directory(page)
  await page.goto('/?renderer=cpu#stocks-HK')
  await page.evaluate(() => history.replaceState({ host: 8 }, ''))
  await page.getByLabel('股票下一页').click()
  const scroller = page.locator('.stk-scroll')
  const top = await scroller.evaluate((n) => {
    n.scrollTop = 420
    return n.scrollTop
  })
  expect(top).toBeGreaterThan(100)
  const first = await page.locator('.stk-scroll tbody tr').first().innerText()
  await page.getByTestId('stock-landmarks').click()
  for (let n = 0; n < 2; n++) {
    await expect(page.getByTestId('landmarks-page')).toBeVisible()
    await page.goBack()
    await expect
      .poll(async () => page.locator('.stk-scroll tbody tr').first().innerText())
      .toBe(first)
    await expect
      .poll(async () => Math.abs((await scroller.evaluate((n) => n.scrollTop)) - top))
      .toBeLessThanOrEqual(2)
    expect(await page.evaluate(() => history.state)).toEqual({
      host: 8,
      mvEntry: expect.any(String),
    })
    if (!n) await page.goForward()
  }
})
for (const k of ['missing', 'delisted'] as const)
  test('重新加载目录后提示 ' + k, async ({ page }) => {
    const mode = await directory(page)
    await page.goto('/?renderer=cpu#stocks-HK')
    await page.getByLabel('搜索全部股票').fill('0700.HK')
    await page
      .getByTestId('stock-table')
      .getByRole('button', { name: /^0700.HK/ })
      .click()
    await visit(page)
    mode[k] = true
    await page.getByTitle('返回市场').click()
    await expect(page.getByText(k === 'missing' ? /原挂牌暂时没有/ : /找不到原挂牌/)).toBeVisible()
  })
test('直达地标不回退到外部页面，返回离线市场且无默认淡化', async ({ page }) => {
  await page.goto('/?renderer=cpu#landmarks-HK')
  await page.getByTitle('返回市场').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await expect(page.getByTestId('city')).toHaveAttribute('data-other-opacity', '1')
})

// These are ranks by issuer. Several are beyond row 500 in the security
// snapshot, and the Beijing listing must never be routed to Shenzhen.
for (const [market, exchange, currency, rank, symbol, title, name] of [
  ['US', 'NYSE', 'USD', '500', 'DOV', '唐纳斯格罗夫泵房', '都福集团'],
  ['CN', 'BSE', 'CNY', '491', '920045.BJ', '宝安光纤排座', '蘅东光'],
  ['CN', 'SZSE', 'CNY', '500', '000423.SZ', '东阿晾胶院', '东阿阿胶'],
  ['HK', 'HKEX', 'HKD', '500', '1117.HK', '马鞍山牧场', '现代牧业'],
]) {
  test('公司榜末段查价与返回保持交易所及原型 ' + symbol, async ({ page }) => {
    const mobile = market === 'HK' || exchange === 'BSE'
    const id = [exchange, 'stock', symbol, currency].join(':')
    const requests: string[] = []
    const asOf = '2026-12-18T21:00:00.000Z'
    await page.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname
      requests.push(path)
      if (path !== '/api/world/' + market + '/board')
        return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
      return route.fulfill({
        json: {
          market,
          asOf,
          source: '测试目录',
          reset: true,
          notes: [],
          cursor: 1,
          loading: false,
          count: 1,
          classified: 1,
          priced: 1,
          canRefresh: false,
          canHistory: false,
          items: [
            {
              name,
              id,
              market,
              symbol,
              exchange,
              currency,
              kind: 'stock',
              category: '股票',
              sector: '其他',
              quote: {
                id,
                mode: 'delayed',
                source: 'AlphaDojo · 交易日参考价',
                price: 23.75,
                change: -0.5,
                timestamp: asOf,
              },
            },
          ],
        },
      })
    })
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1320, height: 840 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/?renderer=cpu#landmarks-' + market)
    const query = page.getByLabel('搜索公司或排名')
    await query.fill('#' + rank)
    if (mobile) await page.locator('.lm-toggle').click()
    const details = page.getByTestId('landmark-detail')
    await expect(details).toContainText(title)
    await expect(details).toContainText(exchange + ' · ' + symbol)
    const lookup = page.getByRole('button', { name: '在真实行情表查找 ' + symbol })
    await expect(lookup).toBeInViewport()
    expect(requests).toHaveLength(0)
    await lookup.click()
    const table = page.getByTestId('stock-table')
    await expect(table.getByLabel('搜索全部股票')).toHaveValue(symbol)
    await expect(table.locator('tbody tr')).toHaveCount(1)
    await expect(table.locator('tbody tr')).toContainText(name)
    await expect(table.locator('tbody tr')).toContainText('23.75')
    expect(requests).toContain('/api/world/' + market + '/board')
    await table.getByTestId('stock-landmarks').click()
    await expect(query).toHaveValue('#' + rank)
    await expect(details).toContainText(title)
  })
}
