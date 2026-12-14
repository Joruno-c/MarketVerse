import { test, expect, type Page } from '@playwright/test'
import type { WorldBatch, WorldItem, DividendReminder } from '../packages/shared/src'

const now = '2026-12-14T02:00:00.000Z'
const referenceDate = '2026-12-11'
const item = (symbol: string, fields: Partial<WorldItem> = {}): WorldItem => {
  const cn = symbol.includes('.SH')
  const exchange = cn ? 'SSE' : 'NASDAQ',
    currency = cn ? 'CNY' : 'USD'
  const id = exchange + ':stock:' + symbol + ':' + currency
  return {
    id,
    symbol,
    market: cn ? 'CN' : 'US',
    exchange,
    currency,
    kind: 'stock',
    sector: '工业',
    name: '模拟 ' + symbol,
    category: '股票',
    ref: symbol,
    referenceShares: { source: 'AlphaDojo', date: referenceDate, count: 10000000 },
    quote: {
      id,
      source: '模拟数据 · 页面测试',
      mode: 'delayed',
      price: 19.5,
      timestamp: '2026-12-11T08:00:00Z',
    },
    ...fields,
  }
}
const us = [
  item('XAAA'),
  item('XBBB'),
  item('XCCC', { nasdaqStatus: { code: 'H', asOf: '2026-12-11' } }),
  item('XDDD', { usNonCommon: 'trust', category: '信托份额', referenceShares: undefined }),
]
const cn = [item('600001.SH'), item('600002.SH')]
const data = (q: WorldItem, reminders: DividendReminder[]) => ({
  id: q.id,
  referenceDate,
  checkedAt: now,
  source: {
    provider: 'AlphaDojo · 分红日历',
    href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
  },
  reminders,
})
const usRows = [
  data(us[0], [
    { exDate: '2026-12-11', payDate: '2026-12-29' },
    { exDate: '2026-12-10', payDate: '2026-12-11' },
    { exDate: '2026-12-09', payDate: '2026-12-11' },
    { exDate: '2026-12-08', payDate: '2026-12-19' },
  ]),
  data(us[1], [{ exDate: '2026-11-03', payDate: '2026-12-14' }]),
]
const cnRows = [
  data(cn[0], [
    {
      exDate: '2026-12-04',
      perUnit: '1.234567890123456789',
      sharesPerTen: { bonus: '8', transfer: '12' },
      currency: 'CNY',
      recordDate: '2026-12-03',
    },
  ]),
]
async function setup(
  page: Page,
  respond: (market: string, attempt: number) => unknown | Promise<unknown>,
) {
  const calls: string[] = []
  const reads: string[] = []
  const id = (k: string) => page.getByTestId(k)
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.fallback() : route.abort(),
  )
  await page.route('**/api/**', async (route) => {
    const u = new URL(route.request().url())
    reads.push(route.request().method() + ' ' + u.pathname + u.search)
    const market = u.pathname.includes('/US/') ? 'US' : 'CN'
    if (u.pathname.endsWith('/board')) {
      const items = market === 'US' ? us : cn
      const board: WorldBatch = {
        market,
        source: '模拟数据 · 页面测试',
        asOf: now,
        items,
        count: items.length,
        priced: items.length,
        classified: items.length,
        canHistory: false,
        canRefresh: false,
        cursor: 44,
        reset: true,
        partial: true,
        loading: false,
        notes: [],
      }
      return route.fulfill({ json: board })
    }
    if (u.pathname.endsWith('/events')) {
      expect([...u.searchParams.keys()].sort()).toEqual(['mode', 'since'])
      expect(u.searchParams.get('mode')).toBe('public')
      expect(u.searchParams.get('since')).toBe('44')
      calls.push(market)
      const json = await respond(market, calls.length)
      return route.fulfill({ json })
    }
    if (u.pathname.endsWith('/calendar')) {
      calls.push('single')
      return route.fulfill({ json: usRows[0] })
    }
    return route.fulfill({ status: 503, json: { error: '仅供测试' } })
  })
  await page.goto('/#atlas-US')
  await id('view-directory').click()
  await expect(id('atlas-detail')).toContainText('XAAA')
  return {
    id,
    calls,
    reads,
    scope: page.getByLabel('报价范围'),
    list: id('atlas-directory').locator('button'),
    audit: id('atlas-counts'),
    close: page.locator('dialog').getByTitle('关闭'),
  }
}

