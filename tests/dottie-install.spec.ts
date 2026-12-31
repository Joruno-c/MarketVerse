import { expect, test, type Page } from '@playwright/test'
import { chartReading, compactModel, fastModel, localModel } from '../packages/shared/src'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const input = (page: Page) => page.getByLabel('向 Dottie 提交行情问题')
const open = async (page: Page) => {
  await button(page, 'Dottie').click()
  await button(page, 'AI 解读').click()
}

// Only the in-memory job changes. An integration run must never download a
// model, start a server process or inspect the developer's home directory.
async function localService(page: Page) {
  const job = {
    stage: 'idle',
    supported: true,
    downloaded: 0,
    total: 5_100_000_000,
    message: '',
  }
  const service = { job, model: localModel, installed: false, calls: [] as string[], reject: false }
  await page.route('**/api/dottie/**', async (route) => {
    const request = route.request()
    expect(request.headers()['x-marketverse']).toBe('1')
    expect(request.headers()['cookie']).toBeUndefined()
    const url = new URL(request.url())
    expect(url.origin).toBe(new URL(page.url()).origin)
    expect(url.search).toBe('')
    if (url.pathname === '/api/dottie/status') {
      expect(request.method()).toBe('GET')
      service.calls.push('status')
      return route.fulfill({
        json: { model: service.model, installed: service.installed, busy: false },
      })
    }
    expect(url.pathname).toBe('/api/dottie/install')
    if (request.method() === 'GET') {
      service.calls.push('progress')
    } else {
      expect(request.method()).toBe('POST')
      expect(request.headers()['content-type']).toBe('application/json')
      const body = request.postDataJSON()
      expect(body).toEqual({ action: expect.stringMatching(/^(start|cancel)$/) })
      service.calls.push(body.action)
      if (service.reject)
        return route.fulfill({ status: 503, json: { message: '服务端私有诊断记录' } })
      if (body.action === 'start') job.stage = job.downloaded ? 'model' : 'engine'
    }
    await route.fulfill({ json: job })
  })
  await page.goto('/?renderer=cpu')
  return service
}

test('本机安装按点击启动，切页恢复进度，取消后续传，校验完成再开放解读', async ({
  page,
}, testInfo) => {
  const service = await localService(page)
  const { job, calls } = service
  const panel = page.getByTestId('dottie-install')
  const progress = panel.getByRole('progressbar', { name: '下载进度' })
  await open(page)
  await expect(button(page, '一键安装')).toBeEnabled()
  await expect(page.getByTestId('dottie')).toContainText(localModel)
  await expect(panel).toContainText('约 5.1 GB')
  await expect(panel).toContainText('至少 6 GB')
  expect(calls).toEqual(['status', 'progress'])
  await testInfo.attach('desktop', {
    body: await page.getByRole('dialog').screenshot(),
    contentType: 'image/png',
  })
  await button(page, '一键安装').click()
  await expect(panel).toContainText('正在下载 llama.cpp 引擎')
  job.stage = 'model'
  job.downloaded = job.total / 2
  await expect(progress).toHaveAttribute('value', '50')
  await expect(panel).toContainText('2.55 GB / 5.10 GB')
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await page.setViewportSize({ width: 320, height: 680 })
  await open(page)
  await expect(progress).toHaveAttribute('value', '50')
  await expect(button(page, '取消安装')).toBeInViewport()
  const dialog = page.getByRole('dialog')
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await testInfo.attach('mobile', { body: await dialog.screenshot(), contentType: 'image/png' })
  await button(page, '取消安装').click()
  await expect(button(page, '正在取消…')).toBeDisabled()
  job.stage = 'cancelled'
  await expect(panel).toContainText('已取消安装')
  await expect(progress).toHaveAttribute('value', '50')
  await button(page, '继续安装').click()
  await expect(button(page, '取消安装')).toBeEnabled()
  job.stage = 'verifying'
  job.downloaded = job.total
  await expect(panel).toContainText('正在校验模型文件')
  await expect(input(page)).toBeHidden()
  job.stage = 'done'
  service.installed = true
  await expect(input(page)).toBeVisible()
  await expect(page.getByTestId('dottie')).toContainText('安装完成')
  expect(calls.at(-1)).toBe('status')
  expect(calls.filter((c) => c === 'start' || c === 'cancel')).toEqual(['start', 'cancel', 'start'])
})

