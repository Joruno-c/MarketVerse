import { expect, test, type Page } from '@playwright/test'

// 两页共用真实的浏览器存储。核对账本版本时无需让两座城市持续播放动画。
test.use({ contextOptions: { reducedMotion: 'reduce' } })

async function enter(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await expect(page.getByTestId('portfolio')).toBeVisible()
}

test('旧标签页调整布局不能覆盖另一页新记的流水', async ({ page, context }) => {
  await enter(page)
  const stale = await context.newPage()
  const total = page.getByTestId('total')
  const initial = await total.innerText()
  const cityId = await page.getByTestId('portfolio').inputValue()
  const layout = stale.getByTestId('layout')
  await test.step('两页打开同一座城市并核对初始账面金额', async () => {
    await enter(stale)
    await expect(stale.getByTestId('portfolio')).toHaveValue(cityId)
    await expect(stale.getByTestId('total')).toHaveText(initial)
  })
  const updated = await test.step('在第一页存入资金', async () => {
    await page.bringToFront()
    await page.getByTestId('record').click()
    await page.getByTestId('operation').selectOption('deposit')
    await page.getByTestId('price').fill('1234')
    await page.getByTestId('save').click()
    await expect(page.getByTestId('save')).toBeHidden()
    await expect(total).not.toHaveText(initial)
    return total.innerText()
  })

  await test.step('切回旧页，拒绝用旧账本保存布局', async () => {
    await stale.bringToFront()
    await layout.click()
    await expect(stale.getByRole('alert')).toContainText('请刷新页面')
    await expect(layout).toHaveAttribute('aria-pressed', 'false')
  })
  await test.step('刷新后读到新金额，调整布局保留这笔入金', async () => {
    await enter(stale)
    await expect(stale.getByTestId('portfolio')).toHaveValue(cityId)
    await expect(stale.getByTestId('total')).toHaveText(updated)
    await layout.click()
    await expect(layout).toHaveAttribute('aria-pressed', 'true')
    await expect(stale.getByTestId('total')).toHaveText(updated)
  })
})
