import { expect, test } from '@playwright/test'
import type { WorldItem, WorldBatch } from '../packages/shared/src'

function crypto(index: number, sector: string, fields: Partial<WorldItem> = {}): WorldItem {
  const id = 'COINLORE:crypto:C' + index + ':USD'
  return {
    market: 'CRYPTO',
    kind: 'crypto',
    id,
    sector,
    symbol: 'DEMO' + index,
    ref: String(index),
    name: '模拟资产' + index,
    category: '加密资产',
    exchange: 'COINLORE',
    currency: 'USD',
    quote: {
      id,
      mode: 'delayed',
      source: '模拟行情',
      ...(index === 1 ? { turnover24h: 0, change: 0 } : index === 4 ? { turnover24h: 123.45 } : {}),
      price: 7.4,
      timestamp: new Date().toISOString(),
    },
    ...fields,
  }
}
test('未分类、名称主题和项目标签分别列明，保留有报价但未分类的项目', async ({ page }) => {
  const items = [
    crypto(1, '其他加密资产', {
      cryptoTopics: [
        {
          source: 'CoinLore',
          sourceId: 'C1',
          date: '2026-12-14',
          labels: ['governance', 'decentralized-exchange'],
        },
        {
          source: 'ARC',
          sourceId: 'AMB:D1',
          date: '2026-10-22',
          labels: ['Governance', 'DEX', 'Lending'],
        },
      ],
      cryptoPlatforms: {
        source: 'SI',
        sourceId: 'DEMO1',
        date: '2026-11-11',
        labels: ['ethereum', 'solana', 'base', 'avalanche', 'chain-a', 'chain-b'],
      },
    }),
    crypto(2, '其他加密资产', { quote: undefined }),
    crypto(3, '游戏世界', {
      industry: '资料标签 · Gaming',
      cryptoLabel: { source: 'ARC', sourceId: 'AMB:DEMO', tag: 'Gaming' },
    }),
    crypto(4, '智能计算', {
      cryptoTopics: [{ source: 'SI', sourceId: 'D4', date: '2026-11-11', labels: ['si-compute'] }],
      industry: '资料标签 · ai',
      cryptoPlatforms: {
        source: 'ARC',
        sourceId: 'DEMO4',
        date: '2026-10-22',
        labels: ['ethereum'],
      },
      cryptoLabel: { source: 'CoinSpectrum', sourceId: 'demo', tag: 'ai' },
    }),
    crypto(5, '金融服务', { symbol: 'ＤＥＭＯ１', industry: '名称主题 · finance' }),
    crypto(6, '金融服务', { industry: '项目归类 · 钱包与账户' }),
  ]
  const board: WorldBatch = {
    market: 'CRYPTO',
    asOf: new Date().toISOString(),
    items,
    classified: 4,
    count: 6,
    priced: 5,
    partial: false,
    loading: false,
    reset: true,
    cursor: 1,
    canHistory: false,
    canRefresh: false,
    source: '模拟数据',
    notes: [],
  }
  await page.route('**/api/**', (route) => route.fulfill({ json: board }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const id = (key: string) => page.getByTestId(key)
  await page.goto('/#atlas-CRYPTO')
  await id('atlas-counts').click()
  await expect(id('review-unclassified').locator('b')).toHaveText('2')
  await expect(id('review-missing').locator('b')).toHaveText('1')
  await expect(id('review-cryptoLabels').locator('b')).toHaveText('2')
  await expect(id('review-cryptoTopics').locator('b')).toHaveText('2')
  await expect(id('review-cryptoPlatforms').locator('b')).toHaveText('2')
  await expect(id('review-cryptoProjects').locator('b')).toHaveText('1')
  await id('review-cryptoProjects').click()
  await expect(id('atlas-directory').locator('button')).toHaveCount(1)
  await expect(id('atlas-detail')).toContainText('项目归类 · 钱包与账户')
  await expect(id('atlas-detail')).toContainText('C6:USD')
  await id('atlas-counts').click()
  await id('review-unclassified').click()
  const list = id('atlas-directory').locator('button')
  await expect(list).toHaveCount(2)
  await expect(list.first()).toContainText('7.4')
  await id('atlas-counts').click()
  await id('review-cryptoLabels').click()
  await expect(list).toHaveCount(2)
  const label = id('crypto-label')
  await expect(label).toContainText('Amberdata ARC')
  await expect(label).toContainText('AMB:DEMO')
  await expect(label).toContainText('Apache 2.0')
  await list.last().click()
  await expect(label).toContainText('CoinSpectrum')
  await expect(label).toContainText('CC BY 4.0')
  await expect(label.locator('a').first()).toHaveAttribute('href', 'https://coin-spectrum.com/api/')
  await page.getByLabel('报价范围').selectOption('nameThemes')
  await expect(list).toHaveCount(1)
  await expect(label).toHaveCount(0)
  await expect(id('atlas-detail')).toContainText('名称主题')
  const platforms = page.getByLabel('平台标签', { exact: true })
  await platforms.selectOption('solana')
  await expect(list).toHaveCount(0)
  await id('atlas-counts').click()
  await id('review-cryptoPlatforms').click()
  await expect(platforms).toHaveValue('')
  await expect(list).toHaveCount(2)
  await platforms.selectOption('solana')
  await expect(list).toHaveCount(1)
  const panel = id('crypto-platforms')
  await expect(panel).toContainText('The SI Observatory')
  await expect(panel).not.toContainText('chain-b')
  await panel.getByRole('button').click()
  await expect(panel).toContainText('chain-b')
  await platforms.selectOption('ethereum')
  await list.last().click()
  await expect(panel).toContainText('Amberdata ARC')
  await expect(panel).not.toContainText('solana')
  const amount = page.getByLabel('24h 成交额（美元）')
  await amount.selectOption('positive')
  await expect(list).toHaveCount(1)
  await expect(id('atlas-detail')).toContainText('C4:USD')
  await amount.selectOption('zero')
  await expect(id('atlas-detail')).toContainText('成交额为 0 美元')
  await expect(id('same-code')).toContainText('C5')
  await id('same-code').getByRole('button').click()
  await expect(id('atlas-detail')).toContainText('C5:USD')
  await expect(id('same-code')).toContainText('当前为 C5')
  await expect(platforms).toHaveValue('')
  await expect(amount).toHaveValue('')
  await page.getByRole('button', { name: '重置', exact: true }).click()
  await page.getByLabel('报价范围').selectOption('cryptoChange')
  await expect(list).toHaveCount(1)
  await page.getByLabel('报价范围').selectOption('cryptoNoChange')
  await expect(list).toHaveCount(4)
  await expect(list.last()).toContainText('DEMO6')
})

test('同义特征每个项目只计一次，支持交叉筛选和查阅多个来源', async ({ page }) => {
  const items = [
    crypto(1, '其他加密资产', {
      cryptoTopics: [
        {
          source: 'CoinLore',
          sourceId: 'C1',
          date: '2026-12-14',
          labels: ['governance', 'decentralized-exchange'],
        },
        {
          source: 'ARC',
          sourceId: 'AMB:D1',
          date: '2026-10-22',
          labels: ['Governance', 'DEX', 'Lending'],
        },
      ],
      cryptoPlatforms: { source: 'SI', sourceId: 'D1', date: '2026-11-11', labels: ['ethereum'] },
    }),
    crypto(2, '金融服务', {
      cryptoTopics: [
        { source: 'CoinSpectrum', sourceId: 'D2', date: '2026-12-13', labels: ['dex'] },
      ],
      cryptoPlatforms: { source: 'SI', sourceId: 'D2', date: '2026-11-11', labels: ['solana'] },
    }),
    crypto(3, '游戏世界'),
  ]
  const board: WorldBatch = {
    market: 'CRYPTO',
    asOf: new Date().toISOString(),
    items,
    classified: 2,
    count: 3,
    priced: 3,
    loading: false,
    reset: true,
    cursor: 1,
    canHistory: false,
    canRefresh: false,
    source: '模拟数据',
    notes: [],
  }
  await page.route('**/api/**', (route) => route.fulfill({ json: board }))
  const id = (x: string) => page.getByTestId(x)
  await page.goto('/?renderer=cpu#atlas-CRYPTO')
  await id('atlas-counts').click()
  await id('review-cryptoTopics').click()
  const filter = page.getByLabel('项目特征', { exact: true }),
    list = id('atlas-directory').locator('button')
  await expect(list).toHaveCount(2)
  await expect(filter.locator('option', { hasText: '去中心化交易所' })).toHaveText(
    '去中心化交易所 · 2',
  )
  await filter.selectOption('去中心化交易所')
  await page.getByLabel('平台标签', { exact: true }).selectOption('ethereum')
  await expect(list).toHaveCount(1)
  const detail = id('crypto-topics')
  await expect(detail).toContainText('项目特征 · 3')
  await detail.locator('summary').click()
  await expect(detail).toContainText('AMB:D1')
  await expect(detail).toContainText('2026-12-14')
  await expect(detail).toContainText('decentralized-exchange')
  await expect(detail.locator('a').first()).toHaveAttribute(
    'href',
    'https://www.coinlore.com/cryptocurrency-data-api',
  )
  await expect(id('atlas-detail')).toContainText('其他加密资产')
  await page.getByRole('button', { name: '重置', exact: true }).click()
  await expect(filter).toHaveValue('')
  await page.getByLabel('搜索全市场目录').fill('借贷')
  await expect(list).toHaveCount(1)
  await page.getByLabel('搜索全市场目录').fill('governance')
  await expect(list).toHaveCount(1)
})

test('供应量与报价独立，数量保留原精度，移动端核对总量上限', async ({ page }) => {
  const asOf = '2026-11-12T09:22:00.000Z'
  const items = [
    crypto(1, '储备资产', {
      cryptoSupply: {
        asOf,
        circulating: '0.000000000000000000000001',
        total: '9007199254740993',
        max: '9007199254740994',
      },
    }),
    crypto(2, '其他加密资产', {
      quote: undefined,
      cryptoSupply: { asOf, circulating: '1000.2', total: '2000.4' },
    }),
    crypto(3, '其他加密资产', { cryptoSupply: { asOf, total: '2000', max: '2000' } }),
    crypto(4, '其他加密资产'),
    crypto(5, '其他加密资产', { cryptoSupply: { asOf, total: '2001', max: '2000' } }),
  ]
  const board: WorldBatch = {
    market: 'CRYPTO',
    asOf,
    items,
    classified: 1,
    count: 5,
    priced: 4,
    partial: false,
    loading: false,
    reset: true,
    cursor: 1,
    canHistory: false,
    canRefresh: false,
    source: '模拟数据',
    notes: [],
  }
  await page.route('**/api/**', (route) => route.fulfill({ json: board }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const id = (key: string) => page.getByTestId(key)
  await page.goto('/#atlas-CRYPTO')
  await id('atlas-counts').click()
  await id('supply-audit').locator('summary').click()
  await expect(id('review-supplyAll').locator('b')).toHaveText('3')
  await expect(id('review-supplyNone').locator('b')).toHaveText('2')
  await id('review-supplyBelow').click()
  const rows = id('atlas-directory').locator('button')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('9,007,199,254,740,993')
  await id('token-supply').locator('summary').click()
  await expect(id('token-supply')).toContainText('0.000000000000000000000001')
  await expect(id('token-supply')).toContainText('>99.99%')
  await expect(id('token-supply')).toContainText('<0.01%')
  await page.getByLabel('报价范围').selectOption('supplyNoMax')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('DEMO2')
  await id('token-supply').locator('summary').click()
  await expect(id('token-supply')).toContainText('50.00%')
  await expect(id('token-supply')).toContainText('未列上限不代表供应无限')
  await page.getByLabel('报价范围').selectOption('supplyNone')
  await expect(rows).toHaveCount(2)
  await expect(id('token-supply')).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('报价范围').selectOption('supplyEqual')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('DEMO3')
  await expect(id('atlas-directory').getByText('供应上限', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
