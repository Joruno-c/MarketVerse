import { expect, test, type Page } from '@playwright/test'
import type { WorldBatch, WorldItem } from '../packages/shared/src'

test.use({ contextOptions: { reducedMotion: 'reduce', serviceWorkers: 'block' } })
const now = '2026-12-14T04:00:00.000Z'

function project(
  ref: string,
  name: string,
  symbol: string,
  price: number,
  hour: number,
  change: number,
  week?: number,
): WorldItem {
  const id = 'PAPRIKA:crypto:' + ref + ':USD'
  return {
    id,
    ref,
    name,
    symbol,
    market: 'CRYPTO',
    exchange: 'PAPRIKA',
    currency: 'USD',
    kind: 'crypto',
    category: '加密资产',
    sector: '链上数据',
    industry: '数据服务',
    quote: { id, timestamp: now, source: 'CoinPaprika · 合成测试', mode: 'delayed', price, change },
    cryptoMoves: { asOf: now, hour, week },
  }
}

const projects = [
  project('zzz-north', '北岸测试', 'ZZZ', 11.25, 4, -2, 1),
  project('zzz-south', '南岸测试', 'ZZZ', 27.75, -3, 8, 2),
  project('tst-west', '西岸测试', 'TST', 5.15, 1, 3, -9),
  project('lab-east', '东岸缺周数据', 'LAB', 1.25, 91, 94),
]
const globalId = 'COINLORE:crypto:C89001:USD'
const aggregate: WorldItem = {
  ...projects[0],
  id: globalId,
  ref: '89001',
  name: '聚合测试项目',
  exchange: 'COINLORE',
  cryptoMoves: undefined,
  quote: { id: globalId, source: '聚合模拟', timestamp: now, mode: 'delayed', price: 52.25 },
}

async function openDirectory(page: Page, baseURL: string) {
  const modes: string[] = []
  const unexpected: string[] = []
  await page.route('**/*', (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const mode = url.searchParams.get('mode')
    if (url.origin === new URL(baseURL).origin && req.method() === 'GET') {
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/world/CRYPTO/board' && (mode === 'public' || mode === 'paprika')) {
        modes.push(mode)
        const items = mode === 'public' ? [aggregate] : projects
        const batch: WorldBatch = {
          market: 'CRYPTO',
          source: mode === 'public' ? '聚合模拟' : 'CoinPaprika · 合成测试',
          items,
          asOf: now,
          cursor: 1,
          loading: false,
          reset: true,
          notes: ['合成测试'],
          count: items.length,
          classified: items.length,
          priced: items.length,
          canRefresh: false,
          canHistory: false,
        }
        return route.fulfill({ json: batch })
      }
    }
    unexpected.push(req.url())
    return route.abort()
  })
  const id = (s: string) => page.getByTestId(s)
  await page.goto('/?renderer=cpu#atlas-CRYPTO')
  await id('view-directory').click()
  await expect(id('atlas-detail')).toContainText(globalId)
  await expect(id('source-paprika')).toHaveCount(0)
  await id('open-paprika').click()
  await expect(id('source-paprika')).toBeVisible()
  await expect(page.getByRole('link', { name: /Powered by CoinPaprika · 使用范围/ })).toBeVisible()
  expect(modes).toContain('public')
  expect(modes).not.toContain('paprika')
  await id('source-paprika').click()
  await expect(
    page.getByRole('link', { name: 'Powered by CoinPaprika', exact: true }),
  ).toBeVisible()
  await id('view-directory').click()
  const rows = id('atlas-directory').getByRole('button')
  await expect(rows).toHaveCount(4)
  expect(modes).toContain('paprika')
  await page.getByLabel('报价范围').selectOption('cryptoMoves')
  await expect(rows).toHaveCount(3)
  await expect(rows.filter({ hasText: '东岸缺周数据' })).toHaveCount(0)
  return { id, rows, unexpected }
}

test('CoinPaprika 需主动加载，按三种周期排序并按编号区分同名代币，返回聚合后恢复原报价', async ({
  page,
  baseURL,
}) => {
  const { id, rows, unexpected } = await openDirectory(page, baseURL!)
  await expect(page.getByRole('heading', { name: 'CoinPaprika 项目' })).toBeVisible()
  for (const [order, first] of [
    ['hourUp', '北岸测试'],
    ['hourDown', '南岸测试'],
    ['gainers', '南岸测试'],
    ['losers', '北岸测试'],
    ['weekUp', '南岸测试'],
    ['weekDown', '西岸测试'],
  ]) {
    await page.getByLabel('排序', { exact: true }).selectOption(order)
    await expect(rows.first()).toContainText(first)
  }
  await rows.filter({ hasText: '北岸测试' }).click()
  const detail = id('atlas-detail')
  await expect(detail).toContainText(projects[0].id)
  await expect(detail).toContainText('CoinPaprika ID')
  await expect(detail.locator('.at-price strong')).toHaveText('11.25')
  await expect(id('crypto-periods').locator('div > span')).toHaveText([
    /1 小时\+4\.00%/,
    /24 小时-2\.00%/,
    /7 天\+1\.00%/,
  ])
  if (process.env.MARKETVERSE_CAPTURE === '1')
    await page.screenshot({ path: '.cache/rc6-paprika-desktop.png' })
  await id('same-code')
    .getByRole('button', { name: /zzz-south/ })
    .click()
  await expect(detail).toContainText(projects[1].id)
  await expect(detail.locator('.at-price strong')).toHaveText('27.75')
  await expect(detail).toContainText('仅供浏览')
  await expect(id('atlas-add')).toHaveCount(0)
  await expect(id('atlas-history')).toHaveCount(0)
  await id('return-aggregate').click()
  await id('view-directory').click()
  await expect(detail).toContainText(globalId)
  await expect(detail.locator('.at-price strong')).toHaveText('52.25')
  expect(unexpected).toEqual([])
})

test('手机可查阅 CoinPaprika 来源、三时段和只读详情，页面不横向溢出', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const { id, rows, unexpected } = await openDirectory(page, baseURL!)
  await page.getByLabel('排序', { exact: true }).selectOption('weekDown')
  await rows.first().click()
  await expect(id('atlas-detail')).toContainText(projects[2].id)
  await expect(id('crypto-periods')).toBeVisible()
  await expect(id('atlas-add')).toHaveCount(0)
  await expect(id('atlas-detail')).toContainText('仅供浏览')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  if (process.env.MARKETVERSE_CAPTURE === '1')
    await page.screenshot({ path: '.cache/rc6-paprika-mobile.png', fullPage: true })
  expect(unexpected).toEqual([])
})
