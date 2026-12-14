import { expect, test, type Page } from '@playwright/test'
import type { CryptoVenueReport, WorldBatch, WorldItem } from '../packages/shared/src'

test.use({
  timezoneId: 'UTC',
  contextOptions: { reducedMotion: 'reduce', serviceWorkers: 'block' },
})
const now = '2026-12-14T12:00:00.000Z'
function project(ref: string, price?: number): WorldItem {
  const id = 'COINLORE:crypto:C' + ref + ':USD'
  return {
    id,
    ref,
    symbol: 'TST',
    name: '同名代币 · 合成测试',
    market: 'CRYPTO',
    kind: 'crypto',
    currency: 'USD',
    exchange: 'COINLORE',
    sector: '链上数据',
    industry: '数据服务',
    category: '加密资产',
    ...(price !== undefined && {
      quote: {
        id,
        price,
        mode: 'delayed',
        source: '聚合模拟',
        timestamp: '2026-12-14T11:40:00.000Z',
        change: 2,
      },
    }),
  }
}
const priced = project('89001', 11.25)
const missing = project('89002')
const report: CryptoVenueReport = {
  id: priced.id,
  checkedAt: now,
  quality: {
    asOf: '2026-12-14T11:59:00.000Z',
    status: 'ok',
    stale: false,
    level: 'high',
    exchanges: 2,
    pairs: 2,
  },
  markets: [
    {
      name: '北港模拟市场',
      quote: 'USDT',
      price: 11.43,
      usd: 11.42,
      volumeUsd: 18240,
      time: '2026-12-14T11:57:00.000Z',
    },
    {
      name: '南岸模拟市场',
      quote: 'EUR',
      price: 10.68,
      usd: 11.37,
      volumeUsd: 9510,
      time: '2026-12-14T11:32:00.000Z',
    },
  ],
}
const stale: CryptoVenueReport = {
  id: missing.id,
  checkedAt: now,
  quality: { asOf: '2026-12-10T07:00:00.000Z', status: 'stale', stale: true },
  markets: [
    {
      name: '海湾模拟市场',
      quote: 'USDC',
      price: 32.18,
      usd: 32.17,
      volumeUsd: 0,
      time: '2026-12-14T11:48:00.000Z',
    },
  ],
}

async function directory(
  page: Page,
  baseURL: string,
  reply: (id: string, n: number) => CryptoVenueReport,
) {
  const ids: string[] = []
  const unexpected: string[] = []
  const boards: string[] = []
  await page.clock.setFixedTime(new Date(now))
  await page.route('**/*', (route) => {
    const req = route.request(),
      url = new URL(req.url())
    const mode = url.searchParams.get('mode')
    if (url.origin === new URL(baseURL).origin && req.method() === 'GET') {
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/world/CRYPTO/board' && mode === 'public') {
        boards.push(url.search)
        const board: WorldBatch = {
          market: 'CRYPTO',
          source: '聚合模拟',
          asOf: now,
          items: [priced, missing],
          notes: ['合成测试'],
          count: 2,
          classified: 2,
          priced: 1,
          canRefresh: false,
          canHistory: false,
          cursor: 4,
          reset: true,
          loading: false,
        }
        return route.fulfill({ json: board })
      }
      const key = url.searchParams.get('ids')
      if (
        url.pathname === '/api/world/CRYPTO/venues' &&
        mode === 'public' &&
        key &&
        [priced.id, missing.id].includes(key) &&
        [...url.searchParams.keys()].sort().join(',') === 'ids,mode'
      ) {
        ids.push(key)
        return route.fulfill({ json: reply(key, ids.length) })
      }
    }
    unexpected.push(req.method() + ' ' + req.url())
    return route.abort()
  })
  const id = (key: string) => page.getByTestId(key)
  await page.goto('/?renderer=cpu#atlas-CRYPTO')
  await id('view-directory').click()
  const rows = id('atlas-directory').getByRole('button')
  await expect(rows).toHaveCount(2)
  await rows.first().click()
  const detail = id('atlas-detail')
  const price = detail.locator('.at-price strong')
  await expect(detail.locator('.at-id')).toHaveText(priced.id)
  await expect(price).toHaveText('11.25')
  await expect(id('venues-open')).toBeVisible()
  await expect(id('venues-result')).toHaveCount(0)
  expect(ids).toEqual([])
  const verify = (expected: string[]) => {
    expect(unexpected).toEqual([])
    expect(boards).toHaveLength(1)
    expect(ids).toEqual(expected)
  }
  return { id, detail, rows, price, verify }
}

