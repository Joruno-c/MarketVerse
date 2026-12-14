import { test, expect } from '@playwright/test'
import type { WorldBatch, WorldItem } from '../packages/shared/src'

const now = '2026-12-14T02:00:00.000Z'
function listing(i: number): WorldItem {
  const symbol = i === 1 ? 'XAAA' : 'XYBB'
  const id = 'NASDAQ:stock:' + symbol + ':USD'
  return {
    id,
    symbol,
    market: 'US',
    exchange: 'NASDAQ',
    currency: 'USD',
    kind: 'stock',
    sector: '工业',
    name: '模拟公司 ' + i,
    category: '股票',
    ref: symbol,
    quote: {
      id,
      source: '模拟数据 · 页面测试',
      mode: 'delayed',
      price: 15 + i,
      timestamp: '2026-12-11T07:00:00Z',
    },
  }
}
const list = [listing(1), listing(2)]
const board: WorldBatch = {
  market: 'US',
  source: '模拟目录 · 仅供测试',
  asOf: now,
  items: list,
  count: 2,
  classified: 2,
  priced: 2,
  canHistory: false,
  canRefresh: false,
  cursor: 1,
  reset: true,
  loading: false,
  partial: true,
  notes: [],
}
const report = {
  periodMonth: '2026-06',
  filed: '2026-07-30',
  form: '10-Q' as const,
  cik: '9876543',
  accession: '0009876543-26-000045',
  issued: 13124567,
  outstanding: 12124567,
  issuer: 'Example Sample Inc.',
  quarter: '2026q3',
}
test('公开美股按需查阅原始报表，查阅不修改报价，关闭后及本地文件中不查阅', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  const calls: string[] = []
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url())
    if (u.pathname.endsWith('/board')) return route.fulfill({ json: board })
    if (u.pathname.endsWith('/filings')) {
      expect(u.searchParams.has('ids')).toBe(false)
      expect(u.searchParams.get('mode')).toBe('public')
      calls.push(u.searchParams.get('since')!)
      return route.fulfill({
        json: {
          cursor: calls.length === 1 ? 5 : board.cursor,
          rows: [
            { ...report, issuer: 'Example First', id: list[0].id },
            {
              ...report,
              issued: report.outstanding,
              issuer: 'Example Second',
              cik: '9988888',
              accession: '0009988888-26-000045',
              id: list[1].id,
            },
          ],
        },
      })
    }
    return route.fulfill({ status: 503, json: { error: '本机模拟' } })
  })
  await page.goto('/#atlas-US')
  await id('view-directory').click()
  await expect(id('filing-open')).toBeVisible()
  expect(calls).toEqual([])
  const before = await id('atlas-detail').locator('.at-price').innerText()
  await id('filing-open').click()
  const panel = id('filing-panel')
  await expect(panel).toContainText('财报和目录版本不一致')
  await expect(panel).not.toContainText('13,124,567')
  await id('filing-retry').click()
  await expect(panel).toContainText('13,124,567 股')
  await expect(panel).toContainText('12,124,567 股')
  await expect(panel).toContainText('2026-06')
  await expect(panel).toContainText('2026-07-30')
  await expect(panel.getByText('核对 SEC 申报原文')).toHaveAttribute(
    'href',
    'https://www.sec.gov/Archives/edgar/data/9876543/000987654326000045/0009876543-26-000045-index.htm',
  )
  expect(await id('atlas-detail').locator('.at-price').innerText()).toEqual(before)
  const search = page.getByLabel('搜索全市场目录')
  await search.fill('XYBB')
  await expect(panel).toContainText('Example Second')
  expect(calls).toEqual(['1', '1'])
  await id('atlas-directory').locator('button').first().click()
  await expect(panel).toContainText('Example Second')
  await expect(panel).not.toContainText('Example First')
  await page.setViewportSize({ width: 390, height: 844 })
  await panel.scrollIntoViewIfNeeded()
  expect(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 1280, height: 800 })
  await id('atlas-counts').click()
  await expect(id('review-reported').locator('b')).toHaveText('2')
  await id('review-issuedDifference').click()
  await expect(id('atlas-directory').locator('button')).toHaveCount(1)
  await expect(id('atlas-directory')).toContainText('已发行（股）')
  await expect(id('atlas-directory')).toContainText('13,124,567')
  await expect(id('atlas-directory')).toContainText('12,124,567')
  await expect(panel).toContainText('Example First')
  await panel.getByTitle('关闭财报股本').click()
  await expect(id('atlas-directory').locator('button')).toHaveCount(2)
  await page.setViewportSize({ width: 1280, height: 800 })
  await search.fill('XAAA')
  await id('atlas-directory').locator('button').first().click()
  await expect(id('filing-open')).toBeVisible()
  await page.goto('/#atlas-file-US')
  await page.reload()
  await id('view-directory').click()
  await expect(id('atlas-detail')).toContainText('XAAA')
  await expect(id('filing-open')).toHaveCount(0)
  expect(calls).toEqual(['1', '1'])
})

