import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { CorporateData } from '../packages/shared/src'

test('公开行情独立读取股本，公告需核实到账且恢复备份后不能重复引用', async ({ page }, testInfo) => {
  const id = (s: string) => page.getByTestId(s)
  const now = '2026-12-11T16:00:00.000Z'
  const clock = new Date(now)
  const apple = 'NASDAQ:stock:AAPL:USD'
  const calls: string[] = []
  const published: CorporateData = {
    id: apple,
    market: 'US',
    symbol: 'AAPL',
    kind: 'stock',
    currency: 'USD',
    exchange: 'NASDAQ',
    checkedAt: now,
    capital: {
      source: { provider: '东方财富', href: 'https://quote.eastmoney.com/us/AAPL.html' },
      date: '2026-12-11',
      asOf: 'quote',
      unit: '股',
      total: 4500000,
      float: 4000000,
      activity: { timestamp: now, volume: 100000, scale: 1, denominator: 'float', percentage: 2.5 },
    },
    dividendSource: {
      provider: 'EODHD · 公开样本',
      href: 'https://eodhd.com/financial-summary/AAPL.US',
    },
    dividends: [
      { currency: 'USD', exDate: '2026-12-09', payDate: '2026-12-21', perUnit: '0.3' },
      { currency: 'USD', exDate: '2026-11-12', payDate: '2026-11-16', perUnit: '0.27' },
    ],
    notes: [],
  }
  await page.clock.setFixedTime(clock)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/api/corporate/')) {
      calls.push(request.url())
      expect(request.method()).toBe('GET')
      expect(request.headers()['x-marketverse']).toBe('1')
      expect(request.postData()).toBeNull()
      return route.fulfill({ json: published })
    }
    if (pathname === '/api/markets/FX')
      return route.fulfill({
        json: { source: 'ECB', asOf: '2026-12-11', rates: { USD: 1, HKD: 0.13, CNY: 0.14 } },
      })
    if (pathname === '/api/markets/US')
      return route.fulfill({
        json: {
          expected: 1,
          rows: [
            {
              id: apple,
              price: 200,
              volume: 1250,
              source: 'EODHD · 公开样本',
              mode: 'delayed',
              timestamp: now,
              change: 1,
            },
          ],
        },
      })
    if (pathname === '/api/markets/CRYPTO')
      return route.fulfill({
        json: {
          expected: 1,
          rows: [
            {
              id: 'DEMO:crypto:BTC:USD',
              price: 67000,
              source: 'Kraken',
              mode: 'live',
              timestamp: now,
              change: 1,
            },
          ],
        },
      })
    return route.fulfill({ status: 503, json: { error: '验证用例不请求外网' } })
  })
  await page.goto('/')
  await expect(id('city')).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await expect(id('corporate')).toHaveCount(0)
  await id('live').click()
  await id('market-US').click()
  await expect(id('corporate')).toContainText('4,500,000')
  await expect(id('read-turnover')).toHaveText('2.50%')
  await id('corporate').click()
  await expect(id('corporate-details')).toContainText('4,000,000 股')
  await expect(id('corporate-details')).toContainText('2026-11-16')
  await expect(id('corporate-details')).toContainText('尚未到派发日')
  await page.screenshot({ path: testInfo.outputPath('notices.png') })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await id('new-city').click()
  await id('city-name').fill('核对分红')
  await id('save').click()
  await id('add-asset').click()
  await id('asset').selectOption(apple)
  await id('quantity').fill('50')
  await id('price').fill('180')
  await id('event-time').fill('2026-11-01T12:00')
  await id('save').click()
  await expect(id('total')).toHaveText('$10,000.00')
  await id('corporate').click()
  await page.getByRole('button', { name: '核对到账', exact: true }).click()
  await expect(id('corporate-choice')).toHaveValue(/^[a-f0-9-]{36}$/)
  await expect(id('price')).toHaveValue('')
  await expect(id('save')).toBeDisabled()
  await id('price').fill('12.15')
  await id('confirm-credit').check()
  await id('event-time').fill('2026-11-14T12:00')
  await id('save').click()
  await expect(page.getByRole('alert')).toContainText('派发日')
  await expect(id('total')).toHaveText('$10,000.00')
  await id('event-time').fill('2026-11-18T12:00')
  await id('save').click()
  await expect(id('total')).toHaveText('$10,012.15')
  const downloading = page.waitForEvent('download')
  await id('export').click()
  const binary = await readFile(await (await downloading).path())
  expect(JSON.parse(binary.toString()).portfolio.transactions).toHaveLength(2)
  const mine = await id('portfolio').inputValue()
  await id('import').setInputFiles({
    name: 'city.json',
    mimeType: 'application/json',
    buffer: binary,
  })
  await expect(id('portfolio')).not.toHaveValue(mine)
  await id('record').click()
  await id('operation').selectOption('dividend')
  await id('dividend-source').selectOption(apple)
  await expect(
    id('corporate-choice').locator('option').filter({ hasText: '已记录' }),
  ).toHaveJSProperty('disabled', true)
  await expect(
    id('corporate-choice').locator('option').filter({ hasText: '尚未派发' }),
  ).toHaveJSProperty('disabled', true)
  await expect(id('corporate-choice')).toHaveValue('')
  await expect(id('save')).toBeEnabled()
  await page.keyboard.press('Escape')
  expect(calls.map((url) => new URL(url).pathname)).toEqual([
    '/api/corporate/US/' + encodeURIComponent(apple),
  ])
})

