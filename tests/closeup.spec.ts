import { test, expect, type Locator } from '@playwright/test'

const raster = (el: Locator) =>
  el.evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    const shades = new Set<number>()
    let n = 0
    for (let i = 0; i < data.length; i += 4 * 31) {
      const color = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]
      shades.add(color)
      n = (Math.imul(n, 31) + color) | 0
    }
    return { shades: shades.size, n }
  })

test('基座的入口牌可以单独关闭，转一周后图样稳定，明确关闭的偏好可带入特写', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 810 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu')
  const study = page.getByTestId('building-study')
  await study.locator('summary').click()
  await study.getByRole('button', { name: '实景取材' }).click()
  const small = study.getByRole('img')
  await expect(small).toHaveAccessibleName(/三角天窗谷/)
  const open = study.getByRole('button', { name: '打开建筑特写' })
  await open.click()
  const view = page.getByRole('dialog', { name: 'NVDA · 建筑特写' })
  const plate = view.getByTitle('显示楼体标识')
  const picture = view.getByRole('img')
  await view.getByRole('button', { name: '基座' }).click()
  await expect(picture).toHaveAccessibleName(/基座.*入口楼牌可见/)
  const marked = await raster(picture)
  await plate.click()
  await expect(picture).not.toHaveAccessibleName(/入口楼牌/)
  const clear = await raster(picture)
  expect(clear.n).not.toEqual(marked.n)
  await plate.click()
  await expect.poll(() => raster(picture)).toEqual(marked)
  for (let i = 0; i < 8; i++) await picture.press('ArrowRight')
  await expect(picture).toHaveAccessibleName(/已旋转 0 度/)
  await expect.poll(() => raster(picture)).toEqual(marked)
  await view.getByRole('button', { name: '关闭建筑特写' }).click()
  const badge = study.getByTitle('显示楼体标识')
  await badge.click()
  await badge.click()
  await open.click()
  await expect(plate).toHaveAttribute('aria-pressed', 'false')
  await view.getByRole('button', { name: '基座' }).click()
  await expect.poll(() => raster(picture)).toEqual(clear)
})

test('特写从小图接续角度、楼牌和昼夜，四个镜头分别绘制，关闭后保持原样', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 840 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=webgl')
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-ready', 'true')
  const study = page.getByTestId('building-study')
  await study.locator('summary').click()
  await study.getByRole('button', { name: '实景取材' }).click()
  await study.getByTitle('显示楼体标识').click()
  await study.getByTitle('切换到夜间模型').click()
  const small = study.getByRole('img')
  await small.press('ArrowRight')
  const entry = study.getByRole('button', { name: '打开建筑特写' })
  const old = await raster(small)
  const camera = await city.getAttribute('data-camera')
  await entry.click()
  const view = page.getByRole('dialog', { name: 'NVDA · 建筑特写' })
  const picture = view.getByRole('img')
  await expect(picture).toHaveAccessibleName(/三角天窗谷.*夜间.*全貌.*45 度/)
  await expect(view.getByTitle('显示楼体标识')).toHaveAttribute('aria-pressed', 'true')
  const results = new Set<number>()
  for (const name of ['全貌', '楼顶', '基座', '俯看']) {
    await view.getByRole('button', { name, exact: true }).click()
    await expect(picture).toHaveAccessibleName(new RegExp(name))
    const shot = await raster(picture)
    expect(shot.shades).toBeGreaterThan(120)
    results.add(shot.n)
  }
  expect(results.size).toBe(4)
  await picture.press('Home')
  await expect(picture).toHaveAccessibleName(/全貌.* 0 度/)
  await view.getByRole('button', { name: '业务意象' }).click()
  await expect(picture).toHaveAccessibleName(/并行算芯塔/)
  await view.getByTitle('切换到日间模型').click()
  await picture.press('ArrowUp')
  await picture.press('ArrowLeft')
  await expect(picture).toHaveAccessibleName(/日间.*俯看.*315 度/)
  await page.keyboard.press('Escape')
  await expect(view).toHaveCount(0)
  await expect(entry).toBeFocused()
  expect(await raster(small)).toEqual(old)
  await expect(city).toHaveAttribute('data-camera', camera!)
  await expect(study.getByRole('checkbox', { name: '街区优先实景取材' })).not.toBeChecked()
})

test('手机向 Dottie 询问楼顶，特写可横竖切换，退出后邻楼仍半透明', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu#landmarks-US')
  const city = page.getByTestId('city')
  await page.getByTestId('landmark-list').getByRole('button', { name: /NVDA/ }).first().click()
  await page.getByRole('button', { name: '问 Dottie' }).click()
  const guide = page.getByRole('dialog', { name: 'Dottie · 街区向导' })
  const input = guide.getByLabel('向 Dottie 询问街区')
  const ask = async (text: string) => {
    await input.fill(text)
    await input.press('Enter')
  }
  await ask('请放大看测试企业的楼顶')
  await expect(guide).toContainText('还没找到匹配项')
  await ask('不要打开建筑特写')
  await expect(guide).toContainText('我会保留当前视角')
  await ask('怎么放大看楼顶？')
  await expect(guide).toContainText('NVDA · 建筑特写')
  await guide.getByRole('button', { name: '打开建筑图鉴' }).click()
  const entry = page.getByRole('button', { name: '打开建筑特写' })
  await expect(entry).toBeInViewport({ ratio: 0.99 })
  await entry.click()
  const view = page.getByRole('dialog', { name: 'NVDA · 建筑特写' })
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(view.getByRole('img')).toBeInViewport({ ratio: 0.98 })
    await expect(view.getByRole('group', { name: '特写镜头' })).toBeInViewport({ ratio: 0.98 })
    await expect(view.getByRole('button', { name: '关闭建筑特写' })).toBeInViewport({ ratio: 0.98 })
    expect(await view.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await view.getByRole('button', { name: '楼顶' }).click()
  await page.keyboard.press('Escape')
  await expect(view).toHaveCount(0)
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
})
