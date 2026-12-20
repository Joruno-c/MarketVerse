import { expect, test, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'

// Public traffic is simulated by the explicit page routes below. Nothing can
// reach the hosted gallery even when running these tests with network access.
test.beforeEach(async ({ context }) => {
  await context.route('https://**', (route) => route.abort())
})

async function ready(page: Page) {
  await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true', { timeout: 45_000 })
}
async function screenshot(page: Page, name: string) {
  if (process.env.MARKETVERSE_COMMUNITY_SHOTS === '1') {
    await page.screenshot({ path: '.cache/' + name + '.png', animations: 'disabled' })
  }
}
async function prepareCity(page: Page) {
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
  await prepareCity(page)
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
  expect(paths).toEqual(['/api/community/targets'])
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
    await visitor.route('https://**', (route) => route.abort())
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
  await expect(page.locator('.rail')).not.toContainText('城市社区')
  await page.getByRole('button', { name: '更多', exact: true }).click()
  await page.getByRole('button', { name: '帮助', exact: true }).click()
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

function target(origin: string | null) {
  return {
    origin,
    namespace: createHash('sha256')
      .update(origin ?? 'local')
      .digest('hex')
      .slice(0, 32),
  }
}
const local = target(null)
const official = target('https://marketverse-cities.perfectcube2.chatgpt.site')
const custom = target('https://gallery.example.org')
const destinations = { local, official, custom, invalidCustom: false }
const id = 'f'.repeat(32)
const post = { version: 1, title: 0, theme: 0, day: false, levels: [5, 5, 5, 5] }
const city = { id, post, date: '2026-12-05' }

test('城市社区 · 公网发布需重新确认，跨设备链接和撤回码仅对应所选展馆', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000)
  const calls: { method: string; target: string; token?: string; body: unknown }[] = []
  const token = '8'.repeat(64)
  const thirdParty: string[] = []
  await page
    .context()
    .addCookies([{ name: 'gallery_test', value: 'do-not-send', url: official.origin! }])
  await page.route('https://**', (route) => {
    thirdParty.push(route.request().url())
    return route.abort()
  })
  await page.route('**/api/community/**', async (route) => {
    const request = route.request()
    if (request.url().endsWith('/targets')) {
      expect(request.url()).toBe(baseURL + '/api/community/targets')
      return route.fulfill({ json: destinations })
    }
    const headers = await request.allHeaders()
    const namespace = headers['x-marketverse-community']
    const method = request.method()
    const publicRequest = namespace === official.namespace
    const origin = publicRequest ? official.origin : baseURL
    const suffix = method === 'GET' ? '?limit=24' : method === 'DELETE' ? '/' + id : ''
    expect(request.url()).toBe(origin + '/api/community/cities' + suffix)
    expect(headers['x-marketverse']).toBe('1')
    expect(headers.cookie).toBeUndefined()
    expect(headers.referer).toBeUndefined()
    if (publicRequest) expect(headers.origin).toBe(baseURL)
    const cors = { 'Access-Control-Allow-Origin': baseURL! }
    calls.push({
      method,
      target: namespace,
      token: headers.authorization,
      body: request.postDataJSON(),
    })
    if (method === 'POST')
      return route.fulfill({ status: 201, headers: cors, json: { city, token } })
    if (method === 'DELETE') return route.fulfill({ headers: cors, json: { removed: true } })
    // Deliberately collide the ID across three servers to catch leaked receipts.
    return route.fulfill({ headers: cors, json: { cities: [city], more: false } })
  })
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu')
  await ready(page)
  await prepareCity(page)
  await page.getByTestId('share-skyline').click()
  await ready(page)
  const pick = (name: string) => page.getByRole('button', { name, exact: true })
  const consent = page.getByTestId('consent')
  const submit = page.getByTestId('publish-city')
  await expect(pick('本机社区')).toHaveAttribute('aria-pressed', 'true')
  await consent.check()
  await pick('公网展馆').click()
  await expect(consent).not.toBeChecked()
  await expect(submit).toBeDisabled()
  await expect(page.locator('.cm-destinations')).toContainText('任何人')
  await expect(page.locator('.cm-destinations')).toContainText('IP 地址')
  await expect(page.locator('.cm-address')).toHaveText(official.origin!)
  await consent.check()
  await pick('自定义').click()
  await expect(page.locator('.cm-address')).toHaveText(custom.origin!)
  await expect(consent).not.toBeChecked()
  await pick('公网展馆').click()
  await expect(consent).not.toBeChecked()
  await page.setViewportSize({ width: 340, height: 790 })
  await expect(page.locator('.cm-check.cm-consent')).toContainText(official.origin!)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(340)
  await screenshot(page, 'community-public-preview')
  await consent.check()
  expect(calls).toEqual([])
  await pick('确认公开到公网展馆').click()
  await expect(page.getByText(/发布成功/)).toBeVisible()
  const publicLink = official.origin + '/#city/' + id
  await expect(page.getByRole('link', { name: '在浏览器打开公网作品' })).toHaveAttribute(
    'href',
    publicLink,
  )
  await pick('复制作品链接').click()
  await expect(page.getByLabel('作品链接')).toHaveValue(publicLink)
  expect(calls.filter((x) => x.method === 'POST')).toEqual([
    { method: 'POST', target: official.namespace, body: post },
  ])
  expect(calls.every((x) => !x.token && x.target === official.namespace)).toBe(true)
  await pick('自定义').click()
  await expect(pick('使用撤回码')).toBeVisible()
  await expect(page.getByText('保存撤回码')).toHaveCount(0)
  await expect(page.getByLabel('作品链接')).toHaveCount(0)
  await pick('使用撤回码').click()
  const manualCode = page.getByLabel('撤回码', { exact: true })
  await page.evaluate(
    (key) => localStorage.setItem(key, 'a'.repeat(64)),
    'marketverse-remove:' + local.namespace + ':' + '1'.repeat(32),
  )
  for (const otherCode of [token, 'a'.repeat(64)]) {
    await manualCode.fill(otherCode)
    await page.getByTestId('confirm-remove').click()
    await expect(page.getByRole('alert')).toContainText('未发送')
  }
  expect(calls.some((x) => x.method === 'DELETE')).toBe(false)
  await pick('本机社区').click()
  await expect(pick('使用撤回码')).toBeVisible()
  await expect(page.getByTestId('confirm-remove')).toHaveCount(0)
  await pick('复制作品链接').click()
  await expect(page.getByLabel('作品链接')).toHaveValue(
    new URL('/#community/city/' + local.namespace + '/' + id, page.url()).href,
  )
  await pick('公网展馆').click()
  await pick('撤回作品').click()
  await page.getByTestId('confirm-remove').click()
  await expect(page.getByRole('status')).toContainText('已撤回')
  expect(calls.filter((x) => x.token)).toEqual([
    { method: 'DELETE', target: official.namespace, token: 'Bearer ' + token, body: null },
  ])
  expect(thirdParty).toEqual([])
})

