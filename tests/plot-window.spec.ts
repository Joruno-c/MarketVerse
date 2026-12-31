import { expect, test } from '@playwright/test'

test.use({ contextOptions: { hasTouch: true, reducedMotion: 'reduce' } })

for (const [i, symbol, period] of [
  [0, 'NVDA', '月 K'],
  [1, '0700.HK', '分时'],
  [2, '600519.SH', '日 K'],
  [3, 'BTC', '周 K'],
] as const) {
  test('首屏看图和转屏保留时间范围 · ' + symbol + ' · ' + period, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (r) =>
      new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort(),
    )
    await page.setViewportSize({ width: 568, height: 320 })
    await page.goto('/?renderer=cpu')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('跟 Dottie 三步上手').tap()
    const card = page.locator('.dt-practice button').nth(i)
    await expect(card).toHaveAccessibleName(new RegExp(symbol.replace('.', '\\.')))
    await card.tap()
    await button('专业 K 线').tap()
    const plot = page.getByTestId('pro-plot')
    const values = page.getByTestId('pro-values')
    const axis = plot.locator('.pc-axis time')
    const picker = page.getByLabel('图表证券')
    const panel = page.getByTestId('pro-chart')
    await expect(plot).toBeVisible()
    await panel.getByRole('button', { name: period, exact: true }).tap()
    await expect(plot).toHaveAccessibleName(new RegExp(symbol.replace('.', '\\.')))
    await expect(values).toContainText(period === '分时' ? '价格' : '开')
    await expect(values).toContainText('量')
    const last = (await values.locator('time').innerText()).split(' ').at(-1)!
    await expect(axis.last()).toHaveText(last)
    const first = await axis.first().innerText()
    expect(last).not.toBe(first)
    await expect(plot).toBeInViewport({ ratio: 1 })
    await expect(plot.locator('canvas').first()).toBeVisible()
    await plot.press('ArrowLeft')
    const chosen = await plot.getAttribute('aria-valuetext')
    expect(chosen).toBeTruthy()
    expect(chosen).not.toContain(last)
    for (const [width, height] of [
      [480, 320],
      [320, 568],
      [390, 844],
      [844, 390],
      [568, 320],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(plot).toHaveAttribute('aria-valuetext', chosen!)
      await expect(axis.first()).toHaveText(first)
      await expect(axis.last()).toHaveText(last)
      await expect(panel.locator('.pc-origin')).toContainText('离线模拟')
      await expect(plot).toBeInViewport({ ratio: 1 })
      await expect(values).toBeInViewport({ ratio: 1 })
      await expect(picker).toBeInViewport({ ratio: 1 })
      if (height <= 390) {
        await expect(page.locator('.desk-picker b')).toHaveText(symbol)
        await expect(page.locator('.desk-picker > span > span')).toBeVisible()
      }
      await expect
        .poll(() =>
          panel.evaluate((el) => {
            const dialog = el.closest('dialog')!
            const box = (s: string) => el.querySelector(s)!.getBoundingClientRect()
            const v = box('.pc-ohlc'),
              g = box('.pc-canvas')
            const ticks = Array.from(el.querySelectorAll('.pc-axis time'), (e) =>
              e.getBoundingClientRect(),
            )
            return (
              dialog.scrollWidth <= dialog.clientWidth + 1 &&
              g.width >= 230 &&
              g.height >= 144 &&
              (v.bottom <= g.top + 1 || v.left >= g.right - 1) &&
              ticks.length >= 2 &&
              ticks.every(
                (r, j) =>
                  r.left >= g.left - 1 &&
                  r.right <= g.right + 1 &&
                  (j === 0 || r.left > ticks[j - 1].right),
              )
            )
          }),
        )
        .toBe(true)
    }
    await plot.press('End')
    await expect(values.locator('time')).toContainText(last)
    await plot.press('Tab')
    await expect(button('上一个数据点')).toBeFocused()
    await button('MACD').tap()
    await expect(button('MACD')).toHaveAttribute('aria-pressed', 'true')
    await expect(panel.locator('.pc-legend')).toContainText('DEA')
    await expect(axis.last()).toHaveText(last)
    await button('放大图表').tap()
    await expect(axis.first()).not.toHaveText(first)
    await button('全部').tap()
    await expect(axis.last()).toHaveText(last)
    await page.getByTestId('desk-heat').tap()
    await expect(plot).toBeHidden()
    await page.getByTestId('desk-chart').tap()
    await expect(plot).toBeVisible()
    await expect(button('MACD')).toHaveAttribute('aria-pressed', 'true')
    await expect(axis.last()).toHaveText(last)
    expect(errors).toEqual([])
  })
}

test('图表在原鼠标下打开时保留末点，实际移动后再检查旧 K 线', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?renderer=cpu')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('展开行情').click()
  await button('专业 K 线').click()
  const plot = page.getByTestId('pro-plot')
  const axis = plot.locator('.pc-axis time')
  await expect(plot).toHaveAttribute('aria-valuemax', '252')
  await expect(axis.last()).toHaveText('2026-12-11')
  await expect(plot).toHaveAttribute('aria-valuenow', '252')
  const chart = await plot.locator('canvas').first().boundingBox()
  if (!chart) throw Error('没有价格画布')
  const x = chart.x + chart.width * 0.32,
    y = chart.y + chart.height * 0.5
  await page.mouse.move(x - 5, y)
  await page.mouse.move(x, y)
  await expect(plot).not.toHaveAttribute('aria-valuenow', '252')
  const picked = Number(await plot.getAttribute('aria-valuenow'))
  expect(picked).toBeGreaterThan(1)
  await plot.press('ArrowLeft')
  await expect(plot).toHaveAttribute('aria-valuenow', String(picked - 1))
  await plot.press('End')
  await expect(plot).toHaveAttribute('aria-valuenow', '252')
  await expect(plot).toHaveAttribute('aria-valuetext', /^2026-12-11，/)
})
