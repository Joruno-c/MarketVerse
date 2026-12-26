import { test, expect } from '@playwright/test'
import { baseSize } from '../packages/city-engine/src/growth'
for (const renderer of ['cpu', 'webgl'])
  test('同一楼的四档量价组合，核对目标和稳定画面 · ' + renderer, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/?renderer=' + renderer + '#growth')
    const city = page.getByTestId('city'),
      label = page.getByTestId('label-NVDA')
    await expect(city).toHaveAttribute('data-renderer', renderer)
    await expect(city).toHaveAttribute('data-ready', 'true')
    const value = async (key: string) => {
      const raw = await label.getAttribute('data-' + key)
      return raw ? Number(raw) : NaN
    }
    // The first four fixtures have a fixed 600 billion reference cap.
    const base = baseSize('US', 600e9)
    await expect(label).toHaveAttribute('data-grade', '4')
    for (const i of [0, 1, 2, 3]) {
      await page.getByTestId('preset-' + i).click()
      const ratio = i < 2 ? 1.3456 : 0.7056
      const busy = Math.log1p(i % 2 ? 0.25 : 4.6) / Math.log(6)
      expect((await value('height')) / base).toBeCloseTo(ratio, 5)
      expect(await value('busy')).toBeCloseTo(busy, 5)
      const luxury = 0.5 + 2.5 * Math.log(i < 2 ? 1.16 : 0.84)
      expect(await value('luxury')).toBeCloseTo(luxury, 5)
      const grade = i < 2 ? 4 : 0
      // Even with reduced motion a new financial grade needs five seconds.
      if (i === 2) expect(await value('grade')).toBe(4)
      await expect(label).toHaveAttribute('data-grade', String(grade), { timeout: 12000 })
      await expect(city).toHaveAttribute('data-settled', 'true')
      for (const [key, target, scale] of [
        ['height', ratio, base],
        ['busy', busy, 1],
        ['luxury', luxury, 1],
        ['grade', grade, 1],
      ] as const) {
        await expect
          .poll(async () => {
            const v = await city.getAttribute('data-drawn-' + key)
            return v ? Math.abs(Number(v) / scale - target) : Infinity
          })
          .toBeLessThanOrEqual(key === 'grade' ? 0 : 0.005)
      }
      await expect(city).toHaveAttribute('data-renderer', renderer)
    }
  })