test('Mac 新装显示极速模型与官方来源，按实际字节报告进度，通过校验才开放解读', async ({ page }) => {
  const service = await localService(page)
  const { job, calls } = service
  service.model = fastModel
  job.total = 639_446_688 + 17_717_637 // Model plus the Apple silicon engine archive.
  const dialog = page.getByTestId('dottie')
  const panel = page.getByTestId('dottie-install')
  const progress = panel.getByRole('progressbar', { name: '下载进度' })
  await page.setViewportSize({ width: 320, height: 680 })
  await open(page)
  await expect(dialog).toContainText('Qwen3 0.6B · Q8_0')
  await expect(panel).toContainText('约 660 MB')
  await expect(panel).toContainText('至少 2 GB')
  await expect(panel.getByRole('link', { name: 'Qwen3 模型' })).toHaveAttribute(
    'href',
    'https://huggingface.co/Qwen/Qwen3-0.6B-GGUF',
  )
  await expect(button(page, '一键安装')).toBeInViewport()
  expect(calls).toEqual(['status', 'progress'])
  await button(page, '一键安装').click()
  await expect(panel).toContainText('正在下载 llama.cpp 引擎')
  job.stage = 'model'
  job.downloaded = Math.ceil(job.total / 2)
  await expect(progress).toHaveAttribute('value', '50')
  await expect(panel).toContainText('328.6 MB / 657.2 MB')
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  job.downloaded = job.total
  job.stage = 'verifying'
  await expect(progress).toHaveAttribute('value', '100')
  await expect(input(page)).toBeHidden()
  service.installed = true
  job.stage = 'done'
  await expect(dialog).toContainText('安装完成')
  await expect(dialog).toContainText(fastModel)
  await expect(input(page)).toBeVisible()
  await page.keyboard.press('Escape')
  calls.length = 0
  await open(page)
  await expect(input(page)).toBeVisible()
  await expect(dialog).toContainText(fastModel)
  expect(calls).toEqual(['status'])
})

test('极速模型拒绝不完整的完成进度，服务切换模型后须重新确认状态', async ({ page }) => {
  const service = await localService(page)
  const { job } = service
  service.model = fastModel
  job.total = 639_446_688 + 12_796_715
  job.stage = 'done'
  job.downloaded = job.total - 1
  await open(page)
  const panel = page.getByTestId('dottie-install')
  await expect(panel.getByRole('alert')).toContainText('无法读取安装进度')
  await expect(input(page)).toBeHidden()
  job.stage = 'model'
  await button(page, '重新检查').click()
  await expect(panel).toContainText('正在下载 Qwen3 模型')
  job.stage = 'done'
  job.downloaded = job.total
  service.model = compactModel
  service.installed = true
  await expect(panel.getByRole('alert')).toContainText('尚未确认模型可用')
  await expect(input(page)).toBeHidden()
  await button(page, '重新检查').click()
  await expect(input(page)).toBeVisible()
  await expect(page.getByTestId('dottie')).toContainText(compactModel)
})

test('轻量模型按本机状态显示空间和名称，只接受与安装版本相符的解读', async ({ page }) => {
  const service = await localService(page)
  service.model = compactModel
  service.job.total = 2_600_000_000
  const dialog = page.getByTestId('dottie')
  const panel = page.getByTestId('dottie-install')
  await open(page)
  await expect(dialog).toContainText(compactModel)
  await expect(panel).toContainText('约 2.6 GB')
  await expect(panel).toContainText('至少 4 GB')
  await expect(dialog).not.toContainText(localModel)
  await button(page, '一键安装').click()
  await expect(button(page, '取消安装')).toBeEnabled()
  service.job.stage = 'done'
  service.job.downloaded = service.job.total
  service.installed = true
  await expect(dialog).toContainText('安装完成')
  await expect(dialog).toContainText(compactModel)
  await page.getByLabel('解读证券').selectOption('NASDAQ:stock:AAPL:USD')
  let replyModel = localModel
  await page.route('**/api/dottie/ask', (route) => {
    const selection = { focus: 1, related: 1 }
    const reading = chartReading(route.request().postDataJSON())
    const answer = reading?.render(selection)
    if (!reading || !answer) throw Error('缺少测试行情')
    return route.fulfill({
      json: {
        model: replyModel,
        mode: reading.direct ? 'snapshot' : 'chart',
        inferenceMs: reading.direct ? 0 : 2312,
        timing: reading.direct ? undefined : { verifyMs: 149, loadMs: 0, generateMs: 2163 },
        selection,
        answer,
      },
    })
  })
  await input(page).fill('这是什么类型的报价？')
  await button(page, '开始解读').click()
  await expect(dialog.getByRole('alert')).toContainText('未通过核对')
  await expect(page.getByTestId('dottie-answer')).toBeHidden()
  replyModel = compactModel
  await button(page, '开始解读').click()
  await expect(page.getByTestId('dottie-answer')).toContainText('模拟行情')
  await expect(page.getByTestId('dottie-answer')).toContainText('AAPL')
  await expect(page.getByTestId('dottie-chart-reading')).toBeVisible()
})

