import { expect, test, type Page } from '@playwright/test'
import type { WorldBatch, WorldHistory, WorldItem } from '../packages/shared/src'

const now = '2026-12-14T04:00:00.000Z'
const source = 'Kraken · 美元现货'
const btc = 'KRAKEN:crypto:BTC:USD'
const common = { kind: 'crypto', market: 'CRYPTO', currency: 'USD', sector: '链上资产' } as const
const globalId = 'COINLORE:crypto:C90:USD'
const aggregate: WorldItem = {
  ...common,
  id: globalId,
  symbol: 'BTC',
  name: '全球聚合 · 合成样本',
  exchange: 'COINLORE',
  ref: '90',
  category: '加密资产',
  quote: {
    id: globalId,
    timestamp: now,
    source: '聚合模拟',
    mode: 'delayed',
    price: 42.25,
    marketCap: 50000,
  },
}

function spot(symbol: string, price: number, updated = false): WorldItem {
  const id = 'KRAKEN:crypto:' + symbol + ':USD'
  const volume = updated ? 12.5 : 10
  return {
    ...common,
    id,
    symbol,
    name: symbol + ' 现货 · 合成样本',
    exchange: 'KRAKEN',
    ref: symbol + '/USD',
    category: '美元现货',
    board: '正常交易',
    quote: {
      id,
      price,
      source,
      mode: 'live',
      timestamp: updated ? '2026-12-14T04:00:02.000Z' : now,
      volume,
      vwap24h: 99.5,
      turnover24h: volume * 99.5,
    },
  }
}

const bars = [11, 12, 13].map((day) => ({
  time: Date.UTC(2026, 11, day) / 1000,
  open: 85,
  low: 83,
  high: 91,
  close: 77 + day,
  volume: day === 13 ? 6.125 : 0,
}))
const daily: WorldHistory = {
  source: 'Kraken · UTC 已完成日线',
  daily: true,
  bars,
  points: bars.map(({ time, close }) => ({ time, value: close })),
}

type Phase = 'connecting' | 'live' | 'update' | 'retrying' | 'wrongPair'
async function mock(page: Page, initial: Phase, delayed?: Promise<void>) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: new Date(now) })
  const state = { phase: initial, cursors: [] as number[], history: [] as URL[] }
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const mode = url.searchParams.get('mode')
    if (url.pathname === '/api/world/CRYPTO/history') {
      state.history.push(url)
      if (delayed) await delayed
      return route.fulfill({ json: daily })
    }
    if (url.pathname !== '/api/world/CRYPTO/board' || (mode !== 'public' && mode !== 'kraken'))
      return route.fulfill({ status: 503, json: { error: '离线合成测试' } })

    const batch: WorldBatch = {
      market: 'CRYPTO',
      source: '全球聚合模拟',
      asOf: now,
      notes: ['离线合成测试'],
      items: [aggregate],
      cursor: 1,
      reset: true,
      loading: false,
      count: 1,
      classified: 1,
      priced: 1,
      canHistory: true,
      canRefresh: false,
    }
    if (mode === 'public') return route.fulfill({ json: batch })
    const since = Number(url.searchParams.get('since') ?? -1)
    state.cursors.push(since)
    const phase = state.phase
    batch.source = source
    if (phase === 'connecting' || phase === 'retrying') {
      batch.stream = phase
      batch.cursor = phase === 'connecting' ? 10 : 13
      batch.items = []
      batch.count = batch.classified = batch.priced = 0
      batch.loading = phase === 'connecting'
      batch.partial = true
    } else {
      batch.stream = 'live'
      const updated = phase === 'update'
      batch.cursor = updated ? 12 : 11
      const row = spot('BTC', updated ? 103.45 : 101.23, updated)
      if (phase === 'wrongPair') row.ref = 'BTC/EUR'
      // A delta changes only BTC. The unchanged ETH must survive repeated polls.
      batch.reset = since < 11 || since > batch.cursor
      batch.items = batch.reset ? [row, spot('ETH', 99.75)] : since < batch.cursor ? [row] : []
      batch.count = batch.classified = batch.priced = 2
    }
    return route.fulfill({ json: batch })
  })
  return state
}

