/* global window, setTimeout */
import assert from 'node:assert/strict'
import { log } from 'node:console'
import { expect } from '@playwright/test'

// Optional slow check of the actual Android WebView bundle in Chromium.
// Iterate from a real list in both ranking modes. Store no page images
// or market data on disk. Identities and pixel digests stay in this test.
export async function auditGallery(open) {
  const seen = new Map()
  const distinct = new Set()
  let pictures = 0
  for (const market of ['US', 'CN', 'HK']) {
    const { page, calls, streams } = await open(390, 844)
    await page.goto('/#landmarks-' + market)
    const list = page.getByTestId('landmark-list').locator('button')
    const size = page.getByLabel('街区规模')
    for (const mode of ['按公司', '按挂牌']) {
      const toggle = page.getByTitle('切换公司或挂牌排名')
      if (mode === '按挂牌') await toggle.click()
      await expect(toggle).toContainText(mode)
      await size.selectOption('500')
      await expect(list).toHaveCount(500)
      const expected = await list.evaluateAll((rows) =>
        rows.map((b) => [
          b.querySelector('i').textContent,
          b.querySelector('b').textContent,
          b.querySelector('small').firstChild.textContent,
        ]),
      )
      await size.selectOption('25')
      await expect(list).toHaveCount(25)
      await page.getByLabel('打开建筑图册').click()
      const album = page.getByRole('dialog', { name: '建筑图册', exact: true })
      await expect(album).toBeVisible()
      await expect(album.getByLabel('跳到图册页').locator('option')).toHaveCount(84)
      const received = await album.evaluate(async (root) => {
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
        const limit = async (test) => {
          for (let i = 0; i < 300; i++) {
            if (test()) return
            await wait(18)
          }
          throw new Error('建筑缩略图没有完成')
        }
        const shown = (rank, count) => {
          const cards = root.querySelectorAll('.lg-card')
          return (
            cards.length === count &&
            cards[0]?.querySelector('.lg-rank')?.textContent === '#' + rank &&
            root.querySelectorAll('canvas.lg-tile[data-paint="drawn"]').length === count
          )
        }
        const read = async (el) => {
          const canvas = el.querySelector('canvas.lg-tile')
          if (canvas.width !== 320 || canvas.height !== 320) throw Error('缩略图尺寸不对')
          const data = canvas.getContext('2d').getImageData(0, 0, 320, 320).data
          const palette = new Set()
          for (let y = 52; y < 268; y += 4)
            for (let x = 52; x < 268; x += 4) {
              const i = (320 * y + x) * 4
              if (data[i + 3] !== 255) throw Error('画面有透明空洞')
              palette.add(((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3))
            }
          if (palette.size < 32) throw Error('画面有效颜色不足')
          const bytes = await window.crypto.subtle.digest('SHA-256', data)
          const hash = Array.from(new Uint8Array(bytes), (n) =>
            n.toString(16).padStart(2, '0'),
          ).join('')
          return {
            rank: el.querySelector('.lg-rank').textContent.slice(1),
            company: el.querySelector('b').textContent,
            code: el.querySelector('small').textContent,
            id: el.dataset.listing,
            hash,
            colors: palette.size,
          }
        }
        const records = []
        for (let rank = 1; rank <= 500; rank += 6) {
          const count = Math.min(6, 501 - rank)
          await limit(() => shown(rank, count))
          const cards = [...root.querySelectorAll('.lg-card')]
          const row = await Promise.all(cards.map(read))
          // Switch each page exactly once, alternating which lighting is first.
          const prior = root.querySelector('canvas.lg-tile')
          const day = root.querySelector('.lg-light').getAttribute('aria-label') === '查看夜景'
          root.querySelector('.lg-light').click()
          await limit(() => !prior.isConnected && shown(rank, count))
          const other = await Promise.all([...root.querySelectorAll('.lg-card')].map(read))
          row.forEach((item, i) => {
            if (item.id !== other[i].id || item.hash === other[i].hash)
              throw Error('两种光照没有分别绘制同一挂牌')
            records.push({
              ...item,
              day: day ? item.hash : other[i].hash,
              night: day ? other[i].hash : item.hash,
              colors: Math.min(item.colors, other[i].colors),
            })
          })
          const next = root.querySelector('[aria-label="图册下一页"]')
          if (rank + count <= 500) next.click()
          else if (!next.disabled) throw Error('末尾仍可翻页')
        }
        return records
      })
      assert.equal(received.length, 500)
      assert.equal(new Set(received.map((e) => e.id)).size, 500)
      for (const [i, r] of received.entries()) {
        assert.equal(r.rank, String(i + 1))
        assert.deepEqual([r.rank, r.company, r.code], expected[i])
        assert(r.id.includes(':' + r.code.replaceAll('$', '_') + ':'))
        const prior = seen.get(r.id)
        if (prior) assert.deepEqual(prior, [r.day, r.night], r.code + ' 排名口径改变后模型不一致')
        else seen.set(r.id, [r.day, r.night])
        distinct.add(r.day)
        pictures += 2
      }
      await album.getByLabel('关闭建筑图册').click()
      log(
        'GALLERY_MODE',
        market,
        mode,
        received.length,
        '最少颜色分组',
        Math.min(...received.map((r) => r.colors)),
      )
    }
    assert.deepEqual(calls, [])
    assert.equal(streams.opened, 0)
    await page.close()
  }
  assert.equal(seen.size, 1507)
  assert.equal(pictures, 6000)
  assert.equal(distinct.size, seen.size)
  log('GALLERY_PASS', JSON.stringify({ listings: seen.size, dayPixels: distinct.size, pictures }))
}
