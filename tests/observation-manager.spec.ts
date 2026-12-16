import { expect, test, type Page } from '@playwright/test'
import type { WorldBatch, WorldItem } from '../packages/shared/src'

const timestamp = '2026-12-11T16:10:00.000Z'
const prefix = 'marketverse.atlas.1.'
function listing(symbol: string, price?: number): WorldItem {
  const id = 'NASDAQ:stock:' + symbol + ':USD'
  return {
    id,
    symbol,
    market: 'US',
    kind: 'stock',
    name: symbol + ' 观察样本',
    sector: '信息技术',
    industry: '半导体',
    category: '股票',
    exchange: 'NASDAQ',
    board: '纳斯达克',
    ref: symbol,
    currency: 'USD',
    quote: price
      ? { id, price, timestamp, source: '测试目录行情', mode: 'delayed', volume: 12500 }
      : undefined,
  }
}

async function market(page: Page, price: () => number, extras: WorldItem[] = []) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(timestamp))
  await page.route('**/api/**', (route) => {
    if (new URL(route.request().url()).pathname !== '/api/world/US/board')
      return route.fulfill({ status: 503, json: { error: '离线测试' } })
    const items = [
      listing('TESTX', price()),
      listing('TESTY', price()),
      listing('EMPTY'),
      ...extras,
    ]
    const batch: WorldBatch = {
      items,
      market: 'US',
      partial: false,
      source: '测试目录',
      asOf: timestamp,
      notes: [],
      count: items.length,
      cursor: items.length,
      reset: true,
      loading: false,
      priced: 2 + extras.length,
      classified: items.length,
      canHistory: false,
      canRefresh: false,
    }
    return route.fulfill({ json: batch })
  })
  await page.goto('/?renderer=cpu#atlas-US')
  await select(page, 'TESTX')
}
async function select(page: Page, symbol: string) {
  await page.getByTestId('view-directory').click()
  await page.getByTestId('atlas-directory').getByRole('button').filter({ hasText: symbol }).click()
  await expect(page.getByTestId('atlas-growth')).toBeVisible()
}
function saved(page: Page) {
  return page.evaluate(
    (p) =>
      Object.fromEntries(
        Object.keys(localStorage)
          .filter((k) => k.startsWith(p))
          .map((k) => [k, localStorage.getItem(k)]),
      ),
    prefix,
  )
}
async function manage(page: Page) {
  await page.getByTestId('atlas-manage').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('版图 · 本机观察')
  await expect.poll(() => dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  return dialog
}

test('版图暂停同步到已打开的页面，移除后不会因刷新或缓存恢复旧基准', async ({ page, context }) => {
  let price = 100
  await market(page, () => price)
  const toggle = page.getByTestId('atlas-growth-toggle')
  await toggle.click()
  price = 200
  await page.reload()
  await select(page, 'TESTX')
  await expect(page.getByTestId('atlas-growth')).toContainText('+100.00%')
  const initial = await saved(page)
  expect(Object.keys(initial)).toHaveLength(2)
  const other = await context.newPage()
  await market(other, () => price)
  const another = other.getByTestId('atlas-growth-toggle')
  await expect(another).toHaveAttribute('aria-pressed', 'true')
  await page.bringToFront()
  const dialog = await manage(page)
  await expect(dialog).toContainText('已保存 2 条')
  await expect(dialog).toContainText('基准 · 2026-12-11')
  await expect(dialog).toContainText('最近可信 · 2026-12-11')
  await expect(dialog.getByRole('button', { name: /^移除/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: '切回本次会话' }).click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(another).toHaveAttribute('aria-pressed', 'false')
  const query = dialog.getByRole('searchbox')
  await query.fill('testx')
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  const remove = dialog.getByRole('button', { name: /^移除 .*TESTX/ })
  await remove.click()
  await expect(dialog).toContainText('无法撤销')
  await expect(dialog.getByRole('button', { name: '取消' })).toBeFocused()
  await dialog.getByRole('button', { name: '取消' }).click()
  expect(await saved(page)).toEqual(initial)
  await remove.click()
  await dialog.getByRole('button', { name: '确认移除' }).click()
  await expect(dialog).toContainText('已保存 1 条')
  await page.keyboard.press('Escape')
  const untouched = Object.fromEntries(
    Object.entries(initial).filter(([key]) => key.includes('TESTY')),
  )
  expect(await saved(page)).toEqual(untouched)
  price = 250
  await other.reload()
  await select(other, 'TESTX')
  await expect(another).toHaveAttribute('aria-pressed', 'false')
  expect(await saved(page)).toEqual(untouched)
  await toggle.click()
  await expect(page.getByTestId('atlas-growth')).toContainText('相对基准 0.00%')
  await expect(page.getByTestId('atlas-growth')).not.toContainText('其他页面')
  await select(page, 'TESTY')
  await expect(page.getByTestId('atlas-growth')).toContainText('+100.00%')
  await expect(another).toHaveAttribute('aria-pressed', 'false')
})

test('缺价资产可打开管理，小屏大厅离线核对，损坏与其他页面改写的记录均保留', async ({
  page,
  context,
}) => {
  await market(page, () => 100)
  await page.getByTestId('atlas-growth-toggle').click()
  await select(page, 'EMPTY')
  await expect(page.getByTestId('atlas-growth')).toContainText('不参与价格成长')
  await expect(await manage(page)).toContainText('已保存 2 条')
  await page.keyboard.press('Escape')
  await page.evaluate((p) => {
    localStorage.setItem(p + 'broken', '{不可展示的原文')
    localStorage.setItem('marketverse.growth.1.test', '精选市场记录')
  }, prefix)
  const lobby = await context.newPage()
  const requests: string[] = []
  await lobby.route('**/api/**', (route) => {
    requests.push(route.request().url())
    return route.abort()
  })
  await lobby.setViewportSize({ width: 390, height: 844 })
  await lobby.goto('/?renderer=cpu#atlas')
  await expect(lobby.getByTestId('atlas-manage')).toBeVisible()
  await lobby.getByTestId('atlas-manage').scrollIntoViewIfNeeded()
  await expect(lobby.getByTestId('atlas-manage')).toBeInViewport()
  const dialog = await manage(lobby)
  await expect(dialog).toContainText('另有 1 条记录未通过校验')
  await expect(dialog).not.toContainText('不可展示的原文')
  await dialog.getByRole('button', { name: '切回本次会话' }).click()
  await expect(page.getByTestId('atlas-growth-toggle')).toHaveAttribute('aria-pressed', 'false')
  await lobby.setViewportSize({ width: 320, height: 640 })
  await expect.poll(() => dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await dialog.getByRole('button', { name: /^移除 .*TESTX/ }).click()
  await expect(dialog).toContainText('测试目录行情')
  await expect.poll(() => dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.evaluate((p) => {
    const key = Object.keys(localStorage).find((k) => k.startsWith(p) && k.includes('TESTX'))!
    localStorage.setItem(key, localStorage.getItem(key) + ' ')
  }, prefix)
  await expect(dialog.getByRole('button', { name: '确认移除' })).toBeDisabled()
  await dialog.getByRole('button', { name: '刷新列表' }).click()
  await dialog.getByRole('button', { name: /^移除 .*TESTY/ }).click()
  await dialog.getByRole('button', { name: '确认移除' }).click()
  await expect(dialog).toContainText('已保存 1 条')
  const remaining = await saved(lobby)
  expect(remaining[prefix + 'broken']).toBe('{不可展示的原文')
  expect(Object.keys(remaining).some((key) => key.includes('TESTX'))).toBe(true)
  expect(await lobby.evaluate(() => localStorage.getItem('marketverse.growth.1.test'))).toBe(
    '精选市场记录',
  )
  expect(requests).toEqual([])
})

test('保存偏好失败时不启动观察，拒绝读取时说明原因，恢复后按来源检索和分页', async ({ page }) => {
  const extra = Array.from({ length: 5 }, (_, i) => listing('LONG' + i, 20 + i))
  extra[1].quote!.source = '另一目录'
  extra[1].quote!.price = 1.0004
  await market(page, () => 100, extra)
  const toggle = page.getByTestId('atlas-growth-toggle')
  await page.evaluate(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'marketverse.atlas.longTerm') {
        Storage.prototype.setItem = set
        throw new DOMException('拒绝写入', 'QuotaExceededError')
      }
      set.call(this, key, value)
    }
  })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('atlas-growth')).toContainText('观察模式未能保存')
  expect(await saved(page)).toEqual({})
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const before = await saved(page)
  expect(Object.keys(before)).toHaveLength(7)
  await page.evaluate(() => {
    const key = Storage.prototype.key
    Storage.prototype.key = function () {
      Storage.prototype.key = key
      throw new DOMException('拒绝读取', 'SecurityError')
    }
  })
  const dialog = await manage(page)
  await expect(dialog.getByRole('alert')).toContainText('无法读取本机观察')
  await dialog.getByRole('button', { name: '重新读取' }).click()
  await expect(dialog.getByRole('listitem')).toHaveCount(5)
  await dialog.getByRole('button', { name: '下一页' }).click()
  await expect(dialog.getByRole('listitem')).toHaveCount(2)
  await dialog.getByRole('searchbox').fill('另一目录')
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await expect(dialog).toContainText('LONG1')
  await expect(dialog).toContainText('1.0004')
  await page.evaluate(() => {
    const remove = Storage.prototype.removeItem
    Storage.prototype.removeItem = function (key) {
      if (key === 'marketverse.atlas.longTerm') {
        Storage.prototype.removeItem = remove
        throw new DOMException('拒绝暂停', 'SecurityError')
      }
      remove.call(this, key)
    }
  })
  const pause = dialog.getByRole('button', { name: '切回本次会话' })
  await pause.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(dialog).toContainText('刷新后仍可能继续记录')
  await expect(dialog.getByRole('button', { name: /^移除/ })).toHaveCount(0)
  await pause.click()
  await expect(dialog.getByRole('button', { name: /^移除/ })).toHaveCount(1)
  await expect(dialog).not.toContainText('刷新后仍可能继续记录')
  expect(await saved(page)).toEqual(before)
})
