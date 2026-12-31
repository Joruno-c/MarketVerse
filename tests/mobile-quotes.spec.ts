import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: 'reduce' } })

test('手机行情展开走势图，保留所选区间和自选，收起后恢复镜头', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  const panel = page.locator('#market-asset-panel')
  const show = panel.getByRole('button', { name: '展开行情' })
  const hide = panel.getByRole('button', { name: '收起行情' })
  const camera = page.locator('.camera')
  await expect(show).toBeInViewport({ ratio: 1 })
  await show.click()
  await expect(hide).toHaveAttribute('aria-expanded', 'true')
  await expect(camera).toBeHidden()
  await expect(panel.getByRole('img', { name: /1D 价格走势/ })).toBeInViewport({ ratio: 1 })
  await panel.getByTitle('加入自选').click()
  await panel.getByRole('button', { name: '1M', exact: true }).click()
  const chart = panel.getByRole('img', { name: /1M 价格走势/ })
  await expect(chart).toBeInViewport({ ratio: 1 })
  await panel.getByTitle('定位建筑').scrollIntoViewIfNeeded()
  await expect(hide).toBeInViewport({ ratio: 1 })
  await hide.click()
  await expect(camera).toBeVisible()
  await expect(show).toHaveAttribute('aria-expanded', 'false')
  await expect(panel.getByTitle('取消自选')).toBeInViewport({ ratio: 1 })
  await show.click()
  await expect(chart).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(show).toBeFocused()
  await expect(camera).toBeVisible()

  await page.setViewportSize({ width: 320, height: 640 })
  await page.getByTestId('market-CN').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('600519.SH')
  await show.click()
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await panel.getByTestId('building-study').locator('summary').click()
  await expect(panel.getByTitle('显示楼体标识')).toBeVisible()
  await hide.click()
  await expect(camera).toBeVisible()
  await panel.getByTitle('关闭详情').click()
  await expect(panel).toHaveCount(0)
})

test('手机展开行情不会自动消耗日线额度，报价过期后保留旧价提示并收起图表', async ({ page }) => {
  const time = Date.parse('2026-12-11T15:00:00Z')
  await page.clock.install({ time: new Date(time) })
  const rows = [
    {
      id: 'NASDAQ:stock:NVDA:USD',
      source: 'EODHD · 公开样本',
      mode: 'delayed',
      price: 142,
      timestamp: '2026-12-11T14:45:00.000Z',
    },
  ]
  const history: string[] = []
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.startsWith('/api/history/')) history.push(path)
    return path === '/api/markets/US'
      ? route.fulfill({ json: { rows, expected: 1, expires: time + 300_000 } })
      : route.fulfill({ status: 503, json: {} })
  })
  await page.goto('/?renderer=cpu')
  await page.getByTestId('live').click()
  const panel = page.locator('#market-asset-panel')
  await expect(panel.locator('.source')).toContainText('延迟行情')
  await panel.getByRole('button', { name: '展开行情' }).click()
  await expect(panel.getByRole('button', { name: '加载日线图' })).toBeInViewport({ ratio: 1 })
  await page.clock.fastForward(300_000)
  await expect(page.getByTestId('quote-frozen')).toBeInViewport({ ratio: 1 })
  await expect(panel.locator('.source')).toContainText('旧报价')
  await expect(panel.locator('.chart')).toHaveCount(0)
  await panel.getByRole('button', { name: '收起行情' }).click()
  await expect(page.locator('.camera')).toBeVisible()
  expect(history).toEqual([])
})

test('手机底栏五个入口不横滚，更多中的次级入口两次点击可达', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 740 })
    const rail = page.locator('.rail')
    const entries = rail.locator(':scope > button:visible')
    await expect(entries).toHaveCount(5)
    expect(await rail.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
    for (let i = 0; i < 5; i++) await expect(entries.nth(i)).toBeInViewport({ ratio: 0.99 })
    await rail.getByRole('button', { name: '更多', exact: true }).click()
    const menu = page.getByRole('dialog', { name: '更多', exact: true })
    for (const id of ['atlas', 'landmarks', 'lab']) await expect(menu.getByTestId(id)).toBeVisible()
    await expect(menu.getByRole('button', { name: '行情表', exact: true })).toBeEnabled()
    if (width === 320) await page.keyboard.press('Escape')
    else await menu.getByTestId('atlas').click()
  }
  await expect(page).toHaveURL(/#atlas$/)
})

