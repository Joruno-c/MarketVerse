import { expect, test, type Page, type Route } from '@playwright/test'
import type { FeedName, Market, RealRow } from '../packages/shared/src'

const now = Date.parse('2026-12-11T15:00:00Z')
const apple: RealRow = {
  id: 'NASDAQ:stock:AAPL:USD',
  mode: 'delayed',
  source: 'EODHD · 公开样本',
  price: 202,
  timestamp: '2026-12-11T14:45:00.000Z',
}
const amazon = {
  ...apple,
  id: 'NASDAQ:stock:AMZN:USD',
  timestamp: '2026-12-11T14:46:00.000Z',
  price: 221,
}
const coin: RealRow = {
  id: 'DEMO:crypto:BTC:USD',
  source: 'Kraken',
  mode: 'live',
  price: 65000,
  timestamp: '2026-12-11T14:59:57.000Z',
}
const fx = { source: 'ECB', asOf: '2026-12-11', rates: { USD: 1, CNY: 1 / 7.125, HKD: 1 / 7.812 } }

async function open(
  page: Page,
  replies: Partial<Record<FeedName, (route: Route) => Promise<void>>>,
  start: Market | '#portfolio' = 'US',
  fixedTime?: number,
  moving = false,
) {
  const calls: string[] = []
  if (fixedTime) await page.clock.setFixedTime(new Date(fixedTime))
  else await page.clock.install({ time: new Date(now) })
  await page.emulateMedia({ reducedMotion: moving ? 'no-preference' : 'reduce' })
  await page.route('**/*', (route) => {
    const { hostname, pathname, search } = new URL(route.request().url())
    if (hostname !== '127.0.0.1') return route.abort()
    if (!pathname.startsWith('/api/')) return route.continue()
    if (!pathname.startsWith('/api/markets/')) return route.fulfill({ status: 503, json: {} })
    expect(search).toBe('')
    const market = pathname.split('/').at(-1) as FeedName
    calls.push(market)
    const reply = replies[market]
    if (reply) return reply(route)
    if (market === 'FX') return route.fulfill({ json: fx })
    return route.fulfill({ status: 503, json: { code: 'unconfigured' } })
  })
  await page.goto('/?renderer=cpu' + (start === '#portfolio' ? start : ''))
  const id = (name: string) => page.getByTestId(name)
  if (start !== '#portfolio') {
    if (start !== 'US') await id('market-' + start).click()
    expect(calls).toEqual([])
    await id('live').click()
    await expect(id('market-' + start)).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => [...new Set(calls.filter((m) => m !== 'FX'))]).toEqual([start])
    if (start === 'CRYPTO') await expect(id('feed-status')).toContainText('Kraken 实时')
  }
  return { id, calls, dialog: page.getByRole('dialog') }
}

test('Dottie 前台问答暂停背景动画，继续接收同一只股票的新报价', async ({ page }) => {
  let refreshed = false
  let calls = 0
  const { id, dialog } = await open(
    page,
    {
      US: (route) => {
        calls++
        const item = {
          ...apple,
          source: 'Finnhub',
          mode: 'live',
          price: refreshed ? 213 : 202,
          timestamp: new Date(now + (refreshed ? 1000 : 0)).toISOString(),
        }
        return route.fulfill({ json: { rows: [item], expected: 6 } })
      },
    },
    'US',
    now,
    true,
  )
  const city = id('city')
  const read = async () => Number(await city.getAttribute('data-clock'))
  await expect(id('asset-symbol')).toHaveText('AAPL')
  await expect(page.locator('.detail .price')).toContainText('$202.00')
  await expect.poll(read).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Dottie', exact: true }).click()
  await expect(id('dottie')).toBeVisible()
  const at = await read()
  const before = calls
  refreshed = true
  await expect(page.locator('.detail .price')).toContainText('$213.00')
  expect(await read()).toBe(at)
  expect(calls).toBeGreaterThan(before)
  await expect(id('asset-symbol')).toHaveText('AAPL')
  await dialog.getByTitle('关闭', { exact: true }).click()
  await expect.poll(read).toBeGreaterThan(at)
})

