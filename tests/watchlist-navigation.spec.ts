import { expect, test, type Page } from '@playwright/test'

const us = 'NASDAQ:stock:EXA:USD'
const hk = 'HKEX:stock:0234.HK:HKD'
const bse = 'BSE:stock:920001.BJ:CNY'
const day = '2026-12-18'
const timestamp = day + 'T00:00:00.000Z'
async function setup(page: Page, stars: string[]) {
  const calls: string[] = []
  await page.setViewportSize({ width: 320, height: 700 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript((ids) => {
    localStorage.setItem(
      'marketverse-settings',
      JSON.stringify({ state: { stars: ids }, version: 0 }),
    )
  }, stars)
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url())
    calls.push(u.pathname + u.search)
    if (u.pathname.endsWith('/board')) {
      const market = u.pathname.split('/')[3]
      const fields = { market, category: '股票', kind: 'stock', sector: '工业' }
      const items =
        market === 'HK'
          ? [
              {
                ...fields,
                exchange: 'HKEX',
                id: hk,
                ref: '00234',
                symbol: '0234.HK',
                currency: 'HKD',
                name: '示例港股',
                hkIndication: { source: 'AlphaDojo', basis: 'noVolume', price: 19.35, date: day },
              },
            ]
          : market === 'US'
            ? [
                {
                  ...fields,
                  exchange: 'NASDAQ',
                  id: us,
                  currency: 'USD',
                  name: '示例长名称 Market Example',
                  symbol: 'EXA',
                  ref: 'EXA',
                  quote: {
                    id: us,
                    price: 89.37,
                    source: 'AShareAPI · 交易日日线（仅日期）',
                    mode: 'delayed',
                    timestamp,
                  },
                },
              ]
            : [
                {
                  ...fields,
                  exchange: 'SSE',
                  id: 'SSE:stock:920001.SH:CNY',
                  currency: 'CNY',
                  name: '相同数字但交易所不同',
                  symbol: '920001.SH',
                  ref: '920001',
                },
              ]
      return r.fulfill({
        json: {
          market,
          source: '测试目录',
          asOf: timestamp,
          notes: [],
          reset: true,
          cursor: 1,
          loading: false,
          partial: false,
          count: 1,
          priced: market === 'US' ? 1 : 0,
          items,
          canRefresh: false,
          canHistory: false,
          classified: 1,
        },
      })
    }
    return r.fulfill({ status: 503, json: { code: 'unconfigured' } })
  })
  await page.goto('/?renderer=cpu')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const open = async () => {
    await btn('自选列表').click()
    await expect(watch).toBeVisible()
  }
  const watch = page.getByTestId('watchlist')
  const rows = watch.getByTestId('watch-row')
  const table = page.getByTestId('stock-table')
  const fit = async () => {
    for (const area of [watch, page.getByRole('dialog').last(), watch.locator('.wl-rows')])
      expect(await area.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(true)
  }
  return { open, watch, rows, table, calls, fit, btn }
}

test('跨市场自选从模拟切到真实，按原挂牌核对，日期与无成交原因不会串到其它市场', async ({
  page,
}) => {
  const { open, watch, rows, table, calls, fit } = await setup(page, [us, hk, bse])
  await open()
  await expect(watch).toContainText('0 / 3 有报价')
  const details = watch.locator('summary')
  await details.click()
  await expect(watch.getByText(/进入列表不会逐只查价/)).toBeVisible()
  await details.press('Enter')
  await expect(watch.getByText(/进入列表不会逐只查价/)).toBeHidden()
  await expect(rows).toHaveCount(3)
  await expect(watch).not.toContainText('在行情表或个股详情点亮星标')
  await expect(watch).not.toContainText('89.37')
  await fit()
  expect(calls).toEqual([])
  await watch.getByTitle('进入真实行情 EXA').click()
  await expect(table).toContainText('示例长名称')
  await page.keyboard.press('Escape')
  await open()
  await expect(watch).toContainText('1 / 3 有报价')
  const usa = rows.filter({ hasText: 'EXA' })
  await expect(usa).toContainText('89.37')
  await expect(usa).toContainText('交易日参考')
  await expect(usa).toContainText(day)
  await expect(usa).not.toContainText('00:00:00')
  await fit()
  await watch.getByTitle('核对挂牌 0234.HK').click()
  await expect(table).toContainText('示例港股')
  await page.keyboard.press('Escape')
  await open()
  const hongKong = rows.filter({ hasText: '0234.HK' })
  await expect(hongKong).toContainText('当日无成交')
  await expect(hongKong).not.toContainText('19.35')
  await expect(watch).not.toContainText('89.37')
  await fit()
  await watch.getByTitle('核对挂牌 920001.BJ').click()
  await expect(table).toContainText('未使用同名股票替代')
  await expect(table).not.toContainText('相同数字但交易所不同')
  // Opening the only priced company on desktop also loads its corporate
  // events in the detail panel. Listing lookup never starts a stock query
  // or sends the other watch IDs with a request.
  expect(calls.filter((path) => /\/stocks?\b|0234|920001/.test(path))).toEqual([])
  expect(
    calls.filter(
      (path) => path.includes('EXA') && path !== '/api/corporate/US/' + encodeURIComponent(us),
    ),
  ).toEqual([])
})
test('自选搜索与市场筛选按需绘制，关掉筛选能恢复，翻页不会自动查价', async ({ page }) => {
  const keys = Array.from({ length: 120 }, (_, n) => 'NASDAQ:stock:ZZQ' + n + ':USD')
  const { open, watch, rows, calls, fit, btn } = await setup(page, [...keys, hk, bse])
  await open()
  await expect(rows).toHaveCount(24)
  await expect(rows.nth(1)).toBeInViewport()
  await fit()
  const controls = watch.locator('.wl-filter')
  expect(
    await controls.evaluate((node) =>
      Math.abs(
        node.firstElementChild!.getBoundingClientRect().top -
          node.lastElementChild!.getBoundingClientRect().top,
      ),
    ),
  ).toBeLessThan(2)
  await btn('下一页').click()
  await expect(rows.first()).toContainText('ZZQ24')
  await watch.getByLabel('搜索自选').fill('ＺＺｑ１１９')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('ZZQ119')
  await watch.getByLabel('自选市场').selectOption('HK')
  await expect(watch).toContainText('没有匹配的自选')
  await btn('清除筛选').click()
  await expect(rows.first()).toContainText('ZZQ0')
  await watch.getByLabel('自选市场').selectOption('HK')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('0234.HK')
  await fit()
  expect(calls).toEqual([])
})
