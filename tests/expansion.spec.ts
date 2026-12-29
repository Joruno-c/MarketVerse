import { test, expect, type Page } from '@playwright/test'
import type { WorldBatch, WorldItem } from '../packages/shared/src'
const now = '2026-12-14T02:00:00.000Z'
const date = '2026-12-11'
const ref = { source: 'AlphaDojo' as const, date, count: 34210000 }
const bond: WorldItem = {
  market: 'CN',
  currency: 'CNY',
  exchange: 'SSE',
  id: 'SSE:security:110099.SH:CNY',
  symbol: '110099.SH',
  name: '示例城市转债',
  board: '沪市债券',
  kind: 'security',
  category: '可转债',
  sector: '可转债',
}
const hk = (symbol: string, basis: 'noVolume' | 'outsideRange'): WorldItem => ({
  market: 'HK',
  currency: 'HKD',
  exchange: 'HKEX',
  id: 'HKEX:stock:' + symbol + ':HKD',
  symbol,
  ref: '0' + symbol.slice(0, 4),
  name: basis === 'noVolume' ? '示例科技' : '示例能源',
  kind: 'stock',
  category: '股票',
  sector: basis === 'noVolume' ? '信息技术' : '能源',
  referenceShares: ref,
  hkIndication: { source: 'AlphaDojo', basis, price: basis === 'noVolume' ? 19.35 : 31.7, date },
})
const us: WorldItem = {
  market: 'US',
  currency: 'USD',
  exchange: 'NASDAQ',
  id: 'NASDAQ:stock:STAR:USD',
  ref: 'STAR',
  symbol: 'STAR',
  name: 'Example Star Inc.',
  kind: 'stock',
  category: '股票',
  sector: '工业',
  referenceShares: {
    ...ref,
    previous: [
      { date: '2026-12-10', count: 34210000 },
      { date: '2026-12-09', count: 34000000 },
    ],
  },
}
const priced = (i: WorldItem): WorldItem => ({
  ...i,
  quote: {
    id: i.id,
    mode: 'delayed',
    price: i.szDaily ? 100.4895 : 102.85,
    source: i.szDaily ? '深交所 · 现券日汇总' : '仅供测试 · 模拟报价',
    timestamp: i.szDaily ? date + 'T00:00:00.000Z' : now,
  },
})
async function prepare(page: Page, usItems: WorldItem[] = [priced(us)]) {
  const calls: string[] = []
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url())
    const mode = u.searchParams.get('mode')
    if (u.pathname.endsWith('/board')) {
      const market = u.pathname.split('/')[3] as WorldItem['market']
      const items =
        market === 'CN'
          ? mode === 'bonds'
            ? [
                priced(bond),
                {
                  ...bond,
                  id: 'SSE:security:110098.SH:CNY',
                  symbol: '110098.SH',
                  name: '示例园区转债',
                },
              ]
            : mode === 'szbonds'
              ? [
                  priced({
                    ...bond,
                    id: 'SZSE:security:196099.SZ:CNY',
                    symbol: '196099.SZ',
                    exchange: 'SZSE',
                    board: '深市现券',
                    name: '示例资产支持',
                    szDaily: {
                      trades: 35,
                      amountWan: '6,513.1516',
                      weighted: 101.1234,
                      open: 100.02,
                      low: 99,
                      high: 103,
                      previous: 100,
                    },
                    category: '资产支持证券',
                    sector: '资产支持证券',
                  }),
                ]
              : [priced({ ...bond, name: '示例主目录转债' })]
          : market === 'HK'
            ? [hk('0234.HK', 'noVolume'), hk('0235.HK', 'outsideRange')]
            : usItems
      const batch: WorldBatch = {
        market,
        source: '模拟目录 · 仅供测试',
        asOf: mode === 'szbonds' ? date + 'T00:00:00.000Z' : now,
        items,
        count: items.length,
        priced: items.filter((i) => i.quote).length,
        classified: items.length,
        canRefresh: false,
        canHistory: false,
        loading: false,
        cursor: 1,
        reset: true,
        partial: false,
        notes: [],
      }
      return route.fulfill({ json: batch })
    }
    if (u.pathname.includes('/world/')) calls.push(u.pathname + '?' + mode)
    if (u.pathname.endsWith('/calendar')) {
      return route.fulfill({
        json: {
          id: u.searchParams.get('ids'),
          referenceDate: date,
          checkedAt: now,
          source: {
            provider: 'AlphaDojo · 分红日历',
            href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
          },
          reminders: [{ exDate: '2026-11-19', payDate: '2026-12-10' }],
        },
      })
    }
    return route.fulfill({ status: 503, json: { error: '本机测试' } })
  })
  return { id: (s: string) => page.getByTestId(s), calls }
}

