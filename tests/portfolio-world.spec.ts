import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { WorldBatch, WorldItem } from '../packages/shared/src'

const now = '2026-12-11T16:00:00.000Z'
const custom: WorldItem = {
  id: 'NASDAQ:stock:TESTX:USD',
  market: 'US',
  kind: 'stock',
  symbol: 'TESTX',
  name: '本地测试公司',
  sector: '信息技术',
  industry: '半导体',
  category: '股票',
  exchange: 'NASDAQ',
  board: '纳斯达克',
  ref: 'TESTX',
  currency: 'USD',
}
const mark = {
  id: custom.id,
  timestamp: '2026-12-11T15:59:30.000Z',
  source: '测试目录行情',
  price: 125.25,
  mode: 'delayed' as const,
}
async function display(page: Page, item: WorldItem, local = false) {
  const calls: string[] = []
  await page.clock.setFixedTime(new Date(now))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    expect(request.method()).toBe('GET')
    if (url.pathname === '/api/world/US/board') {
      if (local) expect(url.searchParams.get('mode')).toBe('file')
      const board: WorldBatch = {
        items: [item],
        market: 'US',
        partial: false,
        source: '测试目录',
        asOf: now,
        notes: [],
        count: 1,
        cursor: 1,
        reset: true,
        loading: false,
        priced: item.quote ? 1 : 0,
        classified: 1,
        canHistory: false,
        canRefresh: false,
      }
      return route.fulfill({ json: board })
    }
    calls.push(request.url())
    if (local && url.pathname.startsWith('/api/corporate/')) {
      const disclosure = { provider: '本机 · 自备报表', href: '', local: true }
      return route.fulfill({
        json: {
          ...item,
          checkedAt: now,
          localFile: 'matched',
          capital: {
            source: disclosure,
            asOf: 'daily',
            unit: '股',
            date: '2026-12-10',
            total: 3000000,
          },
          dividends: [],
          notes: ['只显示本机数据'],
        },
      })
    }
    if (url.pathname === '/api/markets/FX')
      return route.fulfill({
        json: { source: 'ECB', asOf: '2026-12-11', rates: { USD: 1, CNY: 0.14, HKD: 0.13 } },
      })
    return route.fulfill({ status: 503, json: { error: '测试使用固定目录' } })
  })
  await page.goto(local ? '/#atlas-file-US' : '/#atlas-US')
  await page.getByTestId('view-directory').click()
  await page.getByTestId('atlas-directory').getByRole('button').filter({ hasText: 'TESTX' }).click()
  if (item.referenceShares) {
    const shares = page.getByTestId('atlas-shares')
    await shares.locator('summary').click()
    await expect(shares).toContainText('1,451,012 股')
    await expect(shares).toContainText('不用于换手率')
  }
  if (local) {
    await expect(page.getByTestId('corporate')).toContainText('3,000,000')
    expect(
      calls.filter((s) => s.includes('/api/corporate/')).every((s) => s.endsWith('?local=1')),
    ).toBe(true)
    await expect(page.getByTestId('stock-snapshot')).toHaveCount(0)
  }
  await page.getByTestId('atlas-add').click()
  await expect(page.getByTestId('asset')).toHaveValue(item.id)
  await page.getByTestId('world-destination').selectOption('new')
  await page.getByTestId('world-city-name').fill('全球测试城市')
  await page.getByTestId('quantity').fill('3')
  return calls
}