test('本机 CSV 卡片重读、无链接和整份失败提示', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  const now = '2026-12-11T21:30:00.000Z'
  const apple = 'NASDAQ:stock:AAPL:USD'
  const local = { provider: '本机 · 演示发行人', local: true as const, href: '' }
  let lookups = 0
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/corporate/US/' + encodeURIComponent(apple)) {
      lookups++
      const valid = lookups < 3
      const data: CorporateData = {
        id: apple,
        symbol: 'AAPL',
        market: 'US',
        exchange: 'NASDAQ',
        kind: 'stock',
        currency: 'USD',
        checkedAt: now,
        notes: [],
        localFile: valid ? 'matched' : 'invalid',
        capital: valid
          ? {
              source: local,
              total: 4200000 + lookups,
              asOf: 'daily',
              date: '2026-12-11',
              unit: '股',
            }
          : undefined,
        dividendSource: valid ? local : undefined,
        dividends: valid
          ? [
              {
                announced: '2026-11-02',
                exDate: '2026-11-20',
                payDate: '2026-12-01',
                perUnit: '0.225',
                currency: 'USD',
              },
            ]
          : [],
      }
      return route.fulfill({ json: data })
    }
    if (path === '/api/markets/US')
      return route.fulfill({
        json: {
          expected: 1,
          rows: [
            {
              id: apple,
              price: 200,
              volume: 5000,
              source: 'EODHD · 公开样本',
              mode: 'delayed',
              timestamp: now,
              change: 1,
            },
          ],
        },
      })
    if (path === '/api/markets/CRYPTO')
      return route.fulfill({
        json: {
          expected: 1,
          rows: [
            {
              id: 'DEMO:crypto:BTC:USD',
              price: 60000,
              volume: 100,
              source: 'Kraken',
              mode: 'live',
              timestamp: now,
              change: 1,
            },
          ],
        },
      })
    return route.fulfill({ status: 503, json: { error: '测试不访问外部网络' } })
  })
  await page.goto('/')
  await expect(id('city')).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await id('live').click()
  await id('market-US').click()
  await expect(id('corporate')).toContainText('4,200,001')
  await id('corporate').click()
  const dialog = id('corporate-details')
  await expect(dialog).toContainText('本机 · 演示发行人')
  await expect(dialog).toContainText('0.225 USD')
  await expect(dialog.locator('a')).toHaveCount(0)
  const read = dialog.getByRole('button', { name: '重新读取本机资料' })
  await read.click()
  await expect(dialog).toContainText('4,200,002')
  await read.click()
  await expect(dialog).toContainText('已整份忽略')
  await expect(dialog).not.toContainText('0.225')
  expect(lookups).toBe(3)
})
