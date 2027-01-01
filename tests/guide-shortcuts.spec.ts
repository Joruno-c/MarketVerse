import { expect, test, type Page } from '@playwright/test'

test.use({ contextOptions: { hasTouch: true, reducedMotion: 'reduce' } })
for (const mode of ['cpu', 'webgl'])
  test('在专业图表与 Dottie 之间切换时停下车流，关窗后同一镜头恢复 · ' + mode, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 1366, height: 820 })
    await page.goto('/?renderer=' + mode)
    const city = page.getByTestId('city')
    const clock = async () => Number(await city.getAttribute('data-clock'))
    await expect(city).toHaveAttribute('data-renderer', mode)
    await expect.poll(clock).toBeGreaterThan(0)
    await page.getByRole('button', { name: '专业 K 线', exact: true }).click()
    await page.getByLabel('图表证券').selectOption('NASDAQ:stock:NVDA:USD')
    await expect(page.getByTestId('pro-plot')).toBeVisible()
    const t = await clock()
    await page.getByTitle('询问 Dottie').click()
    await expect(page.getByTestId('dottie')).toBeVisible()
    await page.getByRole('button', { name: '操作索引', exact: true }).click()
    await page.getByLabel('筛选操作索引').fill('NVDA')
    await expect(page.locator('.dt-security')).toContainText('英伟达')
    expect(await clock()).toBe(t)
    await page
      .getByRole('dialog', { name: 'Dottie', exact: true })
      .getByTitle('关闭', { exact: true })
      .click()
    await expect.poll(clock).toBeGreaterThan(t)
    await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  })

test('Dottie 关闭后个人城市恢复播放，主动暂停的行情街区继续静止', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1366, height: 820 })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await expect(page.getByTestId('total')).toBeVisible()
  const city = page.getByTestId('city')
  const clock = async () => Number(await city.getAttribute('data-clock'))
  await expect.poll(clock).toBeGreaterThan(0)
  const motion = page.getByTestId('motion')
  for (const paused of [false, true]) {
    if (paused) {
      await page.getByRole('button', { name: '全球市场', exact: true }).click()
      await expect.poll(clock).toBeGreaterThan(0)
      await page.getByTestId('weather').click()
      await motion.uncheck()
      await page.keyboard.press('Escape')
    }
    await page.getByRole('button', { name: 'Dottie', exact: true }).click()
    await expect(page.getByTestId('dottie')).toBeVisible()
    const t = await clock()
    await page.getByRole('button', { name: '操作索引', exact: true }).click()
    await page.getByLabel('筛选操作索引').fill('持仓')
    expect(await clock()).toBe(t)
    await page
      .getByRole('dialog', { name: 'Dottie', exact: true })
      .getByTitle('关闭', { exact: true })
      .click()
    if (paused) {
      expect(await clock()).toBe(t)
      await page.getByTestId('weather').click()
      await expect(motion).not.toBeChecked()
      await motion.check()
      await page.keyboard.press('Escape')
    }
    await expect.poll(clock).toBeGreaterThan(t)
  }
})

async function screen(page: Page, width = 1280, height = 840) {
  const calls: string[] = []
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== '127.0.0.1' || /^\/(?:__feed|api)\//.test(url.pathname)) {
      calls.push(url.pathname)
      return route.abort()
    }
    return route.continue()
  })
  await page.setViewportSize({ width, height })
  await page.goto('/?renderer=cpu')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  const trigger = page.getByRole('button', { name: 'Dottie', exact: true })
  const dialog = page.getByTestId('dottie')
  const filter = dialog.getByLabel('筛选操作索引')
  const index = dialog.getByRole('button', { name: '操作索引', exact: true })
  const reply = dialog.locator('.dg-reply')
  const noTraffic = () => {
    expect(calls).toEqual([])
    expect(errors).toEqual([])
  }
  return { dialog, filter, reply, trigger, index, noTraffic }
}

