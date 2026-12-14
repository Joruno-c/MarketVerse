import { test, expect, type Page } from '@playwright/test'
import type { WorldItem, WorldBatch } from '../packages/shared/src'
const day = '2026-12-14T02:31:00Z'
function entry(
  symbol: string,
  name: string,
  sector: string,
  fields: Partial<WorldItem> = {},
): WorldItem {
  const exchange = symbol.endsWith('.SZ') ? 'SZSE' : 'SSE'
  const kind = fields.kind ?? 'stock'
  const id = exchange + ':' + kind + ':' + symbol + ':CNY'
  return {
    id,
    market: 'CN',
    symbol,
    name,
    sector,
    exchange,
    currency: 'CNY',
    category: '股票',
    kind,
    quote: { id, price: 6.25, mode: 'delayed', timestamp: day, source: '模拟快照' },
    ...fields,
  }
}
const items = [
  entry('688801.SH', '燧原科技', '信息技术', {
    industry: '半导体 · 人工智能芯片',
    industryFromIssuer: true,
  }),
  entry('301611.SZ', '珂玛科技', '信息技术', { quote: undefined }),
  entry('159001.SZ', '模拟甲', '指数基金', {
    category: 'ETF',
    kind: 'etf',
    alias: '芯片ETF示例',
    fundTheme: '半导体与芯片',
    industry: '跨市场股票 ETF',
  }),
  entry('510001.SH', '模拟乙', '指数基金', {
    category: 'ETF',
    kind: 'etf',
    alias: '芯片ETF模拟',
    fundTheme: '半导体与芯片',
  }),
  entry('510002.SH', '模拟丙', '指数基金', {
    category: 'ETF',
    kind: 'etf',
    alias: '银行ETF模拟',
    fundTheme: '银行',
  }),
  entry('163001.SZ', '模拟丁', '场内基金', {
    category: 'LOF',
    kind: 'security',
    alias: '互联网医疗LOF',
    fundTheme: '医疗与制药',
  }),
]
async function setup(page: Page) {
  const board: WorldBatch = {
    market: 'CN',
    source: '模拟目录',
    items,
    count: items.length,
    priced: items.length - 1,
    classified: items.length,
    canHistory: false,
    canRefresh: false,
    partial: false,
    asOf: day,
    cursor: 1,
    loading: false,
    reset: true,
    notes: [],
  }
  await page.clock.setFixedTime(new Date(day))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) =>
    new URL(route.request().url()).pathname.endsWith('/board')
      ? route.fulfill({ json: board })
      : route.fulfill({ status: 503, json: { error: '模拟' } }),
  )
  await page.goto('/#atlas-CN')
  const id = (k: string) => page.getByTestId(k)
  await id('view-directory').click()
  await expect(id('atlas-detail')).toBeVisible()
  return {
    id,
    list: id('atlas-directory').locator('button'),
    search: page.getByLabel('搜索全市场目录'),
  }
}

test('基金主题与品种、行业类型分开，进城沿用筛选，LOF 只读', async ({ page }) => {
  const { id, list } = await setup(page)
  const category = page.getByLabel('所有品种')
  const topic = page.getByLabel('基金名称主题')
  await expect(topic).toHaveCount(0)
  await category.selectOption('ETF')
  await topic.selectOption('半导体与芯片')
  await expect(list).toHaveCount(2)
  await page.getByLabel('所有行业').selectOption('指数基金')
  await expect(topic).toHaveValue('半导体与芯片')
  await expect(id('fund-theme')).toContainText('实际持仓')
  await id('view-city').click()
  await expect(id('city')).toHaveAttribute('data-count', '2')
  await expect(id('district-back')).toContainText('半导体与芯片 · ETF')
  await page.getByLabel('细分行业').selectOption('跨市场股票 ETF')
  await expect(id('city')).toHaveAttribute('data-count', '1')
  await expect(id('atlas-detail')).toContainText('159001')
  await id('view-directory').click()
  await page.getByLabel('所有行业').selectOption('')
  await category.selectOption('LOF')
  await expect(topic).toHaveValue('')
  await topic.selectOption('医疗与制药')
  await expect(list).toHaveCount(1)
  await expect(id('fund-theme')).toContainText('医疗与制药')
  await expect(id('atlas-add')).toHaveCount(0)
  await expect(id('stock-snapshot')).toHaveCount(0)
  await category.selectOption('股票')
  await expect(topic).toHaveCount(0)
  await expect(list).toHaveCount(2)
})
test('公告与主营业务出处只在公开目录显示，不推断行情', async ({ page }) => {
  const { id, search } = await setup(page)
  await search.fill('688801')
  await expect(id('mainland-industry').locator('a')).toHaveAttribute('href', /companyId=688801$/)
  await expect(id('mainland-notice')).toHaveCount(0)
  await search.fill('301611')
  await expect(id('mainland-notice')).toContainText('2026-12-11')
  await expect(id('mainland-notice')).toContainText('停牌')
  await expect(id('mainland-notice').locator('a')).toHaveAttribute(
    'href',
    /^https:\/\/static\.cninfo\.com\.cn\//,
  )
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await page.goto('/#atlas-file-CN')
  await page.reload()
  await id('view-directory').click()
  await search.fill('301611')
  await expect(id('atlas-detail')).toContainText('珂玛科技')
  await expect(id('mainland-notice')).toHaveCount(0)
  await search.fill('688801')
  await expect(id('atlas-detail')).toContainText('燧原科技')
  await expect(id('mainland-industry')).toHaveCount(0)
})

test('按分类依据查看基金，保留主题进入行业街区，返回全部时不会留下隐藏筛选项', async ({ page }) => {
  const { id, list } = await setup(page)
  await id('atlas-counts').click()
  await expect(id('review-issuerIndustry').locator('b')).toHaveText('1')
  await expect(id('review-fundNames').locator('b')).toHaveText('4')
  await id('review-fundNames').click()
  const topic = page.getByLabel('基金名称主题')
  await topic.selectOption('半导体与芯片')
  await expect(list).toHaveCount(2)
  await page.getByLabel('报价范围').selectOption('all')
  await expect(topic).toHaveCount(0)
  await expect(list).toHaveCount(6)
  await page.getByLabel('报价范围').selectOption('issuerIndustry')
  await expect(list).toHaveCount(1)
  await expect(id('mainland-industry')).toBeVisible()
})