test('预计除息按交易地日期升序，只列计划的股票不会计入已除息或未来派发', async ({ page }) => {
  // At this UTC instant it is still December 13 in New York.
  const plan = (exDate: string, payDate: string, amount: string): DividendReminder => ({
    exDate,
    payDate,
    reported: { amount, currency: 'USD' },
  })
  const rows = [
    {
      ...data(us[0], [{ exDate: '2026-12-11', payDate: '2026-12-29' }]),
      scheduled: [
        plan('2026-12-21', '2026-12-24', '0.3150'),
        plan('2027-01-12', '2027-01-19', '0.6000'),
      ],
    },
    { ...data(us[1], []), scheduled: [plan('2026-12-14', '2026-12-16', '1.23000011')] },
  ]
  const { id, audit, scope, list, calls, reads } = await setup(page, () => ({ cursor: 44, rows }))
  await audit.click()
  await id('load-events').click()
  await expect(id('review-upcomingEx')).toContainText('明天至 2027-01-12')
  await expect(id('review-upcomingEx').locator('b')).toHaveText('2')
  await expect(id('atlas-audit')).toContainText('已除息 1 条')
  for (const key of ['events', 'upcomingPay', 'recentEx'])
    await expect(id('review-' + key).locator('b')).toHaveText('1')
  await expect(id('review-reportedCash')).toHaveCount(0)
  await id('review-upcomingEx').click()
  await expect(scope).toHaveValue('upcomingEx')
  await expect(list).toHaveCount(2)
  await expect(list.first()).toContainText('XBBB')
  await expect(list.first()).toContainText('2026-12-14')
  await expect(list.first()).toContainText('1.23000011 USD')
  await expect(list.last()).toContainText('XAAA')
  await expect(list.last()).toContainText('2026-12-21')
  await expect(id('atlas-directory')).toContainText('预计除息日')
  // Batch review must not auto-query individual symbols. Clicking a row explicitly
  // opens the independent company card, whose request is debounced by 360 ms.
  const batchReads = [
    'GET /api/world/US/board?mode=public&since=0',
    'GET /api/world/US/events?mode=public&since=44',
  ]
  const companyRead = (i: number) => 'GET /api/corporate/US/' + encodeURIComponent(us[i].id)
  expect(reads).toEqual(batchReads)
  await list.last().click()
  await expect.poll(() => reads).toEqual([...batchReads, companyRead(0)])
  const match = id('event-match'),
    future = id('scheduled-dates')
  await expect(future.locator('li')).toHaveCount(2)
  await expect(future.locator('[aria-current=true]')).toContainText('预计除息 2026-12-21')
  await expect(future.locator('li').last()).toContainText('2027-01-12')
  await expect(future).not.toContainText('2026-12-11')
  await expect(match).toContainText('已除息')
  await expect(match).toContainText('不代表到账或持仓资格')
  await expect(match).not.toContainText('核对到账')
  await future.scrollIntoViewIfNeeded()
  if (process.env.MARKETVERSE_CAPTURE_SCHEDULE === '1')
    await page.screenshot({ path: '.cache/ux7-market-desktop.png', animations: 'disabled' })
  await scope.selectOption('upcomingPay')
  await expect(list).toHaveCount(1)
  await expect(list.first()).toContainText('XAAA')
  await expect(list.first()).toContainText('2026-12-29')
  await expect(match.locator('[aria-current=true]')).toContainText('2026-12-11')
  await expect(future.locator('[aria-current=true]')).toHaveCount(0)
  await scope.selectOption('events')
  await expect(list).toHaveCount(1)
  await scope.selectOption('upcomingEx')
  await page.setViewportSize({ width: 390, height: 844 })
  await list.first().click()
  await future.scrollIntoViewIfNeeded()
  await expect(future).toContainText('1.23000011 USD')
  await expect(match).toContainText('近两年未匹配到可核实的除息记录')
  await expect(match).not.toContainText('已除息')
  expect(await future.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  if (process.env.MARKETVERSE_CAPTURE_SCHEDULE === '1')
    await page.screenshot({ path: '.cache/ux7-market-mobile.png', animations: 'disabled' })
  expect(calls).toEqual(['US'])
  await expect.poll(() => reads).toEqual([...batchReads, companyRead(0), companyRead(1)])
})

test('整批记录按当地日期排序，跨版本和重复身份不能展示，切换筛选不再逐股取数', async ({ page }) => {
  const { id, calls, scope, list, audit, close } = await setup(page, (_, n) => ({
    cursor: n === 2 ? 45 : 44,
    rows: n === 3 ? [usRows[0], usRows[0]] : usRows,
  }))
  expect(calls).toEqual([])
  const price = await id('atlas-detail').locator('.at-price').innerText()
  await id('calendar-open').click()
  await expect(id('calendar-panel')).toContainText('2026-12-29')
  await audit.click()
  for (let n = 0; n < 2; n++) {
    await id('load-events').click()
    await expect(id('atlas-audit')).toContainText('日历与市场目录不一致')
    await expect(id('review-events')).toHaveCount(0)
  }
  await id('load-events').click()
  await expect(id('review-recentEx')).toContainText('2026-11-14 至 2026-12-13')
  await id('review-upcomingPay').click()
  await expect(list).toHaveCount(2)
  await expect(list.first()).toContainText('XBBB')
  await expect(list.last()).toContainText('2026-12-19')
  await list.last().click()
  await expect(id('event-match').locator('[aria-current=true]')).toContainText('2026-12-19')
  expect(await id('atlas-detail').locator('.at-price').innerText()).toEqual(price)
  await scope.selectOption('recentEx')
  await expect(list).toHaveCount(1)
  await expect(list.first()).toContainText('XAAA')
  await scope.selectOption('events')
  await expect(list.first()).toContainText('XAAA')
  await page.getByLabel('搜索全市场目录').fill('不存在的公司')
  await expect(list).toHaveCount(0)
  await page.getByLabel('搜索全市场目录').fill('')
  await scope.selectOption('all')
  await list.filter({ hasText: 'XCCC' }).click()
  await expect(id('event-unmatched')).toContainText('不能据此判断')
  expect(calls).toEqual(['single', 'US', 'US', 'US'])
  await audit.click()
  await id('close-events').click()
  await close.click()
  await expect(scope.locator('option[value=events]')).toHaveCount(0)
})

test('切市场时丢弃迟到的旧记录，沪深税前每股金额不舍入，窄屏保留详情', async ({ page }) => {
  let publish!: () => void
  const gate = new Promise<void>((resolve) => {
    publish = resolve
  })
  const { id, audit, close, calls, list, scope } = await setup(page, async (market) => {
    if (market === 'US') await gate
    return { cursor: 44, rows: market === 'US' ? usRows : cnRows }
  })
  await audit.click()
  await id('load-events').click()
  await expect.poll(() => calls.length).toBe(1)
  await close.click()
  await id('atlas-CN').click()
  await expect(id('atlas-counts')).toContainText('2')
  await audit.click()
  await id('load-events').click()
  await id('review-grossCash').click()
  publish()
  await expect(list).toHaveCount(1)
  await expect(list.first()).toContainText('1.234567890123456789')
  await page.setViewportSize({ width: 390, height: 844 })
  await list.first().click()
  const panel = id('event-match')
  await panel.scrollIntoViewIfNeeded()
  await expect(panel).toContainText('1.234567890123456789 元 / 股')
  await expect(panel).toContainText('登记 2026-12-03')
  await expect(panel).toContainText('送 8 股 · 转增 12 股')
  await expect(panel).toContainText('不自动调整持仓')
  if (process.env.MARKETVERSE_CAPTURE_RC === '1')
    await panel.screenshot({ path: '.cache/rc2-cn-event.png', animations: 'disabled' })
  await expect(panel).not.toContainText('核对到账')
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(calls).toEqual(['US', 'CN'])
  await page.setViewportSize({ width: 1440, height: 900 })
  await scope.selectOption('withShares')
  await expect(list).toHaveCount(1)
  await audit.click()
  await id('close-events').click()
  await close.click()
  await expect(scope).toHaveValue('all')
})

test('纳斯达克原码和日期可查，信托保留价格但不出现普通股工具', async ({ page }) => {
  const { id, calls, scope, list, audit } = await setup(page, () => ({}))
  await audit.click()
  await id('review-nasdaqStatus').click()
  await expect(list).toHaveCount(1)
  await expect(id('nasdaq-notice')).toContainText('纳斯达克 · H')
  await expect(id('nasdaq-notice')).toContainText('监管文件未按时提交')
  await expect(id('nasdaq-notice')).toContainText('2026-12-11')
  await scope.selectOption('usNonCommon')
  await expect(list).toHaveCount(1)
  await expect(id('special-security')).toContainText('信托份额')
  await expect(id('atlas-detail').locator('.at-price')).toContainText('19.5')
  for (const key of [
    'atlas-shares',
    'calendar-open',
    'atlas-add',
    'stock-snapshot',
    'filing-panel',
  ])
    await expect(id(key)).toHaveCount(0)
  expect(calls).toEqual([])
})

test('开启自动读取分红才在公开市场切换后继续，失败不自旋，关闭会跨刷新生效', async ({ page }) => {
  const { id, calls, audit, close } = await setup(page, (market, n) => ({
    cursor: n === 2 ? 55 : 44,
    rows: market === 'US' ? usRows : cnRows,
  }))
  await audit.click()
  const choice = id('autoEvents')
  await expect(choice).not.toBeChecked()
  await choice.check()
  await expect(id('review-events')).toBeVisible()
  await expect(id('autoFilings')).not.toBeChecked()
  await close.click()
  await id('atlas-CN').click()
  await expect.poll(() => calls.length).toBe(2)
  await audit.click()
  await expect(choice).toBeChecked()
  await expect(id('atlas-audit')).toContainText('日历与市场目录不一致')
  await close.click()
  await id('view-directory').click()
  await page.getByLabel('搜索全市场目录').fill('600002')
  await audit.click()
  expect(calls).toEqual(['US', 'CN'])
  await id('load-events').click()
  await expect(id('review-events')).toBeVisible()
  await page.reload()
  await expect.poll(() => calls.length).toBe(4)
  await page.goto('/#atlas-file-CN')
  await page.reload()
  await id('view-directory').click()
  await expect(id('atlas-detail')).toContainText('60000')
  await audit.click()
  await expect(choice).toHaveCount(0)
  expect(calls).toEqual(['US', 'CN', 'CN', 'CN'])
  await page.goto('/#atlas-US')
  await page.reload()
  await audit.click()
  await expect(id('review-events')).toBeVisible()
  await choice.uncheck()
  await expect(choice).not.toBeChecked()
  await expect(id('review-events')).toHaveCount(0)
  const last = calls.length
  await page.reload()
  await audit.click()
  await expect(choice).not.toBeChecked()
  await expect(id('load-events')).toBeEnabled()
  expect(calls).toHaveLength(last)
})
test('在途整批查询允许取消，不会因旧响应自动恢复', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  const { id, calls, audit } = await setup(page, async () => {
    await held
    return { cursor: 44, rows: usRows }
  })
  await audit.click()
  await id('autoEvents').check()
  await expect.poll(() => calls.length).toBe(1)
  await id('autoEvents').uncheck()
  release()
  await expect(id('load-events')).toBeEnabled()
  await expect(id('review-events')).toHaveCount(0)
  await id('load-events').click()
  await expect(id('review-events')).toBeVisible()
  expect(calls).toEqual(['US', 'US'])
  await expect(id('autoEvents')).not.toBeChecked()
})

