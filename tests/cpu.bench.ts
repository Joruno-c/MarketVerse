import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--disable-gpu', '--disable-webgl'] } })
for (const scenario of ['晴夜旋转', '雨夜旋转', '视角静止，车流运行'] as const) {
  test('纯 CPU · ' + scenario, async ({ page, browser }, info) => {
    const orbit = scenario.endsWith('旋转')
    await page.goto(orbit ? '/?benchmark=500' : '/')
    const city = page.getByTestId('city')
    await expect(city).toHaveAttribute('data-ready', 'true')
    await expect(city).toHaveAttribute('data-renderer', 'cpu')
    if (orbit) await expect(city).toHaveAttribute('data-count', '500')
    if (scenario === '雨夜旋转') {
      await page.getByTestId('weather').click()
      await page.getByTestId('weather-rain').click()
      await page.keyboard.press('Escape')
      await expect(city).toHaveAttribute('data-weather', 'rain')
    }
    const start = await city.getAttribute('data-camera')
    const sample = await city.evaluate(async (el) => {
      const buffer = el.querySelector('canvas')!
      if (document.createElement('canvas').getContext('webgl2') !== null)
        throw Error('测试要求禁用 WebGL')
      const raf = () => new Promise<number>((done) => requestAnimationFrame(done))
      const warm = await raf()
      let t = warm
      while (t - warm < 2000) t = await raf()
      const since = t,
        begin = Number(el.dataset.frames),
        sizes = new Set<string>(),
        intervals: number[] = []
      let frame = begin,
        last = t
      while (t - since < 12000) {
        t = await raf()
        const n = Number(el.dataset.frames)
        if (n === frame) continue
        intervals.push(t - last)
        last = t
        frame = n
        sizes.add(buffer.width + '×' + buffer.height)
      }
      const count = frame - begin
      intervals.sort((a, b) => a - b)
      return {
        towers: Number(el.dataset.count),
        frames: count,
        elapsedMs: Math.round(t - since),
        fps: Number(((count * 1000) / (t - since)).toFixed(2)),
        frameMsP95: Math.round(intervals[Math.floor(intervals.length * 0.95)]),
        over100ms: intervals.filter((x) => x > 100).length,
        buffers: [...sizes],
      }
    })
    const report = JSON.stringify({
      scenario,
      browser: browser.version(),
      viewport: page.viewportSize(),
      ...sample,
    })
    console.log(report)
    await info.attach('cpu.json', { body: report, contentType: 'application/json' })
    if (orbit) await expect(city).not.toHaveAttribute('data-camera', start!)
    expect(sample.frames).toBeGreaterThan(0)
  })
}
