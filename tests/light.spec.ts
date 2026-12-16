import { test, expect } from '@playwright/test'
test.use({ launchOptions: { args: ['--disable-gpu', '--disable-webgl'] } })
test('禁用 WebGL 后自动选择轻量模式，拖动、右键平移、降雨和照片均可用', async ({ page }) => {
  const id = (n: string) => page.getByTestId(n)
  const failures: string[] = [],
    requests: string[] = []
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('request', (r) => requests.push(r.url()))
  await page.goto('/')
  const city = id('city')
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  await expect(city).toHaveAttribute('data-settled', 'true')
  expect(
    await page.evaluate(() => document.createElement('canvas').getContext('webgl2') === null),
  ).toBe(true)
  expect(
    requests.filter((s) => /\/City\.tsx|\/three\.js|react-three_(drei|fiber)/.test(s)),
  ).toEqual([])
  const camera = async () => (await city.getAttribute('data-camera'))!
  if (process.env.MARKETVERSE_CAPTURE === '1') await page.screenshot({ path: '.cache/light8.png' })
  for (const button of ['left', 'right'] as const) {
    const before = await camera()
    await page.mouse.move(605, 411)
    if (button === 'left') await page.keyboard.down('Shift')
    await page.mouse.down({ button })
    await page.mouse.move(733, 457, { steps: 8 })
    await page.mouse.up({ button })
    if (button === 'left') await page.keyboard.up('Shift')
    await expect(city).not.toHaveAttribute('data-camera', before)
    await expect(city).toHaveAttribute('data-settled', 'true')
    const now = (await camera()).split(',')
    expect(now[button === 'left' ? 0 : 3]).not.toBe(before.split(',')[button === 'left' ? 0 : 3])
  }
  await id('weather').click()
  await id('weather-rain').click()
  await page.keyboard.press('Escape')
  await expect(city).toHaveAttribute('data-weather', 'rain')
  await expect(city).toHaveAttribute('data-vehicles', /^[1-9]/)
  await expect(city).toHaveAttribute('data-pedestrians', /^[1-9]/)
  await id('photo').click()
  await id('shutter').click()
  await expect(id('photo-preview')).toBeVisible()
  expect(failures).toEqual([])
})
test('无图形上下文时手动选精细仍安全回退，减少动效时闲置停止绘制', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=webgl')
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  await expect(city).toHaveAttribute('data-ready', 'true')
  await page.waitForTimeout(450)
  const n = await city.getAttribute('data-frames')
  await page.waitForTimeout(400)
  await expect(city).toHaveAttribute('data-frames', n!)
  await page.getByTestId('zoom-in').click()
  await expect(city).not.toHaveAttribute('data-frames', n!)
  await expect(city).toHaveAttribute('data-clock', '0.000')
})