test('从 Dottie 建筑预览定位到同一证券，保留真实模式与延迟标记', async ({ page }) => {
  const { id, calls } = await open(page, {
    US: (route) =>
      route.fulfill({
        json: {
          rows: [apple, amazon],
          slots: [apple.id, amazon.id],
          expected: 2,
          expires: now + 300_000,
        },
      }),
  })
  await expect(id('feed-status')).toContainText('EODHD 延迟 · 2/2')
  await expect(id('asset-symbol')).toHaveText('AAPL')
  await page.getByRole('button', { name: 'Dottie', exact: true }).click()
  const ask = id('dottie').getByLabel('向 Dottie 提问', { exact: true })
  await ask.fill('AMZN 的总部原型')
  await ask.press('Enter')
  await expect(id('dottie-landmark')).toContainText('AMZN')
  const answer = id('dottie').locator('.dg-reply')
  await expect(answer).not.toContainText('查看模拟行情')
  await expect(id('asset-symbol')).toHaveText('AAPL')
  await answer.getByRole('button', { name: '看延迟或日终行情', exact: true }).click()
  await expect(id('asset-symbol')).toHaveText('AMZN')
  await expect(id('feed-status')).toContainText('EODHD 延迟 · 2/2')
  await id('feed-status').click()
  await expect(id('quote-mode')).toHaveText('延迟')
  await expect(id('quote-times')).toContainText('2026-12-11 22:45:00 至 22:46:00')
  expect(calls.filter((m) => m !== 'FX')).toEqual(['US'])
})

test('股票刷新中到期立即退出报价列表，迟到的旧缓存无法恢复估值，换源后不混入旧楼', async ({
  page,
}, info) => {
  let request = 0
  let release!: () => void
  const blocked = new Promise<void>((resolve) => {
    release = resolve
  })
  const { id, dialog } = await open(page, {
    US: async (route) => {
      request++
      if (request === 2) await blocked
      if (request >= 4)
        return route.fulfill({
          json: {
            rows: [{ ...apple, mode: 'live', source: 'Finnhub' }],
            expected: 6,
          },
        })
      return route.fulfill({
        json: {
          rows: request === 3 ? [apple] : [apple, amazon],
          slots: [apple.id, amazon.id],
          expected: 2,
          expires: now + (request === 3 ? 900_000 : 300_000),
        },
      })
    },
  })
  await expect(id('feed-status')).toContainText('EODHD 延迟 · 2/2')
  await id('feed-status').click()
  await expect(id('quote-times')).toContainText('2026-12-11 22:45:00 至 22:46:00')
  await expect(id('quote-times').locator('time').last()).toHaveAttribute(
    'datetime',
    amazon.timestamp,
  )
  await expect(id('quote-cache')).toContainText('2026-12-11 23:05:00 · 剩')
  await dialog.screenshot({ path: info.outputPath('quotes-desktop.png') })
  const refresh = dialog.getByRole('button', { name: '刷新股票与外汇' })
  await refresh.click()
  try {
    await expect.poll(() => request).toBe(2)
    await page.clock.fastForward(300_000)
    await expect(id('quote-cache')).toHaveCount(0)
    await expect(id('quote-recovery')).toContainText('已停止使用上次快照估值')
    await expect(dialog).toContainText('2 栋建筑保留上次高度')
    await expect(id('quote-frozen')).toContainText('不计入排行和估值')
    await expect(page.locator('.detail .source')).toContainText('旧报价')
    await expect(page.locator('.detail .chart')).toHaveCount(0)
    await expect(page.locator('footer button')).toHaveCount(0)
  } finally {
    release()
  }
  await expect(id('quote-mode')).toHaveText('快照已过期')
  await expect(page.locator('footer button')).toHaveCount(0)
  await refresh.click()
  await expect(id('quote-coverage')).toContainText('已收到 1/2 · 缺 1 项（AMZN）')
  await expect(id('quote-frozen')).toHaveCount(0)
  await expect(dialog).toContainText('1 栋建筑保留上次高度')
  await refresh.click()
  await expect(id('quote-mode')).toHaveText('实时')
  await expect(dialog.locator('.quote-summary')).toContainText('Finnhub')
  await expect(dialog.locator('.quote-summary')).not.toContainText(/缓存|旧价|EODHD/)
  await page.keyboard.press('Escape')
  await expect(id('city')).toHaveAttribute('data-count', '1')
  await expect(id('label-AMZN')).toHaveCount(0)
})

