import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { frameSample } from './helpers/frameSample'

const integrated = process.env.MARKETVERSE_GPU === 'integrated'
const folder = integrated
  ? join('.cache', 'mv23', 'integrated')
  : join('.cache', 'mv-next', process.env.MARKETVERSE_PERF_PHASE === 'after' ? 'after' : 'before')
const strict = process.env.MARKETVERSE_STRICT_PERF === '1'
async function offline(page: Page) {
  const unexpected: string[] = []
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url())
    if (
      u.protocol.startsWith('http') &&
      (u.hostname !== '127.0.0.1' || u.pathname.startsWith('/api/'))
    ) {
      unexpected.push(u.pathname.startsWith('/api/') ? '本机接口' : '外部连接')
      return r.abort()
    }
    return r.continue()
  })
  return unexpected
}
if (!integrated && (strict || process.env.MARKETVERSE_BASELINE === '1')) {
  test('四楼、港股、年度样本和原始 500 楼场景不访问行情', async ({ page }) => {
    test.setTimeout(180000)
    mkdirSync(folder, { recursive: true })
    const calls = await offline(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const [name, path] of [
      ['four', '/?renderer=webgl#growth'],
      ['hk', '/?renderer=webgl'],
      ['year', '/?renderer=cpu'],
      ['original', '/?benchmark=500&renderer=webgl'],
    ]) {
      await page.goto(path)
      const city = page.getByTestId('city')
      await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
      if (name === 'hk') await page.getByTestId('market-HK').click()
      if (name === 'year') {
        await page.getByRole('button', { name: '我的帝国', exact: true }).click()
        await page.getByTestId('open-year').click()
        await page.getByLabel('对照起点').selectOption('0')
        await expect(page.getByTestId('year-return')).toHaveText(/^\+/)
      }
      if (name === 'four' || name === 'original')
        await expect(city).toHaveAttribute('data-count', name === 'four' ? '4' : '500')
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: join(folder, name + '.png') })
      writeFileSync(
        join(folder, name + '.json'),
        JSON.stringify(
          {
            path,
            name,
            scene: await city.first().evaluate((el) => el.dataset),
            input: await page
              .locator('input,select')
              .evaluateAll((list) => list.map((el) => (el as HTMLInputElement).value)),
            calls,
          },
          null,
          2,
        ),
      )
    }
    expect(calls).toEqual([])
  })
}
if (strict) {
  const reports: unknown[] = []
  const samples = { normal: [] as number[], focused: [] as number[] }
  let driver = process.env.MARKETVERSE_DRIVER
  test.beforeAll(() => {
    mkdirSync(folder, { recursive: true })
    if (process.platform === 'win32')
      driver = execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          '(Get-CimInstance Win32_VideoController).DriverVersion -join ","',
        ],
        { encoding: 'utf8', windowsHide: true },
      ).trim()
  })
  for (const round of [1, 2, 3])
    for (const count of [48, 500])
      for (const renderer of ['webgl', 'cpu'])
        for (const focus of [false, true]) {
          if (integrated && (count !== 48 || renderer !== 'webgl')) continue
          test(
            [round, count, renderer, focus ? '聚焦' : '正常'].join(' '),
            async ({ page, browser }) => {
              test.setTimeout(145000)
              const calls = await offline(page)
              await page.goto('/?renderer=' + renderer + (count === 500 ? '#growth' : ''))
              const city = page.getByTestId('city')
              if (count === 500) await page.getByTestId('size-500').click()
              await expect(city).toHaveAttribute('data-count', String(count))
              await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 45000 })
              await expect(city).toHaveAttribute('data-renderer', renderer)
              const settle = () =>
                expect(city).toHaveAttribute('data-settled', 'true', { timeout: 25000 })
              await settle()
              if (count === 500) {
                await page.getByTestId('lab-pick').selectOption('250')
                await page.getByTitle('定位建筑').click()
              } else {
                // The native detail pane obscures this label on some GPUs. Keep the
                // same stock in every run, independent of the label culling order.
                await page.getByTestId('label-NVDA').dispatchEvent('click')
              }
              await expect(city).toHaveAttribute('data-other-opacity', '0.5')
              await settle()
              const camera = await city.getAttribute('data-camera')
              if (!focus) {
                if (count === 500) {
                  await page.getByTestId('lab-pick').selectOption('251')
                  await expect(city).toHaveAttribute('data-other-opacity', '1')
                  await page.getByTestId('lab-pick').selectOption('250')
                } else await page.keyboard.press('Escape')
              }
              const opacity = focus ? '0.5' : '1'
              await expect(city).toHaveAttribute('data-other-opacity', opacity)
              await settle()
              await expect(city).toHaveAttribute('data-camera', camera!)
              const inView = await city.evaluate((node) => {
                node.dispatchEvent(new Event('city-census'))
                return node.dataset.inView ? Number(node.dataset.inView) : null
              })
              if (process.env.MARKETVERSE_BENCH_PREVIEW !== '1') {
                expect(inView).toBeGreaterThan(0)
                expect(inView).toBeLessThanOrEqual(count)
              }
              if (round === 1)
                await page.screenshot({
                  path: join(folder, [count, renderer, opacity].join('-') + '.png'),
                })
              const point = await city.locator('canvas').evaluate((el) => {
                const r = el.getBoundingClientRect()
                for (const y of [0.52, 0.64, 0.43])
                  for (const x of [0.47, 0.35, 0.55]) {
                    const p = {
                      x: Math.floor(r.left + x * r.width),
                      y: Math.floor(r.top + y * r.height),
                    }
                    if (document.elementFromPoint(p.x, p.y) === el) return p
                  }
                throw Error('未找到可拖拽区域')
              })
              await page.mouse.move(point.x, point.y)
              await page.keyboard.down('Shift')
              await page.mouse.down()
              const metrics = await city.evaluate(frameSample, {
                ...point,
                cpu: renderer === 'cpu',
                opacity,
              })
              const stopped = Date.now()
              await page.mouse.up()
              await page.keyboard.up('Shift')
              await settle()
              const recoveryMs = Date.now() - stopped
              await expect(city).toHaveAttribute('data-other-opacity', opacity)
              await expect(city).toHaveAttribute('data-renderer', renderer)
              expect(calls).toEqual([])
              const result = {
                round,
                count,
                inView,
                renderer,
                focus,
                camera,
                browser: browser.version(),
                driver: driver ?? 'unknown',
                device: process.platform + '-' + process.arch,
                quality: 'default',
                trajectory: 'shift-60px/s',
                viewport: page.viewportSize(),
                ...metrics,
                recoveryMs,
              }
              reports.push(result)
              console.log(JSON.stringify(result))
              writeFileSync(join(folder, 'focus.json'), JSON.stringify(reports, null, 2))
              if (integrated) {
                // A GPU preference alone does not prove that the iGPU drew the scene.
                expect(metrics.adapter).toMatch(/Intel.*(UHD|Iris).*D3D11/i)
                expect(metrics.draws).toBeGreaterThan(0)
                const series = focus ? samples.focused : samples.normal
                series.push(metrics.p95Ms)
                if (round === 3) {
                  expect(series).toHaveLength(3)
                  expect(series.sort((a, b) => a - b)[1]).toBeLessThanOrEqual(20)
                }
              }
            },
          )
        }
}
