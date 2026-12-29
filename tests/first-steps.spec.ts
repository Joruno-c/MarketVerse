import { expect, test } from '@playwright/test'
import { localModel } from '../packages/shared/src'

test.use({ contextOptions: { reducedMotion: 'reduce' } })

test('Dottie 按原型跨市定位，双重上市先给出选择，不查询个人账户', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/api/**', (r) => {
    requests.push(new URL(r.request().url()).pathname)
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: 'Dottie', exact: true }).click()
  const question = page.getByLabel('向 Dottie 提问')
  const answer = page.getByTestId('dottie').locator('.dg-reply')
  await question.fill('工商银行总部的原型是哪一座？')
  await question.press('Enter')
  await expect(answer.locator('.dg-landmarks button')).toHaveCount(2)
  await expect(answer).toContainText('601398.SH')
  await expect(answer).toContainText('1398.HK')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await answer.getByRole('button', { name: /1398\.HK/ }).click()
  await expect(page).toHaveURL(/#landmarks-HK$/)
  await expect(page.locator('.lm-issuer small')).toHaveText('HKEX · 1398.HK')
  await expect(page.getByTestId('model-origin')).toContainText('北京')
  await expect(page.getByTestId('city')).toHaveAttribute('data-other-opacity', '0.5')
  expect(await page.evaluate(() => location.href + JSON.stringify(history.state))).not.toMatch(
    /1398|工商|601398/,
  )
  await page.getByTitle('返回市场').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  expect(requests).toEqual([])
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('总部的原型')
})

test('在 AI 解读中询问楼宇位置时复用本机图鉴，不调用模型或切换行情', async ({ page }) => {
  const other: string[] = []
  await page.route('**/api/**', (r) => {
    const path = new URL(r.request().url()).pathname
    if (path === '/api/dottie/status')
      return r.fulfill({ json: { installed: true, model: localModel, busy: false } })
    other.push(path)
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Dottie').click()
  await button('AI 解读').click()
  const query = page.getByLabel('向 Dottie 提交行情问题')
  await query.fill('港股腾讯的建筑原型在哪里？')
  await button('查看指引').click()
  const helper = page.getByTestId('dottie')
  await expect(helper).toContainText('腾讯滨海大厦')
  await expect(helper).toContainText('2026-12-16 收盘快照')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await page.setViewportSize({ width: 320, height: 670 })
  await helper.getByRole('button', { name: /0700\.HK/ }).click()
  await expect(page.locator('.lm-issuer small')).toHaveText('HKEX · 0700.HK')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(other).toEqual([])
})

for (const width of [320, 1280]) {
  test('首次 Dottie 指引保留选股、图表和聚焦，可关闭和重开 · ' + width, async ({ page }) => {
    const calls: string[] = []
    await page.setViewportSize({ width, height: 800 })
    await page.route('**/api/**', (r) => {
      calls.push(r.request().url())
      return r.abort()
    })
    await page.goto('/?renderer=cpu')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const start = button('跟 Dottie 三步上手')
    const next = button('继续 Dottie 上手指引')
    const guide = page.getByTestId('dottie')
    await expect(start).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await start.click()
    await button('打开行情表').click()
    await page.getByRole('dialog').getByRole('searchbox').fill('AAPL')
    await page.locator('.qt-asset').filter({ hasText: 'AAPL' }).click()
    await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
    await expect(next).toBeInViewport({ ratio: 1 })
    await next.click()
    await expect(guide).toContainText('AAPL')
    await button('查看专业 K 线').click()
    await expect(page.getByLabel('图表证券')).toHaveValue(/:AAPL:/)
    await page.keyboard.press('Escape')
    await next.click()
    await button('聚焦这栋楼').click()
    await expect(page.getByTestId('city')).toHaveAttribute('data-other-opacity', '0.5')
    await expect(page.getByRole('tab', { name: '建筑', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
    await page.reload()
    await expect(button('Dottie')).toBeVisible()
    await expect(start).toHaveCount(0)
    await expect(next).toHaveCount(0)
    await button('Dottie').click()
    await button('三步上手').click()
    await button('跳过引导').click()
    await button('操作索引').click()
    await button('去哪里看市值 500？').click()
    await button('参观市值 500').click()
    await expect(page).toHaveURL(/#landmarks-US$/)
    expect(calls).toEqual([])
  })
}
test('AI 窗口识别操作问题时可直接查看引导，不消耗模型调用', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/**', (r) => {
    if (new URL(r.request().url()).pathname === '/api/dottie/status')
      return r.fulfill({ json: { installed: true, model: localModel, busy: false } })
    calls.push(r.request().url())
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Dottie').click()
  await button('AI 解读').click()
  await page.getByLabel('向 Dottie 提交行情问题').fill('怎么打开显示设置？')
  await button('查看指引').click()
  await expect(page.getByTestId('dottie')).toContainText('轻量模式')
  await button('打开显示设置').click()
  await expect(page.getByTestId('renderer')).toBeVisible()
  expect(calls).toEqual([])
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('怎么打开显示设置')
})
