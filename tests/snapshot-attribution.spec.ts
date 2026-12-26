import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { fx, quotes } from '../packages/market-engine/src'
import { summarize } from '../packages/portfolio-engine/src'
import { newCity, transaction } from '../apps/web/src/empire/model'
import { captureSnapshot } from '../apps/web/src/empire/recordings'

const apple = quotes.find((q) => q.symbol === 'AAPL')!
const nvidia = quotes.find((q) => q.symbol === 'NVDA')!
const when = (day: number) => new Date(Date.UTC(2024, 1, day, 18)).toISOString()

/** Reusable, fictional local backups for docs/SNAPSHOT_STUDY.md.
 * With two towers the NVDA position stays constant while its plot and thresholds move. */
function studyCity(group: 'A' | 'B', second = false) {
  const p = newCity('青岚金融城', '0')
  const [start, end] = group === 'A' ? [100, 105] : [80, 86]
  const set = (q: typeof apple, quantity: string, price: number, day: number) => {
    p.transactions.push({ ...transaction('set', String(price), q, quantity), timestamp: when(day) })
  }
  const snap = (price: number, day: number) => {
    const at = when(day)
    const marks = [
      { ...apple, price },
      { ...nvidia, price: 2176.39 },
    ].map((q) => ({ ...q, source: '两端模拟核对', timestamp: at }))
    return captureSnapshot(p, summarize(p, marks, fx), fx, false, undefined, at)
  }
  set(apple, '10', start, 2)
  if (second) set(nvidia, '17', 2176.39, 2)
  const first = snap(start, 3)
  set(apple, '12', start, 4)
  const last = snap(end, 5)
  if (second) {
    last.thresholds = [100, 200, 300, 450, 900, 2000, 9000]
    last.layout[nvidia.id] = { x: 6, z: -8 }
  }
  p.snapshots = [first, last]
  return Buffer.from(JSON.stringify({ version: 2, portfolio: p }))
}

async function loadCity(page: Page, data: Buffer) {
  await page.context().route('https://**', (route) => route.abort())
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?renderer=cpu')
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  const city = page.getByTestId('portfolio')
  await expect(city).toBeVisible()
  const original = await city.inputValue()
  await page
    .getByTestId('import')
    .setInputFiles({ name: 'study.json', mimeType: 'application/json', buffer: data })
  await expect(city).not.toHaveValue(original)
  await expect(city.locator('option:checked')).toContainText('青岚')
}

async function backup(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.getByTestId('export').click()
  const file = await downloaded
  return JSON.parse((await readFile(await file.path())).toString('utf8'))
}

async function watchPrivacy(
  page: Page,
  marker = /2176\.39|2,176\.39|36,998\.63|36998\.63|年度分解|两端模拟核对|青岚/i,
) {
  const leaks: string[] = []
  const consoleChecks: Promise<void>[] = []
  page.on('request', (request) => {
    const url = request.url()
    const api = /\/api\//.test(url)
    const targets = request.method() === 'GET' && new URL(url).pathname === '/api/community/targets'
    const writing = url.startsWith('http') && request.method() !== 'GET'
    if (
      (api && !targets) ||
      writing ||
      marker.test(decodeURI(url)) ||
      marker.test(request.postData() ?? '')
    )
      leaks.push('网络请求')
  })
  page.on('console', (msg) => {
    if (marker.test(msg.text())) {
      leaks.push('控制台')
      return
    }
    // Chromium may describe a logged object as just "Object". Look inside
    // the arguments in the page and return only a boolean, never the data.
    for (const arg of msg.args()) {
      consoleChecks.push(
        arg
          .evaluate((value, pattern) => {
            if (!value || typeof value !== 'object') return false
            const seen = new WeakSet<object>()
            const text = JSON.stringify(value, (_, item) => {
              if (typeof item === 'bigint') return String(item)
              if (item && typeof item === 'object') {
                if (seen.has(item)) return
                seen.add(item)
              }
              return item
            })
            return new RegExp(pattern, 'i').test(text)
          }, marker.source)
          .then((found) => {
            if (found) leaks.push('控制台')
          })
          .catch(() => {
            leaks.push('控制台参数未能核验')
          }),
      )
    }
  })
  page.on('framenavigated', (frame) => {
    if (marker.test(decodeURI(frame.url()))) leaks.push('网址')
  })
  const writes = await page.evaluateHandle(() => {
    const writes: string[] = []
    // Count operations even when the new value equals the old one.
    for (const [proto, keys] of [
      [Storage.prototype, ['setItem', 'removeItem', 'clear']],
      [IDBObjectStore.prototype, ['add', 'put', 'delete', 'clear']],
    ] as const)
      for (const key of keys) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, key)!
        Object.defineProperty(proto, key, {
          ...descriptor,
          value: new Proxy(descriptor.value, {
            apply(target, thisArg, args) {
              writes.push(
                (thisArg instanceof IDBObjectStore ? thisArg.name : 'Storage') + '.' + key,
              )
              return Reflect.apply(target, thisArg, args)
            },
          }),
        })
      }
    return writes
  })
  return {
    writes,
    marker,
    async leaks() {
      await Promise.all(consoleChecks)
      return leaks
    },
  }
}