// A global navigation style once positioned the heading outside the inspector
// even though the panel itself had the right width on both form factors.
async function checkPanel(page: Page) {
  const panel = page.getByRole('region', { name: '流动性与交易对' })
  await panel.scrollIntoViewIfNeeded()
  const bounds = await panel.boundingBox()
  expect(bounds).not.toBeNull()
  const rows = await panel.getByTestId('venues-row').all()
  for (const element of [
    panel.getByText('流动性与交易对', { exact: true }),
    panel.getByTestId('venues-close'),
    ...rows,
  ]) {
    const box = await element.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(bounds!.x)
    expect(box!.y).toBeGreaterThanOrEqual(bounds!.y)
    expect(box!.x + box!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width + 1)
    expect(box!.y + box!.height).toBeLessThanOrEqual(bounds!.y + bounds!.height + 1)
  }
}

test('交易所资料由用户主动查看，交易对价格和时间各自独立，关闭后保留聚合报价', async ({
  page,
  baseURL,
}) => {
  const { id, detail, price, verify } = await directory(page, baseURL!, () => report)
  const initial = await detail.locator('.at-price').innerText()
  await id('venues-open').click()
  const result = id('venues-result')
  await expect(result).toBeVisible()
  const pairs = id('venues-row')
  await expect(pairs).toHaveCount(2)
  const north = pairs.filter({ hasText: '北港模拟市场' })
  const south = pairs.filter({ hasText: '南岸模拟市场' })
  for (const s of ['TST/USDT', '11.43 USDT', '11.42 USD', '11:57:00 UTC'])
    await expect(north).toContainText(s)
  for (const s of ['TST/EUR', '10.68 EUR', '11.37 USD', '11:32:00 UTC'])
    await expect(south).toContainText(s)
  await expect(north.locator('time')).toHaveAttribute('datetime', report.markets![0].time)
  await expect(south.locator('time')).toHaveAttribute('datetime', report.markets![1].time)
  await expect(result.locator('.at-vfigures b')).toHaveText(['高', '2', '2'])
  await expect(north).not.toContainText('11:32')
  await expect(south).not.toContainText('11:57')
  await expect(id('venues-stale')).toHaveCount(0)
  await expect(price).toHaveText('11.25')
  expect(await detail.locator('.at-price').innerText()).toBe(initial)
  await checkPanel(page)
  if (process.env.MARKETVERSE_CAPTURE_VENUES === '1')
    await page.screenshot({ path: '.cache/ux7-venues-desktop.png', animations: 'disabled' })
  await id('venues-close').click()
  await expect(result).toHaveCount(0)
  await expect(id('venues-open')).toBeVisible()
  await expect(price).toHaveText('11.25')
  verify([priced.id])
})

test('手机切到同名缺价项目，不沿用其他编号，陈旧评级与最新交易对均不补估值', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const { id, detail, price, verify } = await directory(page, baseURL!, (key) =>
    key === priced.id ? report : stale,
  )
  await id('venues-open').click()
  await expect(id('venues-row')).toHaveCount(2)
  await id('same-code')
    .getByRole('button', { name: /C89002/ })
    .click()
  await expect(detail.locator('.at-id')).toHaveText(missing.id)
  await expect(id('venues-row')).toHaveCount(0)
  await expect(id('venues-result')).toHaveCount(0)
  await expect(price).toHaveText('—')
  verify([priced.id])
  await id('venues-open').click()
  const result = id('venues-result')
  await expect(id('venues-stale')).toBeVisible()
  await expect(result.locator('.at-vfigures')).toHaveCount(0)
  await expect(result).toContainText('2026-12-10 07:00:00 UTC')
  await expect(id('venues-row')).toHaveCount(1)
  await expect(result).not.toContainText('北港模拟市场')
  for (const text of ['海湾模拟市场', '32.18', 'USDC', '11:48'])
    await expect(id('venues-row')).toContainText(text)
  await expect(price).toHaveText('—')
  await checkPanel(page)
  for (const target of [detail, result, id('venues-row')])
    expect(await target.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  if (process.env.MARKETVERSE_CAPTURE_VENUES === '1')
    await page.screenshot({ path: '.cache/ux7-venues-mobile.png', animations: 'disabled' })
  await id('venues-close').click()
  await expect(result).toHaveCount(0)
  await expect(price).toHaveText('—')
  verify([priced.id, missing.id])
})

test('后端错回另一个同名项目时不显示任何交易对，关闭错误后仍需主动读取', async ({
  page,
  baseURL,
}) => {
  const { id, price, verify } = await directory(page, baseURL!, (_, attempt) =>
    attempt === 1 ? stale : report,
  )
  await id('venues-open').click()
  await expect(id('venues-error')).toBeVisible()
  await expect(id('venues-result')).toHaveCount(0)
  await expect(id('venues-row')).toHaveCount(0)
  await expect(id('venues-stale')).toHaveCount(0)
  await expect(page.getByText('海湾模拟市场')).toHaveCount(0)
  await expect(price).toHaveText('11.25')
  await id('venues-close').click()
  await expect(id('venues-error')).toHaveCount(0)
  verify([priced.id])
  await id('venues-open').click()
  await expect(id('venues-result')).toBeVisible()
  await expect(id('venues-row')).toHaveCount(2)
  await expect(price).toHaveText('11.25')
  verify([priced.id, priced.id])
})
