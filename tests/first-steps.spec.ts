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

test('Dottie 能用楼名和地址反查，跨市场的同一原型由用户选择，保留否定与无结果', async ({
  page,
}) => {
  const calls: string[] = []
  await page.route('**/api/**', (route) => {
    calls.push(new URL(route.request().url()).pathname)
    return route.abort()
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: 'Dottie', exact: true }).click()
  const input = page.getByLabel('向 Dottie 提问', { exact: true })
  const reply = page.getByTestId('dottie').locator('.dg-reply')
  const ask = async (text: string) => {
    await input.fill(text)
    await input.press('Enter')
  }
  await ask('干诺道中 50 号是哪家公司的楼？')
  await expect(reply).toContainText('1288.HK')
  await expect(reply).toContainText('干诺石廊')
  await expect(reply.getByTestId('dottie-landmark')).toHaveCount(1)
  await ask('美股干诺道中 50 号是哪家公司？')
  await expect(reply).toContainText('没有在指定范围内找到')
  await expect(reply.locator('.dg-landmarks button')).toHaveCount(0)
  await ask('港股美股六角大楼是哪家公司？')
  await expect(reply).toContainText('多个市场或交易所')
  await expect(reply.locator('.dg-landmarks button')).toHaveCount(0)
  await ask('哪家公司用六角大楼作为原型？')
  await expect(reply.locator('.dg-landmarks button')).toHaveCount(2)
  await expect(reply).toContainText('002594.SZ')
  await expect(reply).toContainText('1211.HK')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await reply.getByRole('button', { name: /1211\.HK/ }).click()
  await expect(page).toHaveURL(/#landmarks-HK$/)
  await expect(page.locator('.lm-issuer small')).toHaveText('HKEX · 1211.HK')
  await page.getByRole('button', { name: '问 Dottie' }).click()
  const dialog = page.getByRole('dialog', { name: 'Dottie · 街区向导' })
  const find = dialog.getByLabel('向 Dottie 询问街区')
  await find.fill('不要找长兴船坞是哪家公司')
  await find.press('Enter')
  await expect(dialog).toContainText('保留当前视角')
  await expect(dialog.getByRole('button', { name: /600150|603268/ })).toHaveCount(0)
  await find.fill('请问长兴船坞是哪家公司？')
  await find.press('Enter')
  await expect(dialog.getByRole('button', { name: /600150|603268/ })).toHaveCount(2)
  await dialog.getByRole('button', { name: /603268/ }).click()
  await expect(page).toHaveURL(/#landmarks-CN$/)
  await expect(page.getByTestId('model-origin')).toContainText('恒力重工产业园')
  expect(
    await page.evaluate(
      () => JSON.stringify(localStorage) + location.href + JSON.stringify(history.state),
    ),
  ).not.toMatch(/干诺道中|六角大楼|长兴船坞/)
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
  await expect(answer.getByTestId('dottie-landmark')).toHaveCount(0)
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
  await query.fill('分时涨幅最大的是哪家公司？')
  await expect(button('查看指引')).toHaveCount(0)
  await query.fill('同顺分时窗是哪家公司？')
  await button('查看指引').click()
  await expect(page.getByTestId('dottie-landmark')).toContainText('300033.SZ')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await button('AI 解读').click()
  await query.fill('港股腾讯的建筑原型在哪里？')
  await button('查看指引').click()
  const helper = page.getByTestId('dottie')
  await expect(helper).toContainText('腾讯滨海大厦')
  await expect(helper.getByTestId('dottie-landmark')).toContainText('0700.HK')
  await expect(helper).toContainText('2026-12-16 收盘快照')
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  await page.setViewportSize({ width: 320, height: 670 })
  await helper.getByRole('button', { name: /0700\.HK/ }).click()
  await expect(page.locator('.lm-issuer small')).toHaveText('HKEX · 0700.HK')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(other).toEqual([])
})

for (const [width, height] of [
  [320, 568],
  [568, 320],
  [1280, 820],
]) {
  test(
    '操作向导 · ' + width + ' · 问不同市场的建筑，在回答中看特写，不切行情或存问题',
    async ({ page }) => {
      const calls: string[] = []
      await page.setViewportSize({ width, height })
      await page.route('**/api/**', (r) => {
        calls.push(new URL(r.request().url()).pathname)
        return r.abort()
      })
      await page.goto('/?renderer=cpu')
      await page.getByRole('button', { name: 'Dottie', exact: true }).click()
      const helper = page.getByTestId('dottie')
      const field = helper.getByLabel('向 Dottie 提问', { exact: true })
      const visit = helper.getByTestId('dottie-landmark')
      const zoom = visit.getByRole('button', { name: '打开建筑特写' })
      for (const [ask, symbol] of [
        ['A股比亚迪大楼长什么样', '002594.SZ'],
        ['香港市场比亚迪大楼长什么样', '1211.HK'],
        ['TSM 的总部', 'TSM'],
      ]) {
        await field.fill(ask)
        await field.press('Enter')
        await expect(visit).toContainText(symbol + ' · 统一楼高')
        await expect(zoom).toBeVisible()
        await expect(visit.locator('canvas')).toHaveAttribute('width', '320')
        await expect(visit.locator('canvas')).toHaveAttribute('height', '320')
        expect(
          await visit.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
            const pixels = canvas.getContext('2d')!.getImageData(0, 0, 320, 320).data
            return new Set(new Uint32Array(pixels.buffer)).size
          }),
        ).toBeGreaterThan(120)
        await expect(visit).toBeInViewport()
        await expect(zoom).toBeInViewport({ ratio: 0.99 })
        expect(await visit.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
        await zoom.click()
        const pop = page.getByRole('dialog', { name: symbol + ' · 建筑特写', exact: true })
        await expect(pop).toBeVisible()
        await pop.getByRole('button', { name: '楼顶', exact: true }).click()
        await expect(pop.getByRole('img')).toHaveAccessibleName(new RegExp('楼顶'))
        await page.keyboard.press('Escape')
        await expect(pop).toHaveCount(0)
        await expect(zoom).toBeFocused()
        await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
      }
      await expect(helper).toContainText('只读挂牌不计入持仓')
      await expect(helper.locator('.dg-site-quote')).toHaveCount(0)
      await field.fill('为什么这栋楼的高度会变化')
      await field.press('Enter')
      await expect(visit).toHaveCount(0)
      await field.fill('AAPL 的建筑特色和总部原型')
      await field.press('Enter')
      await expect(visit).toContainText('AAPL')
      await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
      await helper.getByRole('button', { name: '查看模拟行情', exact: true }).click()
      await expect(page.getByTestId('asset-symbol')).toHaveText('AAPL')
      await expect(helper).toHaveCount(0)
      expect(calls).toEqual([])
      expect(await page.evaluate(() => location.href + JSON.stringify(localStorage))).not.toContain(
        '大楼长什么样',
      )
    },
  )
}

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
      await expect(dialog.locator('.dt-tour-stop > button')).toBeInViewport({ ratio: 1 })
      if (i === 2) await expect(button('打开建筑特写')).toBeInViewport({ ratio: 1 })
      await expect(button('跳过引导')).toBeInViewport({ ratio: 1 })
      await expect(button(i === 2 ? '完成引导' : '下一步')).toBeInViewport({ ratio: 1 })
      expect(
        await dialog.evaluate((el) => {
          const rect = (s: string) => el.querySelector(s)!.getBoundingClientRect()
          return (
            el.scrollWidth <= el.clientWidth &&
            rect('.dt-tour-nav').top >= rect('.dt-tour-stop > button').bottom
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

for (const [width, height] of [
  [320, 568],
  [568, 320],
  [1280, 800],
]) {
  test(
    'Dottie 按当前街区绘制单栋预览，换造型要明确勾选并能从问答恢复 · ' + width,
    async ({ page }) => {
      const calls: string[] = []
      await page.route('**/api/**', (r) => {
        calls.push(new URL(r.request().url()).pathname)
        return r.abort()
      })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height })
      await page.goto('/?renderer=cpu')
      const btn = (name: string) => page.getByRole('button', { name, exact: true })
      const guide = page.getByTestId('dottie')
      const title = guide.locator('.dt-portrait h3')
      const label = page.getByTestId('label-NVDA')
      const canvas = guide.locator('.dt-study canvas')
      const pref = guide.getByRole('checkbox', { name: '街区优先实景取材', exact: true })
      await expect(label).toBeAttached()
      const level = await label.getAttribute('data-height')
      await btn('跟 Dottie 三步上手').click()
      await expect(canvas).toHaveCount(0)
      await guide.getByRole('group', { name: '选择上手步骤' }).getByRole('button').last().click()
      await expect(title).toHaveText('并行算芯塔')
      await expect(guide).toContainText('可换成英伟达总部')
      await expect(pref).not.toBeChecked()
      await expect(label).not.toHaveAttribute('data-site-study', 'true')
      const picture = async () => {
        await expect(canvas).toHaveAttribute('width', '640')
        return canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())
      }
      const before = await picture()
      await pref.focus()
      await page.keyboard.press('Space')
      await expect(pref).toBeFocused()
      await expect(title).toHaveText('三角天窗谷')
      await expect(guide).toContainText('圣克拉拉 · 英伟达总部')
      expect((await picture()) !== before).toBe(true)
      for (const control of [pref, btn('聚焦这栋楼'), btn('完成引导')])
        await expect(control).toBeInViewport({ ratio: 1 })
      await expect(label).toHaveAttribute('data-site-study', 'true')
      expect(await label.getAttribute('data-height')).toBe(level)
      await page.reload()
      await expect(label).toHaveAttribute('data-site-study', 'true')
      await btn('继续 Dottie 上手指引').click()
      await expect(pref).toBeChecked()
      await btn('问 Dottie').click()
      const q = page.getByLabel('向 Dottie 提问')
      await q.fill('怎么关掉实景建筑？')
      await q.press('Enter')
      await expect(pref).toBeChecked()
      await pref.uncheck()
      await expect(label).not.toHaveAttribute('data-site-study', 'true')
      await page.keyboard.press('Escape')
      await page.reload()
      await btn('继续 Dottie 上手指引').click()
      await expect(pref).not.toBeChecked()
      await expect(title).toHaveText('并行算芯塔')
      expect(calls).toEqual([])
    },
  )
}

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

test('小屏横竖切换后两地股份和下一次提问都在视窗内，索引列表单独滚动', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Dottie').click()
  const field = page.getByLabel('向 Dottie 提问', { exact: true })
  const reply = page.getByTestId('dottie').locator('.dg-reply')
  const modal = page.getByRole('dialog').last()
  const send = async (text: string) => {
    await field.fill(text)
    await field.press('Enter')
    await expect(reply).toBeFocused()
  }
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [375, 413],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await send('看工商银行的 K 线')
    const choice = reply.getByRole('button')
    await expect(choice).toHaveCount(2)
    for (const button of await choice.all()) await expect(button).toBeInViewport({ ratio: 0.99 })
    await expect(field).toBeInViewport({ ratio: 1 })
    await expect(btn('提问')).toBeInViewport({ ratio: 1 })
    await send('打开港股腾讯的 K 线')
    await expect(reply.getByRole('button')).toBeInViewport({ ratio: 0.99 })
    await expect(field).toBeInViewport({ ratio: 1 })
    await btn('操作索引').click()
    const index = page.getByRole('region', { name: '操作索引', exact: true })
    await index.getByRole('button').last().focus()
    await expect(page.getByLabel('筛选操作索引')).toBeInViewport({ ratio: 0.99 })
    await expect(field).toBeInViewport({ ratio: 1 })
    await expect
      .poll(() =>
        modal.evaluate((e) => [
          e.scrollWidth <= e.clientWidth + 1,
          e.scrollHeight <= e.clientHeight + 1,
        ]),
      )
      .toEqual([true, true])
    await btn('返回问答').click()
  }
})
test('软键盘只缩小可视视窗时避开遮挡，放大和离开问答时交还浏览器', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Dottie').click()
  const field = page.getByLabel('向 Dottie 提问', { exact: true })
  await field.focus()
  const modal = page.getByRole('dialog').last()
  const resize = async (height: number, offsetTop: number, scale = 1) =>
    page.evaluate(
      ([h, top, s]) => {
        const visual = window.visualViewport!
        for (const [key, value] of Object.entries({ height: h, offsetTop: top, scale: s }))
          Object.defineProperty(visual, key, { configurable: true, value })
        visual.dispatchEvent(new Event('resize'))
        visual.dispatchEvent(new Event('scroll'))
      },
      [height, offsetTop, scale],
    )
  for (const [h, top] of [
    [325, 35],
    [270, 0],
    [420, 70],
  ]) {
    await resize(h, top)
    const box = await modal.boundingBox()
    expect(box!.y).toBeGreaterThanOrEqual(top)
    expect(box!.y + box!.height).toBeLessThanOrEqual(top + h)
    await expect(field).toBeFocused()
    await expect(field).toBeInViewport({ ratio: 1 })
    const pos = await field.boundingBox()
    expect(pos!.y + pos!.height).toBeLessThan(top + h)
  }
  await resize(275, 21, 1.5)
  await expect(modal).not.toHaveAttribute('data-dg-compact')
  expect(await modal.evaluate((e) => e.style.getPropertyValue('--dg-height'))).toBe('')
  await resize(330, 0)
  await expect(modal).toHaveAttribute('data-dg-compact')
  await btn('本机核对').click()
  await expect(modal).not.toHaveAttribute('data-dg-compact')
  await resize(240, 90)
  expect(await modal.evaluate((e) => e.style.getPropertyValue('--dg-height'))).toBe('')
})