test('隐私监控能识别控制台对象参数中的合成标记', async ({ page }) => {
  // Positive control on a blank test page. No app or portfolio is loaded.
  const audit = await watchPrivacy(page, /__MV_TEST_ONLY__/i)
  const logged = page.waitForEvent('console')
  await page.evaluate(() => console.debug({ nested: [{ probe: '__MV_TEST_ONLY__' }] }))
  await logged
  expect(await audit.leaks()).toEqual(['控制台'])
})

for (const [group, total, price, quantity] of [
  ['A', 260, 50, 210],
  ['B', 232, 60, 172],
] as const) {
  test('合成题组 ' + group + ' · 从所选楼核对快照和流水', async ({ page }, info) => {
    const sample = studyCity(group)
    await writeFile(info.outputPath('study-' + group + '.json'), sample)
    await loadCity(page, sample)
    const id = (s: string) => page.getByTestId(s)
    const audit = await watchPrivacy(page)
    await page.locator('.holding-main').filter({ hasText: 'AAPL' }).click()
    await id('compare-position').press('Enter')
    await expect(page.getByLabel('对照建筑')).toHaveValue(apple.id)
    await expect(page.getByLabel('对照起点')).toHaveValue('0')
    await expect(page.getByLabel('对照终点')).toHaveValue('1')
    await expect(page.locator('.year-range option:checked')).toHaveCount(2)
    await expect(
      page.locator('.year-range option:checked').filter({ hasText: '本次' }),
    ).toHaveCount(0)
    await expect(id('year-return')).toHaveText('暂不可算')
    await expect(id('snapshot-total')).toHaveText('持仓市值增加 ' + total + ' 美元')
    for (const [key, value] of [
      ['price', '+' + price],
      ['fx', '0'],
      ['quantity', '+' + quantity],
    ]) {
      const item = id('snapshot-' + key)
      await expect(item.locator('summary b')).toHaveText(value + ' 美元')
    }
    const outline = id('snapshot-attribution').locator('canvas')
    expect(
      await outline.evaluate((el) => {
        const c = el as HTMLCanvasElement
        const rgba = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        let golden = 0
        for (let i = 0; i < rgba.length; i += 4)
          if (rgba[i] === 255 && rgba[i + 1] === 215 && rgba[i + 2] === 139) golden++
        return golden
      }),
    ).toBeGreaterThan(25)
    if (group === 'A')
      await id('snapshot-attribution').screenshot({ path: info.outputPath('snapshot.png') })
    await id('snapshot-quantity').locator('summary').press('Enter')
    await id('snapshot-quantity')
      .getByRole('button', { name: /调整持仓 12/ })
      .click()
    await expect(id('counter')).toHaveText('2 / 2 笔')
    await expect(id('frame-title')).toContainText('AAPL')
    await id('replay-year').click()
    await page.getByRole('button', { name: '年度对照', exact: true }).click()
    await page.getByRole('button', { name: '这栋楼的市值为什么变了' }).press('Enter')
    await expect(page.getByLabel('对照建筑')).toHaveValue(apple.id)
    await id('snapshot-price').locator('summary').press('Enter')
    await expect(id('snapshot-price')).toContainText('两端模拟核对')
    await id('snapshot-price').getByRole('button', { name: /终点/ }).click()
    await expect(id('counter')).toHaveText('2 / 2 张')
    await expect(page.getByLabel('查看快照持仓')).toHaveValue(apple.id)
    await expect(page.locator('.reel-holding')).toContainText('12 份')
    expect(await audit.leaks()).toEqual([])
    expect(await audit.writes.jsonValue()).toEqual([])
    await page.getByRole('button', { name: '删除这张快照', exact: true }).click()
    await page.getByRole('button', { name: '确认删除快照' }).click()
    await expect(id('counter')).toHaveText('1 / 1 张')
    await id('replay-year').click()
    await page.getByRole('button', { name: '年度对照', exact: true }).click()
    await page.getByRole('button', { name: '这栋楼的市值为什么变了' }).click()
    await expect(id('snapshot-total')).toHaveCount(0)
    await expect(id('snapshot-attribution')).toContainText('两张已保存')
  })
}

