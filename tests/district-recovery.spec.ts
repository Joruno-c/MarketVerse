import { expect, test } from '@playwright/test'

test('市值 500 拖动结束后重新选股，恢复细节时不覆盖新市场和新镜头', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/?renderer=cpu#landmarks-HK')
  const city = page.getByTestId('city')
  const scale = page.getByLabel('街区规模')
  const search = page.getByLabel('搜索公司或排名')
  const canvas = city.locator('canvas').first()
  await expect(city).toHaveAttribute('data-renderer', 'cpu')
  await scale.selectOption('500')
  await expect(city).toHaveAttribute('data-count', '500')
  await expect(city).toHaveAttribute('data-settled', 'true')
  const camera = await city.getAttribute('data-camera')
  const painted = () =>
    city.evaluate((el) => {
      const c = el.querySelector('canvas')!
      const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
      let h = 11
      for (let i = 0; i < data.length; i += 4 * 47)
        h = (Math.imul(h, 31) + (data[i] << 16) + (data[i + 1] << 8) + data[i + 2]) | 0
      return { w: c.width, h: c.height, hash: h }
    })
  const first = await painted()
  const spin = async () => {
    const pt = await canvas.evaluate((el) => {
      const r = el.getBoundingClientRect()
      for (const dy of [0.42, 0.57, 0.68])
        for (const dx of [0.32, 0.44, 0.57]) {
          const x = Math.round(r.left + r.width * dx),
            y = Math.round(r.top + r.height * dy)
          if (document.elementFromPoint(x, y) === el) return { x, y }
        }
      throw Error('没有找到可拖动的画布位置')
    })
    await page.mouse.move(pt.x, pt.y)
    await page.keyboard.down('Shift')
    await page.mouse.down()
    await page.mouse.move(pt.x + 92, pt.y, { steps: 6 })
    await expect(city).toHaveAttribute('data-settled', 'false')
    await page.mouse.up()
    await page.keyboard.up('Shift')
  }
  await spin()
  await expect(city).not.toHaveAttribute('data-camera', camera!)
  await expect(city).toHaveAttribute('data-settled', 'true')
  const second = await painted()
  expect(second).toMatchObject({ w: first.w, h: first.h })
  expect(second.hash).not.toBe(first.hash)
  await spin()
  // Change the current selection as soon as the pointer is released.
  await search.fill('0916.HK')
  await expect(city).toHaveAttribute('data-count', '1')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await expect(page.getByTestId('landmark-list')).toContainText('龙源电力')
  await page.getByRole('button', { name: '美股', exact: true }).first().click()
  await search.fill('JCI')
  await expect(page.getByTestId('landmark-list')).toContainText('JCI')
  await expect(city).toHaveAttribute('data-count', '1')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await expect(page.getByTestId('landmark-list')).not.toContainText('0916.HK')
  expect((await painted()).hash).not.toBe(second.hash)
})
