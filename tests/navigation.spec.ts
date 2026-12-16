import { expect, test, type Locator, type Page } from '@playwright/test'
import { reitBoard } from './reitBoard'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

async function ready(page: Page) {
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(city).toHaveAttribute('data-settled', 'true')
  await expect(city.locator('canvas')).toHaveAccessibleName(/方向键.*WASD.*Shift/)
  return city
}

async function camera(city: Locator) {
  // During a hash change the new canvas can replace the previous one between
  // two locator calls. Require a sample from the currently mounted renderer.
  let eye: string | null = null
  await expect
    .poll(async () => {
      eye = await city.getAttribute('data-camera')
      return eye
    })
    .toMatch(/^-?\d+(?:\.\d+)?,/)
  return String(eye)
}

// Demand rendering may still have a frame queued for the last pointer event.
async function flushed(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
}

async function pan(page: Page, city: Locator, key: string) {
  const before = await camera(city)
  await page.keyboard.press(key)
  await expect(city).not.toHaveAttribute('data-camera', before)
  await flushed(page)
  return (await camera(city)).split(',').map(Number)
}

async function drag(page: Page, city: Locator, rotate: boolean) {
  const point = await city.locator('canvas').evaluate((canvas) => {
    const box = canvas.getBoundingClientRect()
    for (const u of [0.32, 0.42, 0.25, 0.53]) {
      for (const v of [0.6, 0.7, 0.5, 0.4]) {
        const x = box.left + box.width * u
        const y = box.top + box.height * v
        if (document.elementFromPoint(x, y) === canvas) return { x, y }
      }
    }
    throw new Error('没有可拖动的城市画布')
  })
  const before = await camera(city)
  if (rotate) await page.keyboard.down('Shift')
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  await page.mouse.move(point.x + 100, point.y + 60, { steps: 4 })
  await page.mouse.up()
  if (rotate) await page.keyboard.up('Shift')
  await expect(city).not.toHaveAttribute('data-camera', before)
  await flushed(page)
  await expect(city).toHaveAttribute('data-settled', 'true')
  return (await camera(city)).split(',').map(Number)
}

for (const mode of ['cpu', 'webgl'] as const) {
  test(mode + ' 方向键和 WASD 平移，普通拖动平移，Shift 拖动旋转', async ({ page }, info) => {
    await page.goto('/?renderer=' + mode)
    const city = await ready(page)
    await expect(city).toHaveAttribute('data-renderer', mode)
    const cpu = mode === 'cpu'
    const x = cpu ? 3 : 0
    const z = cpu ? 5 : 2
    const angle = 1
    const scale = cpu ? 2 : 3
    const original = (await camera(city)).split(',').map(Number)
    for (const [key, horizontal, depth] of [
      ['ArrowUp', -1, -1],
      ['ArrowDown', 1, 1],
      ['ArrowLeft', -1, 1],
      ['ArrowRight', 1, -1],
      ['w', -1, -1],
      ['s', 1, 1],
      ['a', -1, 1],
      ['d', 1, -1],
    ] as const) {
      const before = (await camera(city)).split(',').map(Number)
      const next = await pan(page, city, key)
      expect(Math.sign(next[x] - before[x])).toBe(horizontal)
      expect(Math.sign(next[z] - before[z])).toBe(depth)
      expect(next[angle]).toBe(original[angle])
      expect(next[scale]).toBe(original[scale])
    }
    const beforeDrag = (await camera(city)).split(',').map(Number)
    const translation = await drag(page, city, false)
    expect(translation[x]).toBeLessThan(beforeDrag[x])
    expect(translation[angle]).toBe(original[angle])
    expect(translation[scale]).toBe(original[scale])
    await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
    const rotation = await drag(page, city, true)
    expect(rotation[angle]).not.toBe(original[angle])
    const after = await pan(page, city, 'ArrowRight')
    expect(after[x]).toBeGreaterThan(rotation[x])
    expect(after[angle]).toBe(rotation[angle])
    await page.getByTestId('reset-camera').click()
    await expect.poll(async () => (await camera(city)).split(',').map(Number)).toEqual(original)
    await page.getByTestId('height').click()
    await expect(page.getByTestId('growth-details')).toContainText('旗舰地标')
    await expect(page.getByTestId('label-NVDA')).toHaveAttribute('data-grade', '4')
    await expect(city).toHaveAttribute('data-settled', 'true')
    await expect(page.getByTestId('label-NVDA')).toBeVisible()
    const path = info.outputPath(mode + '-cap.png')
    await page.screenshot({ path })
    await info.attach(mode + '-cap.png', { path, contentType: 'image/png' })
    await page.getByTestId('height').click()
    await expect.poll(async () => (await camera(city)).split(',').map(Number)).toEqual(original)
  })
}

