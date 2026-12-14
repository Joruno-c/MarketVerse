import { expect, test, type Page } from '@playwright/test'
import type { WorldBatch, WorldItem } from '../packages/shared/src'
async function open(page: Page, items: WorldItem[]) {
  const calls: string[] = []
  const market = items[0].market
  const board: WorldBatch = {
    market,
    source: '模拟',
    items,
    asOf: new Date().toISOString(),
    notes: [],
    reset: true,
    cursor: 1,
    canHistory: false,
    canRefresh: false,
    loading: false,
    count: items.length,
    priced: 0,
    classified: 1,
  }
  await page.route('**/api/**', (route) => {
    if (!route.request().url().includes('/board')) {
      calls.push(route.request().url())
      return route.abort()
    }
    return route.fulfill({ json: board })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#atlas-' + market)
  const id = (k: string) => page.getByTestId(k)
  await id('atlas-counts').click()
  return { id, calls }
}
const hk: WorldItem = {
  id: 'HKEX:stock:0009.HK:HKD',
  market: 'HK',
  exchange: 'HKEX',
  kind: 'stock',
  currency: 'HKD',
  category: '股票',
  sector: '金融',
  symbol: '0009.HK',
  name: '示例金融',
  hkIndication: {
    date: '2026-12-11',
    price: 7.8,
    source: 'AlphaDojo',
    basis: 'noVolume',
    priorTrade: {
      date: '2026-12-10',
      price: 7.68,
      volume: 1000,
      amount: 7680,
      totalShares: 51600000,
    },
  },
}
const temp: WorldItem = {
  id: 'HKEX:stock:8551.HK:HKD',
  market: 'HK',
  exchange: 'HKEX',
  kind: 'security',
  currency: 'HKD',
  category: '临时柜台',
  sector: '待分类',
  symbol: '8551.HK',
  name: '示例临时',
}
test('单列历史成交日，临时柜台保留编号和编号表，不沿用旧行情', async ({ page }) => {
  const { id, calls } = await open(page, [hk, temp])
  await expect(id('review-missing')).toContainText('2')
  await expect(id('review-priorTrade').locator('b')).toHaveText('1')
  await id('review-priorTrade').click()
  await expect(id('atlas-directory')).toContainText('历史日期')
  await expect(id('atlas-directory')).toContainText('2026-12-10')
  await expect(id('hk-prior')).toContainText('7.68 港元')
  await expect(id('hk-prior')).toContainText('51,600,000 股')
  await expect(id('hk-prior')).toContainText('前六个交易日')
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await id('atlas-counts').click()
  await id('review-unclassified').click()
  await expect(id('hk-temporary')).toContainText('临时柜台')
  await id('hk-temporary').locator('summary').click()
  await expect(id('hk-temporary').locator('code')).toHaveText(/scap\.pdf#page=2$/)
  await expect(id('atlas-detail')).toContainText(temp.id)
  await expect(id('atlas-detail').getByText('记入帝国')).toHaveCount(0)
  await expect(id('hk-prior')).toHaveCount(0)
  expect(calls).toEqual([])
})
test('美国细分可按来源过滤，原行业可搜，保留 CIK，忽略不受信任的来源链接', async ({ page }) => {
  const mock: WorldItem = {
    ...hk,
    hkIndication: undefined,
    market: 'US',
    exchange: 'NASDAQ',
    currency: 'USD',
    symbol: 'DEMO',
    id: 'NASDAQ:stock:DEMO:USD',
    industry: 'BUSINESS SERVICES',
    usBusiness: {
      detail: '支付服务',
      asOf: '2026-12-11',
      cik: 920103,
      source: 'profiles',
      href: 'https://www.sec.gov.example.org/',
    },
  }
  const { id, calls } = await open(page, [mock])
  await id('review-usProfiles').click()
  await expect(id('atlas-directory')).toContainText('支付服务')
  await expect(id('us-business')).toContainText('CIK 0000920103')
  await expect(id('us-business').locator('a')).toHaveCount(0)
  await expect(id('atlas-detail')).toContainText('BUSINESS SERVICES')
  await page.locator('#atlas-search').fill('business services')
  await expect(id('atlas-directory').locator('button')).toHaveCount(1)
  await page.locator('#atlas-search').fill('0000920103')
  await expect(id('atlas-directory').locator('button')).toHaveCount(1)
  expect(calls).toEqual([])
})