test('沪市债券可从沪深北往返，直达后按报价筛选，不能记账或查普通股', async ({ page }) => {
  const { id, calls } = await prepare(page)
  await page.goto('/?renderer=cpu#atlas-CN')
  await id('switch-bonds').click()
  await expect(page).toHaveURL(/#atlas-bonds-CN$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: '沪市债券目录' })).toBeVisible()
  await id('view-directory').click()
  await expect(id('atlas-detail')).toContainText('按每百元面额报价')
  await page.getByLabel('报价范围').selectOption('priced')
  await expect(id('atlas-detail')).toContainText('102.85')
  for (const t of [
    'atlas-add',
    'atlas-consult',
    'calendar-open',
    'stock-snapshot',
    'atlas-history',
  ])
    await expect(id(t)).toHaveCount(0)
  await page.getByLabel('报价范围').selectOption('missing')
  await expect(id('atlas-detail')).toContainText('示例园区转债')
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await page.getByLabel('所有行业').selectOption('可转债')
  await id('view-city').click()
  await expect(id('city')).toHaveAttribute('data-count', '1')
  await expect(id('city')).toHaveAttribute('data-renderer', 'cpu')
  await id('switch-bonds').click()
  await expect(page).toHaveURL(/#atlas-CN$/)
  await id('view-directory').click()
  await expect(id('atlas-detail')).toContainText('示例主目录转债')
  await expect(page.getByLabel('报价范围')).toHaveValue('all')
  expect(calls).toEqual([])
})

test('港股缺价原因可以单独查阅，来源数字不充当报价，参考股本保留', async ({ page }) => {
  const { id, calls } = await prepare(page)
  await page.goto('/#atlas-HK')
  await id('atlas-counts').click()
  await expect(id('atlas-audit')).toContainText('0 / 2 项')
  await expect(id('review-missing')).toContainText('2')
  await id('review-zero').click()
  await expect(page.getByLabel('报价范围')).toHaveValue('noVolume')
  await expect(id('hk-indication')).toContainText('19.35 港元')
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await expect(id('atlas-shares')).toBeVisible()
  await expect(id('atlas-directory').locator('button')).toHaveCount(1)
  await id('atlas-counts').click()
  await id('review-range').click()
  await expect(page.getByLabel('报价范围')).toHaveValue('outsideRange')
  await expect(id('hk-indication')).toContainText('31.7 港元')
  await expect(id('hk-indication')).toContainText('不用于交易日报价')
  await expect(id('atlas-detail')).not.toContainText('19.35')
  await expect(id('calendar-open')).toBeVisible()
  expect(calls).toEqual([])
})

test('美股缺价按原因筛选，已有报价不受过期提示影响，切换街区后保持筛选', async ({ page }) => {
  const reasons = [
    'terms',
    'noRow',
    'master',
    'format',
    'conflict',
    'noVolume',
    'openRange',
  ] as const
  const rows = reasons.map((reason, index): WorldItem => {
    const symbol = 'DEMO' + String.fromCharCode(65 + index)
    return {
      ...us,
      symbol,
      ref: symbol,
      id: 'NASDAQ:stock:' + symbol + ':USD',
      usGap: { date, source: 'AlphaDojo', reason },
    }
  })
  const { id, calls } = await prepare(page, [...rows, priced({ ...us, usGap: rows[0].usGap })])
  await page.goto('/?renderer=cpu#atlas-US')
  await id('atlas-counts').click()
  await expect(id('atlas-audit')).toContainText('1 / 8 项')
  const gaps = id('gap-reasons')
  await expect(gaps.locator('summary')).toContainText('7 项')
  await gaps.locator('summary').click()
  await expect(gaps.locator('button')).toHaveCount(7)
  await id('review-gap:noVolume').click()
  const filter = page.getByLabel('报价范围')
  await expect(filter).toHaveValue('gap:noVolume')
  await expect(id('us-gap')).toContainText('同日快照零成交')
  await expect(id('us-gap')).toContainText('AlphaDojo · 2026-12-11')
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await expect(id('atlas-directory').locator('button')).toHaveCount(1)
  await id('view-city').click()
  await expect(id('city')).toHaveAttribute('data-count', '1')
  await id('view-directory').click()
  await expect(filter).toHaveValue('gap:noVolume')
  for (const reason of reasons) {
    await filter.selectOption('gap:' + reason)
    await expect(id('atlas-directory').locator('button')).toHaveCount(1)
    await expect(id('us-gap')).toContainText('无法据此判断是否停牌或退市')
  }
  await filter.selectOption('priced')
  await expect(id('atlas-detail')).toContainText('102.85')
  await expect(id('us-gap')).toHaveCount(0)
  expect(calls).toEqual([])
})

test('新名旧码的过渡条目只允许浏览建筑，不查旧代码或进入记账', async ({ page }) => {
  const item = {
    ...us,
    id: 'NASDAQ:stock:NXTC:USD',
    name: 'Avere Therapeutics, Inc. - Common Stock',
    symbol: 'NXTC',
    ref: 'NXTC',
    sector: '医疗健康',
    industry: '生物制药',
  }
  const { id, calls } = await prepare(page, [priced(item)])
  await page.goto('/?renderer=cpu#atlas-US')
  await id('view-directory').click()
  await expect(id('transition-only')).toContainText('暂停估值和记账')
  await expect(id('atlas-detail')).toContainText('暂无有效报价')
  await expect(id('atlas-detail')).not.toContainText('102.85')
  await id('atlas-enter').click()
  await expect(id('city')).toHaveAttribute('data-count', '1')
  await expect(id('building-study')).toBeVisible()
  for (const key of [
    'atlas-add',
    'atlas-shares',
    'atlas-history',
    'calendar-open',
    'atlas-consult',
    'stock-snapshot',
  ])
    await expect(id(key)).toHaveCount(0)
  expect(calls).toEqual([])
})

test('建筑图鉴按需打开，键盘换角度、昼夜和标识只改变模型，不另查行情', async ({ page }) => {
  const { id, calls } = await prepare(page, [
    priced({ ...us, industry: 'Engineering & Construction' }),
  ])
  await page.goto('/?renderer=cpu#atlas-US')
  await id('view-directory').click()
  const study = id('building-study')
  await expect(study).toContainText('建筑工程')
  const model = study.getByRole('img')
  await expect(study.locator('canvas')).toHaveCount(0)
  const summary = study.locator('summary')
  await summary.focus()
  await page.keyboard.press('Enter')
  await expect(model).toBeVisible()
  await expect(study).toContainText('统一高度')
  // 在独立画布读取截图，避免频繁读取原画布导致浏览器中途切换绘制方式。
  const frames = await model.evaluateHandle((el: HTMLCanvasElement) => {
    const { width, height } = el
    const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
    let before: Uint8ClampedArray | undefined
    return async (save: boolean) => {
      if (el.width !== width || el.height !== height) throw Error('模型尺寸改变')
      const copy = new Image()
      copy.src = el.toDataURL()
      await copy.decode()
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(copy, 0, 0)
      const { data } = ctx.getImageData(0, 0, width, height)
      // 画布挂载后才绘制。透明的空画布也能生成很长的 PNG。
      if (data[3] !== 255) return null
      if (save) before = data
      if (!before) throw Error('缺少模型基准图')
      // 硬件绘制时边缘的色值偶尔相差 1。逐像素检查，单独统计这种舍入差异。
      let changed = 0
      let rounding = 0
      for (let i = 0; i < data.length; i += 4) {
        let delta = 0
        for (let k = i; k < i + 4; k++) delta = Math.max(delta, Math.abs(data[k] - before[k]))
        if (delta > 1) changed++
        else if (delta === 1) rounding++
      }
      return { changed, rounding }
    }
  })
  const save = () => frames.evaluate((capture) => capture(true))
  const compare = () => frames.evaluate((capture) => capture(false))
  const changed = async () => (await compare())?.changed ?? -1
  await expect.poll(save).not.toBeNull()
  await study.getByTitle('向左旋转 45 度').press('Enter')
  await expect(study.locator('output')).toHaveText('315°')
  await expect.poll(changed).toBeGreaterThan(10_000)
  await study.getByTitle('向右旋转 45 度').click()
  await expect(study.locator('output')).toHaveText('0°')
  await expect.poll(changed).toBe(0)
  expect((await compare())?.rounding).toBeLessThanOrEqual(32)
  const aerial = study.getByRole('button', { name: '俯看建筑' })
  await aerial.click()
  await expect(aerial).toHaveAttribute('aria-pressed', 'true')
  await expect(model).toHaveAccessibleName(/俯看，已旋转 0 度/)
  await expect.poll(changed).toBeGreaterThan(10_000)
  await model.press('ArrowDown')
  await expect.poll(changed).toBe(0)
  await model.press('ArrowRight')
  await model.press('ArrowUp')
  await expect(model).toHaveAccessibleName(/俯看，已旋转 45 度/)
  await model.press('Home')
  await expect(aerial).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(changed).toBe(0)
  await study.getByTitle('切换到夜间模型').click()
  await expect.poll(changed).toBeGreaterThan(200_000)
  await expect.poll(save).not.toBeNull()
  await study.getByTitle('显示楼体标识').click()
  await expect.poll(changed).toBeGreaterThan(500)
  await frames.dispose()
  await summary.click()
  await expect(study.locator('canvas')).toHaveCount(0)
  await expect(id('atlas-detail')).toContainText('102.85')
  expect(calls).toEqual([])
})

test('美股仅有日期的记录保留纽约日期，不补金额、入账或登记日', async ({ page }) => {
  const { id, calls } = await prepare(page)
  await page.goto('/#atlas-US')
  await id('view-directory').click()
  await expect(id('calendar-open')).toBeVisible()
  await id('atlas-shares').locator('summary').click()
  const observations = id('share-observations')
  await expect(observations.locator('tbody tr')).toHaveCount(3)
  await expect(observations).toContainText('+210,000')
  await expect(observations).toContainText('持平')
  await expect(observations).toContainText('不代表收盘股本')
  expect(calls).toEqual([])
  await id('calendar-open').click()
  const panel = id('calendar-panel')
  await expect(panel).toContainText('纽约当地时间')
  await expect(panel).toContainText('除息 2026-11-19')
  await expect(panel).toContainText('派发 2026-12-10')
  await expect(panel).not.toContainText(/登记|元 \/ 股|核对到账/)
  expect(calls).toEqual(['/api/world/US/calendar?public'])
})

test('深市现券目录与沪市债券、默认市场分开，手机端也可直达', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { id, calls } = await prepare(page)
  await page.goto('/#atlas-CN')
  await id('switch-venue').click()
  await expect(page).toHaveURL(/#atlas-szbonds-CN$/)
  await page.reload()
  await expect(id('atlas-source')).toContainText('深市现券')
  await id('view-directory').click()
  await id('atlas-directory').locator('button').first().click()
  await expect(id('atlas-detail')).toContainText('不含上市公司可转债')
  await expect(id('atlas-detail')).toContainText('示例资产支持')
  await expect(id('atlas-detail')).toContainText('100.4895')
  await expect(id('sz-daily')).toContainText('6,513.1516 万元')
  await expect(id('sz-daily')).toContainText('35 笔')
  await expect(id('sz-daily')).toContainText('101.1234')
  await expect(page.locator('.at-source-info')).toContainText('交易日 · 2026-12-11')
  await expect(id('atlas-add')).toHaveCount(0)
  await id('atlas-enter').click()
  await expect(id('city')).toHaveAttribute('data-count', '1')
  await id('switch-venue').click()
  await expect(page).toHaveURL(/#atlas-bonds-CN$/)
  await expect(id('atlas-source')).toContainText('沪市债券')
  await id('switch-bonds').click()
  await expect(page).toHaveURL(/#atlas-CN$/)
  expect(calls).toEqual([])
})
