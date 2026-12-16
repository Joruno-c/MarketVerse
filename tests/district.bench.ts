import { expect, test, type Locator, type Page } from '@playwright/test'
import { reitBoard } from './reitBoard'

test.use({ launchOptions: { args: ['--disable-gpu', '--disable-webgl'] } })

async function sample(page: Page, city: Locator, drag: boolean) {
  await page.getByTitle('复位视角', { exact: true }).click()
  await expect(city).toHaveAttribute('data-settled', 'true')
  const pos = await city
    .locator('canvas')
    .first()
    .evaluate((canvas, drag) => {
      if (!(canvas instanceof HTMLCanvasElement)) throw Error('未找到街区画布')
      const rect = canvas.getBoundingClientRect()
      for (const u of [0.4, 0.3, 0.6])
        for (const v of [0.5, 0.3, 0.65]) {
          const x = Math.round(rect.left + u * rect.width),
            y = Math.round(rect.top + v * rect.height)
          if (document.elementFromPoint(x, y) !== canvas) continue
          if (drag)
            canvas.addEventListener(
              'pointerdown',
              (e) => {
                canvas.dataset.pointer = String(e.pointerId)
              },
              { once: true },
            )
          return { x, y }
        }
      throw Error('没有找到可操作的楼群画面')
    }, drag)
  await page.mouse.move(pos.x, pos.y)
  if (drag) {
    await page.keyboard.down('Shift')
    await page.mouse.down()
  }
  try {
    // Schedule locally so the browser automation transport does not throttle input.
    return await city.evaluate(
      async (root, { pos, drag }) => {
        const canvas = root.querySelector('canvas')!
        const pointerId = Number(canvas.dataset.pointer)
        if (drag && !canvas.hasPointerCapture(pointerId)) throw Error('未捕获鼠标指针')
        const warm = performance.now()
        const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve))
        const intervals: number[] = [],
          camera: number[] = []
        let start = 0,
          first = 0,
          current = 0,
          last = 0,
          zoom = 0
        for (;;) {
          const t = await raf()
          const phase = ((t - warm) * Math.PI) / 1450
          if (t - warm >= 2000) {
            const frame = Number(root.dataset.frames)
            if (!start) {
              start = last = t
              first = current = frame
            }
            if (frame !== current) {
              intervals.push(t - last)
              last = t
              current = frame
              camera.push(Number(root.dataset.camera?.split(',')[drag ? 0 : 2]))
            }
            if (t - start >= 5500) {
              intervals.sort((a, b) => a - b)
              return {
                size: Number(root.dataset.count),
                action: drag ? '拖动' : '缩放',
                frames: current - first,
                elapsedMs: Math.round(t - start),
                fps: +(((current - first) * 1000) / (t - start)).toFixed(2),
                p95: intervals[Math.floor(intervals.length * 0.95)],
                over100ms: intervals.filter((n) => n > 100).length,
                range: Math.max(...camera) - Math.min(...camera),
              }
            }
          }
          if (drag)
            canvas.dispatchEvent(
              new PointerEvent('pointermove', {
                pointerId,
                buttons: 1,
                bubbles: true,
                pointerType: 'mouse',
                clientX: pos.x + 114 * Math.sin(phase),
                clientY: pos.y + 25 * Math.sin(2 * phase),
              }),
            )
          else {
            const next = 0.29 * Math.sin(phase)
            canvas.dispatchEvent(
              new WheelEvent('wheel', {
                bubbles: true,
                cancelable: true,
                clientX: pos.x,
                clientY: pos.y,
                deltaY: (zoom - next) / 0.0012,
              }),
            )
            zoom = next
          }
        }
      },
      { pos, drag },
    )
  } finally {
    if (drag) {
      await page.mouse.up()
      await page.keyboard.up('Shift')
    }
  }
}

test('禁用 GPU 并降低 CPU 速度，混合九种建筑的街区可拖动、缩放、恢复细节', async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(150000)
  const calls: string[] = []
  const board = reitBoard(500)
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === baseURL) {
      if (url.pathname === '/api/world/CN/board') return route.fulfill({ json: board })
      if (!url.pathname.startsWith('/api/')) return route.continue()
    }
    calls.push(url.pathname)
    return route.abort()
  })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto('/#atlas-CN')
  await page.locator('[data-name="房地产"]').click()
  await page.evaluate(() => document.fonts.ready)
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  expect(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))).toBe(
    false,
  )
  const results = []
  for (const size of [25, 500]) {
    await page.getByLabel('每区数量').selectOption(String(size))
    await expect(city).toHaveAttribute('data-count', String(size))
    await expect(city).toHaveAttribute('data-settled', 'true')
    const width = () =>
      city
        .locator('canvas')
        .first()
        .evaluate((c) => (c as HTMLCanvasElement).width)
    const fullWidth = await width()
    for (const drag of [true, false]) {
      const result = await sample(page, city, drag)
      expect(result.size).toBe(size)
      expect(result.frames).toBeGreaterThan(0)
      expect(result.range).toBeGreaterThan(0.1)
      await expect(city).toHaveAttribute('data-settled', 'true')
      expect(await width()).toBe(fullWidth)
      results.push({ ...result, p95: +result.p95.toFixed(1) })
    }
  }
  expect(calls).toEqual([])
  const report = JSON.stringify({
    browser: browser.version(),
    viewport: page.viewportSize(),
    results,
  })
  console.log(report)
  await info.attach('district.json', { body: report, contentType: 'application/json' })
})