test('首次美股实时响应限流后遵守重试时间，授权失效则停止自动重连', async ({ page }, info) => {
  let us = 0
  let revoked = false
  const { id, dialog } = await open(page, {
    US: (route) => {
      us++
      if (us === 1)
        return route.fulfill({
          status: 429,
          json: { code: 'throttled', stream: true, retryAfterMs: 120_000 },
        })
      if (revoked)
        return route.fulfill({
          status: 503,
          json: {
            code: 'unconfigured',
            stream: true,
            retryAfterMs: 300_000,
            error: '上游错误原文',
          },
        })
      return route.fulfill({
        json: { rows: [{ ...apple, mode: 'live', source: 'Finnhub' }], expected: 6 },
      })
    },
  })
  await id('feed-status').click()
  await expect(id('quote-recovery')).toContainText('后自动重连')
  await expect(dialog.locator('.quote-summary')).not.toContainText(/EODHD|Finnhub|快照/)
  await dialog.getByRole('button', { name: '刷新外汇' }).click()
  await page.clock.fastForward(10_000)
  expect(us).toBe(1)
  await page.clock.fastForward(120_000)
  await expect(id('quote-mode')).toHaveText('实时')
  revoked = true
  await page.clock.fastForward(2000)
  await expect(id('quote-recovery')).toContainText('FINNHUB_API_KEY')
  await expect(id('quote-recovery')).toContainText('重启服务并重载页面')
  await expect(id('quote-recovery')).toContainText(/[45] 分 \d+ 秒后可手动刷新/)
  await expect(id('quote-recovery')).not.toContainText('自动重连')
  await expect(dialog).not.toContainText('上游错误原文')
  await expect(dialog.locator('input, textarea')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: '刷新股票与外汇' })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: '刷新外汇' })).toBeEnabled()
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(dialog.getByText('配置与检查行情.cmd')).toBeInViewport({ ratio: 1 })
  await expect(dialog.getByText('pnpm setup:feeds')).toBeInViewport({ ratio: 1 })
  expect(await dialog.locator('.quote-wait').evaluate((el) => el.getClientRects().length)).toBe(1)
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('quotes-auth-mobile.png') })
  await page.setViewportSize({ width: 1280, height: 900 })
  const count = us
  await page.clock.fastForward(60_000)
  await expect(id('quote-recovery')).toContainText(/[34] 分 \d+ 秒后可手动刷新/)
  expect(us).toBe(count)
  await page.keyboard.press('Escape')
  await id('market-HK').click()
  await id('feed-status').click()
  await expect(id('quote-recovery')).toContainText('TUSHARE_TOKEN')
  await expect(id('quote-recovery')).not.toContainText(/等待|重载页面|后可手动刷新/)
  await expect(id('quote-setup')).toContainText('配置与检查行情.cmd')
  await dialog.getByRole('button', { name: '刷新股票与外汇' }).click()
  await expect(id('quote-mode')).toHaveText('授权待检查')
  await page.keyboard.press('Escape')
  await id('market-US').click()
  await id('feed-status').click()
  await expect(id('quote-recovery')).toContainText('后可手动刷新')
  await page.clock.fastForward(245_000)
  await expect(id('quote-recovery')).toContainText('现在可手动刷新股票')
  expect(us).toBe(count)
  revoked = false
  await dialog.getByRole('button', { name: '刷新股票与外汇' }).click()
  await expect(id('quote-mode')).toHaveText('实时')
  await expect(id('quote-setup')).toBeHidden()
  await expect(id('quote-recovery')).toHaveCount(0)
})