test('全市场目录持仓按真实报价估值，离线回放和恢复保留身份而不发出持仓请求', async ({
  page,
}, info) => {
  const id = (key: string) => page.getByTestId(key)
  const calls = await display(page, {
    ...custom,
    quote: mark,
    referenceShares: { date: '2026-12-10', count: 1451012, source: 'AlphaDojo' },
  })
  await expect(id('price')).toHaveValue('125.25')
  await id('price').fill('100')
  await id('save').click()
  await expect(id('total')).toHaveText('$375.75')
  await expect(id('held-TESTX')).toContainText('测试目录行情')
  await expect(id('label-TESTX')).toBeVisible()
  expect(calls.some((s) => s.includes('TESTX') && !s.includes('corporate'))).toBe(false)
  await page.screenshot({ path: info.outputPath('dynamic-portfolio.png') })
  await id('save-snapshot').click()
  await expect(page.getByText('行情快照已保存', { exact: false })).toBeVisible()
  const download = page.waitForEvent('download')
  await id('export').click()
  const content = await readFile(await (await download).path())
  const backup = JSON.parse(content.toString())
  expect(backup.version).toBe(5)
  expect(backup.portfolio.instruments[0]).toMatchObject({ id: custom.id, industry: '半导体' })
  expect(backup.portfolio.instruments[0]).not.toHaveProperty('quote')
  expect(backup.portfolio.instruments[0]).not.toHaveProperty('referenceShares')
  expect(backup.portfolio.instruments[0]).not.toHaveProperty('ref')
  const previous = await id('portfolio').inputValue()
  await page.reload()
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await expect(id('valuation-pending')).toContainText('全市场')
  await expect(id('total')).toHaveCount(0)
  await id('import').setInputFiles({
    name: 'global.json',
    mimeType: 'application/json',
    buffer: content,
  })
  await expect(id('portfolio')).not.toHaveValue(previous)
  await id('replay').click()
  await id('track-book').click()
  await expect(id('frame-title')).toContainText('TESTX')
  await expect(id('replay-total')).toHaveText('$300.00')
  await id('track-shots').click()
  await expect(id('replay-total')).toHaveText('$375.75')
})

test('仅有目录时可按实际成本记账，绝不把成本显示为当前报价', async ({ page }) => {
  const id = (key: string) => page.getByTestId(key)
  await display(page, custom)
  await expect(id('price')).toHaveValue('')
  await id('price').fill('50.12')
  await id('save').click()
  await expect(id('valuation-pending')).toContainText('全市场')
  await expect(page.locator('[data-asset="' + custom.id + '"]')).toContainText('缺少报价')
  await expect(id('total')).toHaveCount(0)
  await id('replay').click()
  await expect(id('replay-total')).toHaveText('$150.36')
})

test('本机目录只查本机公司文件，历史报价不会作为新交易估值', async ({ page }) => {
  const source = '本机文件 · 已授权资料'
  await display(
    page,
    { ...custom, quote: { ...mark, source, timestamp: '2026-10-16T18:00:00Z' } },
    true,
  )
  await expect(page.getByTestId('price')).toHaveValue('')
  await page.getByTestId('price').fill('35')
  await page.getByTestId('save').click()
  await expect(page.getByTestId('valuation-pending')).toContainText('全市场')
  await expect(page.getByTestId('total')).toHaveCount(0)
})

test('只有美股交易日期时，登记拆股不得自动套用前一日或用同日参考价确认', async ({ page }) => {
  const id = (key: string) => page.getByTestId(key)
  await display(page, {
    ...custom,
    quote: { ...mark, source: 'AlphaDojo · 交易日参考价', timestamp: '2026-12-11T00:00:00Z' },
  })
  await id('price').fill('100')
  await id('event-time').fill('2026-11-10T09:30')
  await id('save').click()
  await expect(id('total')).toHaveText('$375.75')
  await id('split-TESTX').click()
  await expect(id('split-time')).toHaveValue('')
  await expect(page.locator('dialog')).toContainText('2026-12-11（交易日）')
  const local = (value: string) =>
    page.evaluate((v) => {
      const d = new Date(v)
      return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    }, value)
  await id('split-time').fill(await local('2026-12-11T14:30:00Z'))
  await expect(id('split-code')).toHaveAttribute('placeholder', 'split-2026-12-11')
  await id('split-confirm').check()
  await id('split-save').click()
  await expect(page.getByRole('alert')).toContainText('无法确认报价')
  await id('split-time').fill(await local('2026-12-10T14:30:00Z'))
  await id('split-confirm').check()
  await id('split-save').click()
  await expect(id('total')).toHaveText('$751.50')
  await id('save-snapshot').click()
  await expect(page.getByText('行情快照已保存', { exact: false })).toBeVisible()
})
