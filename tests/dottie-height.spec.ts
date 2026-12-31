import { expect, test, type Page } from '@playwright/test'

async function heightCard(page: Page, message = '这栋楼的高度为什么会变？') {
  await page.getByRole('button', { name: 'Dottie', exact: true }).click()
  const field = page.getByLabel('向 Dottie 提问', { exact: true })
  await field.fill(message)
  await field.press('Enter')
  const card = page.getByTestId('dottie-height')
  await expect(card).toHaveAttribute('data-id', 'NASDAQ:stock:NVDA:USD')
  await expect(card.locator('summary')).toContainText('看当前的 NVDA')
  await card.locator('summary').press('Enter')
  await expect(card.locator('dl')).toBeVisible()
  return card
}

test('Dottie 在手机横竖屏解释当前楼高，跳到建筑后两项高度和两项涨跌与详情一致', async ({
  page,
}) => {
  const calls: string[] = []
  await page.route('**/api/**', (r) => {
    calls.push(new URL(r.request().url()).pathname)
    return r.abort()
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/?renderer=cpu')
  const card = await heightCard(page)
  await expect(card.locator('summary')).toContainText('短期价格')
  await expect(card).toContainText('模拟')
  const values = await card.locator('dd').allTextContents()
  expect(values).toHaveLength(4)
  await expect(card.locator('svg[aria-hidden=true] rect')).toHaveCount(2)
  for (const [width, height] of [
    [568, 320],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    expect(
      await card.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth + 1 &&
          el.closest('.dg-sheet')!.scrollWidth <= el.closest('.dg-sheet')!.clientWidth + 1,
      ),
    ).toBe(true)
    await expect(card.locator('dd')).toHaveText(values)
  }
  await card.getByRole('button', { name: '查看 NVDA 的建筑' }).click()
  await expect(page.getByTestId('dottie')).toHaveCount(0)
  await expect(page.getByTestId('asset-symbol')).toHaveText('NVDA')
  const why = page.getByTestId('growth-why')
  await expect(why.locator('summary')).toBeFocused()
  await expect(why.locator('summary')).toBeInViewport()
  await expect(page.getByRole('button', { name: '收起行情' })).toBeVisible()
  await expect(why.locator('dl')).toBeVisible()
  for (const [index, name] of ['起始楼高', '目标楼高', '当日涨跌', '相对成长起点'].entries()) {
    const value = why.getByText(name, { exact: true }).locator('..').locator('dd')
    if (index === 1) await expect(value).toContainText(values[index] + ' · ')
    else await expect(value).toHaveText(values[index])
  }
  await why.locator('summary').press('Enter')
  await expect(why.locator('dl')).toBeHidden()
  await page.setViewportSize({ width: 568, height: 320 })
  await expect(why.locator('dl')).toBeHidden()
  await page.getByRole('button', { name: '收起行情' }).click()
  const again = await heightCard(page)
  await again.getByRole('button', { name: '查看 NVDA 的建筑' }).click()
  await expect(why.locator('summary')).toBeFocused()
  await expect(why.locator('summary')).toBeInViewport()
  await expect(why.locator('dl')).toBeVisible()
  expect(calls).toEqual([])
})

test('Dottie 随市场楼高切换长期、市值和短期，市值模式不显示价格刻度与影子楼', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?renderer=cpu')
  await page.getByTestId('long-scale').click()
  let card = await heightCard(page, '楼高代表什么？')
  await expect(card.locator('summary')).toContainText('长期成长')
  await expect(card).toContainText('起始楼高')
  await page.keyboard.press('Escape')
  await page.getByTestId('height').click()
  card = await heightCard(page, '楼高代表什么？')
  await expect(card.locator('summary')).toContainText('按市值')
  await expect(card).toContainText('USD')
  await expect(card.locator('dl dt')).toHaveText(['市值', '目标楼高'])
  await expect(card.locator('.dh-pair')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.getByTestId('height').click()
  await page.getByTestId('short-scale').click()
  card = await heightCard(page)
  await expect(card.locator('summary')).toContainText('短期价格')
  await expect(card.locator('dl dt')).toHaveText(['起始楼高', '目标楼高', '当日涨跌', '较起点价格'])
})

test('Dottie 遇到只有日期的已收盘日线，不把交易日写成零点实时报价', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-12T16:02:00Z'))
  const row = {
    id: 'NASDAQ:stock:NVDA:USD',
    mode: 'delayed',
    source: 'EODHD · 交易日收盘',
    timestamp: '2026-12-11T00:00:00.000Z',
    price: 105,
    change: -4.55,
  }
  await page.route('**/api/**', (r) =>
    new URL(r.request().url()).pathname === '/api/markets/US'
      ? r.fulfill({ json: { rows: [row], expected: 1 } })
      : r.fulfill({ status: 503, json: { code: 'unconfigured' } }),
  )
  await page.goto('/?renderer=cpu')
  await page.getByTestId('live').click()
  await expect(page.locator('#market-asset-panel .source')).toContainText('2026-12-11 交易日')
  const card = await heightCard(page)
  await expect(card.locator('.dh-source')).toContainText('2026-12-11 交易日')
  await expect(card.locator('.dh-source')).toContainText('延迟')
  await expect(card).not.toContainText('00:00')
  await expect(card).toContainText('-4.55%')
  await expect(card).toContainText('该交易日下跌')
})
