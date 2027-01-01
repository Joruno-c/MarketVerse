import { expect, test, type Page } from '@playwright/test'

test.use({ contextOptions: { hasTouch: true, reducedMotion: 'reduce' } })
async function street(page: Page, renderer: 'cpu' | 'webgl', width: number, height: number) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/shader error|INVALID_OPERATION|VALIDATE_STATUS|WebGLProgram/i.test(m.text()))
      errors.push(m.text().slice(0, 190))
  })
  await page.route('**/*', (route) => {
    const dest = new URL(route.request().url())
    if (dest.hostname !== '127.0.0.1' || /^\/(?:api|__feed)\//.test(dest.pathname)) {
      errors.push(dest.pathname)
      return route.abort()
    }
    return route.continue()
  })
  await page.setViewportSize({ width, height })
  await page.goto('/?renderer=' + renderer + '#landmarks-HK', { waitUntil: 'domcontentloaded' })
  const city = page.getByTestId('city')
  const scene = page.locator('.lm-scene')
  const select = page.getByLabel('搜索公司或排名')
  const inspect = scene.getByRole('button', { name: '等高看造型' })
  const back = scene.getByRole('button', { name: '看市值 · 恢复原楼高' })
  const quote = page.getByTestId('landmark-list')
  const ask = page.getByRole('button', { name: '问 Dottie' })
  const dialog = page.getByRole('dialog', { name: 'Dottie · 街区向导' })
  const ready = async () => {
    await expect(city).toHaveAttribute('data-ready', 'true')
    await expect(city).toHaveAttribute('data-settled', 'true')
    await expect(city).toHaveAttribute('data-camera', /.+/)
    return (await city.getAttribute('data-camera'))!
  }
  const fit = async () => {
    await expect(scene.locator('.lm-form button')).toBeInViewport({ ratio: 1 })
    expect(
      await scene.evaluate((el) => {
        const box = el.getBoundingClientRect()
        const button = el.querySelector('.lm-form button')!.getBoundingClientRect()
        const form = el.querySelector('.lm-form')!.getBoundingClientRect()
        const node = document.elementFromPoint(
          button.x + button.width / 2,
          button.y + button.height / 2,
        )
        return (
          !!node?.closest('.lm-form button') &&
          form.left >= box.left &&
          form.right <= box.right &&
          Array.from(el.querySelectorAll('.lm-toggle,.lm-dock,.lm-heading')).every((other) => {
            const r = other.getBoundingClientRect()
            return (
              !r.width ||
              r.right <= form.left ||
              r.left >= form.right ||
              r.y >= form.bottom ||
              r.bottom <= form.y + 1
            )
          })
        )
      }),
    ).toBe(true)
  }
  await expect(city).toHaveAttribute('data-renderer', renderer)
  await ready()
  return { city, scene, select, inspect, back, quote, ready, fit, ask, dialog, errors }
}

for (const [mode, width, height] of [
  ['cpu', 320, 568],
  ['cpu', 390, 844],
  ['cpu', 568, 320],
  ['webgl', 1280, 836],
  ['webgl', 844, 390],
] as const) {
  test('单栋看造型不改变排名或估值，恢复旋转后的镜头 · ' + mode + ' ' + width, async ({ page }) => {
    const { city, scene, select, inspect, back, quote, ready, fit, errors } = await street(
      page,
      mode,
      width,
      height,
    )
    await expect(inspect).toHaveCount(0)
    await select.fill('hk00700')
    await expect(city).toHaveAttribute('data-count', '1')
    await expect(city).toHaveAttribute('data-exterior', 'HKEX:stock:0700.HK:HKD')
    await expect(scene).toHaveAttribute('data-scale', 'cap')
    await expect(quote).toContainText('0700.HK')
    const amount = await quote.textContent()
    const before = await ready()
    await page.getByTitle('旋转 45 度', { exact: true }).click()
    await expect(city).not.toHaveAttribute('data-camera', before)
    const turned = await ready()
    await fit()
    await inspect.tap()
    await expect(scene).toHaveAttribute('data-scale', 'model')
    await expect(scene.getByRole('status').filter({ hasText: '等高模型' })).toContainText(
      '仅看造型',
    )
    await expect(city).not.toHaveAttribute('data-camera', turned)
    await ready()
    await fit()
    await expect(quote).toHaveText(amount!)
    await expect(select).toHaveValue('hk00700')
    await page.getByTitle('重置视角', { exact: true }).click()
    await page.getByTitle('放大', { exact: true }).click()
    await ready()
    await back.tap()
    await expect(scene).toHaveAttribute('data-scale', 'cap')
    await expect(city).toHaveAttribute('data-camera', turned)
    await expect(quote).toHaveText(amount!)
    await inspect.click()
    await select.fill('0916.HK')
    await expect(scene).toHaveAttribute('data-scale', 'cap')
    await expect(city).toHaveAttribute('data-exterior', 'HKEX:stock:0916.HK:HKD')
    await expect(quote).toContainText('0916.HK')
    await select.clear()
    await expect(inspect).toHaveCount(0)
    await expect(city).toHaveAttribute('data-count', '25')
    expect(errors).toEqual([])
  })
}

for (const mode of ['webgl', 'cpu'] as const)
  test('Dottie 能说明统一楼高并按明确指令切换，退出后回到同一街区 · ' + mode, async ({ page }) => {
    const { city, scene, select, inspect, back, quote, ready, fit, ask, dialog, errors } =
      await street(page, mode, 1280, 840)
    const stock = quote.getByRole('button', { name: /0700.HK/ })
    await stock.click()
    await expect(city).toHaveAttribute('data-other-opacity', '0.5')
    const camera = await ready()
    const number = page.locator('.lm-grade span').first()
    const capHeight = await number.textContent()
    await expect(number).toContainText('相对高度')
    await ask.click()
    const question = dialog.getByLabel('向 Dottie 询问街区')
    for (const str of ['不要等高看造型', 'NOTASTOCK 等高看造型', '这栋楼能买吗']) {
      await question.fill(str)
      await question.press('Enter')
      await expect(dialog.getByRole('button', { name: '等高看造型' })).toHaveCount(0)
    }
    await question.fill('帮我打开等高模型')
    await question.press('Enter')
    await expect(dialog.getByRole('status')).toContainText('0700.HK')
    await expect(scene).toHaveAttribute('data-scale', 'cap')
    await dialog.getByRole('button', { name: '等高看造型' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(city).toHaveAttribute('data-count', '1')
    await expect(city).toHaveAttribute('data-exterior', 'HKEX:stock:0700.HK:HKD')
    await expect(city).not.toHaveAttribute('data-camera', camera)
    await expect(number).toHaveText(capHeight!)
    await fit()
    await ask.click()
    await dialog.getByRole('button', { name: '楼高和排名' }).click()
    await expect(dialog.getByRole('status')).toContainText('不反映市值')
    await expect(dialog.getByRole('status')).toContainText('0700.HK')
    await dialog.getByRole('button', { name: '恢复市值楼高' }).click()
    await expect(stock).toHaveAttribute('aria-pressed', 'true')
    await expect(city).toHaveAttribute('data-count', '25')
    await expect(city).toHaveAttribute('data-other-opacity', '0.5')
    await expect(city).toHaveAttribute('data-camera', camera)
    await expect(number).toHaveText(capHeight!)
    await inspect.click()
    await expect(back).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(city).toHaveAttribute('data-count', '25')
    await expect(city).toHaveAttribute('data-camera', camera)
    await expect(select).toHaveValue('')
    expect(errors).toEqual([])
  })
