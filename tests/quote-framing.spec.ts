import { expect, test, type Page } from '@playwright/test'
import type { Market } from '../packages/shared/src'

test.use({ contextOptions: { reducedMotion: 'reduce', hasTouch: true } })
const time = Date.parse('2026-12-11T15:00:00Z')
const feed = {
  US: ['NASDAQ:stock:AAPL:USD', 202, 'EODHD · 公开样本', '14:45'],
  HK: ['HKEX:stock:0700.HK:HKD', 500, 'Tushare · 港股日终', '00:00'],
  CN: ['SSE:stock:600519.SH:CNY', 1086, 'EODHD · 延迟', '06:40'],
  CRYPTO: ['DEMO:crypto:BTC:USD', 65000, 'Kraken', '15:00'],
} as const
const markets = Object.keys(feed) as Market[]

async function start(page: Page, renderer: string, advanceTime = false) {
  const errors: string[] = []
  const reads: string[] = []
  let refreshed = false
  page.on('pageerror', (e) => errors.push(e.message))
  if (advanceTime) await page.clock.install({ time: new Date(time) })
  else await page.clock.setFixedTime(new Date(time))
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== '127.0.0.1') {
      errors.push('外部连接')
      return route.abort()
    }
    if (!url.pathname.startsWith('/api/')) return route.continue()
    reads.push(url.pathname)
    if (url.pathname === '/api/markets/FX')
      return route.fulfill({
        json: {
          source: 'ECB',
          asOf: '2026-12-11',
          rates: { USD: 1, CNY: 1 / 7.125, HKD: 1 / 7.812 },
        },
      })
    if (url.pathname === '/api/history/CRYPTO/BTC/1D')
      return route.fulfill({
        json: {
          points: [
            { time: time / 1000 - 600, value: 64810 },
            { time: time / 1000 - 300, value: 64990 },
          ],
        },
      })
    const market = url.pathname.slice('/api/markets/'.length) as Market
    if (!url.pathname.startsWith('/api/markets/') || !markets.includes(market))
      return route.fulfill({ status: 503, json: {} })
    const [id, price, source, hh] = feed[market]
    const fresh = market === 'CRYPTO' && refreshed
    const timestamp = fresh ? new Date(time + 1000).toISOString() : '2026-12-11T' + hh + ':00.000Z'
    const quote = {
      id,
      price: price + (fresh ? 25 : 0),
      source,
      mode: market === 'CRYPTO' ? 'live' : 'delayed',
      timestamp,
    }
    return route.fulfill({
      json: { expected: market === 'CRYPTO' ? 48 : 6, expires: time + 900000, rows: [quote] },
    })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?renderer=' + renderer)
  await page.getByTestId('live').click()
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-renderer', renderer)
  return {
    city,
    errors,
    reads,
    refresh: () => {
      refreshed = true
    },
  }
}

// Playwright's normal visibility check accepts a clipped button inside a
// scrollable card. Require the complete hit target before any panel scroll.
async function inspect(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  const snapshot = () =>
    page.evaluate(() => {
      const one = (q: string) => document.querySelector<HTMLElement>(q)!
      const rect = (q: string) => one(q).getBoundingClientRect()
      const card = one('#market-asset-panel')
      const panel = card.getBoundingClientRect()
      const city = one('[data-testid=city]')
      const { left, top, right } = city.getBoundingClientRect()
      const heading = rect('.city-title'),
        camera = rect('.camera')
      const [x, y] = (city.dataset.focusCenter ?? '').split(',').map(Number)
      const side = panel.left - left > 100 && panel.width < 0.6 * (right - left)
      const middle = left + ((side ? panel.left - 8 : right) - left) / 2
      const buttons = Array.from(
        card.querySelectorAll<HTMLButtonElement>('.summary-chart,.asset-analysis button'),
      ).filter((b) => b.offsetHeight)
      const time = Array.from(card.querySelectorAll('time')).find((node) => node.offsetHeight)
      return {
        source: !!time && time.getBoundingClientRect().bottom <= panel.bottom,
        centered:
          Number.isFinite(y) &&
          Math.abs(x + left - middle) < 3 &&
          y + top > heading.bottom + 5 &&
          y + top < camera.top - 5,
        actions:
          buttons.length > 0 &&
          buttons.every((b) => {
            const box = b.getBoundingClientRect()
            return (
              box.bottom <= panel.bottom - 1 &&
              box.top >= panel.top &&
              box.right <= panel.right &&
              box.left >= panel.left &&
              b.contains(
                document.elementFromPoint(box.x + box.width * 0.5, box.y + box.height * 0.5),
              )
            )
          }),
        room:
          card.scrollTop === 0 &&
          card.scrollWidth - card.clientWidth < 2 &&
          (side ? camera.right < panel.left : camera.bottom < panel.top),
        fresh: city.dataset.ready === 'true',
      }
    })
  await expect
    .poll(snapshot, { message: '行情卡、工具栏和单栋取景 · ' + width + ' × ' + height })
    .toEqual({
      source: true,
      centered: true,
      actions: true,
      room: true,
      fresh: true,
    })
}
test('窄屏加密行情先更新价格，走势图出现才加载一次，折叠再展开复用同一份历史', async ({ page }) => {
  const { errors, reads, refresh } = await start(page, 'cpu')
  const panel = page.locator('#market-asset-panel')
  const calls = () => reads.filter((s) => s.startsWith('/api/history'))
  await page.getByTestId('market-CRYPTO').click()
  await expect(panel.locator('.chart')).not.toBeInViewport()
  await expect(panel.locator('.price')).toContainText('65,000')
  refresh()
  await expect(panel.locator('.price')).toContainText('65,025')
  expect(calls()).toEqual([])
  await panel.getByRole('button', { name: '展开行情' }).click()
  const graph = panel.getByRole('img', { name: /1D 价格走势/ })
  await expect(graph).toBeInViewport()
  expect(calls()).toEqual(['/api/history/CRYPTO/BTC/1D'])
  await panel.getByRole('button', { name: '收起行情' }).click()
  await expect(graph).not.toBeInViewport()
  await panel.getByRole('button', { name: '展开行情' }).click()
  await expect(graph).toBeInViewport()
  expect(calls()).toEqual(['/api/history/CRYPTO/BTC/1D'])
  expect(errors).toEqual([])
})

