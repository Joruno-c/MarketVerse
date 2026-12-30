import { expect, test } from '@playwright/test'
import { localModel } from '../packages/shared/src'

test.use({ contextOptions: { reducedMotion: 'reduce' } })
test('320 像素的操作向导同时露出六个常用问题和输入框，能直接问多股查价', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const calls: string[] = []
  await page.route('**/api/**', (r) => {
    calls.push(new URL(r.request().url()).pathname)
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: 'Dottie', exact: true }).click()
  const guide = page.getByTestId('dottie')
  const modal = page.getByRole('dialog').last()
  const field = guide.getByLabel('向 Dottie 提问', { exact: true })
  await expect(guide.locator('.dg-topics button')).toHaveCount(6)
  await expect(guide.locator('.dg-topics button').last()).toBeInViewport({ ratio: 1 })
  await expect(field).toBeInViewport({ ratio: 1 })
  await expect(guide.locator('form button')).toBeInViewport({ ratio: 1 })
  expect(
    await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollTop === 0),
  ).toBeTruthy()
  await field.fill('怎么粘贴多行股票代码查价？')
  await field.press('Enter')
  await expect(guide.locator('.dg-reply')).toContainText('本机核对公司和币种')
  await expect(guide.locator('.dg-reply')).toContainText('再点「查询」')
  expect(calls).toEqual([])
})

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

test('三步上手 · 窄屏和横屏无需先滚动才能操作，直接选的步骤在重开后保留', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const start = button('跟 Dottie 三步上手')
  await page.setViewportSize({ width: 320, height: 600 })
  await page.goto('/?renderer=cpu')
  await expect(start).toBeVisible()
  for (const width of [320, 350, 360, 366, 375, 390, 425, 640, 800]) {
    await page.setViewportSize({ width, height: 600 })
    await expect(start).toHaveText('三步上手', { useInnerText: true })
    expect(
      await start.evaluate((el) => {
        const parent = el.closest('.brand')
        return (
          parent &&
          el.getBoundingClientRect().right <= parent.getBoundingClientRect().right + 1 &&
          el.scrollWidth <= el.clientWidth + 1 &&
          el.clientHeight >= 36
        )
      }),
    ).toBe(true)
  }
  await start.click()
  const steps = page.getByRole('group', { name: '选择上手步骤' }).getByRole('button')
  const dialog = page.getByRole('dialog')
  for (const [width, height] of [
    [320, 600],
    [568, 320],
    [720, 480],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    for (let i = 0; i < 3; i++) {
      await steps.nth(i).click()
      await expect(steps.nth(i)).toHaveAttribute('aria-current', 'step')
      await expect(dialog.locator('.dt-tour-stop button')).toBeInViewport({ ratio: 1 })
      await expect(button('跳过引导')).toBeInViewport({ ratio: 1 })
      await expect(button(i === 2 ? '完成引导' : '下一步')).toBeInViewport({ ratio: 1 })
      expect(
        await dialog.evaluate((el) => {
          const rect = (s: string) => el.querySelector(s)!.getBoundingClientRect()
          return (
            el.scrollWidth <= el.clientWidth &&
            rect('.dt-tour-nav').top >= rect('.dt-tour-stop button').bottom
          )
        }),
      ).toBe(true)
    }
  }
  await page.keyboard.press('Escape')
  await page.reload()
  const resume = button('继续 Dottie 上手指引')
  await expect(resume).toHaveText(/^继续\s*3\/3$/, { useInnerText: true })
  await resume.click()
  await expect(steps.nth(2)).toHaveAttribute('aria-current', 'step')
  await button('完成引导').click()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(button('Dottie')).toBeVisible()
  await expect(resume).toHaveCount(0)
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

test('窄屏可直接提问打开上手和操作索引，跨市选股后图表与街区指向同一挂牌', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const calls: string[] = []
  await page.route('**/api/**', (r) => {
    calls.push(new URL(r.request().url()).pathname)
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Dottie').click()
  const field = page.getByLabel('向 Dottie 提问')
  const ask = async (s: string) => {
    await field.fill(s)
    await field.press('Enter')
  }
  const answer = page.getByTestId('dottie').locator('.dg-reply')
  await ask('三步上手')
  await btn('问 Dottie').click()
  await ask('请打开操作索引')
  await expect(page.getByLabel('筛选操作索引')).toBeFocused()
  await ask('请问工行的 K 线在哪')
  await expect(answer.getByRole('button')).toHaveCount(2)
  await expect(answer).toContainText('601398.SH')
  await expect(answer).toContainText('1398.HK')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await ask('ZZZZYYYY 的 K 线')
  await expect(answer).toContainText('请核对证券')
  await expect(answer.getByRole('button')).toHaveCount(0)
  await ask('打开港股腾讯的 K 线')
  await expect(answer).toContainText('港股 · 0700.HK · 腾讯控股')
  await expect(answer).not.toContainText('NVDA')
  await expect(answer).toBeFocused()
  const action = answer.getByRole('button', { name: '0700.HK · 打开专业图表', exact: true })
  await expect(action).toBeInViewport({ ratio: 1 })
  expect(
    await page
      .getByRole('dialog')
      .last()
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBeTruthy()
  await action.click()
  await expect(page.getByLabel('图表证券')).toHaveValue(/:0700\.HK:/)
  await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
  expect(
    await page.evaluate(
      () => location.href + JSON.stringify(history.state) + JSON.stringify(localStorage),
    ),
  ).not.toMatch(/打开港股腾讯|ZZZZYYYY|请问工行/)
  expect(calls).toEqual([])
})

test('在 AI 问分时入口时保留两个挂牌选项，未点选不切市、不发推理请求', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/**', (r) => {
    const path = new URL(r.request().url()).pathname
    if (path === '/api/dottie/status')
      return r.fulfill({ json: { installed: true, model: localModel, busy: false } })
    calls.push(path)
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Dottie').click()
  await btn('AI 解读').click()
  await page.getByLabel('向 Dottie 提交行情问题').fill('工商银行的分时在哪里？')
  await btn('查看指引').click()
  const answer = page.getByTestId('dottie').locator('.dg-reply')
  await expect(answer.getByRole('button')).toHaveCount(2)
  await expect(answer).toContainText('港股 · 1398.HK')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await answer.getByRole('button', { name: /601398\.SH.*打开分时/ }).click()
  await expect(page.getByLabel('图表证券')).toHaveValue(/:601398\.SH:/)
  await expect(page.getByTestId('asset-symbol')).toHaveText('601398.SH')
  expect(calls).toEqual([])
})

test('解读请求若指向其他市场，先拦截再让用户选择，不能拿当前股票回答', async ({ page }) => {
  const other: string[] = []
  await page.route('**/api/**', (r) => {
    const path = new URL(r.request().url()).pathname
    if (path === '/api/dottie/status')
      return r.fulfill({ json: { installed: true, model: localModel, busy: false } })
    other.push(path)
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Dottie').click()
  await btn('AI 解读').click()
  const query = page.getByLabel('向 Dottie 提交行情问题')
  await query.fill('请分析港股腾讯的分时涨跌')
  await btn('开始解读').click()
  const helper = page.getByTestId('dottie')
  await expect(helper.getByRole('alert')).toContainText('0700.HK')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await btn('核对证券与市场').click()
  await expect(helper.locator('.dg-reply')).toContainText('港股 · 0700.HK · 腾讯控股')
  await btn('0700.HK · 查看行情').click()
  await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
  expect(other).toEqual([])
})
