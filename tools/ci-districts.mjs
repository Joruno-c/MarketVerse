// Verify the shipped, ranked companies. benchmark=500 is a separate repeatable
// stress case. Its repeating skyline cannot measure churn among unique facades.
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { URL } from 'node:url'

const markets = { US: '美股', HK: '港股', CN: 'A 股' }

function grip(canvas) {
  const r = canvas.getBoundingClientRect()
  for (const fy of [0.52, 0.37, 0.65, 0.76])
    for (const fx of [0.41, 0.46, 0.55, 0.24, 0.67, 0.31]) {
      const x = Math.floor(r.left + r.width * fx),
        y = Math.floor(r.top + r.height * fy)
      if (globalThis.document.elementFromPoint(x, y) === canvas) return { x, y }
    }
  throw Error('街区画布没有可用的拖动位置')
}

// Drive a continuous Shift+drag in real time, without a round trip to the
// driver for each frame. Count a frame only after the camera AND paint change.
async function orbit(node, { x, y }) {
  const canvas = node.querySelector('canvas')
  if (!canvas?.getContext('2d') || globalThis.document.createElement('canvas').getContext('webgl2'))
    throw Error('街区测试要求纯软件绘制')
  const next = () => new Promise((resolve) => globalThis.requestAnimationFrame(resolve))
  const start = await next()
  let now = start,
    camera = node.dataset.camera,
    frames = node.dataset.frames
  let previous = start,
    first,
    begin,
    travel = 0
  const entry = [],
    gaps = [],
    sizes = new Set()
  const angle = (value) => Number(value.split(',')[0])
  while ((now - start < 8000 || gaps.length < 20) && now - start < 30000) {
    const seconds = (now - start) / 1000
    canvas.dispatchEvent(
      new globalThis.PointerEvent('pointermove', {
        bubbles: true,
        buttons: 1,
        shiftKey: true,
        pointerType: 'mouse',
        pointerId: 1,
        isPrimary: true,
        clientX: x + 60 * seconds,
        clientY: y,
      }),
    )
    now = await next()
    if (!canvas.isConnected || globalThis.document.hidden || node.dataset.count !== '500')
      throw Error('旋转时街区丢失或数量改变')
    if (camera !== node.dataset.camera && frames !== node.dataset.frames) {
      first ??= now - start
      // Include the frame crossing two seconds, or a single long frame
      // can be lost between startup and sustained movement.
      if (begin === undefined) entry.push(now - previous)
      if (now - start >= 2000) {
        if (begin === undefined) begin = now
        else {
          gaps.push(now - previous)
          const diff = angle(node.dataset.camera) - angle(camera)
          travel += Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)))
          sizes.add(canvas.width + '×' + canvas.height)
        }
      }
      previous = now
    }
    camera = node.dataset.camera
    frames = node.dataset.frames
  }
  if (!first || begin === undefined || !gaps.length) throw Error('没有连续绘制街区旋转')
  gaps.sort((a, b) => a - b)
  const elapsed = previous - begin
  return {
    firstMs: Math.round(first),
    entry: {
      elapsedMs: Math.round(begin - start),
      frames: entry.length,
      maxMs: Math.round(Math.max(...entry)),
      over100ms: entry.filter((x) => x > 100).length,
    },
    elapsedMs: Math.round(elapsed),
    frames: gaps.length,
    travelDegrees: Math.round((travel * 180) / Math.PI),
    buffers: [...sizes],
    fps: Number(((1000 * gaps.length) / elapsed).toFixed(2)),
    p95Ms: Math.round(gaps[Math.ceil(0.95 * gaps.length) - 1]),
    maxMs: Math.round(gaps.at(-1)),
    over100ms: gaps.filter((g) => g > 100).length,
  }
}

export async function inspectDistricts(browser, address) {
  const server = new URL(address)
  assert.equal(server.protocol, 'http:')
  assert.equal(server.hostname, '127.0.0.1')
  assert.equal(server.pathname, '/')
  assert(!server.username && !server.password)
  const reports = []
  for (const [market, name] of Object.entries(markets)) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      locale: 'zh-CN',
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    })
    try {
      page.setDefaultTimeout(60000)
      const errors = []
      let requests = 0
      page.on('pageerror', (e) => errors.push(e.message))
      await page.route('**/*', (route) => {
        const u = new URL(route.request().url())
        if (u.origin === server.origin && !u.pathname.startsWith('/api')) return route.continue()
        requests++
        return route.abort()
      })
      await page.goto(server.origin + '/?renderer=cpu#landmarks-' + market)
      const city = page.locator('[data-testid="city"][data-renderer="cpu"][data-ready="true"]')
      await city.waitFor()
      const venue = page
        .getByRole('navigation', { name: '市值市场' })
        .getByRole('button', { name, exact: true })
      assert.equal(await venue.getAttribute('aria-pressed'), 'true')
      const rank = page.getByTitle('切换公司或挂牌排名')
      assert.match(await rank.textContent(), /按公司/)
      await page.getByLabel('街区规模').selectOption('500')
      const settled = city.and(page.locator('[data-count="500"][data-settled="true"]'))
      await settled.waitFor()
      await page.evaluate(() => globalThis.document.fonts.ready.then(() => {}))
      const point = await city.locator('canvas').first().evaluate(grip)
      await page.mouse.move(point.x, point.y)
      await page.keyboard.down('Shift')
      await page.mouse.down()
      const result = await city.evaluate(orbit, point)
      assert.equal(await city.getAttribute('data-settled'), 'false')
      const then = performance.now()
      await page.mouse.up()
      await page.keyboard.up('Shift')
      await settled.waitFor()
      const settleMs = Math.round(performance.now() - then)
      assert.equal(requests, 0, '离线街区不能请求报价或站外服务')
      assert.deepEqual(errors, [])
      assert(
        result.entry.elapsedMs >= 2000 &&
          result.entry.frames >= 1 &&
          result.entry.maxMs >= result.firstMs &&
          result.frames >= 20 &&
          result.elapsedMs > 0 &&
          Number.isFinite(result.fps) &&
          result.fps > 0 &&
          result.p95Ms > 0,
        '街区有效旋转帧不足',
      )
      assert(result.travelDegrees > 60, '街区视角没有连续旋转')
      reports.push({ market, buildings: 500, ...result, settleMs, requests })
    } finally {
      await page.close()
    }
  }
  return reports
}