test('长按连续平移，松开或焦点进入搜索框时停止，弹窗不移动背景', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  const city = await ready(page)
  const initial = await camera(city)
  await page.keyboard.down('d')
  await expect(city).not.toHaveAttribute('data-camera', initial)
  const first = await camera(city)
  await expect(city).not.toHaveAttribute('data-camera', first)
  const search = page.getByPlaceholder('搜索资产代码或名称')
  await search.focus()
  await page.keyboard.up('d')
  await expect(city).toHaveAttribute('data-settled', 'true')
  const stopped = await camera(city)
  await search.pressSequentially('wasd')
  await search.press('ArrowLeft')
  await expect(search).toHaveValue('wasd')
  await search.press('Escape')
  await page.getByRole('button', { name: '帮助', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('WASD')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('s')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(city).toHaveAttribute('data-camera', stopped)
  await pan(page, city, 'ArrowDown')
})

test('回放镜头平移不切换记录，方向键在时间轴上仍逐笔切换', async ({ page }) => {
  await page.goto('/?renderer=cpu#replay')
  const city = await ready(page)
  const timeline = page.getByTestId('timeline')
  await timeline.fill('5')
  await city.locator('canvas').focus()
  await pan(page, city, 'ArrowLeft')
  await expect(timeline).toHaveValue('5')
  await pan(page, city, 'ArrowRight')
  await expect(timeline).toHaveValue('5')
  await expect(city).toHaveAttribute('data-settled', 'true')
  const before = await camera(city)
  await timeline.press('ArrowLeft')
  await expect(timeline).toHaveValue('4')
  await expect(city).toHaveAttribute('data-camera', before)
  await timeline.press('ArrowRight')
  await expect(timeline).toHaveValue('5')
  await page.getByTestId('photo').click()
  await expect(page.getByTestId('viewfinder')).toBeVisible()
  await pan(page, city, 'w')
  await page.keyboard.press('Escape')
  await expect(timeline).toHaveValue('5')
})

test('四个市场、个人城市、成长实验室和匿名展馆均支持键盘平移', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  const initial = await camera(await ready(page))
  for (const [m, symbol] of [
    ['HK', '0700.HK'],
    ['CN', '600519.SH'],
    ['CRYPTO', 'BTC'],
    ['US', 'NVDA'],
  ]) {
    await page.getByTestId('market-' + m).click()
    await expect(page.getByTestId('asset-symbol')).toHaveText(symbol)
    // All four markets reuse one canvas. Wait for its reset to be painted:
    // comparing two successive left pans otherwise yields the same position.
    const city = await ready(page)
    await expect(city).toHaveAttribute('data-camera', initial)
    const left = await pan(page, city, 'a')
    expect(left[3]).toBeLessThan(Number(initial.split(',')[3]))
    expect(left[5]).toBeGreaterThan(Number(initial.split(',')[5]))
  }
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await expect(page.getByTestId('portfolio')).toBeVisible()
  await pan(page, await ready(page), 'ArrowDown')
  for (const route of ['growth', 'community/view/1-3-0-1245']) {
    await page.goto('/?renderer=cpu#' + route)
    await expect(
      page.getByTestId(route === 'growth' ? 'lab-exit' : 'community-scene'),
    ).toBeVisible()
    const city = await ready(page)
    await pan(page, city, 'ArrowUp')
  }
})

test('全市场行业街区可以按键和拖动平移，不会误选新楼', async ({ page }) => {
  await page.route('**/api/**', (route) =>
    new URL(route.request().url()).pathname === '/api/world/CN/board'
      ? route.fulfill({ json: reitBoard(25) })
      : route.abort(),
  )
  await page.goto('/?renderer=cpu#atlas-CN')
  await page.locator('[data-name="房地产"]').click()
  const city = await ready(page)
  const active = city.locator('.tower-label.chosen')
  const selection = await active.getAttribute('data-testid')
  await pan(page, city, 'w')
  await pan(page, city, 'ArrowLeft')
  await drag(page, city, false)
  await expect(active).toHaveAttribute('data-testid', selection!)
})
