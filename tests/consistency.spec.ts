import { expect, test } from '@playwright/test'
import { mainlandCalendar } from '../packages/market-engine/src/session'
import type { RealRow } from '../packages/shared/src'

test('美股收盘后到达的有效新价同步反映在楼高与个人持仓中', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  const row: RealRow = {
    id: 'NASDAQ:stock:AAPL:USD',
    mode: 'live',
    source: 'Finnhub',
    timestamp: '2026-12-11T20:59:50.000Z',
    price: 100,
  }
  await page.clock.setFixedTime(new Date(row.timestamp))
  await page.route('**/api/**', (route) =>
    route.request().url().endsWith('/markets/US')
      ? route.fulfill({ json: { expected: 1, rows: [row] } })
      : route.fulfill({ status: 503, json: { error: '该来源未启用' } }),
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await id('live').click()
  await expect(id('market-US')).toHaveAttribute('aria-pressed', 'true')
  await expect(id('asset-symbol')).toHaveText('AAPL')
  const label = id('label-AAPL')
  await expect(label).toBeVisible()
  const height = Number(await label.getAttribute('data-height'))
  await page.getByRole('button', { name: '添加至持仓' }).click()
  await id('create-priced-city').click()
  await id('city-name').fill('收盘价测试')
  await id('save').click()
  await expect(id('asset')).toHaveValue(row.id)
  await id('quantity').fill('10')
  await id('save').click()
  await expect(id('total')).toHaveText('$1,000.00')
  row.timestamp = '2026-12-11T21:00:00.000Z'
  row.price = 105
  await page.clock.setFixedTime(new Date(row.timestamp))
  await expect(id('total')).toHaveText('$1,050.00')
  await page.getByRole('button', { name: /^AAPL 苹果/ }).click()
  const held = id('held-AAPL')
  await expect(held).toContainText('相对成长基准 5.00%')
  await held.locator('.holding-quality summary').click()
  await expect(held).toContainText('已休市')
  await expect(held).toContainText('价格 · 有效')
  await page.getByRole('button', { name: '全球市场', exact: true }).click()
  await expect(id('growth-return')).toHaveText('+5.00%')
  expect(Number(await label.getAttribute('data-height'))).toBeCloseTo(height * 1.05 ** 2)
})

test('A 股日历临期及过期提示在没有报价时仍可查看', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, json: { error: '无报价' } }),
  )
  const deadline = Date.parse(mainlandCalendar.through + 'T16:00:00Z')
  await page.clock.setFixedTime(new Date(deadline - 30 * 86400000))
  await page.goto('/?renderer=cpu')
  await id('market-CN').click()
  await id('live').click()
  await expect(id('market-CN')).toHaveAttribute('aria-pressed', 'true')
  await expect(id('feed-status')).toContainText('日历将到期')
  await id('feed-status').click()
  await expect(id('calendar-coverage')).toContainText(mainlandCalendar.through)
  await expect(id('calendar-coverage').getByRole('link')).toHaveCount(3)
  await page.keyboard.press('Escape')
  await page.clock.setFixedTime(new Date(deadline))
  await page.goto('/?renderer=cpu#atlas-CN')
  await expect(id('atlas-info')).toContainText('日历待更新')
  await id('atlas-info').click()
  await expect(id('calendar-coverage')).toContainText('未覆盖日期不推断开市')
})

for (const renderer of ['webgl', 'cpu']) {
  test(
    renderer + ' 个人城市清仓与流水回放都会连续收楼，离场楼立即退出交互',
    async ({ page }, info) => {
      const id = (s: string) => page.getByTestId(s)
      const city = id('city')
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.goto('/?renderer=' + renderer)
      await page.getByRole('button', { name: '我的帝国', exact: true }).click()
      await expect(id('portfolio')).toBeVisible()
      await expect(city).toHaveAttribute('data-renderer', renderer)
      await expect(city).toHaveAttribute('data-ready', 'true')
      async function retract(trigger: () => Promise<void>, symbol: string) {
        await expect(city).toHaveAttribute('data-settled', 'true')
        const heights = await city.evaluateHandle((el) => {
          const samples: number[] = []
          const observer = new MutationObserver(() => {
            const height = el.getAttribute('data-departing-height')
            if (height) samples.push(Number(height))
            else observer.disconnect()
          })
          observer.observe(el, { attributes: true, attributeFilter: ['data-departing-height'] })
          return samples
        })
        await trigger()
        await expect(id('label-' + symbol)).toHaveCount(0)
        await expect.poll(() => heights.evaluate((s) => s.length)).toBeGreaterThan(1)
        await expect(city).toHaveAttribute('data-settled', 'true')
        const values = await heights.jsonValue()
        expect(values[0]).toBeGreaterThan(values.at(-1)!)
        expect(values.every((h, i) => h > 0 && (!i || h <= values[i - 1]))).toBe(true)
        await heights.dispose()
      }
      await id('remove-NVDA').click()
      await retract(() => id('save').click(), 'NVDA')
      await id('replay').click()
      await id('timeline').fill('2')
      await expect(id('label-NVDA')).toBeVisible()
      await expect(city).toHaveAttribute('data-settled', 'true')
      await page.screenshot({ path: info.outputPath('before.png') })
      await retract(() => page.getByTitle('上一步').click(), 'NVDA')
      await page.screenshot({ path: info.outputPath('after.png') })
    },
  )
}
