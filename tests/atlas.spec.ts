import { expect, test, type Page } from '@playwright/test'
import type { WorldBatch, WorldItem, Market } from '../packages/shared/src'

const date = '2026-12-11T16:00:00.000Z'
const sectors = [
  '信息技术',
  '工业',
  '金融',
  '医疗保健',
  '可选消费',
  '通信服务',
  '能源',
  '房地产',
  '公用事业',
  '日常消费',
  '原材料',
  '交通运输',
]
const specialties = [
  '半导体',
  '软件开发',
  '通信设备',
  '计算机硬件',
  '云计算',
  '集成电路',
  '网络安全',
  '电子设备',
]
const codes = [
  'NOVA',
  'ORBX',
  'KITE',
  'ECHO',
  'LUMA',
  'SILT',
  'ARCH',
  'OSIS',
  'VOLC',
  'NEON',
  'MICA',
  'RAYS',
  'LENS',
  'BRIK',
  'DUNE',
  'FARO',
  'CLAY',
  'TIDE',
  'IRIS',
  'JADE',
  'WAVE',
  'ZEST',
  'GLOW',
  'BLUE',
  'FORM',
  'YARD',
  'PINE',
  'TROY',
  'RILL',
  'PEAR',
  'TILE',
]
function record(market: Market, i: number): WorldItem {
  const sector = i < 31 ? sectors[0] : sectors[1 + Math.floor((i - 31) / 14)]
  const cn = market === 'CN',
    hk = market === 'HK',
    crypto = market === 'CRYPTO'
  const symbol = cn
    ? String(600100 + i) + '.SH'
    : hk
      ? String(700 + i).padStart(4, '0') + '.HK'
      : (codes[i] ?? 'T' + i)
  const exchange = cn ? 'SSE' : hk ? 'HKEX' : crypto ? 'COINLORE' : 'NASDAQ'
  const currency = cn ? 'CNY' : hk ? 'HKD' : 'USD'
  const id = crypto
    ? 'COINLORE:crypto:C' + (100 + i) + ':USD'
    : [exchange, 'stock', symbol, currency].join(':')
  const issuer = ['星河', '远山', '风筝', '回声', '光合', '青苔', '云拱', '绿洲']
  return {
    symbol,
    id,
    exchange,
    currency,
    kind: crypto ? 'crypto' : 'stock',
    market,
    sector,
    board: cn ? '沪市主板' : hk ? '主板' : crypto ? '数字资产' : '纳斯达克',
    category: crypto ? '加密资产' : '股票',
    name: issuer[i % issuer.length] + (i === 0 ? '微电子' : sector + ' ' + i) + '（示例）',
    industry: i < 31 ? specialties[i % 8] : sector,
    ref: symbol,
    quote:
      i === 1 || i % 11 === 4
        ? undefined
        : {
            id,
            timestamp: date,
            source: '模拟数据 · 本地测试',
            price: +(25 + ((i * 137.09) % 320)).toFixed(2),
            marketCap: 1e10 + ((i * 79193480257) % 4e11),
            change: (((i * 859 + 421) % 1500) - 750) / 100,
            mode: 'delayed',
          },
  }
}
async function setup(page: Page) {
  const calls: string[] = []
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url()),
      market = u.pathname.split('/')[3] as Market
    calls.push(u.pathname + u.search)
    if (u.pathname.endsWith('/board')) {
      const items = Array.from({ length: 185 }, (_, i) => record(market, i))
      const data: WorldBatch = {
        market,
        source: '模拟目录 · 仅供界面验证',
        asOf: date,
        items,
        notes: ['测试行情，仅供演示。'],
        partial: true,
        reset: true,
        cursor: 1,
        loading: false,
        count: items.length,
        priced: items.filter((i) => i.quote).length,
        classified: items.length,
        canRefresh: false,
        canHistory: false,
      }
      return route.fulfill({ json: data })
    }
    if (u.pathname.endsWith('/stock')) {
      const id = u.searchParams.get('ids')
      return route.fulfill({
        json: {
          quote: {
            id,
            price: 42.38,
            change: 1.83,
            source: 'AShareAPI · 交易日日线（仅日期）',
            mode: 'delayed',
            timestamp: '2026-12-11T00:00:00.000Z',
          },
          day: '2026-12-11',
          turnoverPct: 0.51,
          history: {
            daily: true,
            source: 'AShareAPI · 日线（复权口径未列）',
            points: [
              { time: Date.parse('2026-12-10') / 1000, value: 41.62 },
              { time: Date.parse('2026-12-11') / 1000, value: 42.38 },
            ],
            priceBars: [
              { time: Date.parse('2026-12-10') / 1000, open: 41, high: 42, low: 40, close: 41.62 },
              { time: Date.parse('2026-12-11') / 1000, open: 42, high: 44, low: 41, close: 42.38 },
            ],
          },
        },
      })
    }
    return route.fulfill({ status: 503, json: { error: '示例模式' } })
  })
  return calls
}
async function capture(page: Page, name: string) {
  if (process.env.MARKETVERSE_CAPTURE !== '1') return
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(450)
  await page.screenshot({ path: '.cache/atlas8-' + name + '.png' })
}

