import { expect, test } from '@playwright/test'

for (const quality of ['默认', '节能', '雨夜', '500 栋动态调试'])
  test(
    quality.startsWith('500')
      ? quality + '、车流和分时切换'
      : quality + '画质下 500 栋模拟建筑连续旋转时的 WebGL 帧率',
    async ({ page, browser }, testInfo) => {
      const growth = quality.startsWith('500')
      await page.goto(growth ? '/?renderer=webgl#growth' : '/?benchmark=500&renderer=webgl')
      if (growth) await page.getByTestId('size-500').click()
      const city = page.getByTestId('city')
      await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45_000 })
      await expect(city).toHaveAttribute('data-count', '500')
      if (quality === '雨夜') {
        await page.getByTestId('weather').click()
        await page.getByTestId('weather-rain').click()
        await page.keyboard.press('Escape')
        await expect(city).toHaveAttribute('data-weather', 'rain')
      }
      if (quality === '节能') {
        await page.getByTitle('显示设置').click()
        await page.getByRole('checkbox', { name: '高画质' }).uncheck()
        await page.keyboard.press('Escape')
        await expect
          .poll(() => city.locator('canvas').evaluate((n) => (n as HTMLCanvasElement).width))
          .toBeLessThan(950)
        await expect(city).toHaveAttribute('data-ready', 'true')
      }
      if (growth) {
        await page.getByTestId('lab-pick').selectOption('499')
        await page.getByTestId('preset-2').click()
        await expect(page.getByTestId('lab-return')).toHaveText('-16.00%')
        await page.getByTestId('lab-reset').click()
        await page.getByTestId('lab-insights').click()
        await expect(city).toHaveAttribute('data-volatility', /.+/)
        await page.getByRole('button', { name: '自动轮播' }).click()
        await expect(page.getByTestId('lab-rvol')).toHaveText('0.25×', { timeout: 30000 })
      }
      const camera = await city.getAttribute('data-camera')
      const results = await city.locator('canvas').evaluate(async (node) => {
        if (!(node instanceof HTMLCanvasElement)) throw new Error('缺少 3D 画布')
        const gl = node.getContext('webgl2')
        if (!gl) throw new Error('无法获取 WebGL2 上下文')

        // Count RAF intervals containing at least one WebGL draw on the city canvas.
        // Idle callbacks, chart updates and secondary render passes are not frames.
        let calls = 0
        const methods = [
          'drawArrays',
          'drawElements',
          'drawArraysInstanced',
          'drawElementsInstanced',
        ] as const
        for (const method of methods) {
          Object.defineProperty(gl, method, {
            configurable: true,
            value: new Proxy(gl[method], {
              apply(target, receiver, args) {
                calls++
                return Reflect.apply(target, receiver, args)
              },
            }),
          })
        }
        const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve))
        const warmup = await nextFrame()
        let now = warmup
        while (now - warmup < 2000) now = await nextFrame()
        const start = now
        const dimensions = new Set<string>()
        let frames = 0
        let drawCalls = 0
        while (now - start < 6000) {
          calls = 0
          now = await nextFrame()
          if (calls > 0) {
            frames++
            dimensions.add(gl.drawingBufferWidth + '×' + gl.drawingBufferHeight)
          }
          drawCalls += calls
        }
        for (const method of methods) Reflect.deleteProperty(gl, method)
        const info = gl.getExtension('WEBGL_debug_renderer_info')
        return {
          renderer: gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
          buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          sampledBuffers: Array.from(dimensions),
          elapsedMs: Math.round(now - start),
          frames,
          fps: Number(((1000 * frames) / (now - start)).toFixed(2)),
          drawCallsPerFrame: frames ? Math.round(drawCalls / frames) : 0,
        }
      })

      const report = JSON.stringify(
        {
          quality,
          browser: browser.version(),
          viewport: page.viewportSize(),
          buildings: 500,
          ...results,
        },
        null,
        2,
      )
      console.log(report)
      await testInfo.attach('benchmark.json', { body: report, contentType: 'application/json' })
      expect(results.frames).toBeGreaterThan(0)
      if (growth) {
        await expect(page.getByTestId('lab-return')).toHaveText('-16.00%', { timeout: 20000 })
        await page.getByRole('button', { name: '暂停轮播' }).click()
      } else expect(await city.getAttribute('data-camera')).not.toBe(camera)
    },
  )