test('本机状态出现未知模型时不开放安装或提问', async ({ page }) => {
  const service = await localService(page)
  service.model = 'unknown'
  service.installed = true
  await open(page)
  const dialog = page.getByTestId('dottie')
  await expect(dialog.getByRole('alert')).toBeVisible()
  await expect(dialog).not.toContainText('unknown')
  await expect(input(page)).toBeHidden()
  await expect(button(page, '一键安装')).toBeHidden()
  expect(service.calls).toEqual(['status'])
})

test('安装失败不回显底层错误，未确认安装前不开放解读，不自动重试下载', async ({ page }) => {
  const service = await localService(page)
  const { job, calls } = service
  service.reject = true
  const panel = page.getByTestId('dottie-install')
  const warning = panel.getByRole('alert')
  await open(page)
  await button(page, '一键安装').click()
  await expect(warning).toContainText('未能确认操作结果')
  await expect(panel).not.toContainText('服务端私有诊断记录')
  job.stage = 'error'
  job.message = '请先清理磁盘空间。'
  await button(page, '重新检查').click()
  await expect(warning).toContainText('请先清理磁盘空间')
  job.stage = 'done'
  job.downloaded = job.total
  await button(page, '重新检查').click()
  await expect(warning).toContainText('尚未确认模型可用')
  await expect(button(page, '一键安装')).toBeEnabled()
  await expect(input(page)).toBeHidden()
  service.installed = true
  await button(page, '重新检查').click()
  await expect(input(page)).toBeVisible()
  expect(calls.filter((c) => c === 'start')).toHaveLength(1)
})

test('Intel Mac 打开 AI 后只核验文件，问答和操作向导不等待校验', async ({ page }) => {
  const calls: string[] = []
  let done!: () => void
  const wait = new Promise<void>((resolve) => {
    done = resolve
  })
  await page.route('**/api/dottie/**', async (r) => {
    const req = r.request(),
      u = new URL(req.url())
    expect(u.origin).toBe(new URL(page.url()).origin)
    calls.push(u.pathname)
    if (u.pathname === '/api/dottie/status')
      return r.fulfill({
        json: { model: fastModel, installed: true, busy: false, earlyCheck: true },
      })
    expect(u.pathname).toBe('/api/dottie/check')
    expect(req.method()).toBe('POST')
    expect(req.postData()).toBe('{}')
    expect(req.headers()['x-marketverse']).toBe('1')
    expect(req.headers()['cookie']).toBeUndefined()
    expect(req.headers()['referer']).toBeUndefined()
    await wait
    return r.fulfill({ json: { checked: true, elapsedMs: 1234 } })
  })
  await page.goto('/?renderer=cpu')
  await button(page, 'Dottie').click()
  await expect(button(page, 'AI 解读')).toBeVisible()
  expect(calls).toEqual([])
  await button(page, 'AI 解读').click()
  await expect(page.getByText('正在本机校验模型文件，可以直接提问。')).toBeVisible()
  await expect.poll(() => calls.length).toBe(2)
  await input(page).fill('解读当前股票')
  await expect(button(page, '开始解读')).toBeEnabled()
  await page.getByLabel('解读证券').selectOption('NASDAQ:stock:AAPL:USD')
  done()
  await expect(page.getByText('本机模型文件已核验 · 1234 毫秒')).toBeVisible()
  await button(page, '操作向导').click()
  await expect(page.getByLabel('向 Dottie 提问')).toBeVisible()
  expect(calls).toEqual(['/api/dottie/status', '/api/dottie/check'])
})