test('用原币分红筛选美股，税项未明的记录不参与收款或价格', async ({ page }) => {
  const rows = [
    data(us[0], [
      {
        exDate: '2026-11-18',
        payDate: '2026-12-10',
        reported: { amount: '0.9800', currency: 'USD' },
      },
    ]),
    usRows[1],
  ]
  const { id, audit, scope, list, calls } = await setup(page, () => ({ cursor: 44, rows }))
  const price = await id('atlas-detail').locator('.at-price').innerText()
  await audit.click()
  await id('load-events').click()
  await id('review-reportedCash').click()
  await expect(scope).toHaveValue('reportedCash')
  await expect(list).toHaveCount(1)
  await expect(list.first()).toContainText('0.9800 USD')
  await list.first().click()
  const detail = id('event-match')
  await expect(detail).toContainText('税前或税后未说明')
  await expect(detail).toContainText('0.9800 USD')
  if (process.env.MARKETVERSE_CAPTURE_RC === '1')
    await page.screenshot({ path: '.cache/rc2-us-event.png', animations: 'disabled' })
  await expect(detail).not.toContainText('核对到账')
  expect(await id('atlas-detail').locator('.at-price').innerText()).toBe(price)
  expect(calls).toEqual(['US'])
})

test('北交所股本展示同日总数、流通数与占比，筛选不触发单股请求', async ({ page }) => {
  const id = (k: string) => page.getByTestId(k)
  const code = 'BSE:stock:920314.BJ:CNY'
  const bj: WorldItem = {
    ...cn[0],
    id: code,
    symbol: '920314.BJ',
    exchange: 'BSE',
    name: '模拟北交所',
    board: '北交所',
    quote: { ...cn[0].quote!, id: code },
    referenceShares: { source: 'BSE', date: referenceDate, count: 100000000, tradable: 68235000 },
  }
  const calls: string[] = []
  await page.clock.setFixedTime(new Date(now))
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (!path.endsWith('/board')) {
      if (/calendar|capital|events/.test(path)) calls.push(path)
      return route.fulfill({ status: 503, json: { error: '未启用' } })
    }
    return route.fulfill({
      json: {
        market: 'CN',
        source: '模拟数据 · 页面测试',
        asOf: now,
        items: [cn[1], bj],
        count: 2,
        priced: 2,
        classified: 2,
        canHistory: false,
        canRefresh: false,
        cursor: 44,
        reset: true,
        partial: false,
        loading: false,
        notes: [],
      },
    })
  })
  await page.goto('/?renderer=cpu#atlas-CN')
  await id('view-directory').click()
  await id('atlas-counts').click()
  await expect(id('review-referenceShares').locator('b')).toHaveText('2')
  await id('review-bseShares').click()
  const rows = id('atlas-directory').locator('button')
  await expect(rows).toHaveCount(1)
  for (const part of ['920314', '100,000,000', '68,235,000', '68.24%'])
    await expect(rows.first()).toContainText(part)
  await rows.first().click()
  const panel = id('atlas-shares')
  await expect(panel.locator('a')).toBeVisible()
  await expect(panel.locator('a')).toHaveAttribute(
    'href',
    'https://www.bse.cn/nq/listedcompany.html',
  )
  for (const part of [
    referenceDate,
    '总股本 100,000,000 股',
    '流通股本 68,235,000 股',
    '流通占比 68.24%',
  ])
    await expect(panel).toContainText(part)
  if (process.env.MARKETVERSE_CAPTURE_RC === '1')
    await page.screenshot({ path: '.cache/rc5-bj-capital.png', animations: 'disabled' })
  await page.getByLabel('报价范围').selectOption('priced')
  await expect(rows).toHaveCount(2)
  expect(calls).toEqual([])
})

