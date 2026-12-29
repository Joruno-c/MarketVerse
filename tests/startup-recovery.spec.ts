import { expect, test } from '@playwright/test'

for (const label of ['重新打开', '轻量模式']) {
  test('初始脚本中断时支持键盘选择' + label, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })

    await page.route('**/src/main.tsx*', (route) => route.abort('failed'), { times: 1 })
    await page.goto('/#landmarks-HK')
    const entry = page.locator('#arrival')
    await expect(entry.getByRole('status')).toHaveText('正在打开本机的金融城市…')
    await entry.locator('summary').press('Enter')
    await expect(entry).toContainText('已保存的城市会保留')
    await expect(entry).toBeInViewport()
    await page.evaluate(() => localStorage.setItem('startup-sentinel', '保留'))
    await entry.getByRole('link', { name: label, exact: true }).press('Enter')
    await expect(page.getByTestId('city').first()).toHaveAttribute('data-ready', 'true', {
      timeout: 30000,
    })
    await expect(entry).toHaveCount(0)
    if (label === '轻量模式')
      await expect(page.getByTestId('city').first()).toHaveAttribute('data-renderer', 'cpu')
    expect(await page.evaluate(() => localStorage.getItem('startup-sentinel'))).toBe('保留')
  })
}

for (const action of ['重新载入', '返回市场首页']) {
  test('分区模块中断后保留本地存储，手动' + action, async ({ page }) => {
    await page.goto('/?renderer=cpu')
    await expect(page.getByTestId('city').first()).toHaveAttribute('data-ready', 'true')
    await page.route('**/Landmarks.tsx*', (route) => route.abort('failed'), { times: 1 })
    await page.evaluate(() => {
      localStorage.setItem('startup-sentinel', '保留')
      location.hash = 'landmarks-HK'
    })
    const retry = page.getByRole('alert', { name: '当前页面未能打开' })
    await expect(retry).toContainText('未保存的编辑可能丢失')
    await expect(retry).not.toContainText(/http:|ts[x]?\b|Error\b/i)
    await retry.getByRole('button', { name: action, exact: true }).click()
    await expect(page.getByTestId('city').first()).toHaveAttribute('data-ready', 'true', {
      timeout: 30000,
    })
    await expect(retry).toHaveCount(0)
    await expect(page).toHaveURL(
      action === '重新载入' ? /renderer=cpu#landmarks-HK$/ : /renderer=cpu$/,
    )
    expect(await page.evaluate(() => localStorage.getItem('startup-sentinel'))).toBe('保留')
  })
}