test('提前核验返回异常时隐藏诊断文本，保持可提问', async ({ page }) => {
  await page.route('**/api/dottie/status', (r) =>
    r.fulfill({ json: { model: fastModel, installed: true, busy: false, earlyCheck: true } }),
  )
  await page.route('**/api/dottie/check', (r) =>
    r.fulfill({ json: { checked: true, elapsedMs: 'private data' } }),
  )
  await page.goto('/?renderer=cpu')
  await open(page)
  await expect(page.getByTestId('dottie')).toContainText('提前校验未完成')
  await expect(page.getByTestId('dottie')).not.toContainText('private data')
  await expect(input(page)).toBeEnabled()
})

test('已安装时只查本机状态，切换证券不查询安装进度，不支持的系统保留向导', async ({ page }) => {
  const service = await localService(page)
  service.installed = true
  await open(page)
  await expect(input(page)).toBeVisible()
  await page.getByLabel('解读证券').selectOption('NASDAQ:stock:AAPL:USD')
  await expect(page.getByLabel('解读证券')).toHaveValue(/:AAPL:/)
  expect(service.calls).toEqual(['status'])
  await button(page, '操作向导').click()
  service.installed = false
  service.job.supported = false
  await button(page, 'AI 解读').click()
  await expect(page.getByTestId('dottie-install')).toContainText('暂不支持一键安装')
  await expect(button(page, '一键安装')).toBeHidden()
  await button(page, '操作向导').click()
  await expect(page.getByLabel('向 Dottie 提问')).toBeVisible()
  expect(service.calls).toEqual(['status', 'status', 'progress'])
})

test('重启发现下载缓存后先显示进度和各平台工具，明确点击后才续传', async ({ page }) => {
  const service = await localService(page)
  service.job.downloaded = service.job.total / 2
  await open(page)
  const panel = page.getByTestId('dottie-install')
  await expect(panel).toContainText('发现未完成的下载')
  await expect(panel.getByRole('progressbar')).toHaveAttribute('value', '50')
  await panel.getByText('手动安装与文件位置').click()
  for (const name of ['安装 Dottie.cmd', 'Dottie.command', 'Dottie.sh'])
    await expect(panel.getByText(name, { exact: false })).toBeVisible()
  expect(service.calls).not.toContain('start')
  await button(page, '继续安装').click()
  await expect(panel).toContainText('正在下载 Qwen3 模型')
  expect(service.calls.filter((c) => c === 'start')).toHaveLength(1)
})

test('Intel Mac 记住提前校验的开关，先画城市，再发空请求，打开面板共享同一轮校验', async ({
  page,
}) => {
  const calls: string[] = []
  let activity = false,
    prepared = false,
    release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/dottie/**', async (r) => {
    const request = r.request(),
      url = new URL(request.url())
    expect(url.origin).toBe(new URL(page.url()).origin)
    expect(request.headers()['x-marketverse']).toBe('1')
    expect(request.headers()['cookie']).toBeUndefined()
    expect(request.headers()['referer']).toBeUndefined()
    expect(url.search).toBe('')
    const path = url.pathname.slice('/api/dottie/'.length)
    calls.push(path)
    if (path === 'status')
      return r.fulfill({
        json: {
          installed: true,
          model: fastModel,
          busy: false,
          ...(!activity && { earlyCheck: true }),
          ...(prepared && { prepared: true }),
        },
      })
    expect(path).toBe('check')
    expect(request.method()).toBe('POST')
    expect(request.postData()).toBe('{}')
    expect(await page.locator('.city').getAttribute('data-ready')).toBe('true')
    if (activity) await gate
    await r.fulfill({ json: { checked: true, elapsedMs: 1459 } })
  })
  await page.goto('/?renderer=cpu')
  const city = page.getByTestId('city')
  await expect(city).toHaveAttribute('data-ready', 'true')
  await open(page)
  const choice = page.getByRole('checkbox', { name: '下次打开行情后提前校验模型' })
  await expect(choice).not.toBeChecked()
  await expect(page.getByText(/已核验 · 1459/)).toBeVisible()
  await choice.check()
  expect(calls).toEqual(['status', 'check'])
  await page.reload()
  await expect.poll(() => calls.join(',')).toBe('status,check,status,check')
  await expect(page.getByTestId('dottie')).toHaveCount(0)
  prepared = true
  await open(page)
  await expect(choice).toBeChecked()
  await expect(page.getByText(/已核验，提问时会复查/)).toBeVisible()
  expect(calls.splice(0)).toEqual(['status', 'check', 'status', 'check', 'status'])
  // Browser reload, same gateway. A new tab cannot use browser storage as evidence.
  await page.reload()
  await expect.poll(() => calls.join(',')).toBe('status')
  await open(page)
  await expect(page.getByText(/已核验，提问时会复查/)).toBeVisible()
  expect(calls.splice(0)).toEqual(['status', 'status'])
  // Replacing the file invalidates preparation even with the exact same preference.
  prepared = false
  await button(page, '操作向导').click()
  await button(page, 'AI 解读').click()
  await expect(page.getByText(/已核验 · 1459/)).toBeVisible()
  expect(calls.splice(0)).toEqual(['status', 'check'])
  // Simulate a second launch with slow local I/O. Status omits earlyCheck
  // while the verification is in progress. Opening AI must not restart it.
  await page.route('**/api/dottie/check', async (r) => {
    activity = true
    await r.fallback()
  })
  await page.reload()
  await expect.poll(() => calls.join(',')).toBe('status,check')
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  await expect(choice).toBeChecked()
  await expect(page.getByText(/正在本机校验模型/)).toBeVisible()
  await input(page).fill('解读当前股票')
  await expect(button(page, '开始解读')).toBeEnabled()
  release()
  await expect(page.getByText(/已核验 · 1459/)).toBeVisible()
  expect(calls.splice(0)).toEqual(['status', 'check', 'status'])
  await choice.uncheck()
  await expect(choice).not.toBeChecked()
  await page.reload()
  await expect(city).toHaveAttribute('data-ready', 'true')
  await button(page, 'Dottie').click()
  await expect(button(page, 'AI 解读')).toBeVisible()
  expect(calls).toEqual([])
})

