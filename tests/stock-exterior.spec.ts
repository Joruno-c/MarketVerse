import { test, expect, type Page } from '@playwright/test'

test.use({ viewport: { width: 1280, height: 836 }, contextOptions: { reducedMotion: 'reduce' } })
const modulePath = /\/streetSheet\.(?:ts|js)(?:\?|$)/

async function watch(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (/shader error|INVALID_OPERATION|VALIDATE_STATUS|WebGLProgram/i.test(e.text()))
      errors.push(e.text().slice(0, 250))
  })
  await page.addInitScript(() => {
    // Count actual colour uploads. The production renderer displays no test counters.
    const proto = WebGL2RenderingContext.prototype
    for (const key of ['texSubImage2D', 'texImage2D'] as const) {
      Reflect.set(
        proto,
        key,
        new Proxy(proto[key], {
          apply(fn, target, args) {
            const source = args.at(-1)
            if (
              source instanceof HTMLCanvasElement &&
              source.width === 1024 &&
              source.height === 1152
            ) {
              const root = document.documentElement.dataset
              root.pageCopies = String(Number(root.pageCopies ?? 0) + 1)
            }
            return Reflect.apply(fn, target, args)
          },
        }),
      )
    }
    const seen: string[] = []
    new MutationObserver((list) => {
      for (const event of list) {
        const v = (event.target as HTMLElement).dataset.exterior
        if (v && seen.at(-1) !== v) seen.push(v)
      }
      document.documentElement.dataset.walls = seen.join('|')
    }).observe(document, { attributes: true, attributeFilter: ['data-exterior'], subtree: true })
  })
  const city = page.getByTestId('city')
  const copies = async () => Number(await page.locator('html').getAttribute('data-page-copies'))
  const search = page.getByLabel('搜索公司或排名')
  async function pick(sym: string) {
    await search.fill(sym)
    await expect(city).toHaveAttribute('data-count', '1')
    await expect(page.getByTestId('landmark-list').getByRole('button').first()).toContainText(sym)
    await expect(city).toHaveAttribute('data-settled', 'true')
  }
  return { city, errors, copies, pick }
}

test('换楼时延迟返回的立面不串楼，转动复用贴图，昼夜切换与下一栋各只上传一次', async ({ page }) => {
  const { city, errors, copies, pick } = await watch(page)
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  const arrives = page.waitForRequest(modulePath)
  await page.route(modulePath, async (route) => {
    await pending
    await route.continue()
  })
  try {
    await page.goto('/?renderer=webgl#landmarks-HK', { waitUntil: 'domcontentloaded' })
    await expect(city).toHaveAttribute('data-renderer', 'webgl')
    await expect(city).toHaveAttribute('data-ready', 'true')
    await arrives
    await pick('0916.HK')
    expect(await copies()).toBe(0)
    await expect(city).not.toHaveAttribute('data-exterior', /.+/)
  } finally {
    release()
  }
  await expect(city).toHaveAttribute('data-exterior', 'HKEX:stock:0916.HK:HKD')
  await expect.poll(copies).toBe(1)
  await expect(page.locator('html')).toHaveAttribute('data-walls', 'HKEX:stock:0916.HK:HKD')
  const pose = await city.getAttribute('data-camera')
  await page.getByTitle('旋转 45 度', { exact: true }).click()
  await expect(city).not.toHaveAttribute('data-camera', pose!)
  await expect(city).toHaveAttribute('data-settled', 'true')
  expect(await copies()).toBe(1)
  await page.getByTitle(/^切到(夜间|白天)$/).click()
  await expect.poll(copies).toBe(2)
  await pick('0956.HK')
  await expect(city).toHaveAttribute('data-exterior', 'HKEX:stock:0956.HK:HKD')
  await expect.poll(copies).toBe(3)
  expect(errors).toEqual([])
})

test('立面可选资源加载失败时保留城市、选择、镜头与可用的特写', async ({ page }) => {
  const { city, errors, copies, pick } = await watch(page)
  let attempts = 0
  await page.route(modulePath, (route) => {
    attempts++
    return route.abort()
  })
  await page.goto('/?renderer=webgl#landmarks-US')
  await expect(city).toHaveAttribute('data-ready', 'true')
  await pick('HLT')
  await expect.poll(() => attempts).toBeGreaterThan(0)
  await expect(city).not.toHaveAttribute('data-exterior', /.+/)
  await page.getByRole('button', { name: '打开建筑特写', exact: true }).last().click()
  const dialog = page.getByRole('dialog', { name: /建筑特写/ })
  await expect(dialog.getByRole('img')).toHaveAccessibleName(/^HLT 的/)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await pick('MSFT')
  expect(await copies()).toBe(0)
  expect(errors).toEqual([])
})

test('手机轻量街景只在单栋停稳时画对应立面，切换公司不会滞留旧地址', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const city = page.getByTestId('city')
  let gpu = 0,
    brush = 0,
    release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(modulePath, (route) => {
    gpu++
    return route.abort()
  })
  await page.route(/\/lotFinish\.(?:ts|js)(?:\?|$)/, async (route) => {
    brush++
    await pending
    await route.continue()
  })
  const select = page.getByLabel('搜索公司或排名')
  try {
    await page.goto('/?renderer=cpu#landmarks-HK', { waitUntil: 'domcontentloaded' })
    await expect(city).toHaveAttribute('data-ready', 'true')
    await expect(city).toHaveAttribute('data-renderer', 'cpu')
    await expect(city).toHaveAttribute('data-settled', 'true')
    expect(brush).toBe(0)
    await select.fill('0916.HK')
    await expect(city).toHaveAttribute('data-count', '1')
    await expect.poll(() => brush).toBe(1)
    await select.fill('0956.HK')
    await expect(page.getByTestId('landmark-list').getByRole('button').first()).toContainText(
      '0956.HK',
    )
    await expect(city).toHaveAttribute('data-settled', 'true')
    await expect(city).not.toHaveAttribute('data-exterior', /.+/)
  } finally {
    release()
  }
  await expect(city).toHaveAttribute('data-exterior', 'HKEX:stock:0956.HK:HKD')
  await select.fill('0700.HK')
  await expect(city).toHaveAttribute('data-exterior', 'HKEX:stock:0700.HK:HKD')
  await select.clear()
  await expect(city).not.toHaveAttribute('data-count', '1')
  await expect(city).not.toHaveAttribute('data-exterior', /.+/)
  expect([brush, gpu]).toEqual([1, 0])
  expect(errors).toEqual([])
})
