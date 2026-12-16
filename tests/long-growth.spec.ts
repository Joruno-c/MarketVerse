import { expect, test } from '@playwright/test'
import type { WorldBatch, WorldItem } from '../packages/shared/src'

test('离线实验室让同一基准的不同长期涨幅可见，重置后恢复短期', async ({ page }) => {
  const id = (key: string) => page.getByTestId(key)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=webgl#growth')
  const city = id('city')
  await expect(city).toHaveAttribute('data-ready', 'true')
  const tower = id('label-NVDA')
  const original = await tower.getAttribute('data-height')
  const base = Number(original) / 1.16 ** 2
  await id('lab-long-scale').check()
  for (const [price, percentage] of [
    [135, '111.9'],
    [200, '126.7'],
    [500, '153.3'],
  ] as const) {
    await id('lab-multiple-' + price).click()
    await expect(id('lab-long-height')).toHaveText('楼高 ' + percentage + '%')
    await expect(id('lab-return')).toHaveText('+' + (price - 100) + '.00%')
    expect(((Number(await tower.getAttribute('data-height')) / base) * 100).toFixed(1)).toBe(
      percentage,
    )
  }
  await id('lab-reset').click()
  await expect(id('lab-long-scale')).not.toBeChecked()
  await expect(tower).toHaveAttribute('data-height', original!)
})

test('精选市场切换长期与市值尺度不改变基准、累计涨幅和地块', async ({ page }) => {
  const id = (key: string) => page.getByTestId(key)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu')
  const tower = id('label-NVDA')
  await expect(tower).toBeVisible()
  const grid = await tower.getAttribute('data-grid')
  const short = Number(await tower.getAttribute('data-height'))
  await id('long-scale').click()
  await expect(id('market-since')).toContainText('NVDA · 自 2026-12-10 起')
  await expect(id('growth-return')).toHaveText('+3.25%')
  await expect(id('growth-details')).toContainText('长期成长')
  const height = await tower.getAttribute('data-height')
  expect(Number(height)).toBeLessThan(short)
  await id('growth-details').click()
  await expect(id('gain')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await id('height').click()
  await expect(page.getByRole('group', { name: '市场楼高尺度' })).toHaveText('按市值查看体量')
  await id('height').click()
  await expect(tower).toHaveAttribute('data-height', height!)
  await page.reload()
  await expect(id('long-scale')).toHaveAttribute('aria-pressed', 'true')
  await expect(tower).toHaveAttribute('data-height', height!)
  await id('short-scale').click()
  await expect(tower).toHaveAttribute('data-height', String(short))
  await expect(tower).toHaveAttribute('data-grid', grid!)
  await expect(id('growth-return')).toHaveText('+3.25%')
})

test('版图自愿保存独立基准，跨刷新区分 1.35、2、5 倍并在拆股前保留可信楼高', async ({ page }) => {
  const id = (key: string) => page.getByTestId(key)
  const item: WorldItem = {
    id: 'NASDAQ:stock:TESTX:USD',
    market: 'US',
    kind: 'stock',
    symbol: 'TESTX',
    name: '长期观察样本',
    sector: '信息技术',
    industry: '半导体',
    category: '股票',
    exchange: 'NASDAQ',
    board: '纳斯达克',
    ref: 'TESTX',
    currency: 'USD',
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    if (new URL(route.request().url()).pathname !== '/api/world/US/board')
      return route.fulfill({ status: 503, json: { error: '离线测试' } })
    const board: WorldBatch = {
      items: [item],
      market: 'US',
      partial: false,
      source: '测试目录',
      asOf: item.quote!.timestamp,
      notes: [],
      count: 1,
      cursor: 1,
      reset: true,
      loading: false,
      priced: 1,
      classified: 1,
      canHistory: false,
      canRefresh: false,
    }
    return route.fulfill({ json: board })
  })
  const panel = id('atlas-growth')
  const toggle = id('atlas-growth-toggle')
  const tower = id('label-TESTX')
  const anchors = () =>
    page.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith('marketverse.atlas.1.'))
        .map((k) => localStorage.getItem(k)),
    )
  async function visit(price: number, time: string) {
    item.quote = {
      id: item.id,
      timestamp: time,
      source: '测试目录行情',
      price,
      mode: 'delayed',
      volume: 123456,
    }
    await page.clock.setFixedTime(new Date(time))
    if (page.url().endsWith('#atlas-US')) await page.reload()
    else await page.goto('/#atlas-US')
    await id('view-directory').click()
    await id('atlas-directory').getByRole('button').filter({ hasText: 'TESTX' }).click()
    await expect(panel).toBeVisible()
    await id('atlas-enter').click()
    await expect(tower).toBeAttached()
    await expect(panel).toBeInViewport()
  }
  await visit(100, '2026-12-11T16:00:00.000Z')
  await expect(id('atlas-scale')).toHaveText('本次会话 · 价格成长')
  expect(await anchors()).toEqual([])
  await toggle.click()
  await expect(panel).toContainText('长期观察 · 自 2026-12-11 起')
  await expect(id('atlas-scale')).toContainText('TESTX 自 2026-12-11 起')
  expect(await anchors()).toHaveLength(1)
  const base = Number(await tower.getAttribute('data-height'))
  const heights: number[] = []
  for (const [minute, price] of [135, 200, 500].entries()) {
    await visit(price, '2026-12-11T16:0' + (minute + 1) + ':00.000Z')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(panel).toContainText('+' + (price - 100) + '.00%')
    heights.push(Number(await tower.getAttribute('data-height')) / base)
  }
  expect(heights.map((n) => n.toFixed(3))).toEqual(['1.119', '1.267', '1.533'])
  const saved = await anchors()
  await visit(250, '2026-12-14T16:00:00.000Z')
  await expect(panel).toContainText('待核对拆股口径')
  await expect(panel).toContainText('上次可信变化 +400.00%')
  expect(await anchors()).toEqual(saved)
  await panel.getByRole('spinbutton').fill('2')
  await panel.getByRole('button', { name: '确认已核对' }).click()
  await expect(panel).toContainText('相对基准 +400.00%')
  await expect(panel).toContainText('楼高 153.3%')
  await visit(250, '2026-12-14T16:01:00.000Z')
  await expect(panel).toContainText('相对基准 +400.00%')
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.startsWith('marketverse.growth.1.')),
    ),
  ).toEqual([])
  await toggle.click()
  await expect(panel).toContainText('本次会话的价格成长')
  await expect(panel).toContainText('相对基准 0.00%')
  await toggle.click()
  await expect(panel).toContainText('相对基准 +400.00%')
})
