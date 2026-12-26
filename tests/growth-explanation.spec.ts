import { expect, test } from '@playwright/test'
test('切换证券、展开原因、返回对应图表不会触发额外请求', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/**', (r) => {
    calls.push(new URL(r.request().url()).pathname)
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  const search = page.getByPlaceholder('搜索资产代码或名称')
  for (const symbol of ['NVDA', 'AAPL', 'NVDA']) {
    await search.fill(symbol)
    await search.press('Enter')
    await expect(page.getByTestId('asset-symbol')).toHaveText(symbol)
    await page.getByRole('tab', { name: '建筑', exact: true }).click()
    const why = page.getByTestId('growth-why')
    await expect(why).toHaveAttribute('data-id', 'NASDAQ:stock:' + symbol + ':USD')
    await why.locator('summary').press('Enter')
    await expect(why).toContainText('起始楼高')
    await expect(why).toContainText('目标楼高')
    await expect(why).toContainText('价格装修')
    await why.getByRole('button', { name: '查看对应图表' }).click()
    await expect(page.getByRole('tab', { name: '图表', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(page.getByTestId('asset-symbol')).toHaveText(symbol)
  }
  expect(calls).toEqual([])
})
test('320 像素建筑解释完整可读，收起后释放详情', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: '展开行情' }).click()
  await page.getByRole('tab', { name: '建筑', exact: true }).click()
  const why = page.getByTestId('growth-why')
  await why.locator('summary').click()
  await expect(why.locator('dl')).toBeVisible()
  expect(await why.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await why.locator('summary').click()
  await expect(why.locator('dl')).toBeHidden()
})

test('日间场景与涨跌配色切换不改变楼高和正负号', async ({ page }) => {
  await page.goto('/?renderer=cpu')
  await page.getByRole('tab', { name: '建筑', exact: true }).click()
  const why = page.getByTestId('growth-why')
  await why.locator('summary').click()
  await expect(why).toContainText('+')
  const text = await why.locator('dl').innerText()
  await page.getByTitle('显示设置', { exact: true }).first().click()
  for (const title of ['日间场景', '红涨绿跌'])
    await page.getByRole('dialog').getByText(title, { exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(why).toBeVisible()
  expect(await why.locator('dl').innerText()).toBe(text)
  await why.screenshot({ path: '.cache/mv-next/02-day.png' })
})
