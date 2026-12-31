import { expect, test } from '@playwright/test'

test('手动财报日期只提醒选中的股票，不显示来源，不影响楼高，删除后解除提醒', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const calls: string[] = []
  await page.route('**/api/**', (route) => {
    calls.push(new URL(route.request().url()).pathname)
    return route.abort()
  })
  await page.goto('/?renderer=cpu')
  const id = (key: string) => page.getByTestId(key)
  const tower = id('label-NVDA')
  const light = tower.locator('.tower-news')
  const note = id('earnings')
  const date = note.getByLabel('财报日期')
  const source = note.getByLabel('来源说明')
  const edit = async () => {
    await page.getByRole('tab', { name: '建筑', exact: true }).click()
    await note.locator('summary').click()
  }
  await tower.click()
  const previous = await tower.getAttribute('data-height')
  await edit()
  await date.fill('2099-01-12')
  await source.fill('测试记录，仅本机可见')
  await note.getByRole('button', { name: '保存记录' }).click()
  await expect(note).toContainText('已保存到本机')
  await expect(light).toHaveCount(0)
  await date.fill('2020-01-12')
  await note.getByRole('button', { name: '更新记录' }).click()
  await expect(light).toBeVisible()
  await expect(light).toContainText('2020-01-12')
  await expect(light).not.toHaveAttribute('data-light')
  await expect(tower).not.toContainText('仅本机可见')
  await expect(tower).toHaveAttribute('data-height', previous!)
  await id('city').screenshot({ path: info.outputPath('earnings.png') })
  await id('full').click()
  await expect(light).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(tower).toBeVisible()
  await expect(light).toHaveCount(0)
  await tower.click()
  await expect(light).toBeVisible()
  await edit()
  await expect(source).toHaveValue('测试记录，仅本机可见')
  await page.setViewportSize({ width: 320, height: 680 })
  await expect(page.getByRole('button', { name: '收起行情' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(source).toHaveValue('测试记录，仅本机可见')
  await source.scrollIntoViewIfNeeded()
  expect(await note.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await page.screenshot({ path: info.outputPath('earnings-phone.png') })
  await note.getByRole('button', { name: '删除记录' }).click()
  await expect(note).toContainText('已删除本机记录')
  await expect(light).toHaveCount(0)
  expect(calls).toEqual([])
})

test('WebGL 楼顶指示灯跟随选中状态，摄影模式不携带私人提醒', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const id = 'NASDAQ:stock:NVDA:USD'
    localStorage.setItem(
      'marketverse.earnings.v1.' + id,
      JSON.stringify({
        version: 1,
        id,
        market: 'US',
        day: '2020-01-12',
        source: '虚构测试',
      }),
    )
  })
  await page.goto('/?renderer=webgl')
  const city = page.getByTestId('city')
  const tower = page.getByTestId('label-NVDA')
  await expect(city).toHaveAttribute('data-renderer', 'webgl', { timeout: 45_000 })
  await tower.click()
  await expect(tower.locator('.tower-news')).toBeVisible()
  await city.screenshot({ path: info.outputPath('earnings-webgl.png') })
  await page.getByTestId('photo').click()
  await expect(page.getByTestId('viewfinder')).toBeVisible()
  await expect(city.locator('.tower-news')).toHaveCount(0)
})
