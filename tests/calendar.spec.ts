import { test, expect } from '@playwright/test'
import type { WorldBatch, WorldItem } from '../packages/shared/src'

const now = '2026-12-14T02:00:00.000Z'
function listing(i: number): WorldItem {
  const symbol = '60000' + i + '.SH'
  const id = 'SSE:stock:' + symbol + ':CNY'
  return {
    id,
    symbol,
    market: 'CN',
    exchange: 'SSE',
    currency: 'CNY',
    kind: 'stock',
    sector: '工业',
    name: '模拟公司 ' + i,
    category: '股票',
    ref: symbol,
    referenceShares: { source: 'AlphaDojo', date: '2026-12-11', count: 70000000 },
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
  market: 'CN',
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
const payload = (id: string) => ({
  id,
  referenceDate: '2026-12-11',
  checkedAt: now,
  source: {
    provider: 'AlphaDojo · 分红日历',
    href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
  },
  reminders: [
    {
      exDate: '2026-10-20',
      perUnit: id === list[0].id ? '0.1234' : '0.25',
      currency: 'CNY',
      recordDate: '2026-10-19',
    },
    { exDate: '2026-05-11', payDate: '2026-05-12' },
    { exDate: '2025-10-20' },
    { exDate: '2025-05-13' },
  ],
})

test('日历开启前不下载，只有主动点选才跟随，关闭后不再自动查阅，本机文件不展示入口', async ({
  page,
}) => {
  const id = (s: string) => page.getByTestId(s)
  const calls: string[] = []
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url())
    if (u.pathname.endsWith('/board')) return route.fulfill({ json: board })
    if (u.pathname.endsWith('/calendar')) {
      const code = u.searchParams.get('ids')!
      expect(u.searchParams.get('mode')).toBe('public')
      calls.push(code)
      return route.fulfill({ json: payload(calls.length === 1 ? 'wrong-id' : code) })
    }
    return route.fulfill({ status: 503, json: { error: '本机模拟' } })
  })
  await page.goto('/#atlas-CN')
  await id('view-directory').click()
  await expect(id('calendar-open')).toBeVisible()
  expect(calls).toEqual([])
  await id('calendar-open').click()
  const panel = id('calendar-panel')
  await expect(panel).toContainText('分红日历与证券')
  await expect(panel).not.toContainText('0.25')
  await id('calendar-retry').click()
  await expect(panel).toContainText('0.1234 元 / 股')
  await expect(panel).toContainText('派发日未列')
  await panel.locator('summary').click()
  await expect(panel.getByText('2025-05-13', { exact: true })).toBeVisible()
  await expect(panel).not.toContainText('核对到账')
  const search = page.getByLabel('搜索全市场目录')
  await search.fill('600002')
  await expect(id('calendar-open')).toBeVisible()
  expect(calls).toEqual([list[0].id, list[0].id])
  await id('atlas-directory').locator('button').first().click()
  await expect(panel).toContainText('0.25 元 / 股')
  await expect(panel).not.toContainText('0.1234')
  await page.setViewportSize({ width: 390, height: 844 })
  await panel.scrollIntoViewIfNeeded()
  expect(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await panel.getByTitle('关闭分红日历和自动查阅').click()
  await page.setViewportSize({ width: 1280, height: 800 })
  await search.fill('600001')
  await id('atlas-directory').locator('button').first().click()
  await expect(id('calendar-open')).toBeVisible()
  await page.goto('/#atlas-file-CN')
  await page.reload()
  await id('view-directory').click()
  await expect(id('atlas-detail')).toContainText('600001')
  await expect(id('calendar-open')).toHaveCount(0)
  await expect(id('atlas-shares')).toHaveCount(0)
  expect(calls).toEqual([list[0].id, list[0].id, list[1].id])
})
