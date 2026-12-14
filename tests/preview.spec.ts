import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
test('单文件预览在断网环境下展示四个市场、价高联动和访客外观', async ({ page, context }) => {
  execFileSync(process.execPath, ['tools/preview.mjs'])
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  const path = pathToFileURL('artifacts/MarketVerse-v' + version + '-demo.html').href
  const errors: string[] = [],
    requests: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (request.url() !== path) requests.push(request.url())
  })
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await context.setOffline(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(path)
  const scene = page.locator('#scene')
  await expect(scene).toHaveAttribute('data-ready', 'true')
  const inspect = (w: number) => page.setViewportSize({ width: w, height: w > 600 ? 820 : 850 })
  const capture = async (name: string) => {
    if (process.env.MARKETVERSE_CAPTURE_RC === '1')
      await page.screenshot({
        path: '.cache/rc5-demo-' + name + '.png',
        fullPage: true,
        animations: 'disabled',
      })
  }
  await inspect(1300)
  await expect(page.locator('#motion')).toHaveText('开启动效')
  await expect(page.locator('#count')).toHaveText('25 栋')
  await capture('desktop')
  const height = async () => Number(await scene.getAttribute('data-drawn-height'))
  const original = await height()
  expect(original).toBeGreaterThan(1)
  await page.locator('#shift').fill('25')
  await expect.poll(height).toBeCloseTo(original * 1.25, 3)
  await page.locator('#zero').click()
  await expect.poll(height).toBeCloseTo(original, 3)
  const old = await scene.getAttribute('data-camera')
  await page.getByRole('button', { name: '旋转' }).click()
  await expect.poll(() => scene.getAttribute('data-camera')).not.toBe(old)
  for (const [m, symbol] of [
    ['HK', '0700.HK'],
    ['CN', '600519.SH'],
    ['CRYPTO', 'BTC'],
    ['US', 'NVDA'],
  ]) {
    await page.locator('[data-market="' + m + '"]').click()
    await expect(page.locator('#asset option:checked')).toContainText(symbol)
    await expect(page.locator('#asset option')).toHaveCount(25)
  }
  await page.locator('#time').click()
  await page.locator('#weather').selectOption('rain')
  await page.locator('#privacy').click()
  await expect(page.locator('#private')).toBeHidden()
  await expect(page.locator('#count')).toHaveText('16 栋')
  await page.getByRole('button', { name: '看近景' }).click()
  await expect(page.locator('#building')).not.toHaveText('点选楼体查看造型')
  await page.getByRole('button', { name: '全景' }).click()
  await page.locator('#small').uncheck()
  await page.locator('#flat').uncheck()
  await expect(page.locator('#count')).toHaveText('25 栋')
  await page.locator('#theme').selectOption('1')
  for (const w of [1024, 810, 390, 320]) {
    await inspect(w)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true)
    if (w === 390) await capture('mobile')
  }
  await page.locator('#privacy').click()
  await expect(page.locator('#asset')).toBeVisible()
  await page.reload()
  await expect(scene).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('#small')).toBeChecked()
  expect(requests).toEqual([])
  expect(errors).toEqual([])
})
