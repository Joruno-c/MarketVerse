import { expect, test } from '@playwright/test'
import type { Server } from 'node:http'
import { Buffer } from 'node:buffer'

// The exact public Worker uses a temporary SQLite database, never the hosted gallery.
test('公网展馆本地副本 · 拒绝私人备份、同意展出、跨浏览器访问和撤回', async ({ page, browser }) => {
  test.setTimeout(150_000)
  const script = '../tools/exhibit.mjs'
  const {
    buildExhibit,
    preview,
  }: { buildExhibit: () => Promise<void>; preview: (port: number) => Promise<Server> } =
    await import(script)
  await buildExhibit()
  const app = await preview(0)
  const address = app.address()
  if (!address || typeof address === 'string') throw Error('缺少回环端口')
  const host = 'http://127.0.0.1:' + address.port
  const viewer = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  })
  try {
    const issues: string[] = [],
      sent: string[] = []
    await page.emulateMedia({ reducedMotion: 'reduce' })
    page.on('pageerror', () => issues.push('页面错误'))
    page.on('request', (r) => {
      if (!r.url().startsWith(host + '/')) issues.push('外站请求')
      if (r.method() === 'POST') sent.push(r.postData() ?? '')
    })
    await page.goto(host)
    await expect(page.locator('#stage')).toHaveAttribute('data-ready', 'true')
    await expect(page.locator('#examples .tile')).toHaveCount(4)
    await page.locator('#examples .tile').nth(1).click()
    await expect(page.locator('#city')).toHaveText('栖湖')
    await page.locator('#open').click()
    const sample = { version: 1, title: 1, theme: 3, day: false, levels: [1, 2, 4, 5] }
    const upload = (post: unknown) =>
      page.locator('#file').setInputFiles({
        name: 'synthetic.city.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(post)),
      })
    await upload({ ...sample, cash: 12 })
    await expect(page.locator('#issue')).toContainText('私人账本')
    await expect(page.locator('#check')).toBeHidden()
    await upload(sample)
    await expect(page.locator('#send')).toBeDisabled()
    await page.locator('#agree').check()
    await upload({ ...sample, title: 5 })
    await expect(page.locator('#summary')).toContainText('极昼')
    await expect(page.locator('#agree')).not.toBeChecked()
    expect(sent).toEqual([])
    await page.locator('#agree').check()
    await page.locator('#send').click()
    await expect(page.locator('#url')).toBeVisible()
    const url = await page.locator('#url').inputValue()
    expect(url).toMatch(/\/#city\/[0-9a-f]{32}$/)
    await expect(page.locator('#secret')).toHaveAttribute('type', 'password')
    expect(sent.map((x) => JSON.parse(x))).toEqual([{ ...sample, title: 5 }])
    await page.locator('#close').click()
    const other = await viewer.newPage()
    await other.goto(url)
    await expect(other.locator('#badge')).toContainText('公开作品')
    await expect(other.locator('#city')).toHaveText('极昼')
    expect(await other.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    )
    await other.locator('#remove').click()
    await expect(other.locator('#code')).toHaveValue('')
    await other.locator('#code').fill('a'.repeat(64))
    await other.locator('#delete').click()
    await expect(other.locator('#issue')).toContainText('没有权限')
    await page.locator('#remove').click()
    await page.locator('#delete').click()
    await expect(page.locator('#feedback')).toHaveText('作品已撤回')
    await other.reload()
    await expect(other.locator('#feedback')).toContainText('已撤回')
    await expect(other.locator('#posts .tile')).toHaveCount(0)
    expect(issues).toEqual([])
  } finally {
    await viewer.close()
    app.closeAllConnections()
    app.close()
  }
})
