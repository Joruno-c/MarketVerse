/* global window, document, localStorage, setTimeout */
// Exercise the exact static resources shipped to WebView. Do not open a port,
// call a live feed, use personal credentials or reuse a browser profile.
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { log } from 'node:console'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { argv } from 'node:process'
import { URL } from 'node:url'
import { chromium, expect } from '@playwright/test'
import { assertFile, webOutput } from './web.mjs'

const origin = 'https://appassets.androidplatform.net'
const lines = (file) =>
  new Set(
    readFileSync(join(webOutput, file + '.txt'), 'utf8')
      .trim()
      .split(/\r?\n/),
  )
const assets = lines('assets'),
  routes = lines('routes')
const channel = existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
  ? 'chrome'
  : existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
    ? 'msedge'
    : undefined
const browser = await chromium.launch({
  channel,
  args: ['--disable-background-networking', '--disable-gpu', '--disable-webgl'],
})
const start = Date.parse('2026-12-18T21:12:00Z')
const issues = []
const dates = ['18', '17', '16', '15', '14', '11', '10', '09', '08', '07', '04', '03', '02', '01']
const days = (symbol) =>
  dates.flatMap((day, i) => {
    // Give the second security a gap and a different slope.
    const secondary = symbol === 'stock/usMSFT'
    if (secondary && i === 4) return []
    return [
      {
        date: '2026-12-' + day,
        open: 105,
        high: 113,
        low: 95,
        last: secondary ? 102 + i * 0.5 : 108.62 - i * 0.5,
        volume: 120,
        amount: 1260000,
        turnover: 1.25,
      },
    ]
  })

async function open(
  width = 390,
  height = 844,
  animated = false,
  holdFrames = false,
  noBitmap = false,
) {
  const page = await browser.newPage({
    baseURL: origin,
    viewport: { width, height },
    locale: 'zh-CN',
    hasTouch: true,
    isMobile: true,
    reducedMotion: animated ? 'no-preference' : 'reduce',
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => issues.push(e.message))
  if (noBitmap)
    await page.addInitScript(() => {
      window.createImageBitmap = undefined
    })
  let sprites = 0
  const loadedCode = new Set()
  const calls = [],
    streams = { opened: 0, closed: 0, symbols: [] }
  const settings = { retry: 0, badPrevious: false }
  // Keep the native Performance timeline when inspecting first paint marks.
  if (!holdFrames) await page.clock.setFixedTime(new Date(start))
  if (holdFrames)
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window)
      const cancel = window.cancelAnimationFrame.bind(window)
      const queue = new Map()
      let serial = 0
      window.requestAnimationFrame = (fn) => {
        queue.set(--serial, fn)
        return serial
      }
      window.cancelAnimationFrame = (id) => {
        if (!queue.delete(id)) cancel(id)
      }
      window.resumeFrames = () => {
        window.requestAnimationFrame = frame
        window.cancelAnimationFrame = cancel
        for (const fn of queue.values()) frame(fn)
        queue.clear()
      }
    })
  if (animated)
    await page.addInitScript(() => {
      const first = new window.MutationObserver(() => {
        const canvas = document.querySelector('[data-testid="city"][data-ready="true"]')
        if (!canvas) return
        first.disconnect()
        window.firstState = { height: canvas.dataset.drawnHeight, settled: canvas.dataset.settled }
      })
      first.observe(document, { subtree: true, attributes: true, attributeFilter: ['data-ready'] })
    })
  await page.route('**/*', (r) => {
    const request = r.request()
    const url = new URL(request.url())
    const name = url.pathname.slice(1) || 'index.html'
    const blocked = () => {
      issues.push('未经允许的请求 ' + request.method() + ' ' + url.origin + ' ' + name)
      return r.abort()
    }
    if (url.origin !== origin || request.method() !== 'GET' || url.search || request.postData())
      return blocked()
    if (assets.has(name)) {
      if (name.endsWith('.js')) loadedCode.add(name)
      if (name.endsWith('.webp')) sprites++
      return r.fulfill({ path: assertFile(join(webOutput, 'web'), name) })
    }
    const route = name.slice('__feed/'.length)
    const group = route.split('/').slice(1)
    const grouped =
      route.startsWith('stocks/') &&
      group.length >= 2 &&
      group.length <= 5 &&
      group.every((s) => routes.has('stock/' + s) && s.startsWith('us')) &&
      new Set(group).size === group.length
    if (!name.startsWith('__feed/') || !(routes.has(route) || grouped)) return blocked()
    if (['cookie', 'authorization', 'referer'].some((k) => request.headers()[k])) return blocked()
    calls.push(route)
    if (route === 'ecb')
      return r.fulfill({
        body: '<gesmes:Envelope><Cube><Cube time="2026-12-18"><Cube currency="USD" rate="1.14"/><Cube currency="HKD" rate="8.87"/><Cube currency="CNY" rate="7.83"/></Cube></Cube></gesmes:Envelope>',
      })
    if (grouped)
      return r.fulfill({
        json: {
          ok: true,
          endpoint: 'quote',
          data: group.flatMap((symbol) =>
            days('stock/' + symbol).map((row) => ({ ...row, symbol })),
          ),
        },
      })
    if (route.startsWith('stock/')) {
      if (settings.retry > 0)
        return r.fulfill({
          status: 429,
          headers: { 'Retry-After': String(settings.retry) },
          json: {},
        })
      const data = days(route)
      if (settings.badPrevious) data[1].high = 101
      return r.fulfill({ json: { ok: true, endpoint: 'quote', data } })
    }
    return blocked()
  })
  await page.routeWebSocket(/.*/, (socket) => {
    streams.opened++
    if (socket.url() !== 'wss://ws.kraken.com/v2') {
      issues.push('未知 WebSocket')
      return socket.close()
    }
    socket.onClose(() => streams.closed++)
    socket.onMessage((message) => {
      const { method, params } = JSON.parse(message)
      if (method === 'subscribe' && params.channel === 'ticker') {
        streams.symbols = params.symbol
        const data = params.symbol.map((symbol, i) => ({
          symbol,
          timestamp: '2026-12-18T21:11:50.000Z',
          last: i + 0.25,
          change_pct: -0.15,
          volume: 576.1,
          vwap: i + 0.5,
        }))
        socket.send(JSON.stringify({ channel: 'ticker', type: 'snapshot', data }))
      }
    })
  })
  await page.goto('/')
  const city = page.getByTestId('city'),
    table = page.getByTestId('stock-table')
  const panel = page.locator('#market-asset-panel')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const venue = (index) =>
    table.getByRole('group', { name: '股票市场' }).getByRole('button').nth(index).click()
  const ask = async (symbol) => {
    await table.getByLabel('搜索全部股票').fill(symbol)
    await table.getByLabel('查询报价 ' + symbol).click()
  }
  const quoted = (symbol) => table.getByLabel('查看街区 ' + symbol)
  const back = async () => {
    assert.equal(await page.evaluate(() => window.marketVerseBack()), true)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  const loaded = async () => {
    await expect(city).toHaveAttribute('data-ready', 'true', { timeout: 25000 })
    await expect(city).toHaveAttribute('data-renderer', 'cpu')
    await expect(page.locator('#arrival,#launch-help')).toHaveCount(0)
  }
  await loaded()
  // The first software blit must not trigger a second sheet request.
  if (!noBitmap) {
    assert.equal(sprites, 1)
    const width = await page.evaluate(async () => (await window.marketVerseMarks)?.width)
    assert.equal(width, 36 * 48, '手机应从安装包并行解码公司标识')
  }
  // The no-frame test uses native performance marks.
  if (holdFrames) {
    const marks = await page.evaluate(() =>
      [
        'start',
        'layout',
        'blocks',
        'brushes',
        'coast',
        'asphalt',
        'paving',
        'gardens',
        'plots',
        'trees',
        'ground',
        'street',
        'towers',
        'effects',
      ].map((name) => {
        const items = window.performance.getEntriesByName('paint-' + name)
        return items.length === 1 ? items[0].startTime : -1
      }),
    )
    assert(
      marks.every((t, i) => t >= 0 && (!i || t >= marks[i - 1])),
      '首帧分层时间缺失或倒序',
    )
    assert.equal(
      await page.evaluate(() => window.performance.getEntriesByName('paint-pavedView').length),
      1,
      '手机首次绘制没有调用可见路面',
    )
  }
  if (animated) {
    const initial = await page.evaluate(() => window.firstState)
    assert.equal(initial.settled, 'true', '首帧不应从占位楼高开始假动画')
    assert(Number(initial.height) > 0 && Number(initial.height) !== 6.5)
  }
  assert(
    ![...loadedCode].some((n) =>
      /^assets\/(?:storage|charts|three-core|three-webgl|react-three|secondSites|secondShapes|AssetArchitecture|BuildingComparison)-/.test(
        n,
      ),
    ),
    '手机首次绘制不应加载账本数据库、图表、WebGL 引擎、建筑图鉴正文或可选实景几何',
  )
  assert.equal(streams.opened, 0)
  assert.deepEqual(calls, [])
  return {
    page,
    loadedCode,
    city,
    panel,
    table,
    calls,
    settings,
    streams,
    button,
    ask,
    venue,
    quoted,
    back,
    loaded,
  }
}

const launchCheck =
  readFileSync(new URL('./device-check.js', import.meta.url), 'utf8') + '\n;void 0;'
async function startupRecovery(stalled = false, boundary = false) {
  const page = await browser.newPage({
    baseURL: origin,
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
  })
  let interrupt = true
  let failed = 0
  // Record only what would have crossed the dedicated native display bridge.
  // A fresh main document must never inherit a previous success or retry.
  await page.addInitScript(() => {
    window.cityArrivalEvents = []
    window.webkit = {
      messageHandlers: {
        cityDisplay: { postMessage: (value) => window.cityArrivalEvents.push(value) },
      },
    }
  })
  const arrivals = () => page.evaluate(() => window.cityArrivalEvents)
  // The clock shim drops User Timing marks. Keep this page on real timers
  // so a mounted canvas can be distinguished from a missing JS bundle.
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    const file = url.pathname.slice(1) || 'index.html'
    if (url.origin !== origin || !assets.has(file)) {
      issues.push('启动重试不应访问网络')
      return route.abort()
    }
    if (interrupt && file.endsWith('.js') && file !== 'boot.js') {
      failed++
      return route.abort('failed')
    }
    return route.fulfill({ path: assertFile(join(webOutput, 'web'), file) })
  })
  await page.goto('/')
  assert(failed > 0)
  await expect(page.locator('#arrival')).toBeVisible()
  await expect(page.locator('#arrival details')).toBeHidden()
  await page.evaluate(() => localStorage.setItem('startup-sentinel', '保留'))
  if (stalled)
    await page.evaluate(() => {
      // A renderer may mount successfully without getting a first frame.
      window.performance.mark('city-modules')
      window.performance.mark('city-assets')
      const shell = document.createElement('div')
      shell.setAttribute('data-testid', 'city')
      shell.appendChild(document.createElement('canvas'))
      shell.appendChild(document.createTextNode('这段页面内容不能进入测试日志'))
      document.getElementById('root').replaceChildren(shell)
    })
  assert.deepEqual(await arrivals(), [])
  await page.evaluate(launchCheck)
  await page.waitForFunction(() => !!window.__cityResult, null, { timeout: 50000, polling: 200 })
  const check = await page.evaluate(() => window.__cityResult)
  assert(check && !check.includes('这段页面内容') && !check.includes('保留'))
  const failure = JSON.parse(check)
  assert.equal(failure.ok, false)
  assert.equal(failure.phase, stalled ? 'canvas-wait' : 'modules')
  assert.equal(failure.canvas, stalled)
  assert.equal(failure.retry, true)
  assert.equal(failure.phases.length, 5)
  const retry = page.locator('#launch-help')
  await expect(retry).toContainText('重试不会删除已保存的城市')
  assert.deepEqual(await arrivals(), ['city-help'])
  if (stalled) {
    await expect(retry).toContainText('城市画面还没准备好')
    if (boundary) {
      await page.evaluate(() => {
        const title = document.createElement('h1')
        title.id = 'mv-view-title'
        title.textContent = '当前页面未能打开'
        document.getElementById('root').replaceChildren(title)
      })
      await expect(retry).toHaveCount(0)
      await expect(page.locator('#mv-view-title')).toBeVisible()
      assert.deepEqual(await arrivals(), ['city-help'])
      assert.equal(await page.evaluate(() => localStorage.getItem('startup-sentinel')), '保留')
      await page.close()
      log('手机页面错误由应用接管，收起重复的重试提示')
      return
    }
    await page.getByTestId('city').evaluate((el) => el.setAttribute('data-ready', 'true'))
    await expect(retry).toHaveCount(0)
    assert.equal(
      await page.evaluate(() => window.performance.getEntriesByName('city-first-draw').length),
      1,
    )
    assert.equal(await page.evaluate(() => localStorage.getItem('startup-sentinel')), '保留')
    await page.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(resolve)))
    assert.deepEqual(await arrivals(), ['city-help'])
    await page.close()
    log('手机挂载后首帧停滞，恢复时自动收起重试提示，启动诊断只记录阶段与时间')
    return
  }
  interrupt = false
  await retry.getByRole('button', { name: '重新打开' }).click()
  await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true', { timeout: 25000 })
  assert.equal(await page.evaluate(() => localStorage.getItem('startup-sentinel')), '保留')
  await expect(page.locator('#arrival,#launch-help')).toHaveCount(0)
  await expect.poll(arrivals).toEqual(['city-drawn'])
  await page.evaluate(() => window.performance.clearMarks('city-first-draw'))
  await page.evaluate(launchCheck)
  await expect
    .poll(() => page.evaluate(() => JSON.parse(window.__cityResult || '{}').phase))
    .toBe('first-draw-mark')
  await page.close()
  log('手机脚本中断后仅允许本机资源，重新打开保留已保存的城市')
}

