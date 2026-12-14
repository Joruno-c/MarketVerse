import { expect, test, type Page } from '@playwright/test'

async function enter(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await expect(page.getByTestId('portfolio')).toBeVisible()
}

test('旧标签页调整布局不能覆盖另一页新记的流水', async ({ page, context }) => {
  await enter(page)
  const stale = await context.newPage()
  await enter(stale)
  await expect(stale.getByTestId('portfolio')).toHaveValue(
    await page.getByTestId('portfolio').inputValue(),
  )
  const total = page.getByTestId('total')
  const initial = await total.innerText()
  await page.getByTestId('record').click()
  await page.getByTestId('operation').selectOption('deposit')
  await page.getByTestId('price').fill('1234')
  await page.getByTestId('save').click()
  await expect(total).not.toHaveText(initial)
  const updated = await total.innerText()

  await stale.getByTestId('layout').click()
  await expect(stale.getByRole('alert')).toContainText('请刷新页面')
  await expect(stale.getByTestId('layout')).toHaveAttribute('aria-pressed', 'false')
  await enter(stale)
  await expect(stale.getByTestId('total')).toHaveText(updated)
  await stale.getByTestId('layout').click()
  await expect(stale.getByTestId('layout')).toHaveAttribute('aria-pressed', 'true')
})
