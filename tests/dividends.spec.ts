import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const enter = (page: Page) => page.getByRole('button', { name: '我的帝国', exact: true }).click()

test('只读分红示例按需播放四秒，停止、跳转和重复播放均不改变账面金额', async ({ page }, info) => {
  const id = (s: string) => page.getByTestId(s)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#dividend')
  const city = id('city')
  const play = id('play-dividend')
  await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await expect(id('frame-title')).toHaveText('股息 · NVDA')
  await expect(id('label-NVDA')).toBeVisible()
  await expect(id('label-现金')).toBeVisible()
  await expect(id('replay-total')).toHaveText('$40,042.50')
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await play.click()
  await expect(city).toHaveAttribute('data-dividend', 'playing')
  await expect
    .poll(async () => Number(await city.getAttribute('data-progress')), {
      timeout: 4000,
      intervals: [80, 120, 150],
    })
    .toBeGreaterThan(0.48)
  const path =
    process.env.MARKETVERSE_CAPTURE === '1'
      ? 'docs/screenshots/dividend.png'
      : info.outputPath('dividend.png')
  await page.screenshot({ path })
  await expect(play).toHaveText('播放分红')
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await expect(city).not.toHaveAttribute('data-progress', /.+/)
  await expect(id('label-NVDA')).toBeVisible()
  await expect(id('label-现金')).toBeVisible()
  await play.click()
  await expect(city).toHaveAttribute('data-dividend', 'playing')
  await play.click()
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await play.click()
  await expect(city).toHaveAttribute('data-dividend', 'playing')
  await page.getByTitle('上一步').click()
  await expect(play).toHaveCount(0)
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await expect(id('replay-total')).toHaveText('$40,000.00')
  await page.getByTitle('下一步').click()
  await expect(play).toHaveText('播放分红')
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await expect(id('replay-cash')).toHaveText('$10,312.50')
  await expect(id('replay-profit')).toHaveText('$42.50')
  expect((await page.evaluate(() => indexedDB.databases())).map((d) => d.name)).not.toContain(
    'MarketVerse',
  )
})

test('窄屏分红示例的两端与播放入口可见，切换回放类型会终止动效', async ({ page }, info) => {
  const id = (s: string) => page.getByTestId(s)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#dividend')
  const city = id('city')
  await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
  await expect(id('label-NVDA')).toBeInViewport()
  await expect(id('label-现金')).toBeInViewport()
  await expect(id('play-dividend')).toBeInViewport()
  await id('play-dividend').click()
  await expect(city).toHaveAttribute('data-dividend', 'playing')
  if (process.env.MARKETVERSE_CAPTURE === '1') {
    await expect
      .poll(async () => Number(await city.getAttribute('data-progress')), {
        timeout: 4000,
        intervals: [100],
      })
      .toBeGreaterThan(0.43)
    await page.screenshot({ path: 'docs/screenshots/dividend-mobile.png' })
  } else await page.screenshot({ path: info.outputPath('dividend-mobile.png') })
  await id('track-shots').click()
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await id('track-book').click()
  await expect(id('play-dividend')).toHaveText('播放分红')
  await expect(city).toHaveAttribute('data-dividend', 'idle')
})

test('仅成功入账的关联股息触发一次动效，定位并回看原流水，刷新和恢复备份保持静止', async ({
  page,
}) => {
  const id = (s: string) => page.getByTestId(s)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await enter(page)
  const city = id('city')
  const selector = id('portfolio')
  const total = id('total')
  const original = await selector.inputValue()
  await id('new-city').click()
  await id('city-name').fill('分红验收')
  await id('initial-cash').fill('1000')
  await id('save').click()
  await id('add-asset').click()
  await id('quantity').fill('2')
  await id('price').fill('184.62')
  await id('save').click()
  await expect(total).toHaveText('$1,369.24')
  const mine = await selector.inputValue()
  await id('insights').click()
  await expect(id('indicator-details')).toBeVisible()
  await expect(id('layer-vwap')).toBeDisabled()
  await page.keyboard.press('Escape')
  await id('dividend-NVDA').click()
  await expect(id('dividend-source')).toHaveValue(/:NVDA:/)
  await expect(id('price')).toHaveValue('')
  await id('price').fill('4.25')
  await id('event-time').fill('2099-01-01T10:00')
  await id('save').click()
  await expect(page.getByRole('alert')).toContainText('过去')
  await expect(total).toHaveText('$1,369.24')
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await page.keyboard.press('Escape')
  await id('dividend-NVDA').click()
  await id('price').fill('4.25')
  await id('save').click()
  await expect(id('dividend-receipt')).toContainText('4.25 USD')
  await expect(city).toHaveAttribute('data-dividend', 'playing')
  await expect(total).toHaveText('$1,373.49')
  await selector.selectOption(original)
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await selector.selectOption(mine)
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await id('record').click()
  await id('operation').selectOption('deposit')
  await id('price').fill('5')
  await id('save').click()
  await expect(total).toHaveText('$1,378.49')
  await id('dashboard').click()
  await expect(id('profit')).toHaveText('$4.25')
  await id('dividend-jump').click()
  await expect(id('counter')).toHaveText('3 / 4 笔')
  await expect(id('replay-cash')).toHaveText('$1,004.25')
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await id('play-dividend').click()
  await expect(city).toHaveAttribute('data-dividend', 'playing')
  await id('replay-close').click()
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  const downloading = page.waitForEvent('download')
  await id('export').click()
  const content = await readFile(await (await downloading).path())
  const backup = JSON.parse(content.toString())
  expect(backup.version).toBe(4)
  expect(backup.portfolio.transactions).toHaveLength(4)
  expect(backup.portfolio.transactions[2]).toMatchObject({
    type: 'dividend',
    assetId: 'NASDAQ:stock:NVDA:USD',
    price: '4.25',
  })
  expect(content.toString()).not.toContain('startedAt')
  await id('import').setInputFiles({
    name: 'city.json',
    mimeType: 'application/json',
    buffer: content,
  })
  await expect(selector).not.toHaveValue(mine)
  await expect(total).toHaveText('$1,378.49')
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await page.reload()
  await enter(page)
  await expect(total).toHaveText('$1,378.49')
  await expect(city).toHaveAttribute('data-dividend', 'idle')
  await expect(id('dividend-receipt')).toHaveCount(0)
})