test('小屏收起行情时价格、时刻和视角控件互不遮挡，转屏后仍能筛选、展开和复位', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  const panel = page.locator('#market-asset-panel')
  const snap = panel.getByTestId('phone-snapshot')
  const tool = page.locator('.camera')
  const filters = page.getByRole('button', { name: '行业、涨跌与楼高' })
  const expand = panel.getByRole('button', { name: '展开行情' })
  for (const [width, height] of [
    [320, 568],
    [480, 320],
    [520, 320],
    [568, 320],
    [640, 360],
    [740, 390],
    [360, 640],
    [800, 510],
    [390, 700],
  ]) {
    await page.setViewportSize({ width, height })
    await page.getByTestId('market-CN').click()
    await expect(panel.getByTestId('asset-symbol')).toHaveText('600519.SH')
    const code = panel.getByTestId('asset-symbol')
    await expect(code).toBeInViewport({ ratio: 1 })
    expect(await code.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
    await expect(snap.locator('b')).toContainText('CNY')
    await expect(snap).toContainText('模拟')
    for (const el of [
      snap.locator('time'),
      panel.getByRole('tab', { name: '建筑' }),
      panel.getByRole('button', { name: '专业 K 线', exact: true }),
      expand,
      tool,
      filters,
    ]) {
      await expect(el).toBeInViewport({ ratio: 1 })
    }
    await expect
      .poll(() =>
        page.evaluate(() => {
          const rect = (x: string) => document.querySelector(x)!.getBoundingClientRect()
          const panel = rect('#market-asset-panel'),
            price = rect('.phone-snapshot b'),
            title = rect('.city-title'),
            camera = rect('.camera')
          const separate = (a: DOMRect, b: DOMRect) =>
            a.bottom <= b.top + 0.5 ||
            b.bottom <= a.top + 0.5 ||
            a.right <= b.left + 0.5 ||
            b.right <= a.left + 0.5
          return (
            rect('.asset-tabs').bottom <= panel.bottom + 1 &&
            price.height > 0 &&
            price.bottom <= panel.bottom &&
            price.right <= panel.right &&
            separate(title, panel) &&
            separate(camera, title) &&
            separate(camera, panel)
          )
        }),
      )
      .toBe(true)
  }
  await page.setViewportSize({ width: 568, height: 320 })
  await filters.click()
  await page.getByTestId('sector').click()
  await page.locator('.select-wrap .menu button').last().click()
  await filters.click()
  await expect(filters).toHaveAttribute('data-active', 'true')
  await expand.click()
  await expect(snap).toHaveCount(0)
  await expect(tool).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(tool).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 830 })
  await expect(snap).toHaveCount(0)
  await expect(filters).toBeHidden()
  await expect(page.getByTestId('sector')).toBeVisible()
})

test('窄屏和横屏聚焦的楼体居中，均价标记不压住面板，大屏横向可直接核实时间', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 320 })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: '跟 Dottie 三步上手' }).click()
  await page.getByRole('button', { name: /示例 贵州茅台/ }).click()
  const panel = page.locator('#market-asset-panel')
  for (const [width, height] of [
    [480, 320],
    [568, 320],
    [320, 568],
    [740, 390],
    [844, 390],
    [896, 414],
    [520, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(panel.getByTestId('asset-symbol')).toHaveText('600519.SH')
    await expect(page.locator('.vwap-flag')).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(() => {
          const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect()
          const city = document.querySelector<HTMLElement>('[data-testid=city]')!
          const { left, top, right } = city.getBoundingClientRect()
          const [cx, cy] = (city.dataset.focusCenter ?? '').split(',').map(Number)
          const panel = rect('#market-asset-panel'),
            flag = rect('.vwap-flag')
          const maxX = panel.left - left > 100 ? panel.left - 8 : right
          const title = rect('.city-title'),
            camera = rect('.camera')
          return (
            Math.abs(left + cx - (maxX + left) / 2) < 2 &&
            top + cy > title.bottom + 12 &&
            top + cy < camera.top - 12 &&
            flag.right <= maxX &&
            flag.left >= left &&
            flag.bottom <= camera.top &&
            flag.top >= title.bottom
          )
        }),
      )
      .toBe(true)
    if (width > 800) {
      await expect(panel.locator('.price')).toBeInViewport({ ratio: 1 })
      await expect(panel.locator('.source')).toContainText('UTC')
      await expect(panel.locator('.source')).toBeInViewport({ ratio: 1 })
      const filters = page.getByRole('button', { name: '行业、涨跌与楼高' })
      await filters.click()
      await expect(page.getByTestId('sector')).toBeInViewport({ ratio: 1 })
      await filters.click()
    }
  }
  await page.getByTestId('reset-camera').click()
  await expect(page.getByTestId('city')).not.toHaveAttribute('data-other-opacity', '0.5')
})