test('窄屏港股只展示收盘交易日，汇率缺失及恢复独立于股票', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 740 })
  let fxCalls = 0
  const { id, dialog } = await open(
    page,
    {
      FX: (route) =>
        route.fulfill({ json: ++fxCalls === 2 ? { ...fx, rates: { USD: 1, CNY: 0 } } : fx }),
      HK: (route) =>
        route.fulfill({
          json: {
            expected: 6,
            expires: now + 900_000,
            rows: [
              {
                id: 'HKEX:stock:0700.HK:HKD',
                mode: 'delayed',
                source: 'Tushare · 港股日终',
                timestamp: '2026-12-11T00:00:00.000Z',
                price: 500,
              },
            ],
          },
        }),
    },
    'HK',
  )
  await id('feed-status').click()
  await expect(id('quote-mode')).toHaveText('日终')
  await expect(id('quote-times')).toContainText('收盘交易日')
  await expect(id('quote-times').locator('time')).toHaveText('2026-12-11')
  await expect(dialog).toContainText('7.12500')
  const refresh = dialog.getByRole('button', { name: '刷新股票与外汇' })
  await refresh.click()
  await expect(id('fx-recovery')).toContainText('跨币种折算暂不可用')
  await expect(dialog).not.toContainText(/7\.12500|NaN|Infinity/)
  await expect(id('quote-mode')).toHaveText('日终')
  await refresh.click()
  await expect(dialog).toContainText('7.81200')
  await expect(id('fx-recovery')).toHaveCount(0)
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('quotes-mobile.png') })
  await dialog.locator('.quote-help summary').click()
  await expect(dialog.getByText('pnpm setup:feeds')).toBeVisible()
  await page.setViewportSize({ width: 320, height: 568 })
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
})

test('个人城市直达时行情面板只刷新外汇，返回模拟即停止读取', async ({ page }) => {
  const { id, calls, dialog } = await open(page, {}, '#portfolio')
  await page.getByTitle('行情与外汇', { exact: true }).click()
  await expect(id('quote-mode')).toHaveText('未订阅')
  await expect(dialog).toContainText('7.81200')
  await dialog.getByRole('button', { name: '刷新外汇' }).click()
  await expect.poll(() => calls.slice()).toEqual(['FX', 'FX'])
  await page.keyboard.press('Escape')
  await id('live').click()
  await expect(id('live')).toHaveAttribute('aria-pressed', 'false')
  await page.clock.fastForward(31 * 60_000)
  expect(calls).toEqual(['FX', 'FX'])
})

test('个人城市的持仓在股票快照过期后暂停估值，手动刷新后恢复', async ({ page }) => {
  let fresh = false
  const { id, calls, dialog } = await open(page, {
    US: (route) =>
      route.fulfill({
        json: {
          rows: [fresh ? { ...apple, price: 222, timestamp: '2026-12-11T14:50:00Z' } : apple],
          expected: 1,
          expires: now + (fresh ? 900_000 : 300_000),
        },
      }),
  })
  await expect(id('asset-symbol')).toHaveText('AAPL')
  await page.getByRole('button', { name: '添加至持仓' }).click()
  await id('create-priced-city').click()
  await id('city-name').fill('快照有效期测试')
  await id('save').click()
  await expect(id('asset')).toHaveValue(apple.id)
  await id('quantity').fill('10')
  await id('save').click()
  await expect(id('total')).toHaveText('$2,020.00')
  await page.clock.fastForward(300_000)
  await expect(id('valuation-pending')).toBeVisible()
  await expect(id('total')).toHaveCount(0)
  await expect(id('save-snapshot')).toBeDisabled()
  expect(calls.filter((m) => m === 'US')).toHaveLength(1)
  fresh = true
  await page.getByTitle('行情与外汇', { exact: true }).click()
  await expect(id('quote-mode')).toHaveText('快照已过期')
  await dialog.getByRole('button', { name: '刷新股票与外汇' }).click()
  await expect(id('quote-mode')).toHaveText('延迟')
  await page.keyboard.press('Escape')
  await expect(id('total')).toHaveText('$2,220.00')
  await expect(id('save-snapshot')).toBeEnabled()
})