test('Dottie 在模拟行情选择练习，四个入口都聚焦原挂牌，图表接续，切换真实行情后收起练习', async ({
  page,
}) => {
  const calls: string[] = []
  await page.route('**/api/**', (r) => {
    calls.push(new URL(r.request().url()).pathname)
    return r.abort()
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu')
  const city = page.getByTestId('city')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const examples = page.getByRole('group', { name: '四个市场的练习示例' })
  const next = btn('继续 Dottie 上手指引')
  const first = page.getByRole('group', { name: '选择上手步骤' }).getByRole('button').first()
  for (const [width, height, market, name, symbol] of [
    [480, 320, 'HK', '腾讯控股', '0700.HK'],
    [320, 568, 'CN', '贵州茅台', '600519.SH'],
    [568, 320, 'CRYPTO', '比特币', 'BTC'],
    [1280, 800, 'US', '英伟达', 'NVDA'],
  ] as const) {
    await page.setViewportSize({ width, height })
    if (market === 'HK') await btn('跟 Dottie 三步上手').click()
    else {
      await next.click()
      await first.click()
    }
    await expect(examples.getByRole('button')).toHaveCount(4)
    const card = examples.getByRole('button', { name: new RegExp('示例 ' + name) })
    await expect(card).toBeInViewport({ ratio: 1 })
    await expect(btn('打开行情表')).toBeInViewport({ ratio: 1 })
    await card.click()
    await expect(page.getByTestId('market-' + market)).toHaveAttribute('aria-pressed', 'true')
    await expect(city).toHaveAttribute('data-other-opacity', '0.5')
    await expect(page.getByTestId('asset-symbol')).toHaveText(symbol)
    expect(
      await page.getByTestId('asset-symbol').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThan(2)
    await expect(next).toBeInViewport({ ratio: 1 })
    await next.click()
    await expect(page.locator('.dt-tour-stop h3')).toContainText(symbol)
    const lesson = page.locator('.dt-candle')
    const corners = lesson.getByRole('button')
    await expect(corners).toHaveCount(4)
    await expect(lesson).toBeInViewport({ ratio: 1 })
    await expect(btn('查看专业 K 线')).toBeInViewport({ ratio: 1 })
    const day = await lesson.locator('h3 span').innerText()
    expect(day).toMatch(/^模拟 · \d{4}-\d\d-\d\d$/)
    const prices = await corners.locator('strong').allTextContents()
    for (const [i, label] of ['开盘', '最高', '收盘', '最低'].entries()) {
      const field = corners.nth(i)
      await expect(field).toContainText(label)
      await field.press('Space')
      await expect(field).toHaveAttribute('aria-pressed', 'true')
      await expect(lesson.getByRole('button', { pressed: true })).toHaveCount(1)
      await expect(lesson.locator('p strong')).toContainText(label)
      expect(await field.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
    }
    await btn('查看专业 K 线').click()
    await expect(page.getByLabel('图表证券')).toHaveValue(new RegExp(':' + symbol + ':'))
    const readout = page.getByTestId('pro-values')
    await expect(readout.locator('time')).toHaveText(day.split(' · ')[1])
    const [open, high, close, low] = prices
    await expect(readout.locator('span b').first()).toHaveText(open)
    expect((await readout.locator('span b').allTextContents()).slice(0, 4)).toEqual([
      open,
      high,
      low,
      close,
    ])
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('asset-symbol')).toHaveText(symbol)
    if (symbol === 'BTC') {
      await next.click()
      await page.getByRole('group', { name: '选择上手步骤' }).getByRole('button').last().click()
      const expand = btn('打开建筑特写')
      await expect(expand).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.dt-portrait')).toContainText('BTC · 资产意象')
      await expect(page.locator('.dt-portrait')).toContainText('铜环圆塔')
      await expand.click()
      const closeup = page.getByRole('dialog', { name: 'BTC · 建筑特写' })
      await expect(closeup.getByRole('img')).toHaveAccessibleName(/铜环圆塔/)
      await expect(closeup).not.toContainText('实景取材')
      await closeup.getByRole('button', { name: '俯看', exact: true }).click()
      await closeup.getByRole('img').press('ArrowRight')
      await expect(closeup.getByRole('img')).toHaveAccessibleName(/45 度/)
      await page.keyboard.press('Escape')
      await expect(expand).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(next).toBeVisible()
      await expect(page.getByTestId('asset-symbol')).toHaveText(symbol)
      await expect(city).toHaveAttribute('data-other-opacity', '0.5')
    }
  }
  expect(calls).toEqual([])
  await page.getByTestId('live').click()
  await page.getByRole('button', { name: 'Dottie', exact: true }).click()
  await btn('继续上手').click()
  await first.click()
  await expect(examples).toHaveCount(0)
  await expect(btn('打开行情表')).toBeVisible()
})