async function ordinaryImage() {
  const { page, city, calls } = await open(390, 844, false, false, true)
  assert(await page.evaluate(() => !window.marketVerseMarks))
  await expect(city).toHaveAttribute('data-ready', 'true')
  assert.deepEqual(calls, [])
  await page.close()
  log('旧版 WebView 缺少位图接口时可使用本机图片启动')
}
async function focusedTurn() {
  const { page, city, calls, streams } = await open(390, 844, true)
  const canvas = city.locator('canvas').first()
  const badge = city.locator('[data-testid^="label-"]:visible').first()
  await badge.click()
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  const initial = await city.getAttribute('data-camera')
  // Observe real source-over pixels. Compare to both inputs, including
  // places where many neighbouring buildings overlap. No drawing stubs.
  await canvas.evaluate((main) => {
    const pen = window.CanvasRenderingContext2D.prototype
    const original = pen.drawImage
    // Chrome composites 8-bit premultiplied colours in integer steps.
    // Use a separate, declared half-opacity ramp with all 65,536 channel
    // pairs, so the test has an exact reference even for odd channel sums.
    function ramp(alpha) {
      const sheet = document.createElement('canvas')
      sheet.width = sheet.height = 256
      const ctx = sheet.getContext('2d', { alpha, willReadFrequently: true })
      const image = ctx.createImageData(256, 256)
      for (let n = 0; n < 65536; n++) {
        const shade = alpha ? n >> 8 : n & 255
        image.data.fill(shade, 4 * n, 4 * n + 3)
        image.data[4 * n + 3] = 255
      }
      ctx.putImageData(image, 0, 0)
      return ctx
    }
    const expected = ramp(false)
    expected.globalAlpha = 0.5
    expected.drawImage(ramp(true).canvas, 0, 0)
    const reference = expected.getImageData(0, 0, 256, 256).data
    for (let n = 0; n < 65536; n++) {
      const midpoint = ((n >> 8) + (n & 255)) >> 1
      if (Math.abs(reference[4 * n] - midpoint) > 1) throw Error('半透明参照色阶不正确')
    }
    const checks = (window.blendProbes = [])
    let layer
    pen.drawImage = function (...args) {
      const [source] = args
      if (source === main && this.canvas !== main && args.length === 3) layer = this.canvas
      if (
        checks.length >= 3 ||
        source !== layer ||
        this.canvas !== main ||
        this.globalAlpha !== 0.5 ||
        args.length !== 3
      )
        return original.apply(this, args)
      const { width, height } = main
      const read = (c) => c.getImageData(0, 0, width, height).data
      const street = read(layer.getContext('2d')),
        district = read(this)
      original.apply(this, args)
      const mix = read(this)
      let error = 0,
        changed = 0,
        transparent = 0
      for (let i = 0; i < mix.length; i++) {
        if (i % 4 === 3) {
          if (street[i] !== 255 || district[i] !== 255 || mix[i] !== 255) transparent++
          continue
        }
        if (Math.abs(street[i] - district[i]) > 20) changed++
        const index = (street[i] << 8) + district[i]
        error = Math.max(error, Math.abs(mix[i] - reference[4 * index]))
      }
      checks.push({ error, changed, transparent })
      layer = undefined
    }
  })
  const box = await canvas.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height * 0.43
  await page.mouse.move(x, y)
  await page.keyboard.down('Shift')
  await page.mouse.down()
  try {
    await page.mouse.move(x + 66, y + 8, { steps: 12 })
    await page.mouse.move(x - 32, y - 2, { steps: 10 })
    await expect.poll(() => page.evaluate(() => window.blendProbes.length)).toBe(3)
  } finally {
    await page.mouse.up()
    await page.keyboard.up('Shift')
  }
  await expect(city).not.toHaveAttribute('data-camera', initial)
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  const probes = await page.evaluate(() => window.blendProbes)
  for (const probe of probes) {
    assert(probe.changed > 100, '画面中需有可辨认的楼体')
    assert.equal(probe.transparent, 0)
    assert.equal(probe.error, 0, '整组邻楼须与独立的 50% 合成色阶逐像素相符')
  }
  await page.getByTestId('reset-camera').click()
  await expect(city).toHaveAttribute('data-other-opacity', '1')
  await expect(city).toHaveAttribute('data-settled', 'true')
  assert.deepEqual(calls, [])
  assert.equal(streams.opened, 0)
  await page.close()
  log('聚焦旋转逐像素核对街道与邻楼等量合成，复位后恢复全城', probes)
}

async function blankFirstFrame() {
  const { page, city, calls, streams } = await open(390, 844, false, true)
  await page.evaluate(() => localStorage.setItem('paint-check', '保留'))
  await page.addInitScript(() => {
    const original = window.CanvasRenderingContext2D.prototype.getImageData
    window.cityArrivalEvents = []
    window.webkit = {
      messageHandlers: {
        cityDisplay: { postMessage: (value) => window.cityArrivalEvents.push(value) },
      },
    }
    const persistent = window.localStorage.getItem('paint-stalled') === '1'
    window.probes = 0
    window.checkedCanvases = new Set()
    window.earlyReady = false
    window.CanvasRenderingContext2D.prototype.getImageData = function (...args) {
      if (this.canvas.closest('[data-testid="city"]') && args[2] === 128 && args[3] === 1) {
        const root = this.canvas.closest('[data-testid="city"]')
        if (
          root.dataset.ready === 'true' ||
          window.performance.getEntriesByName('city-first-draw').length
        )
          window.earlyReady = true
        window.probes++
        window.checkedCanvases.add(this.canvas)
        if (window.probes === 1) throw new Error('temporary read failed')
        // Simulate a permanently blank backing store. Resizing the same
        // element cannot recover it. A second case rejects every canvas.
        if (persistent || window.checkedCanvases.size === 1) return this.createImageData(128, 1)
      }
      return original.apply(this, args)
    }
  })
  await page.reload()
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(city).toHaveAttribute('data-surface', 'drawn')
  await expect(city).toHaveAttribute('data-repaint-attempts', '2')
  await expect(city).not.toHaveAttribute('aria-busy', 'true')
  const result = () =>
    page.evaluate(() => [
      window.probes,
      window.earlyReady,
      window.performance.getEntriesByName('city-first-draw').length,
    ])
  assert.deepEqual(await result(), [3, false, 1])
  await expect(city).toHaveAttribute('data-canvas-renewed', 'true')
  await expect(city).toHaveAttribute('data-surface-issue', 'blank')
  const targets = () => page.evaluate(() => [...window.checkedCanvases].map((c) => c.isConnected))
  assert.deepEqual(await targets(), [false, true])
  // No animation callbacks have been delivered. A checked image must
  // release the native opening screen even in a throttled WebView.
  const arrivals = () => page.evaluate(() => window.cityArrivalEvents)
  await expect.poll(arrivals, { timeout: 2800 }).toEqual(['city-drawn'])
  // The discarded context cannot suspend the new render loop.
  await page.evaluate(() => {
    const [old] = window.checkedCanvases
    old.dispatchEvent(new window.Event('contextlost', { cancelable: true }))
  })
  await expect(city).toHaveAttribute('data-ready', 'true')
  await page.evaluate(() => window.resumeFrames())
  await page.getByTestId('market-HK').tap()
  await expect(city).toHaveAttribute('data-painted-market', 'HK')
  assert.deepEqual(await result(), [3, false, 1])
  assert.deepEqual(await arrivals(), ['city-drawn'])
  await page.evaluate(() => localStorage.setItem('paint-stalled', '1'))
  await page.reload()
  await expect(city).toHaveAttribute('data-surface', 'unavailable')
  await expect(city).toHaveAttribute('data-ready', 'false')
  await expect(city).toHaveAttribute('data-repaint-attempts', '3')
  await page.waitForTimeout(850)
  assert.deepEqual(await result(), [4, false, 0])
  assert.deepEqual(await arrivals(), [])
  assert.deepEqual(await targets(), [false, true])
  // The next manual launch gets a new budget, without altering saved data.
  await page.evaluate(() => localStorage.removeItem('paint-stalled'))
  await page.reload()
  await expect(city).toHaveAttribute('data-surface', 'drawn')
  assert.deepEqual(await result(), [3, false, 1])
  await expect.poll(arrivals, { timeout: 2800 }).toEqual(['city-drawn'])
  assert.equal(await page.evaluate(() => localStorage.getItem('paint-check')), '保留')
  assert.deepEqual(calls, [])
  assert.equal(streams.opened, 0)
  await page.close()
  log('手机首帧读取失败后可替换失效画布，持续空白只重建一次，三次重试后停止，重开保留数据')
}
async function changingFirstFrame() {
  const { page, city, calls, streams } = await open(390, 844, false, true)
  await page.addInitScript(() => {
    window.readyMarkets = []
    window.checkedSurfaces = 0
    window.replacedSurface = false
    const original = window.CanvasRenderingContext2D.prototype.getImageData
    window.CanvasRenderingContext2D.prototype.getImageData = function (...args) {
      if (this.canvas.closest('[data-testid="city"]') && args[2] === 128 && args[3] === 1) {
        window.checkedSurfaces++
        if (window.localStorage.getItem('restricted') === '1') {
          throw new window.DOMException('read disabled', 'SecurityError')
        }
      }
      return original.apply(this, args)
    }
    new window.MutationObserver(() => {
      const root = document.querySelector('[data-testid="city"]')
      if (!root) return
      if (root.dataset.ready === 'true') window.readyMarkets.push(root.dataset.paintedMarket)
      if (
        !window.replacedSurface &&
        root.dataset.surface === 'pending' &&
        window.localStorage.getItem('restricted') !== '1'
      ) {
        window.replacedSurface = true
        document.querySelector('[data-testid="market-HK"]').click()
      }
    }).observe(document, {
      attributes: true,
      subtree: true,
      attributeFilter: ['data-ready', 'data-surface'],
    })
  })
  await page.reload()
  await expect(city).toHaveAttribute('data-painted-market', 'HK')
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(city).toHaveAttribute('data-surface', 'drawn')
  const read = () =>
    page.evaluate(() => [
      window.checkedSurfaces,
      window.replacedSurface,
      Array.from(new Set(window.readyMarkets)),
    ])
  assert.deepEqual(await read(), [1, true, ['HK']])
  await page.evaluate(() => window.localStorage.setItem('restricted', '1'))
  await page.reload()
  await expect(city).toHaveAttribute('data-surface', 'restricted')
  await expect(city).toHaveAttribute('data-ready', 'true')
  await page.waitForTimeout(300)
  assert.equal((await read())[0], 1)
  assert.deepEqual(calls, [])
  assert.equal(streams.opened, 0)
  await page.close()
  log('首张画面提交后切换市场，不采纳旧画面。系统禁读时保留绘制并停止探测')
}
async function lateFrame() {
  const { page, city } = await open(402, 874, true, true)
  const first = await page.evaluate(() => {
    const count = window.performance.getEntriesByName('paint-fallback').length
    const drawn = document.querySelector('[data-testid="city"]').dataset.frames
    window.resumeFrames()
    return { count, drawn }
  })
  assert.deepEqual(first, { count: 1, drawn: '1' })
  await expect(city).not.toHaveAttribute('data-frames', '1')
  assert.equal(
    await page.evaluate(() => window.performance.getEntriesByName('paint-fallback').length),
    1,
  )
  await page.close()
  log('手机模拟缺少首个动画回调，仍能先绘制城市，恢复后使用正常帧循环')
}

