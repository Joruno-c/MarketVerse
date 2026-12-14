import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function ready(page: Page) {
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await page.evaluate(() => document.fonts.ready)
  return city
}
async function frames(page: Page) {
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  )
}
async function photo(page: Page, w: number, h: number) {
  const id = (name: string) => page.getByTestId(name)
  await id('shutter').click()
  const image = id('photo-preview')
  await expect(image).toBeVisible()
  const sampled = await image.evaluate(async (el: HTMLImageElement) => {
    await el.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(el, 0, 0, 32, 32)
    return new Set(new Uint32Array(ctx.getImageData(0, 0, 32, 32).data.buffer)).size
  })
  expect(sampled).toBeGreaterThan(40)
  const get = page.waitForEvent('download')
  await id('download-photo').click()
  const file = await get
  const data = await readFile(await file.path())
  expect(data.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([w, h])
  expect(file.suggestedFilename()).toMatch(/^MarketVerse-skyline-\d+\.png$/)
  await page.getByText('继续拍摄').click()
  await expect(image).toHaveCount(0)
}
test('城市摄影可暂停和恢复车流，退出取景保持原视角和本机离线', async ({ page }) => {
  const external: string[] = []
  page.on('request', (r) => {
    if (r.url().startsWith('http') && !r.url().startsWith('http://127.0.0.1:'))
      external.push(r.url())
  })
  const id = (name: string) => page.getByTestId(name)
  await page.goto('/')
  const city = await ready(page)
  await id('photo').click()
  await expect(id('viewfinder')).toBeVisible()
  const clock = await city.getAttribute('data-clock')
  await expect(city).not.toHaveAttribute('data-clock', clock!)
  await id('pause-motion').click()
  await frames(page)
  const paused = await city.getAttribute('data-clock')
  await page.waitForTimeout(180)
  await expect(city).toHaveAttribute('data-clock', paused!)
  await id('pause-motion').click()
  await expect(city).not.toHaveAttribute('data-clock', paused!)
  await page.keyboard.press('Escape')
  await expect(id('photo')).toBeVisible()
  expect(external).toEqual([])
})
test('在时间轴取景，切换昼夜与五种天气，拍摄竖幅胶片，退出回到同一笔', async ({ page }) => {
  const id = (name: string) => page.getByTestId(name)
  await page.goto('/')
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await id('replay').click()
  await id('timeline').fill('6')
  await expect(id('frame-title')).toHaveText('新建 · VOO')
  const total = await id('replay-total').textContent()
  await id('photo').click()
  const city = await ready(page)
  await expect(city).toHaveAttribute('data-count', '6')
  await expect(id('timeline')).toBeHidden()
  await id('day').click()
  await id('weather').click()
  for (const weather of ['cloudy', 'snow', 'fog', 'clear', 'rain']) {
    await id('weather-' + weather).click()
    await expect(city).toHaveAttribute('data-weather', weather)
    await frames(page)
  }
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByLabel('画幅', { exact: true }).selectOption('9:16')
  await page.getByLabel('色调').selectOption('film')
  await page.getByTitle('隐藏楼体标识').click()
  await expect(page.getByTitle('显示楼体标识')).toBeVisible()
  await expect(id('viewfinder')).toHaveCSS('width', '540px')
  const start = (await city.getAttribute('data-camera'))!
  await photo(page, 1080, 1920)
  await expect(city).toHaveAttribute('data-camera', start)
  await page.keyboard.press('Escape')
  await expect(id('timeline')).toBeVisible()
  await expect(id('timeline')).toHaveValue('6')
  await expect(id('replay-total')).toHaveText(total!)
  await expect(city).toHaveAttribute('data-view', 'city')
  await id('replay-close').click()
  await expect(id('total')).toHaveText('$161,760.43')
})
test('小屏减少动态效果和横幅俯拍，拍摄后恢复视口', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const id = (name: string) => page.getByTestId(name)
  const city = await ready(page)
  const initial = (await city.getAttribute('data-camera'))!
  await id('zoom-in').click()
  await expect(city).not.toHaveAttribute('data-camera', initial)
  const orbit = (await city.getAttribute('data-camera'))!
  await id('weather').click()
  await id('weather-snow').click()
  await expect(id('motion')).toBeDisabled()
  await page.getByTitle('关闭天气面板').click()
  await expect(city).toHaveAttribute('data-clock', '0.000')
  await id('photo').click()
  await expect(id('pause-motion')).toBeDisabled()
  await page.getByLabel('画幅', { exact: true }).selectOption('16:9')
  await page.getByLabel('照片长边').selectOption('2560')
  await frames(page)
  const size = () =>
    city.locator('canvas').evaluate((el: HTMLCanvasElement) => [el.width, el.height])
  await expect.poll(size).toEqual([390, 844])
  const before = await size()
  await photo(page, 2560, 1440)
  expect(await size()).toEqual(before)
  await id('leave-view').click()
  await expect(id('photo')).toBeVisible()
  await expect(city).toHaveAttribute('data-camera', orbit)
})