test('城市社区 · 外部作品桌面链接等用户选择，切回本机后忽略迟到的响应', async ({
  page,
  baseURL,
}) => {
  const calls: string[] = []
  let release!: () => void
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/community/**', async (route) => {
    const req = route.request()
    if (req.url().endsWith('/targets')) return route.fulfill({ json: destinations })
    const key = req.headers()['x-marketverse-community']
    calls.push(key)
    if (key === official.namespace) {
      expect(req.url()).toBe(official.origin + '/api/community/cities/' + id)
      await wait
      return route.fulfill({ headers: { 'Access-Control-Allow-Origin': baseURL! }, json: { city } })
    }
    expect(new URL(req.url()).origin).toBe(baseURL)
    if (key === custom.namespace) return route.fulfill({ status: 502, json: { error: 'hidden' } })
    return route.fulfill({ json: { cities: [], more: false } })
  })
  await page.goto('/?renderer=cpu#community/city/' + official.namespace + '/' + id)
  await expect(page.getByRole('status')).toContainText('后才会连接')
  expect(calls).toEqual([])
  const online = page.getByRole('button', { name: '公网展馆' })
  await online.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => calls).toEqual([official.namespace])
  await page.getByRole('button', { name: '本机社区' }).click()
  await expect(page.getByText(/这里还没有作品/)).toBeVisible()
  const done = page.waitForResponse((response) => response.url().endsWith('/cities/' + id))
  release()
  await done
  await ready(page)
  await expect(page.locator('h1')).toHaveText('云港 · 滨水都会')
  await page.getByRole('button', { name: '自定义' }).click()
  await expect(page.getByRole('alert')).toContainText('可切换到本机社区')
  await expect(page.locator('.cm-current')).toHaveCount(0)
  expect(calls).toEqual([official.namespace, local.namespace, custom.namespace])
})

test('城市社区 · 公网域名或标识不符时拒绝连接', async ({ page, baseURL }) => {
  const unexpected: string[] = []
  let replacement = { ...official, origin: custom.origin }
  await page.route('**/api/community/**', (route) => {
    if (route.request().url() === baseURL + '/api/community/targets')
      return route.fulfill({ json: { ...destinations, official: replacement } })
    unexpected.push(route.request().url())
    return route.abort()
  })
  await page.goto('/?renderer=cpu#community')
  await expect(page.getByRole('alert')).toContainText('社区返回内容异常')
  await expect(page.getByRole('button', { name: '公网展馆' })).toHaveCount(0)
  replacement = { ...official, namespace: '1'.repeat(32) }
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('社区返回内容异常')
  await expect(page.getByRole('button', { name: '公网展馆' })).toHaveCount(0)
  expect(unexpected).toEqual([])
})