test('快照与汇率分别限流，切换市场和刷新其他来源均遵守重试时间', async ({ page }) => {
  const throttled = (route: Route) =>
    route.fulfill({
      status: 429,
      json: {
        code: 'throttled',
        retryAfterMs: 90_000,
        stream: false,
      },
    })
  let stocks = 0
  let rates = 0
  const { id, dialog } = await open(page, {
    US: (route) =>
      ++stocks === 1 ? throttled(route) : route.fulfill({ json: { rows: [apple], expected: 1 } }),
    FX: (route) => (++rates === 3 ? throttled(route) : route.fulfill({ json: fx })),
  })
  await id('feed-status').click()
  await expect(id('quote-recovery')).toContainText('后可手动刷新')
  await dialog.getByRole('button', { name: '刷新外汇' }).click()
  await expect.poll(() => rates).toBe(2)
  await page.keyboard.press('Escape')
  await id('market-HK').click()
  await expect(id('feed-status')).toContainText('授权待检查')
  await id('market-US').click()
  await id('feed-status').click()
  await expect(id('quote-recovery')).toContainText('后可手动刷新')
  await page.clock.fastForward(95_000)
  const refresh = dialog.getByRole('button', { name: '刷新股票与外汇' })
  await expect(refresh).toBeEnabled()
  expect(stocks).toBe(1)
  await refresh.click()
  await expect(id('fx-recovery')).toContainText('后可手动刷新')
  await dialog.getByRole('button', { name: '刷新股票', exact: true }).click()
  await expect.poll(() => stocks).toBe(3)
  expect(rates).toBe(3)
})

test('实时报价领先本机 3 至 5 秒保留原始时间，成交卡只取上个完整分钟', async ({ page }) => {
  const at = now + 10_000
  function mark(row: RealRow, offset: number): RealRow {
    const crypto = row === coin
    const source = crypto ? 'Kraken' : 'Finnhub'
    return {
      ...row,
      mode: 'live',
      source,
      timestamp: new Date(at + offset).toISOString(),
      minutes: {
        id: row.id,
        source,
        market: crypto ? 'CRYPTO' : 'US',
        basis: 'raw',
        coverage: crypto ? 'Kraken:spot:ohlc1' : 'Finnhub:US:trades-v1',
        unit: crypto ? 'base' : 'shares',
        current: { start: now - 60_000, volume: crypto ? 7 : 175 },
        history: [],
      },
    }
  }
  const btc = mark(coin, 3000)
  const aapl = mark(apple, 5000)
  const { id } = await open(
    page,
    {
      CRYPTO: (route) => route.fulfill({ json: { rows: [btc], expected: 48 } }),
      US: (route) => route.fulfill({ json: { rows: [aapl], expected: 6 } }),
    },
    'CRYPTO',
    at,
  )
  await expect(id('activity-view')).toContainText('当前分钟成交量 7 BTC')
  await expect(id('activity-view')).toContainText('14:59 UTC')
  await id('feed-status').click()
  await expect(id('quote-times').locator('time')).toHaveAttribute('datetime', btc.timestamp)
  await id('quote-gaps').locator('summary').click()
  await expect(id('quote-gaps')).toContainText('ETH')
  await expect(id('quote-gaps')).not.toContainText('BTC')
  await page.keyboard.press('Escape')
  await id('market-US').click()
  await expect(id('activity-view')).toContainText('当前分钟成交量 175 股')
  await expect(id('activity-view')).toContainText('14:59 UTC')
  await expect(page.locator('.detail .price')).toContainText('$202.00')
  await id('feed-status').click()
  await expect(id('quote-times').locator('time')).toHaveAttribute('datetime', aapl.timestamp)
  await expect(id('quote-gaps')).toHaveCount(0)
  await page.keyboard.press('Escape')
  aapl.minutes!.current = { start: now, volume: 999 }
  await expect(id('activity-view')).toHaveAttribute('data-kind', 'neutral')
  await expect(id('activity-view')).not.toContainText('999')
})