test('在覆盖页开启整批资料，切换市场会清掉已完成和仍在读取的财报', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  const batch = {
    ...board,
    items: list.map((q, i) => ({
      ...q,
      referenceShares: {
        source: 'AlphaDojo' as const,
        date: '2026-12-11',
        count: 23000000,
        previous: [
          { count: 23000000 - i, date: '2026-12-10' },
          { count: 23000000, date: '2026-12-09' },
        ],
      },
    })),
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let calls = 0
  let release!: () => void
  const delayed = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/**', async (route) => {
    const u = new URL(route.request().url())
    if (u.pathname.endsWith('/board')) {
      if (u.pathname.includes('/HK/'))
        return route.fulfill({ json: { ...board, market: 'HK', count: 0, items: [] } })
      return route.fulfill({ json: batch })
    }
    if (u.pathname.endsWith('/filings')) {
      calls++
      if (calls === 1) await delayed
      return route.fulfill({ json: { cursor: 1, rows: [{ ...report, id: list[0].id }] } })
    }
    return route.fulfill({ status: 503, json: { error: '测试' } })
  })
  await page.goto('/#atlas-US')
  await id('atlas-counts').click()
  await expect(id('review-changed').locator('b')).toHaveText('1')
  await id('review-changed').click()
  await expect(id('atlas-directory')).toContainText('22,999,999')
  await expect(id('share-observations')).toBeVisible()
  await id('atlas-counts').click()
  await id('load-filings').click()
  await expect.poll(() => calls).toBe(1)
  await page.locator('dialog').getByTitle('关闭').click()
  await id('atlas-HK').click()
  await id('atlas-US').click()
  release()
  await id('atlas-counts').click()
  await expect(id('load-filings')).toBeEnabled()
  await id('load-filings').click()
  await id('review-reported').click()
  await expect(id('filing-panel')).toContainText('12,124,567')
  await id('atlas-HK').click()
  await id('atlas-US').click()
  await id('view-directory').click()
  await expect(id('filing-open')).toBeVisible()
  expect(calls).toBe(2)
})

test('自动查阅财报只在公开美股生效，关闭后不再自动读取', async ({ page }) => {
  const id = (k: string) => page.getByTestId(k)
  const calls: string[] = []
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url())
    if (u.pathname.endsWith('/board')) return route.fulfill({ json: board })
    calls.push(u.pathname)
    return route.fulfill({ json: { cursor: board.cursor, rows: [{ ...report, id: list[0].id }] } })
  })
  await page.goto('/#atlas-US')
  await id('atlas-counts').click()
  await expect(id('autoFilings')).not.toBeChecked()
  expect(calls).toHaveLength(0)
  await id('autoFilings').check()
  await id('review-reported').click()
  await expect(id('filing-panel')).toContainText('13,124,567')
  await page.reload()
  await id('view-directory').click()
  await expect(id('filing-panel')).toContainText('13,124,567')
  expect(calls).toEqual(['/api/world/US/filings', '/api/world/US/filings'])
  await id('filing-panel').getByTitle('关闭财报股本').click()
  await id('atlas-counts').click()
  await expect(id('autoFilings')).not.toBeChecked()
  await page.reload()
  await id('view-directory').click()
  await expect(id('filing-open')).toBeVisible()
  expect(calls).toHaveLength(2)
})
