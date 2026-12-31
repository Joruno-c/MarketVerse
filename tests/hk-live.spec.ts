import { test, expect, type Page, type Route } from '@playwright/test'
const now = Date.parse('2026-12-14T02:22:00Z')
const slots = ['0700.HK', '9988.HK', '0005.HK', '1299.HK', '1211.HK'].map(
  (symbol) => 'HKEX:stock:' + symbol + ':HKD',
)
const metadata = { stream: true, hkVendor: 'live', expected: slots.length, slots }
const tick = (price: number, delay = 0) => ({
  id: slots[0],
  mode: 'live',
  source: 'HK · 授权成交',
  price,
  timestamp: new Date(now - delay).toISOString(),
})
async function openCity(page: Page, reply: (route: Route) => Promise<void>, at = now) {
  const requests: string[] = []
  await page.clock.install({ time: new Date(at) })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/*', (route) => {
    const { hostname, pathname } = new URL(route.request().url())
    if (hostname !== '127.0.0.1') return route.abort()
    if (!pathname.startsWith('/api/')) return route.continue()
    requests.push(pathname)
    if (pathname === '/api/markets/HK') return reply(route)
    if (pathname === '/api/markets/FX')
      return route.fulfill({
        json: { source: 'ECB', asOf: '2026-12-14', rates: { USD: 1, CNY: 1 / 7, HKD: 1 / 7.8 } },
      })
    return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
  })
  const id = (name: string) => page.getByTestId(name)
  await page.goto('/?renderer=cpu')
  await id('market-HK').click()
  const search = page.getByPlaceholder('搜索资产代码或名称')
  await search.fill('0700.HK')
  await search.press('Enter')
  await expect(id('asset-symbol')).toHaveText('0700.HK')
  expect(requests).toEqual([])
  await id('live').click()
  return { id, requests }
}

test('港元成交更新同一栋楼，不拼接日线，回切日终恢复原来源和日期', async ({ page }) => {
  let price = 501
  let daily = false
  const { id, requests } = await openCity(page, (route) =>
    route.fulfill({
      json: daily
        ? {
            hkVendor: 'tushare',
            stream: false,
            expected: 6,
            rows: [
              {
                id: slots[0],
                source: 'Tushare · 港股日终',
                mode: 'delayed',
                price: 440,
                timestamp: '2026-12-11T00:00:00Z',
              },
            ],
          }
        : { ...metadata, rows: [tick(price, price === 501 ? 5000 : 0)] },
    }),
  )
  await expect(id('feed-status')).toContainText('港股推送 实时 · 1/5')
  const detail = page.locator('.detail')
  await expect(detail.locator('.price')).toContainText('HK$501.00')
  await expect(detail).toContainText('同源日线')
  const tower = id('label-0700.HK')
  await expect(tower).toHaveAttribute('data-height', /.+/)
  const height = Number(await tower.getAttribute('data-height'))
  expect(height).toBeGreaterThan(0)
  price = 530
  await expect(detail.locator('.price')).toContainText('HK$530.00')
  await expect
    .poll(async () => Number(await tower.getAttribute('data-height')))
    .toBeGreaterThan(height)
  await expect(page.getByRole('button', { name: '加载日线图' })).toHaveCount(0)
  await id('feed-status').click()
  await expect(id('quote-times')).toContainText('2026-12-14 10:22:00')
  await expect(id('quote-coverage')).toContainText('缺 4 项')
  daily = true
  await expect(id('quote-mode')).toHaveText('日终')
  await expect(id('quote-times')).toContainText('收盘交易日')
  await page.keyboard.press('Escape')
  await expect(detail.locator('.source')).toContainText('2026-12-11 交易日')
  await expect(detail.locator('.price')).toContainText('HK$440.00')
  await expect(detail).not.toContainText('授权成交')
  const count = requests.length
  await page.clock.fastForward(15000)
  expect(requests.length).toBe(count)
  expect(requests.some((path) => path.includes('/history'))).toBe(false)
})

test('OpenD 区分等待、有效成交和撤回，不拼接分钟量或跨源历史', async ({ page }) => {
  let rows: ReturnType<typeof tick>[] = []
  const { id, requests } = await openCity(page, (route) =>
    route.fulfill({
      json: { ...metadata, hkProvider: 'futu', rows },
    }),
  )
  await expect(id('feed-status')).toContainText('等待成交')
  await id('feed-status').click()
  await expect(id('quote-recovery')).toContainText('富途 OpenD')
  const counters = id('hk-counters')
  await expect(counters).toContainText('连续交易 · 0/5 有价')
  await counters.locator('summary').click()
  await expect(counters.getByRole('listitem')).toHaveCount(5)
  await expect(counters.locator('time')).toHaveCount(0)
  await expect(counters.getByText('等待成交', { exact: true })).toHaveCount(5)
  rows = [tick(515)]
  await expect(id('feed-status')).toContainText('富途 OpenD 实时 · 1/5')
  await expect(id('quote-times')).toContainText('成交时间 · 香港时间')
  await expect(counters.getByRole('listitem').first()).toContainText('515.00')
  await expect(counters.getByRole('listitem').first().locator('time')).toHaveText('10:22:00')
  await expect(counters.getByText('等待成交', { exact: true })).toHaveCount(4)
  await expect(page.getByText(/仅显示最新成交，无法核实完整分钟量/)).toBeVisible()
  await page.keyboard.press('Escape')
  const price = page.locator('.detail .price')
  await expect(price).toContainText('HK$515.00')
  rows = []
  await expect(id('feed-status')).toContainText('等待成交')
  await expect(price).toHaveCount(0)
  await expect(page.getByText('HK$515.00', { exact: false })).toHaveCount(0)
  await id('feed-status').click()
  await counters.locator('summary').click()
  await expect(counters.getByRole('listitem').first()).toContainText('报价已撤下')
  await expect(counters.locator('time')).toHaveCount(0)
  await expect(counters).not.toContainText('515.00')
  expect(requests.some((path) => path.includes('/history'))).toBe(false)
})

test('OpenD 在元旦不把未订阅标为等待成交，窄屏可以逐只核对港元柜台', async ({ page }) => {
  const holiday = Date.parse('2027-01-01T02:18:00Z')
  const { id, requests } = await openCity(
    page,
    (route) => route.fulfill({ json: { ...metadata, hkProvider: 'futu', rows: [] } }),
    holiday,
  )
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(id('feed-status')).toContainText('休市 · 未订阅')
  await id('feed-status').click()
  await expect(id('quote-mode')).toHaveText('休市 · 未订阅')
  const panel = id('hk-counters')
  await panel.locator('summary').click()
  await expect(panel.getByRole('listitem')).toHaveCount(5)
  await expect(panel.getByText('未订阅', { exact: true })).toHaveCount(5)
  await expect(panel.locator('time')).toHaveCount(0)
  await expect(panel).not.toContainText('等待成交')
  expect(await panel.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThan(2)
  expect(requests.some((path) => path.includes('/history'))).toBe(false)
})

test('试点首个限流响应遵守重试窗口，断线重连，无权限停止自动重试', async ({ page }) => {
  let stage = 'throttled'
  let calls = 0
  const { id } = await openCity(page, (route) => {
    calls++
    return stage === 'live'
      ? route.fulfill({ json: { ...metadata, rows: [tick(505)] } })
      : route.fulfill({
          status: stage === 'throttled' ? 429 : 503,
          json: {
            ...metadata,
            code: stage,
            retryAfterMs: stage === 'throttled' ? 60000 : undefined,
            error: '上游原文',
          },
        })
  })
  await id('feed-status').click()
  await expect(id('quote-recovery')).toContainText('后自动重连')
  stage = 'live'
  await page.clock.fastForward(20000)
  expect(calls).toBe(1)
  await page.clock.fastForward(45000)
  await expect(id('quote-mode')).toHaveText('实时')
  stage = 'offline'
  await page.clock.fastForward(3000)
  await expect(id('quote-mode')).toHaveText('等待重连')
  stage = 'live'
  await page.clock.fastForward(5000)
  await expect(id('quote-mode')).toHaveText('实时')
  stage = 'unconfigured'
  await page.clock.fastForward(3000)
  await expect(id('quote-recovery')).toContainText('港股推送授权缺失')
  await expect(id('quote-recovery')).not.toContainText(/自动重连|上游原文|TUSHARE/)
  const total = calls
  await page.clock.fastForward(30000)
  expect(calls).toBe(total)
})

test('推送撤回唯一成交后，空快照移除原价，直到新一笔有效成交才恢复', async ({ page }) => {
  let rows = [tick(505, 5000)]
  const { id } = await openCity(page, (route) => route.fulfill({ json: { ...metadata, rows } }))
  const oldPrice = page.locator('.detail .price').filter({ hasText: 'HK$505.00' })
  await expect(oldPrice).toBeVisible()
  rows = []
  await expect(id('feed-status')).toContainText('等待成交')
  await expect(oldPrice).toHaveCount(0)
  await id('feed-status').click()
  await expect(id('quote-mode')).toHaveText('等待成交')
  await expect(id('quote-times')).toHaveCount(0)
  await expect(id('quote-recovery')).toContainText('下一笔有效报价')
  await expect(page.getByText(/栋建筑保留上次高度/)).toHaveCount(0)
  rows = [tick(510)]
  await expect(id('quote-mode')).toHaveText('实时')
  await page.keyboard.press('Escape')
  await expect(page.locator('.detail .price')).toContainText('HK$510.00')
})