test('单楼快照独立于门槛和布局，窄屏切换、海报和匿名分享均保密', async ({ page }, info) => {
  await loadCity(page, studyCity('A', true))
  const id = (s: string) => page.getByTestId(s)
  const before = await backup(page)
  const audit = await watchPrivacy(page)
  await id('open-year').click()
  await page.getByLabel('对照终点').selectOption('1')
  await page.getByLabel('对照起点').selectOption('0')
  const poster = async () => {
    await id('year-preview').click()
    const image = id('year-print').getByRole('img')
    await expect(image).not.toHaveAccessibleName(/青岚|AAPL|NVDA|苹果|英伟达|市值增加|\$/)
    return image.evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  }
  const anonymous = await poster()
  await page.getByRole('button', { name: '返回年度对照' }).click()
  await page.setViewportSize({ width: 320, height: 680 })
  await page.getByRole('button', { name: '这栋楼的市值为什么变了' }).press('Enter')
  const sel = page.getByLabel('对照建筑')
  for (const key of [nvidia.id, apple.id, nvidia.id, apple.id, nvidia.id])
    await sel.selectOption(key)
  await expect(id('snapshot-total')).toHaveText('持仓市值不变')
  await expect(id('snapshot-attribution').getByRole('img')).toHaveAccessibleName(/楼高相同/)
  await expect(id('snapshot-attribution')).toContainText('36,998.63')
  await id('snapshot-fx').locator('summary').press('Enter')
  await expect(id('snapshot-fx')).toContainText('美元本位')
  const width = await page.getByRole('dialog').evaluate((x) => x.scrollWidth - x.clientWidth)
  expect(width).toBeLessThan(2)
  await id('snapshot-total').evaluate((node) =>
    node.scrollIntoView({ block: 'center', behavior: 'instant' }),
  )
  await expect(id('snapshot-total')).toBeInViewport()
  await page.screenshot({ path: info.outputPath('snapshot-phone.png') })
  const points = id('snapshot-attribution').locator('.snap-points')
  await points.scrollIntoViewIfNeeded()
  await expect(points).toBeInViewport()
  await page.screenshot({ path: info.outputPath('snapshot-evidence-phone.png') })
  await page.getByLabel('对照起点').selectOption('1')
  await expect(id('snapshot-total')).toHaveCount(0)
  await expect(id('snapshot-attribution')).not.toContainText('36,998.63')
  await page.getByLabel('对照起点').selectOption('0')
  await expect(id('snapshot-total')).toBeVisible()
  expect((await poster()) === anonymous).toBe(true)
  const downloaded = page.waitForEvent('download')
  await id('year-download').click()
  const file = await downloaded
  expect(
    (await readFile(await file.path())).equals(Buffer.from(anonymous.split(',')[1], 'base64')),
  ).toBe(true)
  await page.keyboard.press('Escape')
  await expect(id('year-print')).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 850 })
  expect(await backup(page)).toEqual(before)
  expect(await audit.writes.jsonValue()).toEqual([])
  await id('share-skyline').click()
  const fields = id('post-fields')
  await expect(fields).toContainText('levels')
  const body = (await fields.textContent())!
  expect(Object.keys(JSON.parse(body)).sort()).toEqual([
    'day',
    'levels',
    'theme',
    'title',
    'version',
  ])
  expect(body).not.toMatch(audit.marker)
  expect(decodeURI(page.url())).not.toMatch(audit.marker)
  expect(await audit.leaks()).toEqual([])
})
