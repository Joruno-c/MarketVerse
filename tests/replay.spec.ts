import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function city(page: Page) {
  await page.getByRole('button', { name: '我的帝国', exact: true }).click()
  await expect(page.getByTestId('portfolio')).toBeVisible()
}
async function fresh(page: Page) {
  await page.getByTestId('new-city').click()
  await page.getByTestId('city-name').fill('海岸城')
  await page.getByTestId('initial-cash').fill('0')
  await page.getByTestId('save').click()
  await expect(page.getByTestId('city')).toHaveAttribute('data-count', '0')
}
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await city(page)
})
test('空城按真实交易顺序建造、清仓、再入场，日期跳转和逐笔倒放', async ({ page }) => {
  const id = (name: string) => page.getByTestId(name)
  await fresh(page)
  await id('replay').click()
  await expect(id('play-replay')).toBeDisabled()
  await id('track-shots').click()
  await expect(page.getByText('还没有模拟快照')).toBeVisible()
  await id('replay-close').click()
  const rows = [
    'timestamp,type,assetId,currency,quantity,price,fee,fxRate',
    '2024-03-01T09:00:00Z,deposit,,USD,1,2000,0,1',
    '2024-03-05T09:00:00Z,sell,NASDAQ:stock:NVDA:USD,USD,2,130,1,1',
    '2024-03-02T09:00:00Z,buy,NASDAQ:stock:NVDA:USD,USD,2,100,1,1',
    '2024-03-02T09:00:00Z,dividend,,USD,1,10,0,1',
    '2024-03-07T09:00:00Z,buy,NASDAQ:stock:NVDA:USD,USD,5,160,0,1',
  ]
  await id('import').setInputFiles({
    name: '建设.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(rows.join('\n')),
  })
  await page.getByRole('button', { name: '确认追加' }).click()
  await expect(id('city')).toHaveAttribute('data-count', '2')
  await id('replay').click()
  const plot = await id('label-NVDA').getAttribute('data-grid')
  await expect(id('counter')).toHaveText('5 / 5 笔')
  await expect(id('replay-total')).toHaveText('$2,068.00')
  await expect(id('replay-profit')).toHaveText('$68.00')
  await page.getByTitle('上一步').click()
  await expect(id('frame-title')).toHaveText('清仓 · NVDA')
  await expect(id('label-NVDA')).toHaveCount(0)
  await page.getByLabel('跳转至日期').fill('2024-03-02')
  await expect(id('timeline')).toHaveValue('3')
  await expect(id('replay-cash')).toHaveText('$1,809.00')
  await expect(id('label-NVDA')).toHaveAttribute('data-grid', plot!)
  await id('follow').click()
  await expect(id('follow')).toHaveAttribute('aria-pressed', 'true')
  const view = await id('city').getAttribute('data-camera')
  await id('timeline').press('ArrowLeft')
  await expect(id('city')).not.toHaveAttribute('data-camera', view!)
  await expect(id('event-info')).toContainText('2 份 × 100 USD · 费用 1')
  await expect(id('replay-total')).toHaveText('$1,999.00')
  await id('timeline').press('Home')
  await expect(id('city')).toHaveAttribute('data-count', '0')
  await expect(id('replay-total')).toHaveText('$0.00')
  await page.keyboard.press('Escape')
  await expect(id('city')).toHaveAttribute('data-count', '2')
})
test('播放、暂停、倍率、末尾重播、全景和移动端详情', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const id = (name: string) => page.getByTestId(name)
  await id('replay').click()
  await expect(id('timeline')).toHaveValue('11')
  await page.getByLabel('回放速度').selectOption('2')
  await id('play-replay').click()
  await expect(id('timeline')).not.toHaveValue('11')
  await expect.poll(async () => Number(await id('timeline').inputValue())).toBeGreaterThan(0)
  await id('play-replay').click()
  await expect(id('play-replay')).toHaveAttribute('title', '播放回放')
  await id('timeline').fill('6')
  await expect(id('city')).toHaveAttribute('data-count', '6')
  await expect(id('frame-title')).toHaveText('新建 · VOO')
  await expect(id('city')).toHaveAttribute('data-ready', 'true')
  await page.evaluate(() => document.fonts.ready)
  await expect(id('city')).toHaveAttribute('data-settled', 'true')
  const path =
    process.env.MARKETVERSE_CAPTURE === '1'
      ? 'docs/screenshots/replay.png'
      : info.outputPath('replay.png')
  await page.screenshot({ path })
  await info.attach('replay.png', { path, contentType: 'image/png' })
  await id('full').click()
  await expect(id('timeline')).toBeVisible()
  await id('timeline').press('End')
  await expect(id('city')).toHaveAttribute('data-count', '8')
  await id('full').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: '回放详情' }).click()
  await expect(id('replay-cash')).toBeVisible()
  await page.getByTitle('收起详情').click()
  await id('track-shots').click()
  await expect(id('counter')).toHaveText('4 / 4 张')
  await id('timeline').fill('1')
  await expect(id('frame-title')).toHaveText('模拟估值')
  await page.getByLabel('回放速度').selectOption('4')
  await id('play-replay').click()
  await expect(id('play-replay')).toHaveAttribute('title', '从头播放')
  await expect(id('timeline')).toHaveValue('3')
  await id('replay-close').click()
  await expect(id('total')).toHaveText('$161,760.43')
})
test('本地估值快照跟随备份，清仓和删除快照不改变既有流水', async ({ page }) => {
  const external: string[] = []
  page.on('request', (r) => {
    if (r.url().startsWith('http') && !r.url().startsWith('http://127.0.0.1:'))
      external.push(r.url())
  })
  const id = (name: string) => page.getByTestId(name)
  await fresh(page)
  await id('add-asset').click()
  await id('quantity').fill('2')
  await id('price').fill('150')
  await id('event-time').fill('2023-06-02T12:00')
  await id('save').click()
  await id('stress').click()
  await expect(id('save-snapshot')).toBeDisabled()
  await page.getByTitle('退出压力测试').click()
  await id('save-snapshot').click()
  await expect(page.getByText('立即回看')).toBeVisible()
  await id('remove-NVDA').click()
  await id('save').click()
  await expect(id('total')).toHaveText('$0.00')
  const get = page.waitForEvent('download')
  await id('export').click()
  const download = await get
  const data = await readFile(await download.path())
  expect(JSON.parse(data.toString())).toMatchObject({
    version: 2,
    portfolio: { snapshots: [{ total: 369.24, size: 1 }] },
  })
  await id('import').setInputFiles({
    name: '副本.json',
    mimeType: 'application/json',
    buffer: data,
  })
  await expect(id('portfolio').locator('option:checked')).toContainText('副本')
  await page.reload()
  await city(page)
  await id('replay').click()
  await expect(id('replay-total')).toHaveText('$0.00')
  await id('timeline').fill('1')
  await expect(page.getByLabel('跳转至日期')).toHaveValue('2023-06-02')
  await id('track-shots').click()
  await expect(id('replay-total')).toHaveText('$369.24')
  await expect(id('city')).toHaveAttribute('data-count', '1')
  await page.getByLabel('查看快照持仓').selectOption({ index: 1 })
  await expect(page.getByText('快照价格 184.62 USD')).toBeVisible()
  await page.getByText('删除这张快照').click()
  await page.keyboard.press('Escape')
  await expect(id('replay-total')).toHaveText('$369.24')
  await page.getByText('删除这张快照').click()
  await page.getByText('确认删除快照').click()
  await expect(page.getByText('还没有模拟快照')).toBeVisible()
  await id('track-book').click()
  await expect(id('counter')).toHaveText('2 / 2 笔')
  expect(external).toEqual([])
})