test('减少动效时仅显示分红记录，旧式无来源现金股息不推断发放方', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#dividend')
  await expect(id('play-dividend')).toHaveCount(0)
  await expect(id('dividend-route')).toContainText('已减少动效')
  await expect(id('city')).toHaveAttribute('data-dividend', 'idle')
  await id('replay-close').click()
  await enter(page)
  await id('record').click()
  await id('operation').selectOption('dividend')
  await expect(id('dividend-source')).toHaveValue('')
  await id('price').fill('10')
  await id('save').click()
  await expect(id('dividend-receipt')).toContainText('10 USD')
  await expect(id('city')).toHaveAttribute('data-dividend', 'idle')
  await id('replay').click()
  await expect(id('event-info')).toContainText('未关联来源')
  await expect(id('dividend-route')).toHaveCount(0)
  await expect(id('replay-cash')).toHaveText('$15,010.00')
})

test('旧版拆股城市原地升级，保留未关联的分红和布局，新分红按显式来源导出', async ({ page }) => {
  const id = (s: string) => page.getByTestId(s)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const old = await page.evaluate(async () => {
    const assetId = 'NASDAQ:stock:NVDA:USD'
    const row = (day: number, type: string, price: string, quantity = '1') => ({
      id: crypto.randomUUID(),
      timestamp: new Date(Date.UTC(2025, 4, day, 15)).toISOString(),
      type,
      price,
      quantity,
      fee: '0',
      fxRate: '1',
      currency: 'USD',
    })
    const city = {
      id: crypto.randomUUID(),
      name: '旧版拆股演示',
      manual: true,
      layout: { [assetId]: { x: -1, z: 1 }, cash: { x: 1, z: -1 } },
      thresholds: [1000, 5000, 10000, 25000, 50000, 100000, 500000],
      transactions: [
        row(1, 'deposit', '1000'),
        { ...row(2, 'buy', '40', '10'), assetId },
        {
          ...row(3, 'split', '1'),
          assetId,
          split: { mode: 'demo', factor: '2', quantityAdjusted: false, id: 'test-split' },
        },
        row(4, 'dividend', '7.25'),
      ],
    }
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('MarketVerse', 30)
      request.onupgradeneeded = () =>
        request.result.createObjectStore('portfolios', { keyPath: 'id' })
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('portfolios', 'readwrite')
        tx.objectStore('portfolios').put(city)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onabort = () => reject(tx.error)
      }
      request.onerror = () => reject(request.error)
    })
    return city
  })
  await enter(page)
  await expect(id('portfolio')).toHaveValue(old.id)
  await expect(id('label-NVDA')).toHaveAttribute('data-grid', '-1,1')
  await expect(id('total')).toHaveText('$2,453.45')
  const backup = async () => {
    const downloading = page.waitForEvent('download')
    await id('export').click()
    return JSON.parse(await readFile(await (await downloading).path(), 'utf8'))
  }
  const migrated = await backup()
  expect(migrated.version).toBe(3)
  expect(migrated.portfolio).toEqual({ ...old, snapshots: [] })
  await id('record').click()
  await id('operation').selectOption('dividend')
  await expect(id('dividend-source')).toHaveValue('')
  await id('dividend-source').selectOption('NASDAQ:stock:NVDA:USD')
  await id('price').fill('10')
  await id('save').click()
  await expect(id('total')).toHaveText('$2,463.45')
  await expect(id('city')).toHaveAttribute('data-dividend', 'idle')
  const current = await backup()
  expect(current.version).toBe(4)
  expect(current.portfolio.transactions.slice(0, -1)).toEqual(old.transactions)
  expect(current.portfolio.transactions.at(-1)).toMatchObject({
    type: 'dividend',
    assetId: 'NASDAQ:stock:NVDA:USD',
    price: '10',
  })
})