test('北交所前次成交单独核对，缺价数量和楼高口径不变', async ({ page }) => {
  await page.clock.setFixedTime(new Date(now))
  const bj = {
    ...cn[0],
    id: 'BSE:stock:920314.BJ:CNY',
    symbol: '920314.BJ',
    exchange: 'BSE',
    name: '模拟北交所',
    quote: undefined,
    referenceShares: undefined,
    bjArchive: { date: '2026-12-10', close: 12.34, volume: 12300, turnover: 151782 },
  }
  const records = [bj, cn[1]]
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (!path.endsWith('/board')) return route.fulfill({ status: 503, json: { error: '未启用' } })
    return route.fulfill({
      json: {
        market: 'CN',
        source: '模拟测试',
        asOf: now,
        items: records,
        count: 2,
        priced: 1,
        classified: 2,
        canHistory: false,
        canRefresh: false,
        cursor: 44,
        reset: true,
        partial: true,
        loading: false,
        notes: [],
      },
    })
  })
  await page.goto('/?renderer=cpu#atlas-CN')
  const id = (k: string) => page.getByTestId(k)
  await id('view-directory').click()
  await id('atlas-counts').click()
  await id('review-bjArchive').click()
  const list = id('atlas-directory').locator('button')
  await expect(list).toHaveCount(1)
  await expect(list.first()).toContainText('12.34')
  await list.first().click()
  await expect(id('bj-archive')).toContainText('2026-12-10')
  await expect(id('bj-archive')).toContainText('历史价格不参与')
  if (process.env.MARKETVERSE_CAPTURE_RC === '1')
    await page.screenshot({ path: '.cache/rc2-bj-history.png', animations: 'disabled' })
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await page.getByLabel('报价范围').selectOption('priced')
  await expect(list).toHaveCount(1)
  await expect(list.first()).not.toContainText('920314')
})
test('特别股息与普通股息同日分列，筛选展示特别股息原额并定位较早记录', async ({ page }) => {
  const rows = [
    data(us[0], [
      {
        exDate: '2026-11-18',
        payDate: '2026-12-10',
        reported: { amount: '0.9800', currency: 'USD' },
      },
      {
        exDate: '2026-08-10',
        payDate: '2026-08-28',
        reported: { amount: '0.5', currency: 'USD', additionalSpecial: '2.50' },
      },
    ]),
    usRows[1],
  ]
  const { id, audit, scope, list, calls } = await setup(page, () => ({ cursor: 44, rows }))
  await audit.click()
  await id('load-events').click()
  await id('review-specialCash').click()
  await expect(scope).toHaveValue('specialCash')
  await expect(list).toHaveCount(1)
  await expect(list.first()).toContainText('2.50 USD')
  await expect(list.first()).toContainText('2026-08-10')
  await list.first().click()
  const selected = id('event-match').locator('[aria-current=true]')
  await expect(selected).toContainText('普通股息每股')
  await expect(selected).toContainText('0.5 USD')
  await expect(selected).toContainText('特别股息每股')
  await expect(selected).toContainText('2.50 USD')
  await expect(id('event-match')).not.toContainText('核对到账')
  expect(calls).toEqual(['US'])
})
