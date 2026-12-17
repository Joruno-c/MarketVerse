import { expect, test } from '@playwright/test'
import type { RealRow } from '../packages/shared/src'

test('成交卡与街景从滚动快照到分钟量、同分钟比较、异常和日累计量采用一致口径', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  const timestamp = '2026-12-14T15:01:12.000Z'
  const start = Date.parse('2026-12-14T15:00:00Z')
  const coin: RealRow = {
    id: 'DEMO:crypto:BTC:USD',
    source: 'Kraken',
    mode: 'live',
    price: 67450,
    volume: 8900,
    turnover24h: 6e8,
    rvol: 100,
    timestamp,
  }
  const stock: RealRow = {
    id: 'NASDAQ:stock:AAPL:USD',
    source: 'EODHD · 公开样本',
    mode: 'delayed',
    price: 201.77,
    volume: 67890,
    timestamp,
  }
  await page.clock.setFixedTime(new Date(timestamp))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    const row =
      path === '/api/markets/CRYPTO' ? coin : path === '/api/markets/US' ? stock : undefined
    return row
      ? route.fulfill({ json: { rows: [row], expected: 1 } })
      : route.fulfill({ status: 503, json: { error: '该来源未启用' } })
  })
  await page.goto('/?renderer=cpu')
  const card = id('activity-view')
  await expect(card).toHaveAttribute('data-kind', 'relative')
  await expect(card).toContainText('模拟')
  await id('market-CRYPTO').click()
  await id('live').click()
  await expect(id('feed-status')).toContainText('Kraken 实时')
  await expect(id('asset-symbol')).toHaveText('BTC')
  await expect(card).toHaveAttribute('data-kind', 'neutral')
  await expect(card).toContainText('中性背景')
  await expect(card).not.toContainText(/模拟|日成交|RVOL/)
  coin.minutes = {
    id: coin.id,
    source: coin.source,
    coverage: 'Kraken:spot:ohlc1',
    basis: 'raw',
    unit: 'base',
    market: 'CRYPTO',
    current: { start, volume: 2 },
    history: [],
  }
  await expect(card).toHaveAttribute('data-kind', 'minute')
  await expect(card).toContainText('当前分钟成交量 2 BTC')
  await expect(card).toContainText('15:00 UTC')
  await expect(card).toContainText('同分钟样本 0 个')
  await expect(card).toContainText('尚不能与历史比较')
  await expect(card).not.toContainText('RVOL')
  await expect(id('label-BTC')).toHaveAttribute('data-busy', /0\.\d+/)
  coin.minutes.history = Array.from({ length: 5 }, (_, i) => ({
    start: start - (i + 1) * 86400000,
    volume: 1,
  }))
  await expect(card).toHaveAttribute('data-kind', 'relative')
  await expect(card).toContainText('分钟相对量 2.00 倍 · 5 个样本')
  await expect(card).toContainText('分钟 RVOL')
  await expect
    .poll(async () => Number(await id('label-BTC').getAttribute('data-busy')))
    .toBeCloseTo(Math.log(3) / Math.log(6), 5)
  coin.invalidMinute = start
  await expect(card).toHaveAttribute('data-kind', 'neutral')
  await expect(card).toContainText('异常样本')
  await expect(id('label-BTC')).not.toHaveAttribute('data-busy')
  await id('market-US').click()
  await expect(id('asset-symbol')).toHaveText('AAPL')
  await expect(card).toHaveAttribute('data-kind', 'daily')
  await expect(card).toContainText('日成交量 67,890')
  await expect(card).toContainText('日频 · 2026-12-14 截至 15:01 UTC 累计')
  await expect(card).not.toContainText(/模拟|RVOL/)
  await expect(id('label-AAPL')).not.toHaveAttribute('data-busy')
  await id('live').click()
  await expect(id('asset-symbol')).toHaveText('AAPL')
  await expect(card).toContainText('模拟')
})
