import { test, expect, type Page } from '@playwright/test'
import type { DividendReminder, WorldItem, WorldBatch } from '../packages/shared/src'

const now = '2026-12-14T02:00:00.000Z'
const day = '2026-12-11'
const stock = (market: 'US' | 'CN' | 'HK', symbol: string): WorldItem => {
  const exchange = market === 'US' ? 'NASDAQ' : market === 'HK' ? 'HKEX' : 'SSE'
  const currency = market === 'US' ? 'USD' : market === 'HK' ? 'HKD' : 'CNY'
  return {
    id: exchange + ':stock:' + symbol + ':' + currency,
    exchange,
    market,
    symbol,
    ref: symbol,
    currency,
    name: '模拟资料 ' + symbol,
    kind: 'stock',
    category: '股票',
    sector: '模拟行业',
    referenceShares: { date: day, source: 'AlphaDojo', count: 1200000 },
  }
}
function preview(stock: WorldItem): DividendReminder[] {
  if (stock.market === 'CN')
    return [
      {
        exDate: '2026-12-16',
        recordDate: '2026-12-14',
        currency: 'CNY',
        perUnit: '1.080000000000000001',
      },
    ]
  if (stock.market === 'HK')
    return [
      {
        exDate: '2026-12-15',
        payDate: '2026-12-23',
        reported: { amount: '2.8000', currency: 'HKD' },
      },
    ]
  return stock.symbol === 'NVDA'
    ? [
        {
          exDate: '2026-12-14',
          payDate: '2026-12-16',
          reported: { amount: '0.0100', currency: 'USD' },
        },
      ]
    : [
        {
          exDate: '2027-01-12',
          payDate: '2027-01-26',
          reported: { amount: '0.2600', currency: 'USD' },
        },
      ]
}
async function start(page: Page, fail = false, plans = false) {
  const calls: string[] = []
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.fallback() : route.abort(),
  )
  await page.route('**/api/**', (route) => {
    const req = route.request()
    const url = new URL(req.url())
    calls.push(req.method() + ':' + url.pathname + '?' + url.searchParams.toString())
    const [, , , market, action] = url.pathname.split('/')
    if (market !== 'HK' && market !== 'US' && market !== 'CN') return route.abort()
    const items =
      market === 'US'
        ? [stock(market, 'NVDA'), stock(market, 'AAPL'), stock(market, 'EXTRA')]
        : [stock(market, market === 'HK' ? '0700.HK' : '600519.SH')]
    if (action === 'board') {
      const book: WorldBatch = {
        market,
        items,
        source: '模拟目录',
        asOf: now,
        notes: [],
        count: items.length,
        classified: items.length,
        priced: 0,
        canHistory: false,
        canRefresh: false,
        cursor: 13,
        reset: true,
        loading: false,
      }
      return route.fulfill({ json: book })
    }
    if (action !== 'events') return route.abort()
    const rows = items.map((q, i) => ({
      id: q.id,
      referenceDate: day,
      checkedAt: now,
      source: {
        provider: 'AlphaDojo · 分红日历',
        href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
      },
      ...(plans && { scheduled: preview(q) }),
      reminders:
        plans && q.symbol === 'NVDA'
          ? []
          : market === 'CN'
            ? [
                {
                  exDate: '2026-12-01',
                  recordDate: '2026-11-30',
                  currency: 'CNY',
                  perUnit: '1.234567890123456789',
                  sharesPerTen: { bonus: '8', transfer: '12' },
                },
              ]
            : [
                {
                  exDate: '2026-12-03',
                  payDate: i ? '2026-12-28' : '2026-12-17',
                  reported:
                    market === 'HK'
                      ? { amount: '0.20290', currency: 'CNY', equivalentOmitted: true }
                      : { amount: '0.98', currency: 'USD' },
                },
              ],
    }))
    return route.fulfill({ json: { cursor: fail && market === 'HK' ? 15 : 13, rows } })
  })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  const id = (s: string) => page.getByTestId(s)
  await id('open-diary').click()
  await expect(id('portfolio-diary')).toContainText('5 项股票持仓')
  expect(calls).toHaveLength(0)
  await id('read-diary').click()
  await expect(id('diary-retry')).toBeVisible()
  expect(calls.sort()).toEqual(
    ['CN', 'HK', 'US'].flatMap((m) =>
      ['board?mode=public&since=0', 'events?mode=public&since=13'].map(
        (path) => 'GET:/api/world/' + m + '/' + path,
      ),
    ),
  )
  return { id, calls }
}
test('持仓预计除息按本地日期分组，搜索、定位和手机切页不发送持仓或重复请求', async ({ page }) => {
  const { id, calls } = await start(page, false, true)
  const modal = id('portfolio-diary')
  const list = id('diary-list')
  const rows = list.locator('article')
  const scheduled = id('diary-tab-scheduled')
  await expect(modal).toContainText('已匹配 4 / 5')
  await expect(id('diary-tab-upcoming')).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(2)
  await expect(list).toContainText('2026-12-17')
  await expect(list).toContainText('2026-12-28')
  await expect(list).not.toContainText('2026-12-16')
  await expect(list).not.toContainText('NVDA')
  await expect(scheduled.locator('b')).toHaveText('4')
  await scheduled.click()
  await expect(scheduled).toHaveAttribute('aria-pressed', 'true')
  await expect(modal).toContainText('不代表持仓有资格收款')
  await expect(rows).toHaveCount(4)
  for (const [n, [ticker, exDate, amount]] of [
    ['NVDA', '2026-12-14', '0.0100 USD'],
    ['0700.HK', '2026-12-15', '2.8000 HKD'],
    ['600519.SH', '2026-12-16', '1.080000000000000001 CNY'],
    ['AAPL', '2027-01-12', '0.2600 USD'],
  ].entries()) {
    await expect(rows.nth(n)).toContainText(ticker)
    await expect(rows.nth(n)).toContainText('预计除息 ' + exDate)
    await expect(rows.nth(n)).toContainText(amount)
  }
  await expect(list).not.toContainText('EXTRA')
  await expect(list).not.toContainText('核对到账')
  if (process.env.MARKETVERSE_CAPTURE_SCHEDULE === '1')
    await page.screenshot({ path: '.cache/ux7-diary-desktop.png', animations: 'disabled' })
  await id('diary-tab-all').click()
  await expect(rows).toHaveCount(3)
  await expect(list).not.toContainText('NVDA')
  await expect(list).not.toContainText('0.2600 USD')
  await id('diary-tab-missing').click()
  await expect(rows).toHaveCount(1)
  await expect(list).toContainText('TSLA')
  await scheduled.click()
  await page.setViewportSize({ width: 360, height: 800 })
  await expect(rows).toHaveCount(4)
  await expect(scheduled).toBeVisible()
  expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  expect(
    await rows.evaluateAll((items) => items.every((el) => el.scrollWidth <= el.clientWidth + 1)),
  ).toBe(true)
  if (process.env.MARKETVERSE_CAPTURE_SCHEDULE === '1')
    await page.screenshot({ path: '.cache/ux7-diary-mobile.png', animations: 'disabled' })
  await page.getByRole('searchbox', { name: '在持仓日历中搜索' }).fill('nvda')
  await expect(rows).toHaveCount(1)
  await list.getByRole('button', { name: '定位 NVDA' }).click()
  await expect(modal).toHaveCount(0)
  await expect(page.locator('.holding.picked').first()).toContainText('NVDA')
  expect(calls).toHaveLength(6)
})
test('持仓分红日历按整市独立读取，个人匹配、搜索和定位不传出任何证券编号', async ({ page }) => {
  const { id, calls } = await start(page)
  const list = id('diary-list')
  await expect(id('portfolio-diary')).toContainText('已匹配 4 / 5')
  await expect(list.locator('article')).toHaveCount(3)
  await expect(list).not.toContainText('EXTRA')
  await expect(list.locator('article').last()).toContainText('AAPL')
  await id('diary-tab-recent').click()
  await expect(list).toContainText('1.234567890123456789 CNY')
  await expect(list).toContainText('2026-11-30')
  await expect(list).toContainText('0.98 USD')
  await expect(list).toContainText('0.20290 CNY')
  await expect(list).toContainText('每 10 股送 8 股')
  await expect(list).toContainText('每 10 股转增 12 股')
  await expect(list).not.toContainText('核对到账')
  await id('diary-tab-missing').click()
  await expect(list).toContainText('TSLA')
  await id('diary-tab-all').click()
  if (process.env.MARKETVERSE_CAPTURE === '1') {
    const modal = page.getByRole('dialog')
    await modal
      .locator('h2,h3')
      .first()
      .evaluate((el) => el.append(' · 模拟示例'))
    await modal.screenshot({ path: 'docs/screenshots/diary-089.png', animations: 'disabled' })
    await page.setViewportSize({ width: 320, height: 800 })
    await modal.screenshot({ path: '.cache/diary-mobile-089.png', animations: 'disabled' })
    await page.setViewportSize({ width: 1600, height: 960 })
  }
  await page.getByRole('searchbox', { name: '在持仓日历中搜索' }).fill('nvda')
  await expect(list.locator('article')).toHaveCount(1)
  await list.getByRole('button', { name: '定位 NVDA' }).click()
  await expect(id('portfolio-diary')).toHaveCount(0)
  await expect(page.locator('.holding.picked').first()).toContainText('NVDA')
  await id('open-diary').click()
  await expect(id('read-diary')).toBeVisible()
  expect(calls).toHaveLength(6)
})
test('日历的单一市场版本冲突不会丢掉其他市场，手机可读原精度金额', async ({ page }) => {
  const { id, calls } = await start(page, true)
  await expect(id('diary-HK')).toContainText('未能读取')
  await expect(id('portfolio-diary')).toContainText('已匹配 3 / 5')
  await id('diary-tab-all').click()
  await page.setViewportSize({ width: 360, height: 780 })
  await expect(id('diary-list')).toContainText('1.234567890123456789')
  expect(
    await id('portfolio-diary').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1)
  await id('diary-tab-missing').click()
  await expect(id('diary-list')).toContainText('0700.HK')
  await expect(id('diary-list')).toContainText('该市场未能读取')
  expect(calls).toHaveLength(6)
})

test('读取中关闭日历会中止整市查询，重开仍需主动读取', async ({ page }) => {
  let reads = 0
  let aborted = 0
  await page.addInitScript(() => {
    const original = window.fetch.bind(window)
    window.fetch = (input, init) => {
      if (String(input).includes('/api/world/')) {
        console.info('diary-read')
        return new Promise((_, reject) => {
          init?.signal?.addEventListener(
            'abort',
            () => {
              console.info('diary-stopped')
              reject(new DOMException('取消', 'AbortError'))
            },
            { once: true },
          )
        })
      }
      return original(input, init)
    }
  })
  page.on('console', (msg) => {
    if (msg.text() === 'diary-read') reads++
    if (msg.text() === 'diary-stopped') aborted++
  })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await page.getByTestId('open-diary').click()
  await page.getByTestId('read-diary').click()
  await expect.poll(() => reads).toBe(3)
  await page.keyboard.press('Escape')
  await expect.poll(() => aborted).toBe(3)
  await page.getByTestId('open-diary').click()
  await expect(page.getByTestId('read-diary')).toBeVisible()
  expect(reads).toBe(3)
})
