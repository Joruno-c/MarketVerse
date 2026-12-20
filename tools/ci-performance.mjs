// Use the runtime shipped in the verified archive. Never attach to a developer's server.
import assert from 'node:assert/strict'
import { log } from 'node:console'
import { appendFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { clearTimeout, setTimeout } from 'node:timers'
import { URL } from 'node:url'
import { chromium } from '@playwright/test'
import { smoke } from './ci-smoke.mjs'

function browserOptions(cpu) {
  const windows = process.platform === 'win32'
  const channel = !windows
    ? undefined
    : existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
      ? 'chrome'
      : existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
        ? 'msedge'
        : undefined
  const args = cpu
    ? ['--disable-gpu', '--disable-webgl']
    : windows && process.env.MARKETVERSE_GPU === '1'
      ? ['--enable-gpu', '--use-angle=d3d11', '--force_high_performance_gpu']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  return { channel, args }
}

// Evaluated in Chromium. Both city engines publish the camera position after painting.
// Count changed views only, never idle animation callbacks or individual render passes.
async function rotation(city, cpu) {
  const canvas = city.querySelector('canvas')
  const gl = cpu ? null : canvas.getContext('webgl2')
  if (cpu) {
    if (
      !canvas.getContext('2d') ||
      globalThis.document.createElement('canvas').getContext('webgl2')
    )
      throw Error('轻量验证要求纯 CPU 绘制')
  } else if (!gl) throw Error('无法取得实际城市的 WebGL 2 上下文')
  const next = () => new Promise((resolve) => globalThis.requestAnimationFrame(resolve))
  const warm = await next()
  let now = warm
  while (now - warm < 2000) now = await next()
  const start = now
  let last = now
  let camera = city.dataset.camera
  const gaps = []
  const sizes = new Set()
  // Give slow software rasterizers enough time for a meaningful P95.
  while ((now - start < 6000 || gaps.length < 20) && now - start < 120000) {
    now = await next()
    if (!city.isConnected || !canvas.isConnected || gl?.isContextLost())
      throw Error('测量期间城市画布或渲染上下文丢失')
    if (city.dataset.camera === camera) continue
    if (!(Number(cpu ? city.dataset.frames : city.dataset.calls) > 0)) throw Error('城市未提交绘制')
    camera = city.dataset.camera
    sizes.add(canvas.width + '×' + canvas.height)
    gaps.push(now - last)
    last = now
  }
  gaps.sort((a, b) => a - b)
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  return {
    adapter: cpu ? 'Canvas 2D' : gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
    buffers: [...sizes],
    buildings: Number(city.dataset.count),
    elapsedMs: Math.round(now - start),
    frames: gaps.length,
    fps: Number(((1000 * gaps.length) / (now - start)).toFixed(2)),
    p95Ms: Math.round(gaps[Math.ceil(0.95 * gaps.length) - 1]),
    over100ms: gaps.filter((gap) => gap > 100).length,
  }
}

export async function inspectCity(address) {
  const url = new URL(address)
  assert.equal(url.origin, 'http://127.0.0.1:5173')
  const cpu = url.searchParams.get('renderer') === 'cpu'
  const renderer = cpu ? 'cpu' : 'webgl'
  url.searchParams.set('renderer', renderer)
  const browser = await chromium.launch(browserOptions(cpu))
  const deadline = setTimeout(() => void browser.close(), 300000)
  try {
    const page = await browser.newPage({
      viewport: { width: 1600, height: 960 },
      deviceScaleFactor: 1,
      locale: 'zh-CN',
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' && /WebGL|shader|three|unhandled/i.test(message.text()))
        errors.push(message.text())
    })
    const city = page.locator(
      '[data-testid="city"][data-renderer="' + renderer + '"][data-ready="true"]',
    )
    const started = performance.now()
    await page.goto(url.href)
    await city.waitFor()
    const readyMs = Math.round(performance.now() - started)
    assert.equal(await city.getAttribute('data-other-opacity'), '1')
    // React can change the opacity attribute before the next draw. In WebGL the
    // focused city adds a depth pass. In Canvas 2D the paint counter advances.
    const counter = cpu ? 'data-frames' : 'data-calls'
    const draws = async () => Number(await city.getAttribute(counter))
    const before = await draws()
    assert(before > 0)
    const waitForDraw = async (opacity, previous) => {
      const settled = `[data-other-opacity="${opacity}"][data-settled="true"]`
      const changed = `:not([${counter}="${previous}"])`
      await city.and(page.locator(settled + changed)).waitFor()
      return draws()
    }
    const focusStart = performance.now()
    await page.getByTestId('label-NVDA').click()
    const focused = await waitForDraw('0.5', before)
    assert(focused > before, '选楼后未观察到聚焦绘制')
    const focusMs = Math.round(performance.now() - focusStart)
    if (process.env.MARKETVERSE_REVIEW === '1')
      await page.screenshot({
        path: join(
          import.meta.dirname,
          '..',
          'artifacts',
          'desktop-review',
          [process.platform, process.arch, renderer].join('-') + '.png',
        ),
      })
    await page.keyboard.press('Escape')
    const restored = await waitForDraw('1', focused)
    assert(cpu ? restored > focused : restored > 0 && restored < focused, '取消选楼后未恢复绘制')

    await page.setViewportSize({ width: 1280, height: 720 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    url.searchParams.set('benchmark', '500')
    await page.goto(url.href)
    await city.and(page.locator('[data-count="500"]')).waitFor()
    const sample = await city.evaluate(rotation, cpu)
    assert.deepEqual(errors, [])
    assert.equal(sample.buildings, 500)
    assert(sample.elapsedMs >= 6000 && sample.frames >= 20, '有效转动画面不足 20 帧')
    assert(sample.fps > 0 && sample.p95Ms > 0, '帧率或帧间隔无效')
    return {
      renderer,
      browser: browser.version(),
      readyMs,
      focusMs,
      viewport: page.viewportSize(),
      ...sample,
    }
  } finally {
    clearTimeout(deadline)
    await browser.close()
  }
}

if (import.meta.main) {
  const reports = []
  await smoke(undefined, async ({ address, target, version, sha256, startupMs }) => {
    assert(startupMs < 30000, '本机服务启动超过 30 秒')
    const report = { target, version, sha256, startupMs, ...(await inspectCity(address)) }
    reports.push(report)
    log('DESKTOP_TIMING', JSON.stringify(report))
    log('DESKTOP_PERFORMANCE_PASS', target, report.renderer, 'focus=1→0.5→1')
  })
  assert.deepEqual(
    reports.map((r) => r.renderer),
    ['webgl', 'cpu'],
  )
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { target, version, sha256 } = reports[0]
    const rows = reports.map((r) =>
      [r.renderer, r.startupMs, r.readyMs, r.focusMs, r.frames, r.elapsedMs, r.fps, r.p95Ms].join(
        ' | ',
      ),
    )
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [
        '### MarketVerse ' + version + ' · ' + target,
        '归档 SHA-256 `' + sha256 + '`',
        '',
        '模拟行情选楼与恢复通过。500 栋楼连续旋转，WebGL 使用软件渲染。用时与帧间隔单位为毫秒。',
        '',
        '模式 | 本机服务 | 首页就绪 | 选楼 | 帧数 | 采样用时 | 帧/秒 | 帧间隔 P95',
        '--- | ---: | ---: | ---: | ---: | ---: | ---: | ---:',
        ...rows,
        '',
      ].join('\n'),
    )
  }
}