async function switchWithoutFrames() {
  const { page, city, calls } = await open(390, 844, true, true)
  await expect(city).toHaveAttribute('data-painted-market', 'US')
  await expect(city).toHaveAttribute('data-market-draw-path', 'timer')
  const canvas = city.locator('canvas').first()
  await canvas.evaluate((c) => {
    window.beforeSwitch = c.toDataURL()
  })
  await city.evaluate((root) => {
    window.switchStates = []
    const watcher = new window.MutationObserver(() => {
      if (root.dataset.ready === 'false' && root.getAttribute('aria-busy') === 'true')
        window.switchStates.push(root.dataset.paintedMarket)
      if (root.dataset.ready === 'true' && root.dataset.paintedMarket === 'CN') watcher.disconnect()
    })
    watcher.observe(root, { attributes: true, attributeFilter: ['data-ready', 'aria-busy'] })
    document.querySelector('[data-testid="market-HK"]').click()
    document.querySelector('[data-testid="market-CN"]').click()
  })
  await expect(city).toHaveAttribute('data-painted-market', 'CN')
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(city).not.toHaveAttribute('aria-busy', 'true')
  await expect(city).toHaveAttribute('data-market-draw-path', 'timer')
  await expect(city).toHaveAttribute('data-frames', '2')
  assert.equal(await canvas.evaluate((c) => c.toDataURL() !== window.beforeSwitch), true)
  assert((await page.evaluate(() => window.switchStates)).includes('US'))
  // No timer loop while rAF is held. The next distinct view gets one draw.
  await new Promise((resolve) => setTimeout(resolve, 330))
  await expect(city).toHaveAttribute('data-frames', '2')
  await page.evaluate(() => document.querySelector('[data-testid="market-CRYPTO"]').click())
  await expect(city).toHaveAttribute('data-painted-market', 'CRYPTO')
  await expect(city).toHaveAttribute('data-frames', '3')
  await page.evaluate(() => window.resumeFrames())
  await expect(city).not.toHaveAttribute('data-frames', '3')
  await page.getByTestId('market-US').click()
  await expect(city).toHaveAttribute('data-painted-market', 'US')
  await expect(city).toHaveAttribute('data-ready', 'true')
  assert.equal(
    await page.evaluate(() => window.performance.getEntriesByName('paint-fallback').length),
    1,
  )
  assert.deepEqual(calls, [])
  await page.close()
  log('手机切区遇到动画回调停滞，仅补绘最终市场一帧，恢复后继续渲染')
}

async function switchTracing() {
  const { page, calls } = await open(402, 874, true, true)
  await page.route('**/__feed/stock/usNOTLISTED999', (r) => r.fulfill({ status: 403, body: '' }))
  await page.evaluate(() => {
    window.marketVerseCanSave = () => true
    window.resumeFrames()
  })
  await page.evaluate(launchCheck)
  await page.waitForFunction(() => !!window.__cityResult, null, { timeout: 45000, polling: 200 })
  const trace = await page.evaluate(() => JSON.parse(window.__cityResult))
  assert.equal(trace.ok, true, trace.phase)
  assert(trace.pixelCheck.readMs >= 0 && trace.pixelCheck.shades >= 20)
  assert.equal(trace.pixelCheck.strips, 8)
  assert.equal(trace.surface.state, 'drawn')
  assert.equal(trace.surface.retries, 0)
  assert.equal(trace.surface.renewed, false)
  assert.equal(trace.surface.lastIssue, 'none')
  assert(trace.surface.readMs >= 0 && trace.surface.queueMs >= 0)
  assert.deepEqual(trace.frame, [
    trace.pixelCheck.width,
    trace.pixelCheck.height,
    trace.pixelCheck.shades,
  ])
  for (const name of ['switchEventMs', 'switchDrawMs', 'switchMs', 'switchPauseMs']) {
    assert.equal(trace[name].length, 4)
    assert(trace[name].every((ms) => Number.isSafeInteger(ms) && ms >= 0))
  }
  assert(
    trace.switchMs.every(
      (ms, i) => ms >= trace.switchEventMs[i] && ms + 2 >= trace.switchDrawMs[i],
    ),
  )
  assert.equal(trace.switchPath.length, 4)
  assert.equal(trace.switchStages.length, 4)
  for (const [i, marks] of trace.switchStages.entries()) {
    assert.equal(marks.length, 3)
    assert(
      marks.every(
        (n, j) => Number.isSafeInteger(n) && n >= (marks[j - 1] ?? 0) && n <= trace.switchDrawMs[i],
      ),
    )
  }
  assert(trace.switchPath.every((path) => path === 'frame' || path === 'timer'))
  assert.deepEqual(calls, [])
  // The simulator test must reject unavailable, unreadable and blank
  // backing buffers, even when the DOM and readiness flag look healthy.
  for (const [fault, phase] of [
    ['context', 'draw-context'],
    ['read', 'draw-read'],
    ['blocked', 'draw-read'],
    ['partial', 'draw-read'],
    ['short', 'draw-read'],
    ['black', 'draw-samples'],
    ['blank', 'draw-samples'],
  ]) {
    await page.evaluate((mode) => {
      delete window.__cityResult
      const canvas = document.querySelector('[data-testid="city"] canvas')
      const ctx = canvas.getContext('2d')
      const capture = ctx.getImageData.bind(ctx)
      let read = 0
      if (mode === 'context') canvas.getContext = () => null
      else
        ctx.getImageData = (x, y, w, h) => {
          if (mode === 'read') throw new Error('故障内容不能写入日志')
          if (mode === 'blocked')
            throw new window.DOMException('故障内容不能写入日志', 'SecurityError')
          if (mode === 'partial') {
            if (++read === 8) throw new RangeError('故障内容不能写入日志')
            return capture(x, y, w, h)
          }
          if (mode === 'short') return ctx.createImageData(w, h - 1)
          const image = ctx.createImageData(w, h)
          if (mode === 'black') for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255
          return image
        }
    }, fault)
    await page.evaluate(launchCheck)
    await page.waitForFunction(() => !!window.__cityResult, null, { polling: 100, timeout: 3000 })
    const output = await page.evaluate(() => window.__cityResult)
    const failure = JSON.parse(output)
    assert.equal(failure.ok, false)
    assert.equal(failure.phase, phase)
    assert.equal(failure.pixelCheck.shades, fault === 'black' ? 1 : 0)
    if (fault === 'blocked') assert.equal(failure.pixelCheck.failure, 'SecurityError')
    if (fault === 'read') assert.equal(failure.pixelCheck.failure, 'other')
    if (fault === 'partial') {
      assert.equal(failure.pixelCheck.strips, 7)
      assert.equal(failure.pixelCheck.failure, 'RangeError')
    }
    assert(!output.includes('故障内容'))
    await page.evaluate(() => {
      const canvas = document.querySelector('[data-testid="city"] canvas')
      delete canvas.getContext
      delete canvas.getContext('2d').getImageData
    })
  }
  await page.close()
  log(
    '手机切区按目标市场首帧计时，按钮处理、绘制与测试等待分别记录。另验证画布缺失、读取中断、像素不全、空白和黑屏等七种失败',
  )
}

async function recoverCanvas() {
  const { page, city, calls } = await open(390, 844, false, true)
  const c = city.locator('canvas').first()
  const before = await city.getAttribute('data-camera')
  const pixels = () =>
    c.evaluate((canvas) => {
      const context = canvas.getContext('2d')
      const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data
      const colors = new Set()
      for (let i = 0; i < rgba.length; i += 1132)
        colors.add(((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3))
      return colors.size
    })
  assert((await pixels()) >= 20)
  assert(
    await c.evaluate((canvas) => {
      const allowed = canvas.dispatchEvent(new window.Event('contextlost', { cancelable: true }))
      canvas.setAttribute('width', String(canvas.width))
      return allowed
    }),
    '不能取消画布的原生恢复',
  )
  await expect(city).toHaveAttribute('data-ready', 'false')
  await expect(city).toHaveAttribute('aria-busy', 'true')
  assert.equal(await pixels(), 1)
  await c.evaluate((canvas) => canvas.dispatchEvent(new window.Event('contextrestored')))
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(city).not.toHaveAttribute('aria-busy', 'true')
  assert((await pixels()) >= 20)
  assert.equal(await city.getAttribute('data-camera'), before)
  assert.equal(await city.getAttribute('data-frames'), '2')
  await page.evaluate(() => window.resumeFrames())
  await page.getByTestId('market-HK').click()
  await expect(city).toHaveAttribute('data-ready', 'true')
  assert((await pixels()) >= 20)
  assert.deepEqual(calls, [])
  await page.close()
  log('模拟画布丢失和首帧停滞，恢复像素、行情视角及切换市场通过')
}

async function offlineStudy() {
  const { page, calls, city, loadedCode } = await open(390, 844)
  const notes = [...assets].find((name) => /^assets\/secondSites-[\w-]+\.js$/.test(name))
  assert(notes, '安装包缺少建筑资料')
  await page.getByRole('button', { name: '展开行情' }).click()
  const label = page.getByTestId('label-NVDA')
  const study = page.getByTestId('building-study')
  const edition = study.getByRole('group', { name: '建筑造型' })
  const pref = study.getByRole('checkbox', { name: '街区优先实景取材' })
  const camera = await city.getAttribute('data-camera')
  const height = await label.getAttribute('data-height')
  let requests = 0
  const release = Promise.withResolvers()
  await page.route(/\/assets\/secondShapes-[\w-]+\.js$/, async (route) => {
    requests++
    await release.promise
    await route.fallback()
  })
  try {
    await expect(study.locator('summary')).toContainText('并行算芯塔')
    assert(!loadedCode.has(notes), '展开行情时应只读折叠标题')
    await study.locator('summary').click()
    await expect(study.getByRole('img')).toHaveAccessibleName(/并行算芯塔/)
    assert(loadedCode.has(notes), '打开图鉴时应从本机读取建筑资料')
    assert.equal(requests, 0)
    await edition.getByText('实景取材').click()
    await expect.poll(() => requests).toBe(1)
    await expect(study.getByText('正在打开实景模型…')).toBeVisible()
    await pref.check()
    await expect(label).not.toHaveAttribute('data-site-study', 'true')
    await pref.uncheck()
    await edition.getByText('业务意象').click()
  } finally {
    release.resolve()
  }
  await expect(study.getByRole('img')).toHaveAccessibleName(/并行算芯塔/)
  await pref.check()
  await expect(label).toHaveAttribute('data-site-study', 'true')
  await expect(study.getByRole('img')).toHaveAccessibleName(/三角天窗谷/)
  await expect(study.locator('summary')).toContainText('三角天窗谷')
  await expect(city).toHaveAttribute('data-camera', camera)
  await expect(label).toHaveAttribute('data-height', height)
  assert.equal(requests, 1)
  assert.deepEqual(calls, [])
  await page.close()
  log('实景造型从安装包按需读取一次，等待期间切换造型可撤回，镜头与行情不变')
}

async function missingStudy() {
  const { page, city, calls } = await open(390, 844)
  await page.route(/\/assets\/secondShapes-[\w-]+\.js$/, (route) => route.abort('failed'))
  await page.getByRole('button', { name: '展开行情' }).click()
  const study = page.getByTestId('building-study')
  await study.locator('summary').click()
  const pref = study.getByRole('checkbox', { name: '街区优先实景取材' })
  await pref.check()
  await expect(study).toContainText('实景模型未能载入')
  await expect(page.locator('.study-unavailable')).toBeVisible()
  await expect(city).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('label-NVDA')).not.toHaveAttribute('data-site-study', 'true')
  await pref.uncheck()
  await expect(study.getByRole('img')).toHaveAccessibleName(/并行算芯塔/)
  await expect(page.locator('.study-unavailable')).toHaveCount(0)
  assert.deepEqual(calls, [])
  await page.close()
  log('缺少可选模型包时，保留行情和原有造型，不写入实景标签')
}

