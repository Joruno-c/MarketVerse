import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('示例回放链接不创建或读取城市库', async ({ page }) => {
  await page.goto('/#replay')
  await expect(page.getByTestId('counter')).toHaveText('11 / 11 笔')
  await page.getByTestId('track-shots').click()
  await expect(page.getByTestId('counter')).toHaveText('4 / 4 张')
  await expect(page.getByText('删除这张快照')).toHaveCount(0)
  await page.getByTestId('replay-close').click()
  await expect(page.getByTestId('asset-symbol')).toBeVisible()
  expect((await page.evaluate(() => indexedDB.databases())).map((d) => d.name)).not.toContain(
    'MarketVerse',
  )
})

test('从旧版 Dexie 城市原地升级，保留原始流水和布局，允许首次录制', async ({ page }) => {
  await page.goto('/')
  const old = await page.evaluate(async () => {
    const before = {
      id: crypto.randomUUID(),
      name: '旧城',
      manual: true,
      layout: { cash: { x: 1, z: -1 } },
      transactions: [
        {
          id: crypto.randomUUID(),
          timestamp: '2024-03-12T03:16:29.012Z',
          type: 'deposit',
          currency: 'USD',
          quantity: '1',
          price: '123.40',
          fee: '0',
          fxRate: '1',
        },
      ],
      thresholds: [1000, 5000, 10000, 25000, 50000, 100000, 500000],
    }
    await new Promise<void>((resolve, reject) => {
      // Dexie version 1 corresponds to IndexedDB version 10.
      const req = indexedDB.open('MarketVerse', 10)
      req.onupgradeneeded = () => req.result.createObjectStore('portfolios', { keyPath: 'id' })
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction('portfolios', 'readwrite')
        tx.objectStore('portfolios').put(before)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onabort = () => reject(tx.error)
      }
      req.onerror = () => reject(req.error)
    })
    return before
  })
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  const id = (s: string) => page.getByTestId(s)
  await expect(id('portfolio')).toHaveValue(old.id)
  await id('replay').click()
  await expect(id('replay-total')).toHaveText('$123.40')
  await expect(id('label-现金')).toHaveAttribute('data-grid', '1,-1')
  await expect(id('track-shots')).toHaveText('估值快照 · 0')
  await id('replay-close').click()
  await id('save-snapshot').click()
  await page.getByText('立即回看').click()
  await expect(id('counter')).toHaveText('1 / 1 张')
  await id('replay-close').click()
  const downloading = page.waitForEvent('download')
  await id('export').click()
  const exported = JSON.parse(await readFile(await (await downloading).path(), 'utf8'))
  expect(exported.version).toBe(2)
  const { snapshots, ...still } = exported.portfolio
  expect(still).toEqual(old)
  expect(snapshots).toHaveLength(1)
})