test('切换 Kraken 后只读实时现货，增量更新同一交易对，断线清空并可返回全球聚合', async ({
  page,
}) => {
  const state = await mock(page, 'connecting')
  const id = (s: string) => page.getByTestId(s)
  const detail = id('atlas-detail')
  const price = detail.locator('.at-price strong')
  const toggle = id('switch-kraken')
  await page.goto('/?renderer=cpu#atlas-CRYPTO')
  await id('view-directory').click()
  await expect(price).toHaveText('42.25')
  expect(state.cursors).toEqual([])
  await toggle.click()
  await expect(page).toHaveURL(/#atlas-kraken-CRYPTO$/)
  await expect(page.getByRole('heading', { name: 'Kraken 美元现货' })).toBeVisible()
  await expect.poll(() => state.cursors[0]).toBe(0)
  await id('view-directory').click()
  await expect(detail).toHaveCount(0)
  state.phase = 'live'
  await expect(id('atlas-info')).toContainText('实时推送')
  const rows = id('atlas-directory').getByRole('button')
  await rows.filter({ hasText: 'BTC' }).click()
  await expect(detail).toContainText(btc)
  await expect(detail).toContainText('正常交易')
  await expect(price).toHaveText('101.23')
  await expect(id('atlas-add')).toHaveCount(0)
  await expect(detail).toContainText('仅供浏览')
  await expect(id('kraken-measure')).toContainText('24h 成交均价 99.50 USD')
  state.phase = 'update'
  await expect(price).toHaveText('103.45')
  expect(state.cursors).toContain(11)
  await expect(rows).toHaveCount(2)
  await expect(rows.filter({ hasText: 'ETH' })).toContainText('99.75')
  await expect(detail.locator('.at-pairs > span')).toContainText([
    /24h 成交量（BTC）\s*12\.50/,
    /24 小时成交额\s*1,243\.75/,
    'BTC/USD',
  ])
  state.phase = 'retrying'
  await expect(id('atlas-info')).toContainText('正在重连')
  await expect(detail).toHaveCount(0)
  await expect(rows).toHaveCount(0)
  await expect(page.locator('.at-message')).toContainText('已清空')
  await toggle.click()
  await expect(page).toHaveURL(/#atlas-CRYPTO$/)
  await id('view-directory').click()
  await expect(detail).toContainText(globalId)
  await expect(price).toHaveText('42.25')
  await expect(id('kraken-measure')).toHaveCount(0)
  const calls = state.cursors.length
  await page.clock.fastForward(6500)
  expect(state.cursors).toHaveLength(calls)
  expect(state.history).toHaveLength(0)
})

for (const failed of [false, true]) {
  test(
    'Kraken 切回前台立即从零重连，忽略挂起请求迟到的' + (failed ? '错误' : '旧快照'),
    async ({ page }) => {
      const state = await mock(page, 'live')
      await page.goto('/?renderer=cpu#atlas-kraken-CRYPTO')
      await page.getByTestId('view-directory').click()
      const ticker = page
        .getByTestId('atlas-directory')
        .getByRole('button')
        .filter({ hasText: 'BTC' })
      await expect(ticker).toContainText('101.23')
      // Pause a response after receipt, as can happen inside a background
      // WebView. Aborting its signal cannot stop code already parsing JSON.
      await page.evaluate((fail) => {
        const original = window.fetch
        window.fetch = async (resource, init) => {
          if (!String(resource).includes('/api/world/CRYPTO/board?mode=kraken'))
            return original(resource, init)
          window.fetch = original
          const response = await original(resource, init)
          const data = await response.json()
          response.json = async () => {
            const root = document.documentElement
            init?.signal?.addEventListener(
              'abort',
              () => {
                root.dataset.oldAborted = 'yes'
              },
              { once: true },
            )
            root.dataset.oldPending = 'yes'
            await new Promise<void>((resolve) =>
              document.addEventListener('release-old-board', () => resolve(), { once: true }),
            )
            root.dataset.oldPending = 'no'
            if (fail) throw new Error('旧连接错误')
            return data
          }
          return response
        }
      }, failed)
      state.phase = 'retrying'
      await page.clock.fastForward(2150)
      const root = page.locator('html')
      await expect(root).toHaveAttribute('data-old-pending', 'yes')
      const prior = state.cursors.length
      state.phase = 'update'
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
        Reflect.deleteProperty(document, 'hidden')
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await expect(root).toHaveAttribute('data-old-aborted', 'yes')
      await expect(ticker).toContainText('103.45')
      expect(state.cursors[prior]).toBe(0)
      await page.evaluate(() => document.dispatchEvent(new Event('release-old-board')))
      await expect(root).toHaveAttribute('data-old-pending', 'no')
      const count = state.cursors.length
      await page.clock.fastForward(2200)
      await expect.poll(() => state.cursors.length).toBe(count + 1)
      expect(state.cursors.at(-1)).toBe(12)
      await expect(ticker).toContainText('103.45')
      await expect(page.getByTestId('atlas-info')).toContainText('实时推送')
      await expect(page.getByText('旧连接错误')).toHaveCount(0)
    },
  )
}

test('窄屏直达 Kraken，按需读取基础币日线，退出重进时拒绝错配交易对', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  let release!: () => void
  const delayed = new Promise<void>((resolve) => {
    release = resolve
  })
  const state = await mock(page, 'live', delayed)
  const id = (s: string) => page.getByTestId(s)
  await page.goto('/?renderer=cpu#atlas-kraken-CRYPTO')
  await id('view-directory').click()
  await id('atlas-directory').getByRole('button').filter({ hasText: 'BTC' }).click()
  await expect(id('kraken-measure')).toBeVisible()
  expect(state.history).toHaveLength(0)
  await id('atlas-history').click()
  const price = id('atlas-detail').locator('.at-price strong')
  try {
    await expect.poll(() => state.history.length).toBe(1)
    state.phase = 'update'
    await expect(price).toHaveText('103.45')
  } finally {
    release()
  }
  const plot = id('daily-candles')
  await expect(plot).toContainText('成交量（基础币） 6.125')
  expect(state.history).toHaveLength(1)
  expect(state.history[0].searchParams.get('mode')).toBe('kraken')
  expect(state.history[0].searchParams.get('ids')).toBe(btc)
  const slider = plot.getByRole('slider')
  await slider.scrollIntoViewIfNeeded()
  await expect(slider).toBeInViewport()
  expect(await page.locator('.at-inspector').evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  await expect(slider).toHaveAttribute('aria-valuetext', /2026-12-13.*收盘 90\.00 USD/)
  await slider.press('ArrowLeft')
  await expect(plot).toContainText('成交量（基础币） 0')
  await expect(price).toHaveText('103.45')
  expect(await plot.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.getByTitle('收起详情').click()
  await id('switch-kraken').click()
  await expect(page).toHaveURL(/#atlas-CRYPTO$/)
  state.phase = 'wrongPair'
  const calls = state.cursors.length
  await id('switch-kraken').click()
  await id('view-directory').click()
  await expect(page.locator('.at-message')).toContainText('交易对来源与请求不匹配')
  expect(state.cursors[calls]).toBe(0)
  await expect(id('atlas-detail')).toHaveCount(0)
  expect(state.history).toHaveLength(1)
})
