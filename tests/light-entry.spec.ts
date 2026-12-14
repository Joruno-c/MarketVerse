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
