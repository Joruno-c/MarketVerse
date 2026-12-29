import { test, expect } from '@playwright/test'

test('轻量启动地址不探测 WebGL，不请求行情，重新载入仍使用本机轻量城市', async ({ page }) => {
  const requested: string[] = []
  page.on('request', (request) => {
    if (/\/api\/|\/City\.tsx|\/three\.js|react-three_(drei|fiber)/.test(request.url()))
      requested.push(request.url())
  })
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype
    canvas.getContext = new Proxy(canvas.getContext, {
      apply(target, receiver, args) {
        if (/webgl/i.test(args[0])) document.documentElement.dataset.glProbe = 'yes'
        return Reflect.apply(target, receiver, args)
      },
    })
  })
  await page.goto('/?renderer=cpu')
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await expect(page.locator('html')).not.toHaveAttribute('data-gl-probe', 'yes')
  await page.reload()
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await expect(page.locator('html')).not.toHaveAttribute('data-gl-probe', 'yes')
  expect(requested).toEqual([])
})

test('浏览器提示性能风险时自动使用轻量模式，保留历史位置且不加载精细场景', async ({ page }) => {
  const heavy: string[] = []
  page.on('request', (r) => {
    if (/\/City\.tsx|\/three\.js|react-three_(drei|fiber)/.test(r.url())) heavy.push(r.url())
  })
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype
    canvas.getContext = new Proxy(canvas.getContext, {
      apply(target, receiver, args) {
        if (args[0] === 'webgl2' && args[1]?.failIfMajorPerformanceCaveat) return null
        return Reflect.apply(target, receiver, args)
      },
    })
  })
  await page.goto('/?renderer=auto')
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await page.evaluate(() => history.replaceState({ mvEntry: 'entry-1' }, ''))
  await page.getByTitle('显示设置').click()
  await expect(page.locator('#renderer-note')).toContainText('可能卡顿')
  await page.getByTestId('renderer').selectOption('cpu')
  await expect(page.locator('#renderer-note')).toHaveCount(0)
  expect(await page.evaluate(() => history.state.mvEntry)).toBe('entry-1')
  expect(heavy).toEqual([])
})

test('运行中丢失图形上下文后行情和街区可继续使用，设置可重新检测', async ({ page }) => {
  test.setTimeout(130000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=webgl')
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-renderer', 'webgl', { timeout: 45000 })
  await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await city
    .locator('canvas')
    .first()
    .evaluate((el) => {
      const ext = (el as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context')
      if (!ext) throw Error('浏览器不提供上下文丢失的测试扩展')
      ext.loseContext()
    })
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  await page.getByTestId('market-HK').click()
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await expect(page.getByText('维港之城', { exact: true })).toBeVisible()
  await page.getByTitle('显示设置').click()
  await expect(page.getByTestId('renderer')).toHaveValue('webgl')
  await expect(page.locator('.renderer-preference')).toContainText('轻量')
  await expect(page.locator('#renderer-note')).toContainText('中断')
  await page.getByRole('button', { name: '重新检测' }).click()
  await expect(city).toHaveAttribute('data-renderer', 'webgl', { timeout: 45000 })
  await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await expect(page.locator('.renderer-preference')).toContainText('WebGL')
  await expect(page.locator('#renderer-note')).toHaveCount(0)
})
