// Real, already-installed Intel app only. Every observation launches another
// gateway with an empty process cache. The OS file cache can remain warm.
import assert from 'node:assert/strict'
import { log } from 'node:console'
import { performance } from 'node:perf_hooks'
import { URL } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from '@playwright/test'

const origin = 'http://127.0.0.1:5173'
const key = 'marketverse.dottie.verify-on-start.1'
const timingHeader = 'x-marketverse-dottie-timing'
const question = '请依据模拟日 K 解释收盘价和短期均线的位置。'

export function launchPairs() {
  return [0, 3000, 0, 3000].flatMap((browseMs, i) =>
    (i < 2 ? [false, true] : [true, false]).map((enabled) => ({ enabled, browseMs, pair: i + 1 })),
  )
}

export async function measureFirstAnswer(page, trial, started, chartReading, timings) {
  const calls = []
  const blocked = []
  let checkAt, asked, checkResponse
  await page.route('**/*', (r) => {
    const request = r.request()
    const url = new URL(request.url())
    if (
      url.origin !== origin ||
      (url.pathname.startsWith('/api/') &&
        !/^\/api\/dottie\/(status|ask|check)$/.test(url.pathname))
    ) {
      blocked.push('unexpected')
      return r.abort()
    }
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice('/api/dottie/'.length)
      calls.push(name)
      if (name === 'check') {
        checkAt ??= performance.now()
        assert.equal(request.postData(), '{}')
      }
      if (name === 'ask') {
        asked = request.postDataJSON()
        return r.continue({ headers: { ...request.headers(), [timingHeader]: '1' } })
      }
    }
    return r.continue()
  })
  page.on('response', (response) => {
    if (response.url() === origin + '/api/dottie/check') checkResponse = response
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  // Extra installed-app trial only. Browser visibility is synthetic and
  // reported separately from all eight unmodified launch measurements.
  if (trial.visibilityProbe) {
    await page.addInitScript(() => {
      Object.defineProperty(globalThis.document, 'hidden', { value: true, configurable: true })
    })
  }
  const readyAt = async () => {
    await page.goto(origin + '/?renderer=cpu', { waitUntil: 'domcontentloaded' })
    if (trial.visibilityProbe) {
      await page.getByTestId('city').waitFor({ state: 'attached' })
      await wait(500)
      assert.deepEqual(calls, [], '后台加载不应读取模型')
      await page.evaluate(() => {
        const d = globalThis.document
        Reflect.deleteProperty(d, 'hidden')
        if (d.hidden) throw Error('模拟切回失败')
        d.dispatchEvent(new globalThis.Event('visibilitychange'))
      })
    }
    await page.locator('.city[data-ready="true"]').waitFor()
    return performance.now()
  }
  const painted = await readyAt()
  const background = page.locator('.city[data-ready="true"]').first()
  async function waitForMotion(since) {
    await page.waitForFunction(
      (previous) =>
        Number(
          globalThis.document.querySelector('.city[data-ready="true"]')?.getAttribute('data-clock'),
        ) > previous,
      since,
      { timeout: 15000 },
    )
  }
  // Keep the original reduced-motion pairs separate. The extra launches
  // exercise a normal moving street before opening the same quote chart.
  if (trial.ambient) await waitForMotion(0)
  // Fixed reading time, independent of hardware, model speed and AJAX status.
  // No production code has any artificial wait.
  if (trial.browseMs) await wait(trial.browseMs)
  await button('专业 K 线').click()
  await page.getByLabel('图表证券').selectOption('NASDAQ:stock:NVDA:USD')
  await page.getByTestId('pro-plot').waitFor()
  await page.getByTitle('询问 Dottie').click()
  const panel = performance.now()
  await button('AI 解读').click()
  await page.getByLabel('向 Dottie 提交行情问题').fill(question)
  const choice = page.getByRole('checkbox', { name: '下次打开行情后提前校验模型' })
  await choice.waitFor()
  assert.equal(await choice.isChecked(), trial.enabled)
  const stopped = trial.ambient ? Number(await background.getAttribute('data-clock')) : undefined
  const submitted = performance.now()
  const [response] = await Promise.all([
    page.waitForResponse(origin + '/api/dottie/ask', { timeout: 440000 }),
    button('开始解读').click(),
  ])
  assert.equal(response.status(), 200)
  const answer = page.getByTestId('dottie-answer')
  await answer.waitFor()
  const presented = performance.now()
  const body = await response.json()
  const attempts = timings(await response.headerValue(timingHeader), body)
  assert.equal(asked.question, question)
  assert(!asked.portfolio)
  assert(asked.market.some((l) => l.includes('NVDA')))
  assert.equal(body.mode, 'chart')
  assert(body.inferenceMs > 0 && body.timing.generateMs > 0)
  const reading = chartReading(asked)
  assert(reading && !reading.direct)
  assert.deepEqual(body.answer, reading.render(body.selection))
  const claim = body.answer.points.find((p) => p.text.includes('收盘价高于 MA5'))
  assert(claim && claim.refs.every((n) => asked.market[n - 1] === claim.text))
  assert((await answer.innerText()).includes(claim.text))
  assert.deepEqual(blocked, [])
  assert.equal(calls.filter((c) => c === 'ask').length, 1)
  assert.equal(
    calls.filter((c) => c === 'check').length,
    1,
    '独立重启后应只提交一次本机模型校验请求',
  )
  assert(checkResponse && checkResponse.ok())
  const checked = await checkResponse.json()
  assert(checked.checked && Number.isSafeInteger(checked.elapsedMs))
  const beforePanel = checkAt < panel
  if (!trial.enabled) assert(!beforePanel)
  const result = {
    ...trial,
    beforePanel,
    cityMs: Math.round(painted - started),
    checkStartedMs: Math.round(checkAt - started),
    submittedMs: Math.round(submitted - started),
    remainingVerifyMs: body.timing.verifyMs,
    generateMs: body.timing.generateMs,
    attempts,
    submitToAnswerMs: Math.round(presented - submitted),
    launchToAnswerMs: Math.round(presented - started),
    checks: calls.filter((c) => c === 'check').length,
    references: claim.refs,
  }
  if (trial.ambient) {
    assert(stopped > 0)
    assert.equal(
      Number(await background.getAttribute('data-clock')),
      stopped,
      '提问期间街景仍在播放',
    )
    await page
      .getByRole('dialog', { name: 'Dottie', exact: true })
      .getByTitle('关闭', { exact: true })
      .click()
    await waitForMotion(stopped)
    result.streetPaused = true
  }
  return { result, asked, answer: body.answer }
}

export async function measureRestarts(reopen, chartReading, timings) {
  const browser = await chromium.launch({ headless: true })
  const records = []
  let reference
  try {
    const resumed = { enabled: true, browseMs: 3000, visibilityProbe: true }
    const moving = launchPairs().map((trial) => ({ ...trial, ambient: true }))
    for (const trial of [...launchPairs(), resumed, ...moving]) {
      const page = await browser.newPage({
        reducedMotion: trial.ambient ? 'no-preference' : 'reduce',
        locale: 'zh-CN',
        viewport: { width: 1366, height: 820 },
        storageState: {
          cookies: [],
          origins: [{ origin, localStorage: trial.enabled ? [{ name: key, value: 'on' }] : [] }],
        },
      })
      try {
        await reopen(async (address, _healthMs, started) => {
          assert.equal(address, origin + '/')
          const { result, asked, answer } = await measureFirstAnswer(
            page,
            trial,
            started,
            chartReading,
            timings,
          )
          reference ??= { asked, answer }
          assert.deepEqual({ asked, answer }, reference, '同一演示行情的提问、答案或引用改变')
          if (trial.ambient) log('DOTTIE_INTEL_MOVING', JSON.stringify(result))
          else if (trial.visibilityProbe) {
            assert(result.beforePanel, '恢复可见后没有在打开面板前校验模型')
            log('DOTTIE_INTEL_VISIBILITY_PROBE', JSON.stringify(result))
          } else {
            records.push(result)
            log('DOTTIE_INTEL_DESKTOP', JSON.stringify(result))
          }
        })
      } finally {
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
  assert.equal(records.length, 8)
  assert(
    records.some((r) => r.enabled && r.beforePanel),
    '安装包未尝试提前核验',
  )
  assert(
    records.some((r) => r.enabled && r.remainingVerifyMs === 0),
    '没有测到已核验权重的首次推理',
  )
}