for (const [width, height] of [
  [390, 844],
  [844, 390],
]) {
  test('只露出周期切换栏时保持报价更新，不自动拉取屏幕外的历史 · ' + width, async ({ page }) => {
    const { errors, reads, refresh } = await start(page, 'cpu')
    await page.setViewportSize({ width, height })
    const panel = page.locator('#market-asset-panel')
    const ranges = panel.getByRole('group', { name: '图表区间' })
    const graph = panel.locator('.chart .graph')
    const requests = () => reads.filter((path) => path.startsWith('/api/history/'))
    await page.getByTestId('market-CRYPTO').click()
    await expect(panel.locator('.price')).toContainText('65,000')
    // Simulate a partial row left by cross-platform font metrics. The
    // button group can be touched, but not one pixel of the actual plot.
    await ranges.evaluate((row) => {
      const card = row.closest<HTMLElement>('#market-asset-panel')!
      card.scrollTop += row.getBoundingClientRect().top - card.getBoundingClientRect().bottom + 19
    })
    await expect(ranges).toBeInViewport({ ratio: 0.45 })
    await expect(graph).not.toBeInViewport()
    refresh()
    await expect(panel.locator('.price')).toContainText('65,025')
    expect(requests()).toEqual([])
    await graph.scrollIntoViewIfNeeded()
    await expect(panel.getByRole('img', { name: /1D 价格走势/ })).toBeInViewport()
    expect(requests()).toEqual(['/api/history/CRYPTO/BTC/1D'])
    expect(errors).toEqual([])
  })
}

test('收起报价后跨过下一轮历史刷新，回到图表才继续，切换证券后旧图不再请求', async ({ page }) => {
  const { errors, reads } = await start(page, 'cpu', true)
  const panel = page.locator('#market-asset-panel')
  const history = () => reads.filter((s) => s.startsWith('/api/history/'))
  const priceReads = () => reads.filter((s) => s === '/api/markets/CRYPTO').length
  await page.getByTestId('market-CRYPTO').click()
  await expect(panel.locator('.price')).toContainText('65,000')
  await panel.getByRole('button', { name: '展开行情' }).click()
  const graph = panel.getByRole('img', { name: /1D 价格走势/ })
  await expect(graph).toBeInViewport()
  await panel.getByRole('button', { name: '收起行情' }).click()
  await expect(graph).not.toBeInViewport()
  const readsBefore = priceReads()
  await page.clock.fastForward(63_000)
  await expect.poll(priceReads).toBeGreaterThan(readsBefore)
  expect(history()).toEqual(['/api/history/CRYPTO/BTC/1D'])
  await panel.getByRole('button', { name: '展开行情' }).click()
  await expect(graph).toBeInViewport()
  await expect.poll(history).toEqual(Array(2).fill('/api/history/CRYPTO/BTC/1D'))
  await panel.getByRole('button', { name: '收起行情' }).click()
  await page.getByTestId('market-HK').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
  await page.clock.fastForward(63_000)
  await expect(panel.locator('.price')).toContainText('500')
  expect(history()).toEqual(Array(2).fill('/api/history/CRYPTO/BTC/1D'))
  expect(errors).toEqual([])
})
for (const renderer of ['cpu', 'webgl']) {
  test(
    '四个市场只返回一项报价时，横竖屏无需滚动即可读时间与打开 K 线 · ' + renderer,
    async ({ page }) => {
      test.setTimeout(100000)
      const { city, errors, reads } = await start(page, renderer)
      for (const m of markets) {
        if (m !== 'US') await page.getByTestId('market-' + m).click()
        await expect(page.getByTestId('asset-symbol')).toHaveText(feed[m][0].split(':')[2])
        await expect(city).toHaveAttribute('data-other-opacity', '1')
        for (const [width, height] of [
          [390, 844],
          [320, 568],
          [375, 731],
          [320, 740],
          [568, 320],
          [844, 390],
          [430, 932],
        ]) {
          await inspect(page, width, height)
        }
      }
      expect(reads.some((s) => s.startsWith('/api/history'))).toBe(false)
      expect(errors).toEqual([])
    },
  )
  test('框住单只股票后保留主动转过的视角，下一笔加密行情不复位 · ' + renderer, async ({ page }) => {
    const { city, errors, refresh } = await start(page, renderer)
    await page.getByTestId('market-CRYPTO').click()
    await expect(page.getByTestId('asset-symbol')).toHaveText('BTC')
    await inspect(page, 390, 844)
    const signature = () => city.getAttribute('data-camera')
    const before = await signature()
    await page.getByTestId('rotate').click()
    await expect.poll(signature).not.toBe(before)
    await expect(city).toHaveAttribute('data-settled', 'true')
    const rotated = await signature()
    refresh()
    await expect(page.locator('.detail .price')).toContainText('65,025')
    expect(await signature()).toBe(rotated)
    expect(errors).toEqual([])
  })
}