async function referenceCounter() {
  const { page, calls } = await open(320, 658)
  await page.goto('/#landmarks-US')
  const query = page.getByLabel('搜索公司或排名')
  await query.fill('TSM')
  await page.locator('.lm-toggle').click()
  const card = page.getByTestId('reference-quote')
  const button = card.getByRole('button')
  await expect(button).toBeInViewport()
  await expect(button).toContainText('TSM · 美元')
  assert.deepEqual(calls, [])
  await button.click()
  await expect(card).toContainText('108.62')
  await expect(card).toContainText('2026-12-18')
  await expect(card).toContainText('日线收盘')
  await expect(card.getByRole('img')).toBeVisible()
  await expect(page.getByTestId('landmark-lookup')).toHaveCount(0)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await button.click()
  await expect(card).toContainText('108.62')
  assert.deepEqual(calls, ['stock/usTSM'])
  await page.close()
  log('手机图鉴主动核对 TSM，只读挂牌与组合隔离，同一交易日短时复用')
}

async function gallery() {
  const { page, city, calls, streams, back } = await open(480, 320)
  await page.goto('/#landmarks-HK')
  const button = page.getByLabel('打开建筑图册')
  const album = page.getByRole('dialog', { name: '建筑图册', exact: true })
  await expect(button).toBeInViewport({ ratio: 1 })
  await button.tap()
  const cards = album.locator('.lg-card')
  await expect(album.locator('canvas[data-paint=drawn]')).toHaveCount(6)
  await expect(cards.first()).toContainText('0700.HK')
  await expect(cards.first()).toBeInViewport({ ratio: 1 })
  await album.getByLabel('查看夜景').tap()
  await expect(album.locator('canvas[data-paint=drawn]')).toHaveCount(6)
  await album.getByLabel('搜索建筑图册').tap()
  const query = album.getByLabel('在本图册内搜索')
  await expect(query).toBeInViewport({ ratio: 1 })
  await query.fill('00939.HK')
  await expect(album.locator('canvas[data-paint=drawn]')).toHaveCount(1)
  await expect(cards).toHaveCount(1)
  await expect(cards.first().locator('small')).toHaveText('0939.HK')
  await expect(cards.first().locator('.lg-rank')).toHaveText('#3')
  await album.getByLabel('清空图册搜索').tap()
  await expect(query).toBeFocused()
  await expect(album.locator('canvas[data-paint=drawn]')).toHaveCount(6)
  await query.fill('干诺道中 50')
  await expect(album.locator('canvas[data-paint=drawn]')).toHaveCount(1)
  await expect(cards.first()).toContainText('干诺石廊')
  await query.fill('ABC不存在的公司')
  await expect(cards).toHaveCount(0)
  await expect(album.getByLabel('跳到图册页')).toHaveCount(0)
  await expect(album.getByRole('button', { name: '返回原页' })).toBeInViewport()
  await album.getByRole('button', { name: '返回原页' }).tap()
  await expect(query).toHaveCount(0)
  await expect(cards.first()).toContainText('0700.HK')
  await expect(album.getByLabel('查看日景')).toBeVisible()
  await back()
  await expect(album).toHaveCount(0)
  await expect(button).toBeFocused()
  await page.getByRole('button', { name: '问 Dottie' }).tap()
  const ask = page.getByLabel('向 Dottie 询问街区')
  await ask.fill('如何按楼找公司？')
  await ask.press('Enter')
  await page
    .getByRole('dialog', { name: 'Dottie · 街区向导' })
    .getByRole('button', { name: '打开建筑图册' })
    .tap()
  await page.setViewportSize({ width: 320, height: 568 })
  await album.getByLabel('跳到图册页').selectOption('83')
  await expect(album.locator('canvas[data-paint=drawn]')).toHaveCount(2)
  await expect(cards.last().locator('.lg-rank')).toHaveText('#500')
  await album.getByLabel('搜索建筑图册').tap()
  await query.fill('＃４')
  await expect(cards.first()).toContainText('1288.HK')
  await album.getByLabel('收起图册搜索').tap()
  await expect(album.getByLabel('跳到图册页')).toHaveValue('83')
  await expect(album.locator('canvas[data-paint=drawn]')).toHaveCount(2)
  const symbol = await cards.last().locator('small').innerText()
  await cards.last().tap()
  await expect(page.getByTestId('landmark-detail')).toContainText(symbol)
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  await expect(page.getByLabel('选择街区')).toHaveValue('19')
  assert.deepEqual(calls, [])
  assert.equal(streams.opened, 0)
  await page.close()
  log('手机图册日夜切换、代码与建筑和排名搜索、系统返回、Dottie 问路和末位定位通过')
}

async function rankShortcut() {
  const { page, calls, table } = await open(568, 320)
  await page.goto('/#landmarks-HK')
  const query = page.getByLabel('搜索公司或排名')
  await query.fill('0700.HK')
  const shortcut = page.getByRole('button', { name: '打开 0700.HK 的行情表' })
  await expect(shortcut).toBeInViewport({ ratio: 1 })
  await shortcut.click()
  await expect(table.getByLabel('搜索全部股票')).toHaveValue('0700.HK')
  await expect(table.getByLabel('查询报价 0700.HK')).toBeVisible()
  await expect(table.getByTestId('stock-hours')).toContainText('香港 05:12')
  await expect(table.getByTestId('stock-hours')).toContainText('全天休市')
  const schedule = table.locator('summary').filter({ hasText: '数据范围与更新时间' })
  await schedule.click()
  await expect(table.getByTestId('clock-HK')).toContainText('12-21 09:30')
  await expect(table.getByTestId('clock-US')).toContainText('常规盘后')
  await schedule.click()
  await table.getByTestId('stock-landmarks').click()
  await expect(query).toHaveValue('0700.HK')
  await expect(shortcut).toBeVisible()
  await page.getByRole('button', { name: '回到第 1 街区' }).click()
  await expect(page.getByTestId('city')).toHaveAttribute('data-other-opacity', '0.5')
  await expect(
    page.getByTestId('landmark-list').getByRole('button', { pressed: true }),
  ).toContainText('0700.HK')
  assert(!calls.some((item) => item.startsWith('stock')))
  await page.close()
  log('手机横屏查找港股，直接打开行情表再回到原楼和所在街区，未请求个股报价')
}
async function landmarkQuote() {
  const { page, calls, table, quoted } = await open(320, 658)
  await page.goto('/#landmarks-US')
  const query = page.getByLabel('搜索公司或排名')
  await query.fill('Apple Park')
  const detail = page.locator('.lm-toggle')
  await detail.click()
  const lookup = page.getByRole('button', { name: '在真实行情表查找 AAPL' })
  await expect(lookup).toBeInViewport()
  assert.deepEqual(calls, [])
  await lookup.click()
  await expect(table.getByLabel('搜索全部股票')).toHaveValue('AAPL')
  const ask = table.getByLabel('查询报价 AAPL')
  await expect(ask).toBeVisible()
  assert(!calls.some((item) => item.startsWith('stock/')))
  await ask.click()
  await expect(quoted('AAPL')).toBeVisible()
  assert.deepEqual(
    calls.filter((item) => item.startsWith('stock/')),
    ['stock/usAAPL'],
  )
  const back = table.getByTestId('stock-landmarks')
  await expect(back).toBeInViewport()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await back.click()
  await expect(lookup).toBeVisible()
  await expect(query).toHaveValue('Apple Park')
  await expect(detail).toHaveAttribute('aria-expanded', 'true')
  await page.close()
  log('手机从图鉴进入对应柜台，点击查询后才取价，返回时保留楼栋')
}