test('港股可显式改用 EODHD 延迟报价，显示时分秒及来源单位，切回日终后不串日线', async ({
  page,
}, info) => {
  const hkTime = Date.parse('2026-12-11T03:01:00.000Z')
  let licensed = false
  let daily = false
  let historyRequests = 0
  const { id, dialog } = await open(
    page,
    {
      HK: (route) =>
        licensed
          ? route.fulfill({
              json: {
                expected: 6,
                expires: hkTime + 900_000,
                hkVendor: daily ? 'tushare' : 'eodhd',
                rows: [
                  {
                    id: 'HKEX:stock:0700.HK:HKD',
                    mode: 'delayed',
                    source: daily ? 'Tushare · 港股日终' : 'EODHD · 延迟',
                    timestamp: daily ? '2026-12-10T00:00:00.000Z' : '2026-12-11T02:45:27.000Z',
                    price: 500,
                    volume: 12345,
                  },
                ],
              },
            })
          : route.fulfill({ status: 503, json: { code: 'unconfigured', hkVendor: 'eodhd' } }),
    },
    'HK',
    hkTime,
  )
  await page.route('**/api/history/HK/0700.HK/1Y', (route) => {
    historyRequests++
    const eod = historyRequests <= 2
    const first = Date.parse('2026-12-09T00:00:00Z') / 1000
    return route.fulfill({
      json: {
        hkVendor: eod ? 'eodhd' : 'tushare',
        points: [
          { time: first, value: eod ? 412 : 433 },
          { time: first + 86400, value: 445 },
        ],
      },
    })
  })
  await expect(page.getByRole('status')).toContainText('EODHD_API_TOKEN')
  await id('feed-status').click()
  await expect(id('quote-recovery')).not.toContainText('TUSHARE_TOKEN')
  await expect(dialog).toContainText('MARKETVERSE_HK_EODHD=true')
  const refresh = dialog.getByRole('button', { name: '刷新股票与外汇' })
  licensed = true
  await refresh.click()
  await expect(id('quote-mode')).toHaveText('延迟')
  await expect(id('quote-times')).toContainText('2026-12-11 10:45:27')
  await expect(id('quote-times')).not.toContainText('交易日')
  await page.keyboard.press('Escape')
  await expect(id('feed-status')).toContainText('EODHD 延迟 · 1/6')
  await expect(page.locator('.detail .source')).toContainText('02:45:27 UTC')
  await expect(id('activity-view')).toContainText('日成交量 12,345 （来源单位）')
  await expect(page.locator('.detail .stats')).toContainText('日累计量（来源单位）')
  expect(historyRequests).toBe(0)
  const chart = page.getByRole('img', { name: /1Y 价格走势/ })
  await page.getByRole('button', { name: '加载日线图' }).click()
  await expect(chart).toHaveAccessibleName(/412.00 至 445.00/)
  await page.locator('.detail').screenshot({ path: info.outputPath('quotes-hk-eodhd.png') })
  daily = true
  await id('feed-status').click()
  await refresh.click()
  await expect(id('quote-mode')).toHaveText('日终')
  await page.keyboard.press('Escape')
  await expect(page.locator('.detail .source')).toContainText('2026-12-10 交易日')
  await expect(chart).toHaveCount(0)
  await page.getByRole('button', { name: '加载日线图' }).click()
  await expect(page.locator('.chart')).toContainText('港股来源已变化')
  await page.getByRole('button', { name: '重新加载' }).click()
  await expect(chart).toHaveAccessibleName(/433.00 至 445.00/)
  expect(historyRequests).toBe(3)
})