test('斜杠搜股票，Ctrl 或 Command 加斜杠直达索引，编辑、弹窗和输入法期间不抢键', async ({
  page,
}) => {
  const { dialog, filter, trigger, index, noTraffic } = await screen(page)
  const search = page.getByPlaceholder('搜索资产代码或名称')
  await trigger.focus()
  await trigger.dispatchEvent('keydown', {
    key: '/',
    ctrlKey: true,
    isComposing: true,
    bubbles: true,
  })
  await trigger.dispatchEvent('keydown', { key: '/', ctrlKey: true, repeat: true, bubbles: true })
  await expect(dialog).toHaveCount(0)
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await search.fill('TSLA')
  await search.press('Control+/')
  await expect(search).toBeFocused()
  await expect(dialog).toHaveCount(0)
  for (const shortcut of ['Control+/', 'Meta+/']) {
    await trigger.focus()
    await trigger.press(shortcut)
    await expect(filter).toBeFocused()
    await filter.fill('TSLA')
    await filter.press('Control+/')
    await expect(filter).toHaveValue('TSLA')
    await dialog.getByRole('button', { name: '返回问答' }).click()
    await index.press(shortcut)
    await expect(filter).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
  }
  await trigger.click()
  await expect(index).toBeVisible()
  await expect(filter).toHaveCount(0)
  noTraffic()
})

test('Dottie 按代码选择股票，先核对身份，明确点击查看后才切换个股', async ({ page }) => {
  const { dialog, filter, reply, index, noTraffic } = await screen(page)
  await page.keyboard.press('Control+/')
  await filter.fill('ｈｋ００７００')
  const button = dialog.getByRole('button', { name: /查看行情.*0700.HK/ })
  await expect(button).toBeVisible()
  await filter.press('ArrowDown')
  await expect(button).toBeFocused()
  await button.press('Enter')
  await expect(reply).toContainText('港股 · 0700.HK')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await index.click()
  await expect(button).toBeFocused()
  await button.press('ArrowDown')
  const chart = dialog.getByRole('button', { name: /查看 K 线.*0700.HK/ })
  await expect(chart).toBeFocused()
  await chart.press('Enter')
  await expect(reply).toContainText('模拟日 K')
  await expect(reply).toContainText('0700.HK')
  await index.click()
  await button.click()
  await reply.getByRole('button', { name: /0700.HK.*查看行情/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
  noTraffic()
})

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [568, 320],
  [1280, 840],
])
  test(
    '索引里的 A 股和港股分别定位，不覆盖草稿，横竖屏操作完整可点 · ' + width,
    async ({ page }) => {
      const { trigger, dialog, filter, reply, index, noTraffic } = await screen(page, width, height)
      await trigger.tap()
      const draft = dialog.getByLabel('向 Dottie 提问', { exact: true })
      await draft.fill('我想看另一只股票')
      await index.tap()
      await filter.fill('工行')
      await filter.press('Enter')
      await expect(filter).toBeFocused()
      const groups = dialog.locator('.dt-security')
      await expect(groups).toHaveCount(2)
      await expect(groups.nth(0)).toContainText('601398.SH')
      await expect(groups.nth(1)).toContainText('1398.HK')
      await expect(groups.first()).toBeInViewport({ ratio: 0.99 })
      expect(
        await dialog.evaluate((el) => {
          const frame = el.closest('dialog')!
          const sheet = el.querySelector('.dg-sheet')!
          const box = frame.getBoundingClientRect()
          return (
            [frame, sheet].every((n) => n.scrollWidth <= n.clientWidth + 1) &&
            Array.from(el.querySelectorAll('.dt-security button')).every(
              (btn) =>
                btn.scrollWidth <= btn.clientWidth + 1 &&
                btn.getBoundingClientRect().left >= box.left &&
                btn.getBoundingClientRect().right <= box.right,
            )
          )
        }),
      ).toBe(true)
      const building = dialog.getByRole('button', { name: /看大楼原型.*1398.HK/ })
      await building.tap()
      await expect(dialog.getByTestId('dottie-landmark')).toContainText('1398.HK')
      await expect(reply).not.toContainText('601398.SH')
      await expect(draft).toHaveValue('我想看另一只股票')
      await index.tap()
      await expect(building).toBeFocused()
      await expect(building).toBeInViewport({ ratio: 0.98 })
      await building.press('Escape')
      await expect(filter).toBeFocused()
      await filter.fill('SH601398')
      await expect(groups).toHaveCount(1)
      await dialog.getByRole('button', { name: /看大楼原型.*601398.SH/ }).tap()
      await expect(dialog.getByTestId('dottie-landmark')).toContainText('601398.SH')
      await expect(draft).toHaveValue('我想看另一只股票')
      await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
      noTraffic()
    },
  )