async function assetPractice() {
  const { page, panel, city, calls, streams, button, back } = await open(568, 320)
  await button('跟 Dottie 三步上手').tap()
  await button('聚焦加密资产示例 比特币 BTC').tap()
  const symbol = page.getByTestId('asset-symbol')
  await expect(symbol).toHaveText('BTC')
  const resume = button('继续 Dottie 上手指引')
  await resume.tap()
  await button('查看专业 K 线').tap()
  await expect(page.getByLabel('图表证券')).toHaveValue(/:BTC:/)
  await back()
  await resume.tap()
  const openStudy = button('打开建筑特写')
  await expect(openStudy).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.dt-portrait')).toContainText('铜环圆塔')
  await openStudy.tap()
  const dialog = page.getByRole('dialog', { name: 'BTC · 建筑特写' })
  const model = dialog.getByRole('img')
  await expect(model).toHaveAccessibleName(/铜环圆塔/)
  await expect(dialog).not.toContainText('实景取材')
  await dialog.getByRole('button', { name: '俯看', exact: true }).tap()
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(model).toBeInViewport({ ratio: 0.98 })
  await dialog.getByTitle('向右旋转 45 度').tap()
  await expect(model).toHaveAccessibleName(/45 度/)
  // Close only the topmost window. The tour must keep its third step.
  assert.equal(await page.evaluate(() => window.marketVerseBack()), true)
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(openStudy).toBeInViewport({ ratio: 1 })
  await button('聚焦这栋楼').tap()
  await expect(symbol).toHaveText('BTC')
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  await expect(panel.getByRole('tab', { name: '建筑', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  assert.deepEqual(calls, [])
  assert.equal(streams.opened, 0)
  await page.close()
  log('横屏练习比特币，从图表到铜环圆塔，可转屏、俯看并返回本楼，零联网')
}

async function practice() {
  const { page, panel, city, calls, streams, button, back, loadedCode } = await open(568, 320)
  await button('跟 Dottie 三步上手').click()
  const example = button('聚焦港股示例 腾讯控股 0700.HK')
  await expect(example).toBeInViewport({ ratio: 1 })
  await example.tap()
  const snap = panel.getByTestId('phone-snapshot')
  await expect(snap.locator('b')).toContainText('HKD')
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  await expect(page.getByTestId('asset-symbol')).toHaveText('0700.HK')
  for (const [width, height] of [
    [568, 320],
    [320, 568],
    [480, 320],
    [700, 360],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(snap).toBeInViewport({ ratio: 1 })
    // Both a narrow desk and a tall phone should retain a readable facade.
    // Compare the real backing store with its CSS box after the resize.
    await expect
      .poll(() =>
        city
          .locator('canvas')
          .first()
          .evaluate((el) => {
            const box = el.getBoundingClientRect()
            return (
              el.width >= box.width - 1 &&
              el.height >= box.height - 1 &&
              el.width * el.height <= 352000 &&
              box.width > 100 &&
              box.height > 100
            )
          }),
      )
      .toBe(true)
    assert(
      await panel
        .getByTestId('asset-symbol')
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    )
    await expect(page.getByTestId('reset-camera')).toBeInViewport({ ratio: 1 })
    await expect
      .poll(() =>
        page.evaluate(() => {
          const box = (selector) => document.querySelector(selector).getBoundingClientRect()
          const card = box('#market-asset-panel'),
            title = box('.city-title'),
            camera = box('.camera'),
            tabs = box('.asset-tabs')
          const apart = (a, b) =>
            a.right <= b.left + 0.5 ||
            b.right <= a.left + 0.5 ||
            a.bottom <= b.top + 0.5 ||
            b.bottom <= a.top + 0.5
          return (
            apart(card, title) &&
            apart(card, camera) &&
            apart(camera, title) &&
            tabs.bottom <= card.bottom + 1
          )
        }),
      )
      .toBe(true)
  }
  const shortcut = button('专业 K 线')
  await expect(shortcut).toBeInViewport({ ratio: 1 })
  await shortcut.tap()
  await expect(page.getByLabel('图表证券')).toHaveValue(/:0700\.HK:/)
  const plot = page.getByTestId('pro-plot')
  const values = page.getByTestId('pro-values')
  const axis = plot.locator('.pc-axis time')
  await expect(plot).toBeInViewport({ ratio: 1 })
  const end = await values.locator('time').innerText()
  await expect(axis.last()).toHaveText(end)
  const start = await axis.first().innerText()
  assert.notEqual(start, end)
  await plot.press('ArrowLeft')
  const selected = await values.locator('time').innerText()
  assert.notEqual(selected, end)
  for (const [width, height] of [
    [480, 320],
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(plot).toBeInViewport({ ratio: 1 })
    await expect(values).toBeInViewport({ ratio: 1 })
    await expect(values.locator('time')).toHaveText(selected)
    await expect(axis.first()).toHaveText(start)
    await expect(axis.last()).toHaveText(end)
  }
  await back()
  await expect(snap).toBeVisible()
  const resume = button('继续 Dottie 上手指引')
  await resume.tap()
  const lesson = page.getByRole('group', { name: '选择要定位的价格，单位 HKD' })
  await expect(lesson.getByRole('button')).toHaveCount(4)
  for (const [w, h] of [
    [320, 568],
    [480, 320],
    [568, 320],
    [390, 844],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await expect(lesson).toBeInViewport({ ratio: 1 })
    await expect(button('查看专业 K 线')).toBeInViewport({ ratio: 1 })
    const lowest = lesson.getByRole('button', { name: /最低/ })
    await lowest.tap()
    await expect(lowest).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.dt-candle p strong')).toContainText('最低价')
    await lesson.getByRole('button', { name: /最高/ }).tap()
    await expect(lowest).toHaveAttribute('aria-pressed', 'false')
  }
  const [openPrice, highPrice, closePrice, lowPrice] = await lesson
    .locator('strong')
    .allTextContents()
  await button('查看专业 K 线').tap()
  await expect(page.getByLabel('图表证券')).toHaveValue(/:0700\.HK:/)
  await expect(values.locator('time')).toHaveText(end)
  assert.deepEqual((await values.locator('span b').allTextContents()).slice(0, 4), [
    openPrice,
    highPrice,
    lowPrice,
    closePrice,
  ])
  await back()
  await resume.tap()
  await expect(page.locator('.dt-portrait')).toContainText('0700.HK')
  await button('聚焦这栋楼').tap()
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  assert.deepEqual(calls, [])
  assert.equal(streams.opened, 0)
  assert(![...loadedCode].some((name) => /^assets\/storage-[\w-]+\.js$/.test(name)))
  await page.close()
  log('横屏从 Dottie 练习聚焦港股，转屏保留报价与控制栏，读图后回到同一栋楼')
}

async function onboard() {
  const { page, city, panel, calls, streams, button, back, loaded, loadedCode } = await open(
    390,
    844,
    true,
  )
  await button('跟 Dottie 三步上手').click()
  const map = page.getByRole('group', { name: '选择上手步骤' }).getByRole('button')
  const guide = page.getByTestId('dottie')
  const models = guide.locator('canvas.dt-sample[data-sample]')
  await expect(models).toHaveCount(4)
  assert.deepEqual(await models.evaluateAll((nodes) => nodes.map((node) => node.dataset.sample)), [
    'NVDA',
    '0700.HK',
    '600519.SH',
    'BTC',
  ])
  await expect(guide.getByRole('button', { name: /聚焦港股示例/ })).toBeInViewport({ ratio: 0.99 })
  await map.last().click()
  await expect(guide.locator('.dt-portrait')).toContainText('并行算芯塔')
  const option = guide.getByRole('checkbox', { name: '街区优先实景取材', exact: true })
  await expect(option).not.toBeChecked()
  await option.check()
  await expect(guide.locator('.dt-portrait')).toContainText('三角天窗谷')
  await expect(guide.locator('.dt-study canvas')).toHaveAttribute('width', '640')
  const expand = guide.getByRole('button', { name: '打开建筑特写' })
  await expand.click()
  const view = page.getByRole('dialog', { name: 'NVDA · 建筑特写' })
  await view.getByRole('button', { name: '楼顶' }).click()
  await expect(view.getByRole('img')).toHaveAccessibleName(/三角天窗谷.*楼顶/)
  await view.getByRole('button', { name: '业务意象' }).click()
  await expect(view.getByRole('img')).toHaveAccessibleName(/并行算芯塔.*楼顶/)
  assert.equal(await page.evaluate(() => window.marketVerseBack()), true)
  await expect(view).toHaveCount(0)
  await expect(guide).toBeVisible()
  await expect(expand).toBeFocused()
  await expect(option).toBeChecked()
  await expect(button('聚焦这栋楼')).toBeInViewport({ ratio: 1 })
  await option.uncheck()
  await map.first().click()
  await button('打开行情表').click()
  await page.getByRole('dialog').getByRole('searchbox').fill('AAPL')
  await page.locator('.qt-asset').filter({ hasText: 'AAPL' }).click()
  const next = button('继续 Dottie 上手指引')
  await next.click()
  await button('查看专业 K 线').click()
  await expect(page.getByLabel('图表证券')).toHaveValue(/:AAPL:/)
  await back()
  await next.click()
  await expect(guide.locator('.dt-portrait')).toContainText('AAPL')
  await expect(guide.locator('.dt-portrait')).not.toContainText('NVDA')
  await button('聚焦这栋楼').click()
  await expect(city).toHaveAttribute('data-other-opacity', '0.5')
  await expect(panel.getByRole('tab', { name: '建筑' })).toHaveAttribute('aria-selected', 'true')
  await page.getByTestId('reset-camera').click()
  await expect(city).toHaveAttribute('data-other-opacity', '1')
  await page.reload()
  await loaded()
  await expect(next).toHaveCount(0)
  await expect(button('跟 Dottie 三步上手')).toHaveCount(0)
  const databaseLoaded = () =>
    [...loadedCode].some((name) => /^assets\/storage-[\w-]+\.js$/.test(name))
  assert(!databaseLoaded(), '三步上手、看行情和聚焦大楼无需载入账本数据库')
  await page.evaluate(() => {
    const open = window.indexedDB.open
    window.cityDatabaseOpens = 0
    window.indexedDB.open = function (...args) {
      window.cityDatabaseOpens++
      return open.apply(this, args)
    }
  })
  await button('Dottie').first().click()
  await button('本机核对').click()
  await page.getByLabel('向 Dottie 提交行情问题').fill('怎么打开显示设置？')
  await button('查看指引').click()
  await expect(page.getByTestId('dottie')).toContainText('轻量模式')
  assert(!databaseLoaded(), '本机核对指引无需载入账本数据库')
  const localPrompt = page.getByLabel('向 Dottie 提问', { exact: true })
  const building = (await page.getByTestId('asset-symbol').innerText()).trim()
  await localPrompt.fill('这栋楼的高度为什么会变？')
  await localPrompt.press('Enter')
  const sketch = page.getByTestId('dottie-height')
  await expect(sketch.locator('summary')).toContainText('看当前的 ' + building)
  await sketch.locator('summary').tap()
  await expect(sketch.locator('.dh-pair rect')).toHaveCount(2)
  await expect(sketch.locator('dl dd')).toHaveCount(4)
  await expect(sketch).toContainText('模拟')
  const target = await sketch.locator('dd').nth(1).innerText()
  await sketch.getByRole('button', { name: '查看 ' + building + ' 的建筑' }).tap()
  const record = page.getByTestId('growth-why')
  await expect(record.locator('summary')).toBeFocused()
  await expect(record.locator('summary')).toBeInViewport()
  await expect(record.locator('dl')).toBeVisible()
  await expect(
    record.getByText('目标楼高', { exact: true }).locator('..').locator('dd'),
  ).toContainText(target + ' · ')
  await expect(page.getByTestId('asset-symbol')).toHaveText(building)
  await button('收起行情').tap()
  assert(!databaseLoaded(), '解读市场楼高无需访问个人账本')
  await button('Dottie').first().click()
  await localPrompt.fill('港股今天开市了吗')
  await localPrompt.press('Enter')
  await expect(page.getByTestId('clock-HK')).toContainText('全天休市')
  await expect(sketch).toHaveCount(0)
  assert(!databaseLoaded(), '查询市场时钟无需载入账本数据库')
  assert.equal(await page.evaluate(() => window.cityDatabaseOpens), 0)
  assert(!(await page.evaluate(() => JSON.stringify(localStorage).includes('怎么打开显示设置'))))
  await back()
  await page.evaluate(() => {
    window.webkit = {
      messageHandlers: {
        citySave: {
          postMessage(value) {
            window.sampleBackup = value
          },
        },
      },
    }
  })
  await button('我的帝国').first().click()
  await page.getByTestId('export').click()
  await page.waitForFunction(() => window.sampleBackup)
  const exported = await page.evaluate(() => window.sampleBackup)
  assert.match(exported, /^json:[A-Za-z\d+/]+={0,2}$/)
  const sample = JSON.parse(Buffer.from(exported.slice(5), 'base64').toString())
  assert.equal(typeof sample, 'object')
  assert(JSON.stringify(sample).includes('AAPL'))
  assert(databaseLoaded(), '进入个人城市后仍须可用本机账本和快照导出')
  assert((await page.evaluate(() => window.cityDatabaseOpens)) > 0)
  assert.deepEqual(calls, [])
  assert.equal(streams.opened, 0)
  await page.close()
  log('手机离线指引、问答跳转、恢复视角、导出示例城市通过')
}
async function unverifiedClose() {
  const { page, panel, table, settings, button, venue, ask, quoted, calls, back } = await open(
    320,
    568,
  )
  await page.clock.setFixedTime(new Date('2026-12-18T16:00:00Z'))
  settings.badPrevious = true
  await page.getByTestId('live').click()
  await venue(0)
  await ask('MSFT')
  await expect(table).toContainText('日线有缺口')
  const comparison = table.getByTestId('table-trace')
  await expect(comparison).toContainText('历史收盘比较')
  await expect(comparison.getByRole('img')).toHaveAccessibleName(
    /MSFT · 2 个连续收盘点，2026-12-15 至 2026-12-16/,
  )
  await expect(comparison.locator('polyline')).toHaveAttribute('points', /^[^ ]+ [^ ]+$/)
  await quoted('MSFT').click()
  const summary = page.getByTestId('phone-snapshot')
  await expect(summary).toContainText('盘中参考')
  await expect(summary).toContainText('2026-12-18')
  await expect(summary).not.toContainText('收盘比较')
  await expect(summary.getByTestId('close-trace')).toHaveCount(0)
  await panel.getByRole('tab', { name: '图表' }).click()
  const boundary = '2026-12-17 收盘未核实，图表截至 2026-12-16'
  await expect(panel).toContainText(boundary)
  await button('专业 K 线').click()
  const chart = page.getByTestId('pro-chart')
  await expect(chart).toContainText(boundary)
  const slider = chart.getByRole('slider', { name: 'MSFT 开高低收' })
  await expect(slider).toHaveAttribute('aria-valuemax', '2')
  await expect(slider).toHaveAttribute('aria-valuetext', /2026-12-16.*收 103\.00/)
  const headline = page.locator('.analysis-desk .desk-price')
  await expect(headline).toContainText('盘中参考')
  await expect(headline).not.toContainText('00:00:00')
  for (const [width, height] of [
    [320, 568],
    [480, 320],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(chart.locator('.pc-warning')).toBeInViewport({ ratio: 1 })
    await expect(slider).toBeInViewport({ ratio: 1 })
    await expect(slider.locator('.pc-axis time').last()).toHaveText('2026-12-16')
  }
  await back()
  await button('收起行情').click()
  await button('Dottie').first().click()
  await button('本机核对').click()
  const prompt = page.getByLabel('向 Dottie 提交行情问题')
  const answer = page.locator('.da-answer')
  await prompt.fill('昨天的收盘价上涨了吗？')
  await button('开始解读').click()
  await expect(answer).toContainText(boundary)
  await expect(answer).not.toContainText('收盘价下跌')
  await prompt.fill('最后一个收盘价比前一天上涨了还是下跌了？')
  await button('开始解读').click()
  await expect(answer).toContainText('收盘价下跌')
  await expect(answer).toContainText('截至 2026-12-16')
  assert.deepEqual(
    calls.filter((c) => c.startsWith('stock')),
    ['stock/usMSFT'],
  )
  await page.close()
  log('盘中前收未核实，专业图表、简图与 Dottie 一致保留最近连续两根日 K')
}

async function single(width, height, index, symbol, route, currency) {
  const { page, table, panel, city, button, venue, ask, quoted, calls, back } = await open(
    width,
    height,
  )
  const filters = button('行业、涨跌与楼高')
  await filters.click()
  await expect(filters).toHaveAttribute('aria-expanded', 'true')
  await filters.click()
  await page.getByTestId('live').click()
  await venue(index)
  await ask(symbol)
  const preview = table.getByTestId('table-trace')
  await expect(preview.getByRole('img')).toHaveAccessibleName(
    new RegExp('14 个连续收盘点，2026-12-01 至 2026-12-18'),
  )
  await expect(preview).toContainText('+0.46%')
  await expect(preview).toContainText('复权口径未列')
  assert(await preview.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await quoted(symbol).click()
  await expect(city).toHaveAttribute('data-count', '1')
  const summary = page.getByTestId('phone-snapshot')
  await expect(summary).toContainText('108.62 ' + currency)
  await expect(summary).toContainText('收盘比较+0.46%')
  await expect(summary).toContainText('复权未列')
  await expect(summary).toBeInViewport({ ratio: 0.99 })
  const fits = await page.evaluate(() => {
    const snapshot = document.querySelector('.phone-snapshot')
    const panel = document.querySelector('#market-asset-panel').getBoundingClientRect()
    const camera = document.querySelector('.camera').getBoundingClientRect()
    return (
      snapshot.scrollWidth <= snapshot.clientWidth + 1 &&
      document.documentElement.scrollWidth <= window.innerWidth + 1 &&
      (camera.bottom <= panel.top + 1 || camera.right <= panel.left + 1)
    )
  })
  assert(fits, '行情和镜头按钮重叠或溢出 ' + width)
  const mini = summary.getByTestId('close-trace')
  await expect(mini).toHaveAttribute(
    'aria-label',
    symbol +
      ' 日线收盘，复权口径未列，最近 14 个数据点，从 2026-12-01 的 102.12 到 2026-12-18 的 108.62 ' +
      currency,
  )
  if (width === 390) await expect(mini).toBeInViewport({ ratio: 0.99 })
  if (height <= 510) await expect(mini).toBeHidden()
  const see = button('查看 ' + symbol + ' 的建筑特写')
  await expect(see).toBeInViewport({ ratio: 0.99 })
  const prior = [...calls]
  const price = await summary.innerText()
  await see.tap()
  const architecture = page.getByRole('dialog', { name: symbol + ' · 建筑特写' })
  await expect(architecture.getByRole('img')).toBeVisible()
  await architecture.getByRole('button', { name: '楼顶' }).tap()
  await architecture.getByTitle('切换到夜间模型').tap()
  await expect(architecture.getByRole('img')).toHaveAccessibleName(/夜间.*楼顶/)
  await back()
  await expect(architecture).toHaveCount(0)
  await expect(see).toBeFocused()
  assert.equal(await summary.innerText(), price)
  assert.deepEqual(calls, prior)
  await panel.getByRole('tab', { name: '概览' }).press('ArrowRight')
  await expect(panel.getByRole('tab', { name: '图表' })).toHaveAttribute('aria-selected', 'true')
  await expect(panel).toContainText('MA5 107.62')
  await expect(panel).toContainText('复权口径未列')
  await expect(panel).not.toContainText('未复权')
  await button('专业 K 线').click()
  const chart = page.getByTestId('pro-chart')
  const slider = chart.getByRole('slider', { name: symbol + ' 开高低收' })
  await expect(slider).toHaveAttribute('aria-valuemax', '14')
  await expect(slider).toHaveAttribute('aria-valuetext', /开 105.*高 113.*低 95.*收 108\.62/)
  await expect(page.locator('.analysis-desk .desk-price')).toContainText('日线参考')
  await expect(page.locator('.analysis-desk .desk-price')).not.toContainText('00:00:00')
  await expect(slider).toBeInViewport({ ratio: 1 })
  const quantity = chart.getByRole('button', { name: '成交量', exact: true })
  if (index === 2) await expect(quantity).toBeEnabled()
  else {
    await expect(quantity).toBeDisabled()
    await expect(chart).toContainText('成交量单位未核实')
    await expect(slider).not.toHaveAttribute('aria-valuetext', /，量 /)
  }
  await back()
  await button('分时').click()
  await expect(page.getByRole('dialog')).toContainText('来源未给出成交时分')
  await back()
  await button('收起行情').click()
  await expect(summary).toBeVisible()
  {
    await button('Dottie').first().click()
    const guide = page.getByLabel('向 Dottie 提问', { exact: true })
    await guide.fill('为什么分时不更新？')
    await guide.press('Enter')
    await expect(page.getByTestId('dottie')).toContainText('无法还原分时')
    await expect(button('看日线')).toBeVisible()
    const question = '最后一个收盘价比前一天上涨了还是下跌了？'
    await guide.fill(question)
    await guide.press('Enter')
    const draft = page.getByRole('region', { name: '待核对的行情问题' })
    await expect(draft).toContainText(question)
    await expect(draft).toContainText(symbol)
    await expect(draft.getByRole('button', { name: /AI 解读/ })).toHaveCount(0)
    await draft.getByRole('button', { name: /带到本机核对/ }).click()
    await expect(page.getByLabel('向 Dottie 提交行情问题')).toHaveValue(question)
    await expect(page.getByTestId('dottie-answer')).toHaveCount(0)
    await button('开始解读').click()
    const answer = page.locator('.da-answer')
    await expect(answer).toContainText('未调用模型')
    await expect(answer).toContainText('收盘价上涨')
    if (index !== 2) {
      await expect(answer).not.toContainText('仅有收盘线')
      await expect(answer).not.toContainText('成交量持平')
    } else {
      await expect(answer).toContainText('成交量持平')
      await expect(answer).toContainText('12000')
    }
    await expect(answer).toContainText('108.12')
    await expect(answer).toContainText('108.62')
    await expect(answer).toContainText('涨跌幅 +0.46%')
    const pair = answer.getByTestId('dottie-pair')
    await expect(pair.locator('.da-pair-row')).toHaveCount(2)
    await expect(pair.locator('.da-pair-row').first()).toContainText('108.12')
    await expect(pair.locator('.da-pair-row').last()).toContainText('108.62')
    await expect(pair.locator('.da-delta')).toHaveText('+0.46%')
    assert(await pair.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    if (index !== 2) {
      await page.getByLabel('向 Dottie 提交行情问题').fill('成交量变大了还是缩量了？')
      await button('开始解读').click()
      await expect(answer).toContainText('无法比较放量或缩量')
      await expect(answer).not.toContainText('成交量持平')
    }
  }
  assert.deepEqual(calls.sort(), ['ecb', route])
  await page.close()
  log('手机日线、单楼镜头、分时缺口和无障碍操作通过', symbol, width, height)
}

async function guidedGroup() {
  const { page, table, calls, button, quoted } = await open(320, 568)
  await button('Dottie').first().click()
  const field = page.getByLabel('向 Dottie 提问', { exact: true })
  await field.fill('怎么一次查几只股票？')
  await field.press('Enter')
  await button('试一试 · 查美股苹果和微软').click()
  const list = page.getByRole('list', { name: 'Dottie 找到的股票' })
  await expect(list.locator('strong')).toHaveText(['AAPL', 'MSFT'])
  assert(await list.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  assert.deepEqual(calls, [])
  await button('切到真实行情并核对 2 只').click()
  const modal = page.getByRole('dialog', { name: '美股 · 多股查价' })
  await expect(modal.getByRole('list', { name: '待添加的股票' }).locator('b')).toHaveText([
    'AAPL',
    'MSFT',
  ])
  await modal.getByRole('button', { name: '添加 2 只' }).click()
  assert(!calls.some((s) => s.startsWith('stock')))
  await modal.getByRole('button', { name: '查询 2 只' }).click()
  await expect(modal).toContainText('本次采用 2 / 2')
  await modal.getByRole('button', { name: '返回行情表' }).click()
  await table.getByLabel('搜索全部股票').fill('AAPL')
  await quoted('AAPL').click()
  await expect(page.getByTestId('city')).toHaveAttribute('data-count', '2')
  await button('Dottie').first().click()
  await field.fill('帮我查港股腾讯和阿里')
  await field.press('Enter')
  await expect(list.locator('strong')).toHaveText(['0700.HK', '9988.HK'])
  await button('核对 2 只').click()
  const hk = page.getByRole('dialog', { name: '港股 · 多股查价' })
  await expect(hk.getByRole('list', { name: '待添加的股票' }).locator('b')).toHaveText([
    '0700.HK',
    '9988.HK',
  ])
  assert.equal(await page.evaluate(() => window.marketVerseBack()), true)
  await expect(hk).toHaveCount(0)
  await expect(table).toBeVisible()
  assert.deepEqual(
    calls.filter((s) => s.startsWith('stock')),
    ['stocks/usAAPL/usMSFT'],
  )
  await page.close()
  log('手机向导提出双股清单，手动确认、一次查询及跨市场取消通过')
}
async function manualGroup() {
  const { page, table, quoted, calls } = await open(320, 568)
  await page.getByTestId('live').click()
  const launch = table.getByRole('button', { name: '多股查价' })
  await launch.click()
  const modal = page.getByRole('dialog', { name: '美股 · 多股查价' })
  await expect(modal).toBeVisible()
  assert.equal(await page.evaluate(() => window.marketVerseBack()), true)
  await expect(modal).toHaveCount(0)
  await expect(table).toBeVisible()
  await launch.click()
  const lookup = modal.getByLabel('搜索待查股票')
  await lookup.fill('aapl、AAPL')
  await expect(modal.getByRole('alert')).toContainText('重复')
  await lookup.fill('aapl、msft')
  await expect(modal.getByRole('list', { name: '待添加的股票' }).locator('b')).toHaveText([
    'AAPL',
    'MSFT',
  ])
  assert(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await modal.getByRole('button', { name: '添加 2 只' }).click()
  await expect(modal.getByLabel('移除 MSFT')).toBeVisible()
  await modal.getByLabel('移除 MSFT').click()
  await lookup.fill('MSFT')
  await modal.locator('.sg-options button').filter({ hasText: 'MSFT' }).first().click()
  assert(!calls.some((c) => c.startsWith('stock')))
  await modal.getByRole('button', { name: '查询 2 只' }).click()
  await expect(modal).toContainText('本次采用 2 / 2')
  await expect(modal).toContainText('108.62 USD')
  await expect(modal).toContainText('102.00 USD')
  assert(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await modal.getByRole('button', { name: '返回行情表' }).click()
  for (const code of ['AAPL', 'MSFT']) {
    await table.getByLabel('搜索全部股票').fill(code)
    await expect(quoted(code)).toBeVisible()
  }
  assert.deepEqual(
    calls.filter((s) => s.startsWith('stock')),
    ['stocks/usAAPL/usMSFT'],
  )
  await quoted('MSFT').click()
  await expect(page.getByTestId('city')).toHaveAttribute('data-count', '2')
  await expect(page.getByTestId('phone-snapshot')).toContainText('102.00 USD')
  await page.close()
  log('手机手动多股询价、返回、两楼更新、单次请求验证通过')
}
async function guideDirectory() {
  const { page, table, calls, button, back, loadedCode } = await open(320, 568)
  const ask = async (question) => {
    await button('Dottie').first().tap()
    const field = page.getByLabel('向 Dottie 提问', { exact: true })
    await field.fill(question)
    await field.press('Enter')
    const guide = page.getByTestId('dottie')
    await expect(guide).toContainText('搜索词留在手机上')
    await expect(guide).toContainText('扩大搜索')
    await expect(guide).toContainText('查日线')
  }
  await ask('搜不到股票代码怎么办？')
  await expect(
    page.getByTestId('dottie').getByRole('button', { name: '打开手机选股', exact: true }),
  ).toHaveCount(0)
  assert.deepEqual(calls, [])
  await back()
  await page.getByTestId('live').tap()
  await expect(table).toBeVisible()
  await back()
  await ask('如何查精选以外的股票？')
  await page.getByTestId('dottie').getByRole('button', { name: '打开手机选股', exact: true }).tap()
  await expect(table).toBeVisible()
  assert(![...loadedCode].some((name) => name.includes('DirectorySheet')))
  const expand = table.getByLabel('扩大搜索，查看公开目录')
  await expand.tap()
  const sheet = page.locator('dialog.outside-sheet')
  await expect(sheet).toContainText('查找精选以外的股票')
  assert(calls.every((r) => r === 'ecb'))
  let resume
  const release = new Promise((resolve) => {
    resume = resolve
  })
  let count = 0
  await page.route('**/__feed/catalog/US', async (r) => {
    const url = new URL(r.request().url())
    assert.equal(url.origin, origin)
    assert.equal(url.search, '')
    count++
    if (count === 1) await release
    await r.fulfill({ status: 429, headers: { 'Retry-After': '45' }, body: '' })
  })
  const load = sheet.getByRole('button', { name: '读取美股目录' })
  await load.tap()
  await expect.poll(() => count).toBe(1)
  await sheet.getByText('取消读取').tap()
  await expect(load).toBeVisible()
  await load.tap()
  await expect(sheet).toContainText('45 秒后重试')
  resume()
  await load.tap()
  await expect(sheet).toContainText('45 秒后重试')
  assert.equal(count, 2)
  await sheet.getByTitle('关闭', { exact: true }).tap()
  await expect(expand).toBeFocused()
  await back()
  await page.unrouteAll({ behavior: 'wait' })
  await page.close()
  log('Dottie 引导到扩展目录，取消读取和限流后不额外发起请求')
}

async function phoneExpansion() {
  const head =
    'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares'
  const files = {
    US: [
      head,
      ...Array.from(
        { length: 2100 },
        (_, i) =>
          'Y|XV' +
          i +
          '|North Gate Technology & Manufacturing Company ' +
          i +
          ' Common Stock|Q|Q|N|100|N|N||XV' +
          i +
          '|N',
      ),
      'File Creation Time: 1218202616:00|||||||||||',
    ].join('\r\n'),
    HK: [
      'symbol,name,summary,currency,sector,industry_group,industry,exchange,mic,market,country,state,city,zipcode,website,market_cap,isin,cusip,figi,composite_figi,shareclass_figi,cik,lei,delisted',
      ...Array.from({ length: 580 }, (_, i) => {
        const row = Array(24).fill('')
        Object.assign(row, {
          0: String(11500 + i) + '.HK',
          1: 'Harbour Holdings ' + i + ' Limited',
          3: 'HKD',
          7: 'HKG',
          8: 'XHKG',
          23: 'False',
        })
        return row.join(',')
      }),
    ].join('\n'),
    CN: JSON.stringify({
      stockList: Array.from({ length: 2700 }, (_, i) => ({
        code: String(925000 + i),
        zwjc: '青山示例' + i,
        category: 'A股',
      })),
    }),
  }
  for (const [w, h, m, word, symbol, key, unit] of [
    [320, 568, 'CN', '青山示例2', '925002.BJ', 'bj925002', 'CNY'],
    [390, 844, 'HK', 'HK11502', '11502.HK', 'hk11502', 'HKD'],
    [568, 320, 'US', 'xv2', 'XV2', 'usXV2', 'USD'],
    [480, 320, 'HK', '11502', '11502.HK', 'hk11502', 'HKD'],
    [780, 1024, 'US', 'xv2', 'XV2', 'usXV2', 'USD'],
  ]) {
    const { page, table, venue, calls, loadedCode } = await open(w, h)
    const paths = []
    let invalid = w === 320
    await page.route('**/__feed/**', async (route) => {
      const req = route.request(),
        u = new URL(req.url())
      const path = u.pathname.slice('/__feed/'.length)
      if (!['catalog/' + m, 'counter/' + key].includes(path)) return route.fallback()
      assert.equal(u.origin, origin)
      assert.equal(req.method(), 'GET')
      assert(!u.search && !req.postData())
      assert(!['authorization', 'cookie', 'referer'].some((k) => req.headers()[k]))
      paths.push(path)
      if (path === 'catalog/' + m) {
        assert(routes.has(path))
        if (invalid) {
          invalid = false
          return route.fulfill({ status: 502, body: '' })
        }
        return route.fulfill({ contentType: 'text/plain; charset=utf-8', body: files[m] })
      }
      return route.fulfill({
        json: { ok: true, endpoint: 'quote', symbol: key, data: days('stock/' + key) },
      })
    })
    await page.getByTestId('live').tap()
    await venue(['US', 'HK', 'CN'].indexOf(m))
    const search = table.getByLabel('搜索全部股票')
    const expand = table.getByLabel('扩大搜索，查看公开目录')
    await search.fill(word)
    await expect(expand).toBeVisible()
    assert(![...loadedCode].some((name) => name.includes('DirectorySheet')))
    await expand.tap()
    const sheet = page.locator('dialog.outside-sheet')
    const close = sheet.getByTitle('关闭', { exact: true })
    const load = sheet.getByRole('button', { name: /^读取/ })
    await expect(sheet).toContainText('仅保存本次会话')
    await expect(close).toBeInViewport({ ratio: 0.98 })
    assert.deepEqual(paths, [])
    if (invalid) {
      await load.tap()
      await expect(sheet).toContainText('无法核实完整目录')
    }
    await load.tap()
    const filter = sheet.getByLabel('搜索扩展目录')
    await expect(filter).toHaveValue(word)
    const list = sheet.getByTestId('extra-rows')
    await expect(list.locator('strong').first()).toHaveText(symbol)
    await filter.fill('不存在的公司')
    await expect(list).toContainText('没有找到匹配项')
    await list.getByText('清除搜索').tap()
    const next = sheet.getByRole('button', { name: '下一页', exact: true })
    await next.tap()
    await expect(sheet.locator('.outside-pages span')).toHaveText(/^2 \/ /)
    await filter.fill(word)
    const ask = list.getByRole('button', { name: '查日线 ' + symbol, exact: true })
    await expect(ask).toBeInViewport({ ratio: 0.98 })
    await expect(close).toBeInViewport({ ratio: 0.98 })
    assert(paths.every((p) => p === 'catalog/' + m))
    await ask.tap()
    const receipt = sheet.getByTestId('extra-receipt')
    await expect(receipt).toContainText('108.62')
    await expect(receipt).toContainText(unit)
    await expect(receipt).toContainText('2026-12-18')
    await expect(receipt).toContainText('参考价')
    await expect(receipt.getByTestId('table-trace')).toContainText('复权口径未列')
    await expect(receipt.getByTestId('table-trace')).toBeInViewport({ ratio: 0.98 })
    const bars = receipt.getByRole('region', { name: '已收盘日线' })
    await expect(bars).toContainText('14 个收盘日')
    await expect(bars.locator('dd')).toHaveText(['105.00', '113.00', '95.00', '108.62'])
    await expect(bars.getByLabel('后一收盘日')).toBeDisabled()
    await bars.getByLabel('前一收盘日').tap()
    await expect(bars).toContainText('2026-12-17')
    await expect(bars.locator('dd').last()).toHaveText('108.12')
    await expect(bars.getByRole('slider')).toHaveAttribute('aria-valuetext', '2026-12-17')
    await bars.getByLabel('后一收盘日').tap()
    await expect(bars.locator('dd').last()).toHaveText('108.62')
    await bars.getByRole('slider').press('Home')
    await expect(bars.getByRole('slider')).toHaveAttribute('aria-valuetext', '2026-12-01')
    await expect(bars.getByLabel('前一收盘日')).toBeDisabled()
    await expect(bars.locator('dd').last()).toHaveText('102.12')
    await bars.getByRole('slider').press('End')
    await expect(bars.locator('dd').last()).toHaveText('108.62')
    assert.equal(await sheet.evaluate((el) => el.scrollWidth - el.clientWidth), 0)
    assert.equal(paths.at(-1), 'counter/' + key)
    await sheet.getByText('返回查询结果').tap()
    await expect(ask).toBeFocused()
    await expect(filter).toHaveValue(word)
    await ask.tap()
    await expect(receipt).toBeVisible()
    assert.equal(paths.filter((p) => p.startsWith('counter/')).length, 1)
    if (w === 390) {
      await page.clock.setFixedTime(new Date(start + 60001))
      await expect(sheet).toContainText('价格已收起')
      await expect(receipt).toHaveCount(0)
      await sheet.getByText('返回查询结果').tap()
      await page.clock.setFixedTime(new Date(start + 900001))
      await expect(sheet).toContainText('目录已过期')
      await expect(ask).toHaveCount(0)
      await load.tap()
      await expect(ask).toBeVisible()
    }
    assert.equal(await page.evaluate(() => window.marketVerseBack()), true)
    await expect(sheet).toHaveCount(0)
    await expect(expand).toBeFocused()
    await expect(search).toHaveValue(word)
    await expect(table).toBeVisible()
    assert(calls.every((path) => path === 'ecb'))
    await page.close()
  }
  log('扩展股票目录通过会话、回退、过期和单股查询校验')
}

async function phoneReceipt() {
  for (const [w, h, symbol, index] of [
    [320, 568, '600519.SH', 2],
    [390, 844, '0700.HK', 1],
    [568, 320, 'AAPL', 0],
    [480, 320, 'AAPL', 0],
    [780, 1024, 'AAPL', 0],
  ]) {
    const { page, table, venue, calls } = await open(w, h)
    await page.getByTestId('live').tap()
    await venue(index)
    const search = table.getByLabel('搜索全部股票')
    await search.fill(symbol)
    const find = table.getByLabel('查询报价 ' + symbol)
    await find.tap()
    const card = table.locator('article.phone-stock').filter({ hasText: symbol }).first()
    const close = page.getByRole('dialog').getByTitle('关闭', { exact: true })
    await expect(card.getByTestId('table-trace')).toContainText('复权口径未列')
    await expect(card).toBeInViewport({ ratio: 0.98 })
    await expect(close).toBeInViewport({ ratio: 0.99 })
    await expect(table.getByLabel('股票下一页')).toHaveCount(0)
    const layout = await card.evaluate((c) => {
      const header = c.closest('.modal').querySelector('.panel-top').getBoundingClientRect()
      const area = c.closest('.stk-scroll').getBoundingClientRect()
      const rect = c.getBoundingClientRect()
      const retry = c.querySelector('.phone-again').getBoundingClientRect()
      const united = [...c.querySelectorAll('.phone-trend small span,.phone-date span span')].every(
        (e) => {
          const style = window.getComputedStyle(e)
          return e.getBoundingClientRect().height <= parseFloat(style.lineHeight) + 2
        },
      )
      return {
        united,
        top: Math.floor(rect.top - Math.max(area.top, header.bottom)),
        bottom: Math.floor(Math.min(window.innerHeight, area.bottom) - rect.bottom),
        again: retry.height >= 40 && retry.width >= 44,
        fits:
          c.scrollWidth <= c.clientWidth + 1 &&
          document.documentElement.scrollWidth <= window.innerWidth + 1,
      }
    })
    assert(
      layout.united && layout.again && layout.top >= -1 && layout.bottom >= -1 && layout.fits,
      '单股回执 ' + w + ' ' + JSON.stringify(layout),
    )
    await table.locator('summary').filter({ hasText: '数据范围与更新时间' }).tap()
    await table.getByTestId('clock-HK').scrollIntoViewIfNeeded()
    await expect(close).toBeInViewport({ ratio: 0.99 })
    await close.tap()
    await expect(table).toHaveCount(0)
    assert.equal(calls.filter((c) => c.startsWith('stock')).length, 1)
    await page.close()
    log('单股报价、日期和再查按钮完整可见，收起入口不随内容滚出', w, h)
  }
  const { page, table, venue } = await open(568, 320)
  await page.getByTestId('live').tap()
  await venue(0)
  const search = table.getByLabel('搜索全部股票')
  await search.fill('AAPL')
  let release
  const barrier = new Promise((done) => {
    release = done
  })
  await page.route('**/__feed/stock/usAAPL', async (route) => {
    await barrier
    await route.fallback()
  })
  await table.getByLabel('查询报价 AAPL').tap()
  await expect(table).toContainText('正在查询 AAPL')
  await search.tap()
  await search.press('Home')
  await search.evaluate((el) => {
    el.closest('.modal').scrollTop = 0
  })
  release()
  await expect(table.getByTestId('table-trace')).toContainText('+0.46%')
  await expect(search).toBeFocused()
  assert.equal(await search.evaluate((el) => el.closest('.modal').scrollTop), 0)
  await page.close()
  log('主动编辑时迟到的行情不会抢走焦点或滚动列表')
}

async function phoneSearchRecovery() {
  const { page, table, calls, venue } = await open(320, 568)
  await page.getByTestId('live').click()
  await venue(0)
  const field = table.getByLabel('搜索全部股票')
  const state = table.getByRole('group', { name: '报价状态' })
  const hint = table.locator('.stk-empty')
  await field.fill('AAPL')
  await expect(table.getByLabel('查询报价 AAPL')).toBeVisible()
  await state.getByRole('button', { name: '有报价' }).click()
  await expect(hint).toContainText('隐藏了 1 只')
  const reset = hint.getByRole('button', { name: '保留搜索词，清除筛选' })
  await reset.click()
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('AAPL')
  await expect(table.getByLabel('查询报价 AAPL')).toBeVisible()
  await table.getByLabel('股票行业').selectOption({ index: 1 })
  if (!(await hint.count())) await table.getByLabel('股票行业').selectOption({ index: 2 })
  await reset.click()
  await expect(table.getByLabel('股票行业')).toHaveValue('')
  await expect(field).toHaveValue('AAPL')
  await field.fill('X-NOT-IN-THE-PHONE-LIST')
  await expect(hint).toContainText(/美股精选的 \d+ 只股票/)
  await expect(hint).not.toContainText(/退市|网关|转板|更名/)
  await hint.getByRole('button', { name: '修改搜索词' }).click()
  await expect(field).toBeFocused()
  assert(
    await field.evaluate((el) => el.selectionStart === 0 && el.selectionEnd === el.value.length),
  )
  await field.fill('NEM')
  await expect(table.getByLabel('查询报价 NEM')).toBeVisible()
  await state.getByRole('button', { name: '自选' }).click()
  await expect(hint).toContainText('隐藏了 1 只')
  await expect(table.getByText('NEM · 只读挂牌')).toHaveCount(0)
  await reset.click()
  await venue(1)
  await field.fill('TSM')
  await expect(table.getByText('TSM · 只读挂牌')).toHaveCount(0)
  await field.fill('hk00700')
  await expect(table.getByLabel('查询报价 0700.HK')).toBeVisible()
  await venue(0)
  await field.fill('pbr-a')
  await expect(table.getByRole('button', { name: '在图鉴查看 PBR.A' })).toBeVisible()
  await field.fill('TSM')
  const go = table.getByRole('button', { name: '在图鉴查看 TSM' })
  await expect(go).toBeVisible()
  assert(await table.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await go.click()
  await expect(page.getByTestId('landmark-detail')).toContainText('TSM')
  const card = page.getByTestId('reference-quote')
  await expect(card.getByRole('button')).toContainText('TSM · 美元')
  assert.deepEqual(
    calls.filter((c) => c.startsWith('stock')),
    [],
  )
  await card.getByRole('button').click()
  await expect(card).toContainText('108.62')
  await page.getByTitle('返回市场', { exact: true }).click()
  await expect(field).toHaveValue('TSM')
  await expect(go).toBeVisible()
  assert.deepEqual(
    calls.filter((c) => c.startsWith('stock')),
    ['stock/usTSM'],
  )
  await page.close()
  log('手机精选目录缺项、保留搜索词清筛选和按代码进入只读图鉴及返回通过')
}

async function watchSelection() {
  const { page, button, table, venue, calls, back, quoted } = await open(320, 670)
  await page.getByTestId('live').click()
  for (const [index, symbol] of [
    [0, 'AAPL'],
    [1, '0700.HK'],
    [2, '600519.SH'],
  ]) {
    await venue(index)
    await table.getByLabel('搜索全部股票').fill(symbol)
    await table.getByLabel('加入自选 ' + symbol).click()
  }
  await back()
  await button('自选列表').click()
  const watch = page.getByTestId('watchlist')
  await expect(watch).toContainText('0 / 3 有报价')
  await watch.getByLabel('自选市场').selectOption('HK')
  await expect(watch.getByTestId('watch-row')).toHaveCount(1)
  await watch.getByTitle('核对挂牌 0700.HK').click()
  await expect(table.getByLabel('搜索全部股票')).toHaveValue('0700.HK')
  await expect(table.getByLabel('查询报价 0700.HK')).toBeVisible()
  assert.deepEqual(calls, ['ecb'])
  await table.getByLabel('查询报价 0700.HK').click()
  await quoted('0700.HK').click()
  await button('自选列表').click()
  await expect(watch).toContainText('1 / 3 有报价')
  await expect(watch).toContainText('108.62')
  await expect(watch).toContainText('交易日参考')
  await expect(watch).not.toContainText('00:00:00 UTC')
  assert(await watch.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await back()
  assert.deepEqual(calls.sort(), ['ecb', 'stock/hk00700'])
  await page.close()
  log('手机跨市场自选保留原挂牌，明确点查价后只取一只港股，不用零时替代成交时间')
}
async function compare() {
  const { page, panel, table, ask, quoted, venue, calls, back } = await open()
  await page.getByTestId('live').click()
  for (const symbol of ['MSFT', 'AAPL']) {
    await ask(symbol)
    await expect(quoted(symbol)).toBeVisible()
  }
  await venue(1)
  await ask('0700.HK')
  await expect(table).toContainText('0700.HK · 公开行情限流，请在 61 秒后手动重试')
  assert(!calls.includes('stock/hk00700'))
  await venue(0)
  await table.getByLabel('搜索全部股票').fill('AAPL')
  await quoted('AAPL').click()
  await panel.getByRole('tab', { name: '图表' }).click()
  await panel.getByRole('button', { name: '对比', exact: true }).click()
  const result = page.getByRole('dialog')
  await expect(result).toContainText('按共同的收盘日对比')
  await expect(result).toContainText('13 个共同点')
  await expect(result).toContainText('复权口径未列')
  await expect(result).toContainText('+6.37%')
  await expect(result).toContainText('-5.99%')
  await back()
  assert.deepEqual(calls.sort(), ['ecb', 'stock/usAAPL', 'stock/usMSFT'])
  await page.close()
  log('同一分钟三地共用频率限制，缺日按交集比较通过')
}

async function throttle() {
  const { page, table, settings, ask, venue, calls, quoted } = await open()
  await page.getByTestId('live').click()
  settings.retry = 105
  await ask('AAPL')
  await expect(table).toContainText('AAPL · 公开行情限流，请在 105 秒后手动重试')
  settings.retry = 0
  await page.clock.setFixedTime(new Date(start + 65000))
  await expect(table.getByRole('timer')).toContainText('40 秒后手动重试')
  assert.equal(calls.filter((s) => s.startsWith('stock')).length, 1)
  await venue(1)
  await ask('0700.HK')
  await expect(table).toContainText('0700.HK · 公开行情限流，请在 40 秒后手动重试')
  assert(!calls.includes('stock/hk00700'))
  await page.clock.setFixedTime(new Date(start + 106000))
  await expect(table).toContainText('建议等待时间已到，可手动重试')
  assert(!calls.includes('stock/hk00700'))
  await ask('0700.HK')
  await expect(quoted('0700.HK')).toBeVisible()
  assert.deepEqual(calls.sort(), ['ecb', 'stock/hk00700', 'stock/usAAPL'])
  await page.close()
  log('遵守来源 Retry-After 并恢复查询通过')
}

async function crypto() {
  const { page, calls, back, streams, city } = await open()
  await page.getByTestId('live').click()
  await back()
  await page.getByTestId('market-CRYPTO').click()
  await expect(page.locator('body')).toContainText('Kraken 实时 · 48/48', { timeout: 18000 })
  await expect(city).toHaveAttribute('data-count', '48')
  assert.equal(streams.opened, 1)
  assert.equal(new Set(streams.symbols).size, 48)
  await page.getByTestId('market-HK').click()
  await expect.poll(() => streams.closed).toBe(1)
  await expect(city).toHaveAttribute('data-count', '0')
  await expect(page.getByTestId('phone-snapshot')).toHaveCount(0)
  assert.deepEqual(calls, ['ecb'])
  await page.close()
  log('外汇、48 个加密交易对订阅与切区断开通过')
}

try {
  await Promise.all([startupRecovery(), startupRecovery(true), startupRecovery(true, true)])
  await lateFrame()
  await blankFirstFrame()
  await focusedTurn()
  await changingFirstFrame()
  await ordinaryImage()
  await recoverCanvas()
  await switchWithoutFrames()
  await switchTracing()
  await offlineStudy()
  await missingStudy()
  await gallery()
  await rankShortcut()
  await landmarkQuote()
  await referenceCounter()
  await onboard()
  await practice()
  await assetPractice()
  await single(320, 568, 2, '600519.SH', 'stock/sh600519', 'CNY')
  await single(390, 844, 0, 'AAPL', 'stock/usAAPL', 'USD')
  await single(770, 370, 1, '0700.HK', 'stock/hk00700', 'HKD')
  await unverifiedClose()
  await guidedGroup()
  await manualGroup()
  await phoneSearchRecovery()
  await phoneReceipt()
  await phoneExpansion()
  await guideDirectory()
  await watchSelection()
  await compare()
  await throttle()
  await crypto()
  if (argv[2] === '--all-galleries') {
    const { auditGallery } = await import('./test-gallery.mjs')
    await auditGallery(open)
  }
} finally {
  await browser.close()
  assert.deepEqual(issues, [])
}
