import { expect, test, type Page } from '@playwright/test'

async function ready(page: Page) {
  await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true', { timeout: 45_000 })
}
async function screenshot(page: Page, name: string) {
  if (process.env.MARKETVERSE_COMMUNITY_SHOTS === '1') {
    await page.screenshot({ path: '.cache/' + name + '.png', animations: 'disabled' })
  }
}
test('城市社区 · 显式同意、两位用户浏览、撤回与离线副本', async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000)
  const paths: string[] = []
  const payloads: string[] = []
  const faults: Error[] = []
  page.on('pageerror', (e) => faults.push(e))
  page.on('request', (r) => {
    if (r.url().includes('/api/community/')) {
      paths.push(new URL(r.url()).pathname)
      if (r.method() === 'POST') payloads.push(r.postData() ?? '')
    }
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  expect(paths).toEqual([])
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await page.getByTestId('new-city').click()
  await page.getByTestId('city-name').fill('私有城市不应出现')
  await page.getByTestId('initial-cash').fill('206788')
  await page.getByTestId('save').click()
  await expect(page.getByTestId('share-skyline')).toBeDisabled()
  await page.getByTestId('add-asset').click()
  await page.getByTestId('quantity').fill('17')
  await page.getByTestId('price').fill('143.57')
  await page.getByTestId('save').click()
  await expect(page.getByTestId('save')).toBeHidden()
  expect(paths).toEqual([])
  await page.getByTestId('share-skyline').click()
  await ready(page)
  await expect(page.getByTestId('publish-city')).toBeDisabled()
  await expect(page.getByTestId('consent')).toBeEnabled()
  await page.getByTestId('consent').check()
  await page.getByLabel('作品名').selectOption('7')
  await expect(page.getByTestId('consent')).not.toBeChecked()
  await page.getByLabel('风格').selectOption('1')
  await page.getByLabel(/隐藏规模/).check()
  await page.getByLabel(/隐藏高低分布/).check()
  const post = { version: 1, title: 7, theme: 1, day: false, levels: Array(16).fill(3) }
  const fields = page.getByTestId('post-fields')
  expect(JSON.parse((await fields.textContent())!)).toEqual(post)
  await page.getByText('检查实际发送的全部字段').click()
  await screenshot(page, 'rc-preview')
  await page.getByRole('button', { name: '生成离线副本链接' }).click()
  const offline = await page.getByLabel('离线副本链接').inputValue()
  expect(offline).toContain('#community/view/7-1-0-' + '3'.repeat(16))
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '只导出匿名外观文件' }).click()
  const file = await (await download).path()
  expect(paths).toEqual(['/api/community/config'])
  await page.getByTestId('consent').check()
  await page.getByTestId('publish-city').click()
  await expect(page.getByText(/发布成功/)).toBeVisible()
  const link = page.url()
  expect(link).toMatch(/#community\/city\/[a-f0-9]{32}\/[a-f0-9]{32}$/)
  expect(payloads.map((x) => JSON.parse(x))).toEqual([post])
  await page.getByRole('button', { name: '我发布的' }).click()
  await expect(page.locator('.cm-card[aria-pressed=true]')).toHaveCount(1)
  const visitor = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  try {
    const b = await visitor.newPage()
    b.on('pageerror', (e) => faults.push(e))
    const requests: string[] = []
    b.on('request', (r) => {
      if (r.url().includes('/api/community/')) requests.push(r.method())
    })
    await b.goto(link)
    await expect(b.getByRole('button', { name: '使用撤回码' })).toBeVisible()
    await ready(b)
    await expect(b.locator('h1')).toHaveText('山月 · 未来科技')
    await expect(b.getByText('保存撤回码')).toHaveCount(0)
    await expect(b.locator('body')).not.toContainText(/NVDA|私有城市不应出现|206788|143\.57/)
    await screenshot(b, 'rc-gallery')
    await b.getByRole('button', { name: '使用撤回码' }).click()
    await b.getByLabel('撤回码', { exact: true }).fill('0'.repeat(64))
    await b.getByTestId('confirm-remove').click()
    await expect(b.getByRole('alert')).toContainText(/无权撤回|凭据无效/)
    await page.getByRole('button', { name: '撤回作品', exact: true }).click()
    await page.getByTestId('confirm-remove').click()
    await expect(page.getByRole('status')).toContainText('已撤回，后续访问')
    await b.reload()
    await expect(b.getByRole('alert')).toContainText(/作品已撤回/)
    requests.length = 0
    await b.goto(offline)
    await ready(b)
    await expect(b.locator('h1')).toHaveText('山月 · 未来科技')
    await b.getByLabel('打开外观文件').setInputFiles({
      name: 'private.city.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ ...post, cash: 12345 })),
    })
    await expect(b.getByRole('alert')).toContainText('请勿使用个人账本')
    const data = await import('node:fs/promises')
    const buffer = await data.readFile(file)
    expect(JSON.parse(buffer.toString())).toEqual(post)
    await b
      .getByLabel('打开外观文件')
      .setInputFiles({ name: 'safe.city.json', mimeType: 'application/json', buffer })
    await expect(b.getByText(/已在本机打开/)).toBeVisible()
    expect(requests).toEqual([])
    expect(faults).toEqual([])
  } finally {
    await visitor.close()
  }
})

test('城市社区 · 小屏入口、示例和失效的预览', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByTestId('community').click()
  await ready(page)
  await page.getByRole('button', { name: /栖湖/ }).click()
  await expect(page.locator('h1')).toHaveText('栖湖 · 森林花园')
  await expect(page.getByText('模拟外观')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await screenshot(page, 'rc-mobile')
  await page.goto('/#community/preview')
  await expect(page.getByRole('alert')).toContainText('预览已过期')
  await expect(page.getByTestId('publish-city')).toHaveCount(0)
})

test('城市社区 · 轻量夜景可渲染，独立副本不读取社区', async ({ page }) => {
  const errors: Error[] = []
  const paths: string[] = []
  page.on('pageerror', (e) => errors.push(e))
  page.on('request', (req) => {
    if (req.url().includes('/api/')) paths.push(req.url())
  })
  await page.goto('/?renderer=cpu#community/view/1-3-0-1245')
  await ready(page)
  await expect(page.getByTestId('city')).toHaveAttribute('data-renderer', 'cpu')
  await page.getByTitle('预览另一时段').click()
  await page.getByTitle('预览另一时段').click()
  await page.getByTitle('旋转城市').click()
  await page.getByTestId('city').screenshot()
  expect(paths).toEqual([])
  expect(errors).toEqual([])
})
