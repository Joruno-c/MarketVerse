import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { log } from 'node:console'
import { URL } from 'node:url'
import { argv } from 'node:process'
import { chromium } from '@playwright/test'
import { motionServer } from './motion-server.mjs'
import { conclude, sequence } from './motion-stats.js'

// Validate the same page on desktop without certifying device performance.
// --sustained is an explicit long run, never a physical-device assertion.
const full = argv[2] === '--sustained'
assert(argv.length === (full ? 3 : 2))
const env = await motionServer()
const errors = []
const browser = await chromium
  .launch({
    channel: existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
      ? 'chrome'
      : existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
        ? 'msedge'
        : undefined,
    args: ['--disable-background-networking', '--disable-webgl'],
  })
  .catch(async (err) => {
    await env.close()
    throw err
  })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'zh-CN',
    reducedMotion: 'no-preference',
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror', () => errors.push('脚本错误'))
  const origin = new URL(env.url).origin
  await page.route('**/*', (r) => {
    const req = r.request()
    if (
      req.method() === 'GET' &&
      new URL(req.url()).origin === origin &&
      !req.url().includes('__feed')
    )
      return r.continue()
    errors.push('非静态请求')
    return r.abort()
  })
  await page.routeWebSocket(/.*/, (ws) => {
    errors.push('外部连接')
    ws.close()
  })
  const card = page.locator('#motion-lab')
  const button = (name) => card.getByRole('button', { name, exact: true })
  await page.goto(env.url)
  await card.waitFor()
  const fits = () =>
    card.evaluate(
      (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
    )
  assert(await fits())
  const state = (value) => page.waitForSelector('#motion-lab[data-state="' + value + '"]')
  await button('十分钟轮测').click()
  await state('running')
  await button('停止').click()
  await state('stopped')
  assert.equal(await card.locator('a').count(), 0)
  await button('返回').click()
  await page.reload()
  await button(full ? '十分钟轮测' : '快速检查').click()
  await page.waitForSelector('#motion-lab:is([data-state="done"],[data-state="invalid"])', {
    timeout: full ? 1200000 : 100000,
  })
  assert.equal(
    await card.getAttribute('data-state'),
    'done',
    (await card.innerText()).slice(0, 154),
  )
  assert(await fits())
  const download = page.waitForEvent('download')
  await card.locator('a').click()
  const data = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  assert.equal(data.schema, 1)
  assert.equal(data.build, env.signature)
  assert.equal(data.kind, full ? 'sustained' : 'quick')
  assert.equal(data.hardwareVerified, false)
  assert.equal(data.segments.length, sequence(full).length)
  const check = conclude(data.segments, full)
  assert.deepEqual(check.venues, data.venues)
  assert.deepEqual(check.switches, data.switches)
  assert.equal(check.switches.count, full ? 31 : 3)
  assert.equal(check.withinBudget, data.withinBudget)
  assert.equal(data.complete, full)
  assert.deepEqual(errors, [])
  log(
    '桌面浏览器流程检查',
    JSON.stringify({
      build: env.signature,
      hardwareVerified: false,
      wallMs: data.wallMs,
      withinBudget: data.withinBudget,
      switches: data.switches,
      modes: data.modes,
      venues: data.venues,
    }),
  )
} finally {
  await browser.close()
  await env.close()
}