test('先选市场和行业，同一街区不混入其他行业；切换市场清空临时筛选', async ({ page }) => {
  const calls = await setup(page)
  const id = (n: string) => page.getByTestId(n)
  await page.goto('/#atlas')
  await expect(page.locator('.ds-market')).toHaveCount(4)
  await capture(page, 'lobby')
  expect(calls).toEqual([])
  await id('atlas-US').click()
  await expect(id('district')).toHaveCount(12)
  await expect(id('city')).toHaveCount(0)
  await expect(id('view-city')).toBeDisabled()
  await expect(id('atlas-counts')).toContainText('收录185')
  await capture(page, 'sectors')
  expect(calls.every((c) => c.startsWith('/api/world/US/board'))).toBe(true)
  await page.locator('[data-name="信息技术"]').click()
  await expect(id('city')).toHaveAttribute('data-count', '25')
  await expect(id('city')).toHaveAttribute('data-settled', 'true')
  await expect(id('district-back')).toContainText('信息技术')
  await capture(page, 'quarter')
  await expect(id('atlas-consult')).toBeVisible()
  expect(calls.filter((c) => c.includes('/corporate/'))).toEqual([])
  await page.getByTitle('下一区').click()
  await expect(id('city')).toHaveAttribute('data-count', '6')
  await page.getByLabel('细分行业').selectOption('半导体')
  await expect(id('city')).toHaveAttribute('data-count', '4')
  await id('district-back').click()
  await expect(id('district')).toHaveCount(12)
  await id('atlas-CRYPTO').click()
  await expect(page).toHaveURL(/#atlas-CRYPTO$/)
  await expect(page.getByText('选择赛道', { exact: false })).toBeVisible()
  await page.getByLabel('市值（美元）').selectOption('0')
  await page.getByLabel('24h 成交额（美元）').selectOption('missing')
  await expect(page.locator('[data-name="信息技术"]')).toContainText('27 项')
  await page.getByRole('button', { name: '重置', exact: true }).click()
  await id('view-map').click()
  await expect(id('heatmap')).toBeVisible()
  await id('heatmap').click({ position: { x: 40, y: 60 } })
  await expect(id('atlas-detail')).toContainText('CoinLore ID')
  await id('atlas-enter').click()
  await expect(id('city')).toHaveAttribute('data-ready', 'true')
  await id('photo').click()
  await expect(id('viewfinder')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(id('district-back')).toBeVisible()
  await page.getByTitle('返回行业选择').click()
  await page.getByTitle('返回市场选择').click()
  await expect(page.locator('.ds-market')).toHaveCount(4)
})

test('搜索、自选、缺价和手动日线更新可相互切换，不将空缺当零', async ({ page }) => {
  const calls = await setup(page)
  const id = (n: string) => page.getByTestId(n)
  await page.goto('/#atlas-US')
  const box = page.getByLabel('搜索全市场目录')
  await box.fill('orbx')
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await page.getByTitle('加入自选').click()
  await page.getByTitle('清空搜索').click()
  await page.getByRole('button', { name: '自选', exact: true }).click()
  await expect(id('atlas-directory').getByRole('button')).toHaveCount(1)
  await page.waitForTimeout(460)
  expect(calls.some((s) => s.includes('/corporate/'))).toBe(false)
  expect(calls.some((s) => s.includes('/stock?'))).toBe(false)
  await id('atlas-consult').click()
  await expect.poll(() => calls.filter((s) => s.includes('/corporate/')).length).toBe(1)
  await id('stock-snapshot').click()
  await expect(id('stock-result')).toContainText('0.51%')
  await expect(page.locator('.at-price')).toContainText('42.38')
  await expect(page.locator('.at-series')).toContainText('2 根')
  const chart = id('daily-candles')
  await expect(chart).toContainText('成交量单位未核实')
  const days = chart.getByRole('slider')
  await expect(days).toHaveAttribute('aria-valuetext', /2026-12-11.*收盘 42\.38/)
  await days.press('ArrowLeft')
  await expect(days).toHaveAttribute('aria-valuetext', /2026-12-10.*收盘 41\.62/)
  await expect(days).not.toHaveAttribute('aria-valuetext', /成交量 0/)
  await page.getByRole('button', { name: '收盘走势', exact: true }).click()
  await expect(chart).toHaveCount(0)
  expect(calls.filter((s) => s.includes('/stock?'))).toHaveLength(1)
  await id('atlas-enter').click()
  await expect(id('city')).toHaveAttribute('data-count', '1')
  await page.getByRole('button', { name: '重置', exact: true }).click()
  await expect(id('neighbourhoods')).toBeVisible()
  await box.fill('星河微电子')
  await expect(page.locator('.at-identity')).toContainText('NOVA')
  await id('atlas-source').click()
  expect(calls.some((c) => c.includes('mode=sample'))).toBe(false)
  await id('source-sample').click()
  await expect.poll(() => calls.some((c) => c.includes('mode=sample'))).toBe(true)
  await expect(id('neighbourhoods')).toBeVisible()
})

test('本机行情入口在手机上切换市场、查看详情和筛选时保持本机模式', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const calls = await setup(page)
  const id = (n: string) => page.getByTestId(n)
  await page.goto('/#atlas')
  await page.getByRole('link', { name: '打开本机行情 CSV' }).click()
  await expect(id('neighbourhoods')).toBeVisible()
  await id('atlas-HK').click()
  await expect(page).toHaveURL(/#atlas-file-HK$/)
  await page.getByLabel('搜索全市场目录').fill('00700.HK')
  await id('atlas-directory').getByRole('button').first().click()
  await expect(id('atlas-detail')).toContainText('0700.HK')
  await expect(id('stock-snapshot')).toHaveCount(0)
  await id('atlas-enter').click()
  await expect(id('city')).toHaveAttribute('data-count', '25')
  await expect(id('city')).toHaveAttribute('data-settled', 'true')
  await capture(page, 'mobile')
  await page.locator('.at-peek').click()
  await id('atlas-detail').evaluate((el) => el.parentElement?.scrollTo(0, 999))
  await expect(page.getByTitle('收起详情')).toBeInViewport()
  await page.getByTitle('收起详情').click()
  await expect(id('atlas-detail')).toBeHidden()
  expect(calls.every((s) => s.includes('mode=file') || s.includes('?local=1'))).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('按来源检查覆盖与缺价，进入目录不自动发起公司资料查询', async ({ page }) => {
  const calls = await setup(page)
  const id = (n: string) => page.getByTestId(n)
  await page.goto('/#atlas-US')
  await expect(id('district')).toHaveCount(12)
  await id('atlas-counts').click()
  await expect(id('atlas-audit')).toContainText('167 / 185')
  await capture(page, 'coverage')
  await page.locator('dialog').getByTitle('关闭').click()
  await expect(id('atlas-audit')).toHaveCount(0)
  await id('atlas-info').click()
  await page.getByText('行情来源与分类依据', { exact: true }).click()
  await expect(page.locator('dialog')).toContainText('单项价格以各自的来源时间为准')
  await expect(id('review-source')).toContainText('模拟数据')
  await expect(id('review-missing')).toContainText('18')
  await id('review-missing').click()
  await expect(page.getByLabel('报价范围')).toHaveValue('missing')
  await expect(id('atlas-directory').locator('button')).toHaveCount(18)
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await id('atlas-info').click()
  await id('review-source').click()
  await expect(page.getByLabel('报价范围')).toHaveValue('feed:模拟数据 · 本地测试')
  await expect(page.getByText('已选范围 167')).toBeVisible()
  await page.getByRole('button', { name: '重置', exact: true }).click()
  await expect(page.getByLabel('报价范围')).toHaveValue('all')
  await expect(page.getByText('已选范围 185')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await id('atlas-info').click()
  await expect(id('atlas-audit')).toBeVisible()
  expect(await id('atlas-audit').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await id('review-missing').click()
  await expect(page.getByLabel('报价范围')).toHaveValue('missing')
  expect(calls.every((url) => url.includes('/board'))).toBe(true)
})

for (const width of [320, 390, 1000, 1001, 1280]) {
  test('版图详情键盘、焦点与断点 · ' + width + ' 像素', async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await setup(page)
    await page.goto('/?renderer=cpu#atlas-file-US')
    await page.getByTestId('view-directory').click()
    const list = page.getByTestId('atlas-directory')
    const trigger = list.getByRole('button').nth(16)
    const drawer = page.locator('dialog.at-inspector[open]')
    const top = () => list.evaluate((el) => el.scrollTop)
    await trigger.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await trigger.focus()
    const before = await top()
    await trigger.press('Enter')
    await expect(page.getByTestId('atlas-detail')).toHaveCount(1)
    if (width > 1000) {
      await expect(drawer).toHaveCount(0)
      await expect(page.locator('div.at-inspector')).toBeVisible()
      await expect(trigger).toBeFocused()
      expect(
        await page
          .locator('.at-body')
          .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length),
      ).toBe(2)
      return
    }
    await expect(drawer).toHaveAccessibleName(/资产详情/)
    await expect(drawer.getByTitle('收起详情')).toBeFocused()
    expect(await drawer.evaluate((el) => el.matches(':modal'))).toBe(true)
    const contained = () => drawer.evaluate((el) => el.contains(document.activeElement))
    for (const key of ['Shift+Tab', 'Shift+Tab', 'Tab', 'Tab', '/', 'ArrowUp', 'w']) {
      await page.keyboard.press(key)
      expect(await contained()).toBe(true)
    }
    await page.locator('#atlas-search').evaluate((el) => el.focus())
    expect(await contained()).toBe(true)
    expect(await top()).toBe(before)
    expect(await drawer.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
    await page.keyboard.press('Escape')
    await expect(drawer).toHaveCount(0)
    await expect(trigger).toBeFocused()
    expect(await top()).toBe(before)
    if (width !== 390) return
    await trigger.click()
    await drawer.locator('.at-source-info').click()
    await expect(page.locator('dialog[open]')).toHaveCount(2)
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(1)
    await expect(drawer).toBeVisible()
    await page.setViewportSize({ width: 1001, height: 720 })
    await expect(drawer).toHaveCount(0)
    await expect(page.locator('div.at-inspector')).toBeVisible()
    await page.setViewportSize({ width, height: 844 })
    await expect(drawer).toBeVisible()
    await drawer.getByTitle('收起详情').click()
    await expect(trigger).toBeFocused()
    for (let i = 0; i < 20; i++) {
      await trigger.press('Enter')
      await expect(drawer.getByTitle('收起详情')).toBeFocused()
      if (i % 2) await page.keyboard.press('Escape')
      else await drawer.getByTitle('收起详情').click()
      await expect(trigger).toBeFocused()
    }
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    expect(await list.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto')
    await page.keyboard.press('/')
    await expect(page.getByLabel('搜索全市场目录')).toBeFocused()
  })
}
