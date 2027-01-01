import { expect, test, type Page } from '@playwright/test'

test.use({ contextOptions: { hasTouch: true, reducedMotion: 'reduce' } })

async function preview(page: Page, width = 390, height = 844) {
  const calls: string[] = [],
    issues: string[] = [],
    renderers: string[] = []
  page.on('pageerror', (err) => issues.push(err.message))
  await page.route('**/*', (r) => {
    const url = new URL(r.request().url())
    if (
      url.hostname !== '127.0.0.1' ||
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/__feed/')
    ) {
      calls.push(url.pathname)
      return r.abort()
    }
    if (url.pathname.includes('practiceStudio')) renderers.push(url.pathname)
    return r.continue()
  })
  await page.setViewportSize({ width, height })
  await page.goto('/?renderer=cpu')
  const dialog = page.getByTestId('dottie')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const samples = dialog.locator('canvas.dt-sample')
  const verify = () => {
    expect(issues).toEqual([])
    expect(calls).toEqual([])
  }
  return { dialog, button, samples, verify, renderers }
}

test('上手只在有空间时按需画四个模型，转屏和更新报价不会重画，选股不联网', async ({ page }) => {
  const { dialog, button, samples, verify, renderers } = await preview(page, 568, 320)
  await expect(button('Dottie').locator('svg.dottie-mark')).toBeVisible()
  await button('跟 Dottie 三步上手').tap()
  await expect(samples).toHaveCount(4)
  await expect(samples.first()).toBeHidden()
  await expect(samples.first()).toHaveAttribute('width', '1')
  expect(renderers).toEqual([])
  const names = ['NVDA', '0700.HK', '600519.SH', 'BTC']
  const check = async () => {
    const colors = await samples.evaluateAll((nodes) =>
      nodes.map((node) => {
        const c = node as HTMLCanvasElement
        const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        const shades = new Set<number>()
        for (let i = 0; i < data.length; i += 32)
          shades.add((data[i] << 16) + (data[i + 1] << 8) + data[i + 2])
        return { symbol: c.dataset.sample, shades: shades.size }
      }),
    )
    expect(colors.map((q) => q.symbol)).toEqual(names)
    expect(colors.every((q) => q.shades > 100)).toBe(true)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const shown = dialog.locator('canvas.dt-sample[data-sample]')
  await expect(shown).toHaveCount(4)
  await check()
  await samples.evaluateAll((nodes) => {
    for (const el of nodes) {
      const c = el as HTMLCanvasElement
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#ff00fe'
      ctx.fillRect(0, 0, 1, 1)
    }
  })
  for (const [width, height] of [
    [360, 680],
    [320, 568],
    [480, 320],
    [412, 860],
    [1280, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(button('下一步')).toBeInViewport({ ratio: 0.99 })
    await expect(button('打开行情表')).toBeInViewport({ ratio: 0.99 })
    await expect(dialog.getByRole('button', { name: /聚焦港股示例/ })).toBeInViewport({
      ratio: 0.99,
    })
    const fits = await dialog.evaluate((d) => {
      const host = d.closest('dialog')!
      return (
        host.scrollWidth <= host.clientWidth + 1 &&
        Array.from(d.querySelectorAll('.dt-practice button strong')).every(
          (el) => el.scrollWidth <= el.clientWidth + 1,
        )
      )
    })
    expect(fits).toBe(true)
  }
  await expect(shown).toHaveCount(4)
  expect(
    await samples.evaluateAll((nodes) =>
      nodes.map((c) =>
        Array.from((c as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, 1, 1).data),
      ),
    ),
  ).toEqual(names.map(() => [255, 0, 254, 255]))
  await samples.nth(1).evaluate((c) => c.parentElement!.click())
  await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
  await button('继续 Dottie 上手指引').tap()
  await expect(dialog.locator('.dt-tour-stop')).toContainText('0700.HK')
  verify()
})
test('装饰画布失效仍可选股，图例不会阻塞 K 线', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, self: HTMLCanvasElement, args) {
        if (self.classList.contains('dt-sample')) {
          self.dataset.probe = 'unavailable'
          throw Error('unavailable')
        }
        return Reflect.apply(target, self, args)
      },
    })
  })
  const { dialog, button, verify } = await preview(page)
  await button('跟 Dottie 三步上手').tap()
  await expect(dialog.locator('.dt-practice button')).toHaveCount(4)
  await expect(dialog.locator('canvas.dt-sample[data-probe="unavailable"]')).toHaveCount(4)
  await expect(dialog.locator('canvas.dt-sample[data-sample]')).toHaveCount(0)
  await dialog.getByRole('button', { name: /聚焦美股示例/ }).tap()
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await expect(button('专业 K 线')).toBeVisible()
  verify()
})

test('操作索引按方向键浏览，回到搜索或跳至首尾，不改市场和镜头', async ({ page }) => {
  const { dialog, button, verify } = await preview(page, 1280, 812)
  const target = page.getByTestId('city')
  await expect(target).toHaveAttribute('data-settled', 'true')
  const camera = await target.getAttribute('data-camera')
  await button('Dottie').click()
  await button('操作索引').click()
  const filter = dialog.getByLabel('筛选操作索引')
  const rows = dialog.locator('.dt-index section button')
  await expect(rows).toHaveCount(29)
  await filter.press('ArrowUp')
  await expect(rows.last()).toBeFocused()
  await expect(rows.last()).toBeInViewport({ ratio: 0.98 })
  await page.keyboard.press('Home')
  await expect(rows.first()).toBeFocused()
  await expect(rows.first()).toBeInViewport({ ratio: 0.98 })
  await page.keyboard.press('ArrowUp')
  await expect(filter).toBeFocused()
  await filter.fill('城市与视角')
  await filter.dispatchEvent('keydown', { key: 'ArrowDown', isComposing: true })
  await expect(filter).toBeFocused()
  await filter.press('ArrowDown')
  await expect(rows.first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(rows.nth(1)).toBeFocused()
  await page.keyboard.press('End')
  await expect(rows.last()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(filter).toBeFocused()
  await expect(filter).toHaveValue('城市与视角')
  await expect(target).toHaveAttribute('data-camera', camera!)
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  verify()
})
test('索引未命中可以轻触带回提问，草稿不被覆盖也不主动发送', async ({ page }) => {
  const { dialog, button, verify } = await preview(page)
  await button('Dottie').tap()
  const input = dialog.getByLabel('向 Dottie 提问', { exact: true })
  const first = '请解释这条路的名字'
  for (const hasDraft of [false, true]) {
    await button('操作索引').tap()
    const filter = dialog.getByLabel('筛选操作索引')
    await filter.fill(hasDraft ? '未编入的功能名称' : first)
    const action = button(hasDraft ? '回到草稿' : '填入提问框')
    await expect(action).toBeInViewport({ ratio: 0.98 })
    await action.tap()
    await expect(input).toBeFocused()
    await expect(input).toHaveValue(first)
    await expect(dialog.locator('.dg-reply')).not.toContainText(first)
  }
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(first)
  verify()
})