test('Intel Mac 先在后台打开、再显示城市也能提前校验，切换标签不重复启动', async ({ page }) => {
  const calls: string[] = []
  await page.addInitScript(() => {
    localStorage.setItem('marketverse.dottie.verify-on-start.1', 'on')
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
  })
  await page.route('**/api/dottie/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    calls.push(path)
    expect(await page.evaluate(() => document.hidden)).toBe(false)
    await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true')
    if (path === '/api/dottie/status')
      return route.fulfill({
        json: { installed: true, model: fastModel, busy: false, earlyCheck: true },
      })
    expect(path).toBe('/api/dottie/check')
    expect(request.postData()).toBe('{}')
    return route.fulfill({ json: { checked: true, elapsedMs: 1580 } })
  })
  const visibility = (hidden: boolean) =>
    page.evaluate((flag) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: flag })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  await page.goto('/?renderer=cpu')
  await expect(page.getByTestId('city')).toBeAttached()
  expect(calls).toEqual([])
  await visibility(false)
  await expect.poll(() => calls.join(',')).toBe('/api/dottie/status,/api/dottie/check')
  await visibility(true)
  await visibility(false)
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  )
  await expect(page.getByTestId('dottie')).toHaveCount(0)
  expect(calls).toEqual(['/api/dottie/status', '/api/dottie/check'])
})

test('提前校验只在本机权限仍匹配时启动，拒绝异常设置、不可用模型和安装入口', async ({ page }) => {
  const calls: string[] = []
  const key = 'marketverse.dottie.verify-on-start.1'
  await page.route('**/api/dottie/**', async (r) => {
    const path = new URL(r.request().url()).pathname
    calls.push(path)
    if (path === '/api/dottie/status')
      return r.fulfill({
        json: { installed: true, model: localModel, busy: false, earlyCheck: true },
      })
    return r.abort()
  })
  await page.goto('/?renderer=cpu')
  await page.evaluate((k) => localStorage.setItem(k, 'on'), key)
  await page.reload()
  await expect.poll(() => calls).toEqual(['/api/dottie/status'])
  await page.evaluate((k) => localStorage.setItem(k, 'not-enabled'), key)
  await page.reload()
  await expect(page.getByTestId('city')).toHaveAttribute('data-ready', 'true')
  await open(page)
  await expect(input(page)).toBeEnabled()
  await expect(page.getByRole('checkbox', { name: '下次打开行情后提前校验模型' })).toHaveCount(0)
  expect(calls).toEqual(['/api/dottie/status', '/api/dottie/status'])
})
