import { expect, test, type Page } from '@playwright/test'

test.use({ contextOptions: { reducedMotion: 'reduce' } })
async function open(
  page: Page,
  market: 'HK' | 'US' | 'CN',
  w: number,
  h: number,
  renderer = 'cpu',
) {
  await page.setViewportSize({ width: w, height: h })
  const calls: string[] = []
  await page.route('**/api/**', (route) => {
    calls.push(new URL(route.request().url()).pathname)
    return route.abort()
  })
  await page.goto('/?renderer=' + renderer + '#landmarks-' + market)
  const button = page.getByRole('button', { name: '打开建筑图册', exact: true })
  const gallery = page.getByRole('dialog', { name: '建筑图册', exact: true })
  const grid = gallery.locator('.lg-grid')
  const cards = grid.locator('.lg-card')
  const jump = gallery.getByLabel('跳到图册页')
  const list = page.getByTestId('landmark-list')
  const detail = page.getByTestId('landmark-detail')
  const city = page.getByTestId('city')
  const ready = async (count = 6) => {
    await expect(cards).toHaveCount(count)
    await expect(gallery.locator('canvas.lg-tile[data-paint=drawn]')).toHaveCount(count)
    await expect(gallery.getByLabel('关闭建筑图册')).toBeInViewport({ ratio: 1 })
    const back = gallery.getByRole('button', { name: '返回原页' })
    await expect(jump.or(back)).toBeInViewport({ ratio: 1 })
    expect(
      await cards.evaluateAll((buttons) =>
        buttons.every((b) => {
          const title = b.querySelector('strong')!.getBoundingClientRect()
          const code = b.querySelector('small')!.getBoundingClientRect()
          const card = b.getBoundingClientRect()
          return (
            title.bottom <= card.bottom + 1 &&
            code.bottom <= card.bottom + 1 &&
            b.scrollWidth <= b.clientWidth + 1
          )
        }),
      ),
    ).toBeTruthy()
    expect(await gallery.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBeTruthy()
  }
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(button).toBeInViewport({ ratio: 1 })
  return { gallery, button, jump, cards, list, detail, city, calls, ready }
}

for (const [w, h] of [
  [1280, 900],
  [390, 844],
  [320, 568],
  [480, 320],
  [844, 390],
]) {
  test('按楼找港股 · ' + w + ' · 首尾、换页、日夜与图鉴返程', async ({ page }) => {
    const { button, gallery, jump, cards, city, list, detail, calls, ready } = await open(
      page,
      'HK',
      w,
      h,
    )
    await button.click()
    await ready()
    await expect(cards.first()).toHaveAttribute('data-listing', 'HKEX:stock:0700.HK:HKD')
    await expect(cards.first()).toContainText('滨海连廊双塔')
    await expect(jump.locator('option')).toHaveCount(84)
    const raster = () =>
      cards
        .first()
        .locator('canvas.lg-tile')
        .evaluate((el: HTMLCanvasElement) => {
          const ctx = el.getContext('2d')!
          const pixels = ctx.getImageData(0, 0, el.width, el.height).data
          const colors = new Set<number>()
          let light = 0
          for (let i = 0; i < pixels.length; i += 4 * 17) {
            colors.add((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2])
            light += pixels[i] + pixels[i + 1] + pixels[i + 2]
          }
          return { light, colors: colors.size, w: el.width, h: el.height }
        })
    const day = await raster()
    expect(day).toMatchObject({ w: 320, h: 320 })
    expect(day.colors).toBeGreaterThan(80)
    await gallery.getByLabel('查看夜景').click()
    await ready()
    const night = await raster()
    expect(night.colors).toBeGreaterThan(80)
    expect(night.light).toBeLessThan(day.light)
    await jump.selectOption('83')
    await ready(2)
    await expect(gallery.getByLabel('图册下一页')).toBeDisabled()
    const last = cards.last()
    const ticker = await last.locator('small').innerText()
    await expect(last.locator('.lg-rank')).toHaveText('#500')
    await last.click()
    await expect(gallery).toHaveCount(0)
    await expect(page.getByRole('region', { name: '建筑详情' })).toBeFocused()
    await expect(detail).toContainText(ticker)
    await expect(detail).toContainText('#500')
    await expect(list.locator('[aria-pressed=true]')).toContainText(ticker)
    await expect(page.getByLabel('选择街区')).toHaveValue('19')
    await expect(city).toHaveAttribute('data-other-opacity', '0.5')
    await button.click()
    await ready(2)
    await expect(jump).toHaveValue('83')
    await expect(cards.last()).toHaveAttribute('aria-current', 'true')
    await page.keyboard.press('Escape')
    await expect(button).toBeFocused()
    await expect(city).toHaveAttribute('data-other-opacity', '0.5')
    await expect(detail).toContainText(ticker)
    expect(calls).toEqual([])
  })
}

test('图册遵守双造型与跨排名取样。方向键只在图册翻页，关闭后保留原视角', async ({ page }) => {
  const { button, cards, city, gallery, jump, ready, detail, calls, list } = await open(
    page,
    'US',
    1280,
    800,
    'webgl',
  )
  await page.getByTitle('切换公司或挂牌排名').click()
  await page.getByLabel('筛选建筑造型').selectOption('both')
  await page.getByLabel('街区规模').selectOption('0')
  const codes = await list
    .locator('button small')
    .evaluateAll((items) => items.map((b) => b.firstChild?.textContent))
  expect(codes.length).toBe(25)
  await expect(city).toHaveAttribute('data-settled', 'true')
  const camera = await city.getAttribute('data-camera')
  await button.click()
  await ready()
  await expect(gallery).toContainText('挂牌排名')
  await expect(gallery).toContainText('跨排名对比')
  await expect(jump.locator('option')).toHaveCount(5)
  await cards.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(jump).toHaveValue('1')
  await ready()
  await expect(cards.first()).toBeFocused()
  expect(await cards.locator('small').allTextContents()).toEqual(codes.slice(6, 12))
  await page.keyboard.press('ArrowLeft')
  await ready()
  await gallery.getByLabel('关闭建筑图册').click()
  await expect(city).toHaveAttribute('data-camera', camera!)
  await button.click()
  await jump.selectOption('4')
  await ready(1)
  await expect(cards.first().locator('small')).toHaveText(codes[24]!)
  await cards.first().click()
  await expect(detail).toContainText(codes[24]!)
  await expect(page.getByLabel('街区规模')).toHaveValue('0')
  await expect(page.getByLabel('筛选建筑造型')).toHaveValue('both')
  expect(calls).toEqual([])
})

test('图册仅显示过滤结果，港股、美股与 A 股的榜单不会借用合并排名', async ({ page }) => {
  const { button, ready, cards, gallery, calls, detail } = await open(page, 'CN', 390, 844)
  const search = page.getByLabel('搜索公司或排名')
  await search.fill('600519.SH')
  await button.click()
  await ready(1)
  await expect(cards.first()).toHaveAttribute('data-listing', 'SSE:stock:600519.SH:CNY')
  await expect(cards.first()).toContainText('贵州茅台')
  await expect(cards.first()).toContainText('赤水叠檐馆')
  await expect(gallery.getByLabel('图册上一页')).toBeDisabled()
  await cards.first().click()
  await expect(detail).toContainText('贵州茅台')
  await expect(search).toHaveValue('600519.SH')
  await page.locator('.lm-toggle').click()
  await search.fill('UNLISTED-9999')
  await expect(button).toBeDisabled()
  expect(calls).toEqual([])
})

test('街区向导根据口语说明图册，否定、未知挂牌和买卖问题不会自动开图册', async ({ page }) => {
  const { button, gallery, cards, calls, ready } = await open(page, 'US', 390, 844)
  await page.getByRole('button', { name: '问 Dottie' }).click()
  const guide = page.getByRole('dialog', { name: 'Dottie · 街区向导' })
  const question = guide.getByLabel('向 Dottie 询问街区')
  const link = guide.getByRole('button', { name: '打开建筑图册', exact: true })
  for (const text of [
    '别开图册',
    '我不想打开建筑图册',
    '别帮我打开图册',
    '别再带我去看图册',
    '看'.repeat(117) + '图册',
    '不需要建筑图册',
    '帮我查ZZ9888的建筑图册',
    '看图册我该买哪只股票',
  ]) {
    await question.fill(text)
    await question.press('Enter')
    await expect(link).toHaveCount(0)
    await expect(gallery).toHaveCount(0)
  }
  for (const text of [
    '建筑图册在哪？',
    '帮我打开建筑图册',
    '如何按楼找公司',
    '按外观找公司',
    '我想看街区图册',
  ]) {
    await question.fill(text)
    await question.press('Enter')
    await expect(link).toBeVisible()
    await expect(guide.getByRole('status')).toContainText('缩略图楼高统一')
    await expect(gallery).toHaveCount(0)
  }
  await link.click()
  await ready()
  await expect(guide).toHaveCount(0)
  await expect(cards.first()).toContainText('AAPL')
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  expect(calls).toEqual([])
})

for (const [w, h] of [
  [1280, 850],
  [320, 568],
  [568, 320],
]) {
  test('图册内搜香港原型和代码，保留原页并按原排名定位 · ' + w, async ({ page }) => {
    const { button, gallery, jump, ready, cards, detail, calls } = await open(page, 'HK', w, h)
    const find = gallery.getByLabel('在本图册内搜索')
    const keyword = gallery.getByRole('button', { name: '搜索建筑图册' })
    await button.click()
    await jump.selectOption('83')
    await ready(2)
    await keyword.click()
    await expect(find).toBeFocused()
    await expect(find).toBeInViewport({ ratio: 1 })
    await find.fill('＃４')
    await ready(1)
    await expect(cards.first()).toContainText('1288.HK')
    await expect(jump).toHaveCount(0)
    await expect(cards.first().locator('.lg-rank')).toHaveText('#4')
    await expect(gallery.locator('.lg-return')).toContainText('统一楼高')
    await find.fill('干诺道中 50')
    await ready(1)
    await expect(cards.first()).toContainText('干诺石廊')
    await expect(cards.first()).toHaveAccessibleDescription(/干诺道中 50 号.*银行门厅.*在街区查看/)
    await expect(cards.first().locator('.lg-site')).toBeInViewport()
    await expect(cards.first().locator('.lg-site')).toContainText('香港 · 干诺道中 50 号')
    await find.fill('香港')
    await expect(gallery.locator('.lg-fact')).toHaveCount(0)
    await expect(jump.locator('option').nth(1)).toBeAttached()
    await find.press('ArrowRight')
    await expect(jump).toHaveValue('0')
    await find.fill('不存在的测试建筑')
    await expect(cards).toHaveCount(0)
    await expect(jump).toHaveCount(0)
    await expect(gallery.getByRole('button', { name: '返回原页' })).toBeInViewport()
    await expect(gallery).toContainText('当前图册里没有匹配的建筑')
    await find.press('Escape')
    await expect(find).toHaveValue('')
    await expect(jump).toHaveValue('83')
    await ready(2)
    await find.press('Escape')
    await expect(find).toHaveCount(0)
    await expect(keyword).toBeFocused()
    await page.keyboard.press('/')
    await expect(find).toBeFocused()
    await find.fill('00939.hk')
    await ready(1)
    await expect(cards.first()).toContainText('0939.HK')
    await find.press('Enter')
    await expect(cards.first()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(gallery).toHaveCount(0)
    await expect(detail).toContainText('0939.HK')
    await expect(detail).toContainText('#3')
    await expect(page.getByLabel('搜索公司或排名')).toHaveValue('')
    expect(calls).toEqual([])
  })
}

test('跨排名抽样从搜索结果回到选中柜台，筛选不变，软键盘可见时保留输入框', async ({ page }) => {
  const { button, gallery, jump, cards, list, detail, calls, ready } = await open(
    page,
    'US',
    390,
    844,
  )
  await page.getByTitle('切换公司或挂牌排名').click()
  await page.getByLabel('筛选建筑造型').selectOption('both')
  await page.getByLabel('街区规模').selectOption('0')
  const tags = await list
    .locator('button small')
    .evaluateAll((nodes) => nodes.map((n) => n.firstChild?.textContent?.trim()))
  expect(tags.length).toBe(25)
  await button.click()
  await gallery.getByLabel('搜索建筑图册').click()
  const field = gallery.getByLabel('在本图册内搜索')
  const resize = async (height: number, offsetTop: number, scale = 1) =>
    page.evaluate(
      ([h, top, s]) => {
        const view = window.visualViewport!
        for (const [key, value] of Object.entries({ height: h, offsetTop: top, scale: s }))
          Object.defineProperty(view, key, { configurable: true, value })
        view.dispatchEvent(new Event('resize'))
        view.dispatchEvent(new Event('scroll'))
      },
      [height, offsetTop, scale],
    )
  for (const [height, top] of [
    [315, 40],
    [230, 25],
    [410, 40],
  ]) {
    await resize(height, top)
    const box = await gallery.boundingBox()
    expect(box!.y).toBeGreaterThanOrEqual(top)
    expect(box!.y + box!.height).toBeLessThanOrEqual(top + height)
    await expect(field).toBeFocused()
    const pos = await field.boundingBox()
    expect(pos!.y + pos!.height).toBeLessThan(top + height)
  }
  await resize(270, 24, 1.5)
  await expect(gallery).not.toHaveAttribute('data-lg-compact')
  await resize(844, 0)
  await field.fill(tags[16]!)
  await ready(1)
  await expect(jump).toHaveCount(0)
  await expect(gallery.getByRole('button', { name: '返回原页' })).toBeVisible()
  await expect(cards.first().locator('small')).toHaveText(tags[16]!)
  await gallery.getByLabel('清空图册搜索').click()
  await expect(field).toBeFocused()
  await field.fill(tags[20]!)
  await ready(1)
  await cards.first().click()
  await expect(detail).toContainText(tags[20]!)
  await expect(page.getByLabel('街区规模')).toHaveValue('0')
  await expect(page.getByLabel('筛选建筑造型')).toHaveValue('both')
  expect(calls).toEqual([])
})

test('街区与图册识别同一挂牌的五位代码、实景原型和造型词，保留上一层筛选', async ({ page }) => {
  const { button, gallery, ready, list, cards, detail, calls } = await open(
    page,
    'HK',
    1280,
    900,
    'webgl',
  )
  const input = page.getByLabel('搜索公司或排名')
  const results = list.getByRole('button')
  for (const [outer, inner, symbol] of [
    ['００９３９．ｈｋ', '建设银行 光屏', '0939.HK'],
    ['干诺道中 ５０ 号', '门厅 石材', '1288.HK'],
    ['#３', '00939.hk', '0939.HK'],
    ['ＨＫ００７００', '700', '0700.HK'],
    ['流动导览词不会命中', '', ''],
    ['00939.SH', '', ''],
  ]) {
    await input.fill(outer)
    if (!symbol) {
      await expect(results).toHaveCount(0)
      continue
    }
    await expect(results).toHaveCount(1)
    await expect(results.first()).toContainText(symbol)
    await button.click()
    await gallery.getByLabel('搜索建筑图册').click()
    const second = gallery.getByLabel('在本图册内搜索')
    await second.fill('0005.HK')
    await expect(cards).toHaveCount(0)
    await second.fill(inner)
    await ready(1)
    await expect(cards.first().locator('small')).toHaveText(symbol)
    await cards.first().click()
    await expect(detail).toContainText(symbol)
    if (symbol === '1288.HK')
      await expect(page.getByTestId('landmark-lookup')).toContainText('查看真实行情')
    await expect(input).toHaveValue(outer)
  }
  expect(calls).toEqual([])
})

for (const [width, height] of [
  [1280, 870],
  [320, 568],
  [568, 320],
]) {
  test('两张榜中精确查找同股不同代码，确认前不换榜，保留可用筛选 · ' + width, async ({ page }) => {
    const { button, gallery, ready, detail, calls, list } = await open(page, 'US', width, height)
    const mode = page.getByTitle('切换公司或挂牌排名')
    const field = page.getByLabel('搜索公司或排名')
    const sector = page.getByLabel('行业主题')
    const edition = page.getByLabel('筛选建筑造型')
    await field.fill('GOOG')
    await expect(list.getByRole('button')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: '按挂牌查看 GOOG', exact: true }),
    ).toBeInViewport()
    await expect(mode).toContainText('按公司')
    await field.clear()
    await button.click()
    await ready()
    await gallery.getByRole('button', { name: '搜索建筑图册' }).click()
    const text = gallery.getByLabel('在本图册内搜索')
    await text.fill('ＢＲＫ－Ａ')
    const follow = gallery.getByRole('button', { name: '按挂牌查看 BRK.A', exact: true })
    await expect(follow).toBeInViewport({ ratio: 1 })
    await expect(gallery).toContainText('挂牌排名第 15 名')
    await text.press('Enter')
    await expect(follow).toBeFocused()
    await expect(field).toHaveValue('')
    await expect(mode).toContainText('按公司')
    await follow.press('Enter')
    await expect(gallery).toHaveCount(0)
    await expect(field).toHaveValue('BRK.A')
    await expect(mode).toContainText('按挂牌')
    await expect(list.getByRole('button')).toHaveCount(1)
    await expect(list.getByRole('button')).toBeFocused()
    await expect(detail).toContainText('BRK.A')
    await expect(detail).toContainText('#15')
    await field.fill('DOV')
    const back = page.getByRole('button', { name: '按公司查看 DOV' })
    await expect(back).toBeInViewport()
    await back.click()
    await expect(mode).toContainText('按公司')
    await expect(detail).toContainText('#500')
    await expect(detail).toContainText('DOV')
    await sector.selectOption('保险')
    await edition.selectOption('single')
    await field.fill('BRK.A')
    await page.getByRole('button', { name: '按挂牌查看 BRK.A', exact: true }).click()
    await expect(sector).toHaveValue('保险')
    await expect(edition).toHaveValue('single')
    await expect(detail).toContainText('BRK.A')
    await field.fill('HBAN')
    await expect(page.locator('.lm-alternative button')).toContainText('取消行业')
    await expect(sector).toHaveValue('保险')
    await page.locator('.lm-alternative button').click()
    await expect(sector).toHaveValue('')
    await expect(detail).toContainText('HBAN')
    expect(calls).toEqual([])
  })
}

test('香港双股类代码支持五位数字，切换后能回到公司榜末位', async ({ page }) => {
  const { list, calls, detail } = await open(page, 'HK', 390, 844)
  const field = page.getByLabel('搜索公司或排名')
  await field.fill('hk00087')
  await expect(list.getByRole('button')).toHaveCount(0)
  await page.getByRole('button', { name: '按挂牌查看 0087.HK' }).click()
  await expect(detail).toContainText('#227')
  await expect(detail).toContainText('0087.HK')
  await field.fill('1117')
  await page.getByRole('button', { name: '按公司查看 1117.HK' }).click()
  await expect(detail).toContainText('1117.HK')
  await expect(detail).toContainText('#500')
  await field.fill('BRK.A')
  await expect(page.locator('.lm-alternative')).toHaveCount(0)
  expect(calls).toEqual([])
})
