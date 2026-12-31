import { once } from 'node:events'
import { deferred } from './testDeferred'
import { createServer, type RequestListener } from 'node:http'
import { chartReading, type DottieRequest } from '@marketverse/shared'
import { afterEach, expect, it, vi } from 'vitest'
import * as installer from '../../../tools/dottie.mjs'
import { chartPrompt, createDottie, evidenceSelection } from './dottie'
import { installationSession } from './dottieInstall'
import { LocalRuntime, runnerEnv, type LocalModel } from './dottieRuntime'
import * as modelRuntime from './dottieRuntime'
import { Feeds, gatewayOptions } from './feeds'
import { createLocalApi } from './local'
import { World } from './world'

const sample: DottieRequest = {
  question: '分时均价和成交量呢？',
  market: [
    '模拟行情',
    '分时 · 3 个点',
    '分时均价 · 样本算术均价 123.45，末点价格 125.80。',
    '分时成交量 · 缺少分钟量。',
  ],
}
const pickOne = { focus: 1, related: 1 }
const answer = chartReading(sample)!.render(pickOne)!
const response = {
  model: installer.selectedModel.label,
  mode: 'chart',
  selection: pickOne,
  answer,
  inferenceMs: expect.any(Number),
  timing: { verifyMs: 0, loadMs: 0, generateMs: expect.any(Number) },
}
const client = { 'X-MarketVerse': '1' }
const cleanup: Array<() => void> = []
afterEach(() => {
  for (const stop of cleanup.splice(0)) stop()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

async function listen(handle: RequestListener, close: () => void) {
  const server = createServer(handle).listen(0, '127.0.0.1')
  cleanup.push(() => {
    close()
    server.close()
    server.closeAllConnections()
  })
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('未监听')
  const origin = 'http://127.0.0.1:' + address.port
  const url = origin + '/api/dottie/'
  const json = { ...client, origin, 'Content-Type': 'application/json; charset=utf-8' }
  const post = (body: BodyInit, headers: HeadersInit = json, signal?: AbortSignal) =>
    fetch(url + 'ask', { method: 'POST', headers, body, signal })
  const install = (body: BodyInit, headers: HeadersInit = json) =>
    fetch(url + 'install', { method: 'POST', headers, body })
  return {
    url,
    json,
    post,
    install,
    progress: () => fetch(url + 'install', { headers: client }),
    start: () => install(JSON.stringify({ action: 'start' })),
    cancel: () => install(JSON.stringify({ action: 'cancel' })),
    status: () => fetch(url + 'status', { headers: client }),
    ask: (input: unknown = sample, signal?: AbortSignal) =>
      post(JSON.stringify(input), json, signal),
  }
}

async function setup(supported = true, cached = 0, prepare?: LocalModel['prepare']) {
  vi.stubEnv('MARKETVERSE_TEST', '0')
  vi.spyOn(installer, 'installerInfo').mockReturnValue({ supported, total: 100 })
  vi.spyOn(installer, 'pendingBytes').mockReturnValue(cached)
  const download = vi.fn<typeof installer.installDottie>().mockResolvedValue(undefined)
  const runtime = {
    prepare,
    installed: vi.fn<LocalModel['installed']>().mockResolvedValue(true),
    complete: vi.fn<LocalModel['complete']>().mockResolvedValue('{"id":1}'),
    close: vi.fn<LocalModel['close']>(),
  }
  const api = createDottie(runtime, installationSession(download))
  const http = await listen(
    (req, res) =>
      api.handle(req, res, (code, body) => {
        res.writeHead(code)
        res.end(JSON.stringify(body))
      }),
    api.close,
  )
  return { ...http, ...runtime, download, stop: api.close }
}

async function verify(response: Response, status: number, expected: unknown) {
  expect(response.status).toBe(status)
  expect(await response.json()).toEqual(expected)
}

it('提前检查的状态仅表示本机当前文件，替换或卸载后不会沿用', async () => {
  const prepare = vi.fn(async () => {})
  const api = await setup(true, 0, prepare)
  api.installed
    .mockImplementationOnce(async (detail) => {
      if (detail) detail.prepared = true
      return true
    })
    .mockResolvedValueOnce(true)
    .mockImplementationOnce(async (detail) => {
      if (detail) detail.prepared = true
      return false
    })
  const first = await (await api.status()).json()
  expect(first).toMatchObject({ installed: true, earlyCheck: true, prepared: true })
  expect(Object.keys(first).sort()).toEqual([
    'busy',
    'earlyCheck',
    'installed',
    'model',
    'prepared',
  ])
  const second = await (await api.status()).json()
  expect(second).toMatchObject({ installed: true, earlyCheck: true })
  expect(second).not.toHaveProperty('prepared')
  const final = await (await api.status()).json()
  expect(final.installed).toBe(false)
  expect(final).not.toHaveProperty('prepared')
  expect(final).not.toHaveProperty('earlyCheck')
  await expect(api.status().then((r) => r.json())).resolves.not.toHaveProperty('prepared')
  api.installed.mockRejectedValueOnce(Error('private model path'))
  await verify(await api.status(), 503, { code: 'unavailable' })
  expect(api.installed).toHaveBeenCalledTimes(5)
  expect(prepare).not.toHaveBeenCalled()
  expect(api.complete).not.toHaveBeenCalled()
})

it('提前检查只接受本机空对象，禁止读取客户端指定文件，用户提交问题无须排队', async () => {
  const finish = deferred<void>()
  const entered = deferred<AbortSignal>()
  const prepare = vi.fn(async (signal: AbortSignal) => {
    entered.resolve(signal)
    await finish.promise
  })
  const api = await setup(true, 0, prepare)
  const post = (payload: unknown, headers = api.json) =>
    fetch(api.url + 'check', { method: 'POST', headers, body: JSON.stringify(payload) })
  const advertised = await api.status()
  expect((await advertised.json()).earlyCheck).toBe(true)
  expect(prepare).not.toHaveBeenCalled()
  expect((await post({}, { ...api.json, origin: 'https://example.org' })).status).toBe(403)
  for (const data of [
    [],
    null,
    { question: 'hello' },
    { path: 'file' },
    { digest: '' },
    { market: ['示例'] },
    { etc: 'x'.repeat(67) },
  ])
    expect((await post(data)).status).toBe(400)
  expect(prepare).not.toHaveBeenCalled()
  const pending = post({})
  await entered.promise
  expect((await post({})).status).toBe(429)
  expect((await api.start()).status).toBe(429)
  expect(api.complete).not.toHaveBeenCalled()
  await verify(await api.ask(), 200, response)
  expect(prepare).toHaveBeenCalledTimes(1)
  finish.resolve()
  await verify(await pending, 200, { checked: true, elapsedMs: expect.any(Number) })
  prepare.mockRejectedValueOnce(Error('private filename'))
  await verify(await post({}), 503, { code: 'unavailable' })
  await verify(await api.ask(), 200, response)
  expect(api.download).not.toHaveBeenCalled()
})

it('不支持提前检查时不会启用，关闭本机服务时终止在途校验', async () => {
  const absent = await setup()
  const request = (api: typeof absent) =>
    fetch(api.url + 'check', { method: 'POST', headers: api.json, body: '{}' })
  expect((await request(absent)).status).toBe(403)
  const ready = deferred<AbortSignal>()
  const live = await setup(true, 0, async (signal) => {
    ready.resolve(signal)
    await once(signal, 'abort')
  })
  const result = request(live)
  const signal = await ready.promise
  live.stop()
  expect(signal.aborted).toBe(true)
  await verify(await result, 503, { code: 'unavailable' })
})

it('本机网关拒绝跨源请求，测试环境永不启动模型，安装检查故障仅返回错误码', async () => {
  vi.stubEnv('MARKETVERSE_TEST', '1')
  const options = gatewayOptions(() => '')
  const upstream = vi.fn<typeof fetch>()
  const api = createLocalApi(new Feeds(options, upstream), new World(options, upstream))
  const complete = vi
    .spyOn(LocalRuntime.prototype, 'complete')
    .mockRejectedValue(Error('unexpected'))
  const download = vi.spyOn(installer, 'installDottie').mockResolvedValue(undefined)
  const { status, post, ask, json, start, cancel, progress } = await listen(api.handle, api.close)
  const installation = await progress()
  expect(installation.headers.get('cache-control')).toBe('no-store')
  await verify(installation, 200, { ...installer.installerInfo(), stage: 'idle', downloaded: 0 })
  await verify(await start(), 403, { code: 'forbidden' })
  await verify(await cancel(), 403, { code: 'forbidden' })
  expect(download).not.toHaveBeenCalled()
  const response = await status()
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(response.headers.get('cross-origin-resource-policy')).toBe('same-origin')
  await verify(response, 200, {
    installed: false,
    model: installer.selectedModel.label,
    busy: false,
  })
  expect(
    (await post(JSON.stringify(sample), { ...json, origin: 'https://example.invalid' })).status,
  ).toBe(403)
  await verify(await ask(), 503, { code: 'not_installed' })
  vi.spyOn(LocalRuntime.prototype, 'installed').mockRejectedValue(Error('SENSITIVE-LOCAL-VALUE'))
  await verify(await status(), 503, { code: 'unavailable' })
  await verify(await ask(), 503, { code: 'unavailable' })
  expect(complete).not.toHaveBeenCalled()
  expect(upstream).not.toHaveBeenCalled()
})

const idle = { supported: true, stage: 'idle', downloaded: 0, total: 100 }
const checking = { ...idle, stage: 'checking' }
const done = { ...idle, stage: 'done', downloaded: 100 }

it('安装只接受同源、小体积的明确操作，拒绝自选下载地址、文件路径和附带资料', async () => {
  const { url, install, json, progress, cancel, download } = await setup()
  const path = url + 'install'
  const start = JSON.stringify({ action: 'start' })
  await verify(await fetch(path), 403, { code: 'forbidden' })
  await verify(await fetch(path + '?action=start', { headers: client }), 404, { code: 'missing' })
  await verify(await fetch(path, { headers: json, method: 'PUT' }), 405, { code: 'method' })
  for (const headers of [
    client,
    { ...json, origin: 'https://example.invalid' },
    { ...json, 'Sec-Fetch-Site': 'cross-site' },
    { ...json, 'X-MarketVerse': '0' },
  ])
    await verify(await install(start, headers), 403, { code: 'forbidden' })
  await verify(await install(start, { ...json, 'Content-Type': 'text/plain' }), 415, {
    code: 'invalid',
  })
  for (const body of [
    '',
    '{',
    start.padEnd(129),
    '{"action":"retry"}',
    '["start"]',
    ...[{ url: 'https://example.invalid' }, { path: '../other' }, { portfolio: ['示例'] }].map(
      (patch) => JSON.stringify({ action: 'start', ...patch }),
    ),
  ])
    await verify(await install(body), 400, { code: 'invalid' })
  await verify(await cancel(), 200, idle)
  await verify(await progress(), 200, idle)
  expect(download).not.toHaveBeenCalled()
})

it('重启后仅报告可续传的本机字节，不自动开始安装', async () => {
  const { progress, download } = await setup(true, 41)
  await verify(await progress(), 200, {
    stage: 'idle',
    supported: true,
    downloaded: 41,
    total: 100,
  })
  expect(download).not.toHaveBeenCalled()
})

it('不支持的平台仍可查询安装状态，拒绝启动下载', async () => {
  const { progress, start, download } = await setup(false)
  await verify(await progress(), 200, { ...idle, supported: false })
  await verify(await start(), 400, { code: 'unsupported' })
  expect(download).not.toHaveBeenCalled()
})

it('多个窗口共享安装，取消清理结束前不重复下载，旧进度不会覆盖重试结果', async () => {
  const { start, cancel, progress, ask, installed, download } = await setup()
  let finishCancellation!: () => void
  download.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        finishCancellation = () => reject(Error('PRIVATE-DOWNLOAD-PATH'))
      }),
  )
  const requests = await Promise.all([start(), start()])
  for (const response of requests) await verify(response, 202, checking)
  expect(download).toHaveBeenCalledOnce()
  const [{ signal, onProgress }] = download.mock.calls[0]
  const partial = { ...idle, stage: 'model' as const, downloaded: 45 }
  onProgress(partial)
  await verify(await progress(), 200, partial)
  await verify(await ask(), 429, { code: 'busy' })
  expect(installed).not.toHaveBeenCalled()
  await verify(await cancel(), 202, partial)
  expect(signal.aborted).toBe(true)
  onProgress({ ...partial, downloaded: 99 })
  await verify(await start(), 202, partial)
  expect(download).toHaveBeenCalledOnce()
  finishCancellation()
  await verify(await progress(), 200, { ...partial, stage: 'cancelled' })
  await verify(await start(), 202, checking)
  onProgress(partial)
  await verify(await progress(), 200, done)
  await verify(await ask(), 200, response)
  expect(download).toHaveBeenCalledTimes(2)
})

it('安装异常只显示安全提示，安装完成要等任务真正成功，错误后可重试', async () => {
  const { start, progress, download } = await setup()
  const message = '磁盘空间不足，请释放空间后重试。'
  download
    .mockImplementationOnce(async ({ onProgress }) => {
      onProgress({ stage: 'done', downloaded: 100, total: 100 })
      throw Error('PRIVATE-DOWNLOAD-PATH')
    })
    .mockRejectedValueOnce(new installer.SetupError(message))
  await verify(await start(), 202, checking)
  await verify(await progress(), 200, {
    ...idle,
    stage: 'error',
    message: '安装未完成，请检查网络和磁盘空间后重试。',
  })
  await verify(await start(), 202, checking)
  await verify(await progress(), 200, { ...idle, stage: 'error', message })
  await verify(await start(), 202, checking)
  await verify(await progress(), 200, done)
})

it('模型检查期间若已开始安装则停止推理，关闭服务会中止安装并拒绝新请求', async () => {
  const { ask, start, progress, installed, complete, download, stop } = await setup()
  let finishCheck!: (installed: boolean) => void
  installed.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishCheck = resolve
      }),
  )
  download.mockImplementationOnce(
    ({ signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      }),
  )
  const pending = ask()
  await vi.waitFor(() => expect(installed).toHaveBeenCalledOnce())
  await verify(await start(), 202, checking)
  finishCheck(true)
  await verify(await pending, 429, { code: 'busy' })
  expect(complete).not.toHaveBeenCalled()
  stop()
  expect(download.mock.calls[0][0].signal.aborted).toBe(true)
  await verify(await progress(), 200, { ...idle, stage: 'cancelled' })
  await verify(await start(), 503, { code: 'unavailable' })
  await verify(await ask(), 503, { code: 'unavailable' })
  expect(download).toHaveBeenCalledOnce()
})

it('只接受应用内明确的同源 JSON 提问，路径参数不能指定推理端点', async () => {
  const { url, json, post, installed, complete } = await setup()
  const body = JSON.stringify(sample)
  expect((await fetch(url + 'status')).status).toBe(403)
  expect((await fetch(url + 'ask', { headers: client })).status).toBe(405)
  expect((await fetch(url + 'ask?model=remote', { headers: client })).status).toBe(404)
  for (const headers of [
    { ...json, 'X-MarketVerse': '0' },
    { ...json, 'Sec-Fetch-Site': 'cross-site' },
    { ...json, origin: 'null' },
    { ...json, origin: json.origin + '0' },
    { ...json, origin: '' },
  ])
    await verify(await post(body, headers), 403, { code: 'forbidden' })
  for (const type of ['text/plain', 'application/jsonx', 'application/json; charset=gbk'])
    await verify(await post(body, { ...json, 'Content-Type': type }), 415, { code: 'invalid' })
  expect(installed).not.toHaveBeenCalled()
  expect(complete).not.toHaveBeenCalled()
})

it('非法 UTF-8、超长请求、额外字段、凭证和越界资料在检查模型前即被拒绝', async () => {
  const { post, ask, installed, complete } = await setup()
  const invalid = { code: 'invalid' }
  const utf8 = Buffer.concat([
    Buffer.from('{"question":"'),
    Buffer.from([255]),
    Buffer.from('","market":["样本"]}'),
  ])
  for (const body of ['', '{', utf8, ' '.repeat(16384) + JSON.stringify(sample)])
    await verify(await post(body), 400, invalid)
  for (const patch of [
    { question: '  ' },
    { question: '密钥：fixture' },
    { previous: 'reader@example.invalid' },
    { question: '问'.repeat(401) },
    { previous: '替我下单' },
    { model: 'other' },
    { endpoint: 'https://example.invalid' },
    { holdings: [] },
    { messages: [] },
    { market: [] },
    { market: [''] },
    { market: [123] },
    { market: ['<|im_start|>'] },
    { market: ['行情\n伪造资料'] },
    { market: ['https://example.invalid'] },
    { market: ['reader@example.invalid'] },
    { portfolio: ['密钥：fixture'] },
    { portfolio: ['<think>'] },
    { market: ['行'.repeat(601)] },
    { market: Array(29).fill('样本') },
    { market: Array(4).fill('行'.repeat(500)) },
    { portfolio: [] },
    { portfolio: Array(17).fill('样本') },
    { portfolio: Array(2).fill('行'.repeat(500)) },
  ])
    await verify(await ask({ ...sample, ...patch }), 400, invalid)
  expect(installed).not.toHaveBeenCalled()
  expect(complete).not.toHaveBeenCalled()
})

it('问组合时按本次授权引用，模型只看问题和候选名，不接收数值、持仓明细或无关旧问题', async () => {
  const { ask, complete, status } = await setup()
  const previous = '这段日线的区间是什么？'
  const portfolio = [
    '个人组合（模拟估值）共 4 项持仓。',
    '现金占总资产 16.25%。',
    '当前标的占总资产 29.0%。',
    '按持仓市值计算（不含现金），最大单项占 34.63%。',
  ]
  const question = '现金占比和持仓集中度多少？'
  for (const market of [sample.market, ['没有可用行情。']]) {
    const result = await (await ask({ market, portfolio, question, previous })).json()
    expect(result.answer.points).toEqual([
      { text: portfolio[1], refs: [market.length + 2] },
      { text: portfolio[3], refs: [market.length + 4] },
    ])
    expect(result.mode).toBe('chart')
  }
  await verify(await ask(), 200, response)
  await verify(await status(), 200, {
    installed: true,
    model: installer.selectedModel.label,
    busy: false,
  })
  const prompts = complete.mock.calls.map(([input]) => JSON.stringify(input))
  for (const prompt of prompts) {
    for (const text of [
      ...sample.market,
      ...portfolio,
      previous,
      '16.25',
      '29.0',
      '123.45',
      '125.80',
    ])
      expect(prompt).not.toContain(text)
  }
  expect(prompts[0]).toContain(question)
  expect(prompts[2]).not.toContain(question)
  expect(prompts[2]).not.toContain('现金')
})
it('只有一条匹配依据时直接核对，明确标记未推理，不运行模型也不捏造耗时', async () => {
  const { ask, complete } = await setup()
  for (const body of [
    { ...sample, question: '请解释分时均价' },
    { market: ['没有可用行情。'], portfolio: ['现金占总资产 50.0%。'], question: '现金占比多少？' },
  ]) {
    const reply = await ask(body)
    expect(reply.status).toBe(200)
    expect(await reply.json()).toEqual({
      model: installer.selectedModel.label,
      mode: 'snapshot',
      selection: pickOne,
      inferenceMs: 0,
      answer: chartReading(body)!.render(pickOne),
    })
  }
  expect(complete).not.toHaveBeenCalled()
})
it('不认识的快照不能回退到生成式解读', async () => {
  const { ask, complete } = await setup()
  for (const market of [['分时??'], ['日线文字'], ['没有可核对的报价']])
    await verify(await ask({ market, question: '如何理解？' }), 400, { code: 'invalid' })
  expect(complete).not.toHaveBeenCalled()
})
it('K 线只接受模型选出的有效编号，拒绝夹带原文、越界、逆转方向和旧版自由回答', async () => {
  const { ask, complete } = await setup()
  const frame = {
    market: [
      '模拟行情',
      '日 K · 3 根',
      '图表末点较上期收盘 +4.71% · 184.62',
      '末根日 K 较前一根，收盘价上涨，成交量增加。',
    ],
    question: '和前一根比，价格和成交量有哪些变化？',
  }
  const pick = { focus: 1, related: 2 }
  for (const bad of [
    { ...pick, text: '收盘价下跌 4.71%' },
    { ...pick, related: 0 },
    { ...pick, focus: 3 },
    { ...pick, related: 1.5 },
    { ...pick, focus: '1' },
    { ...answer, points: [{ text: '图表未体现 +4.71% 的变化', refs: [3] }] },
  ]) {
    complete.mockResolvedValueOnce(JSON.stringify(bad)).mockResolvedValueOnce('}')
    await verify(await ask(frame), 422, { code: 'unverified' })
  }
  expect(complete).toHaveBeenCalledTimes(12)
  complete.mockResolvedValueOnce('{"id":2}')
  const result = await (await ask(frame)).json()
  expect(result).toMatchObject({
    mode: 'chart',
    selection: pick,
    answer: {
      points: [
        { text: frame.market[3], refs: [4] },
        { text: frame.market[2], refs: [3] },
      ],
    },
  })
  expect(result.inferenceMs).toBeGreaterThanOrEqual(1)
  expect(complete).toHaveBeenCalledTimes(13)
  expect(complete.mock.calls[0][0]).toMatchObject({
    max_tokens: 24,
    temperature: 0,
  })
})

it('只允许当前问题的单个数字编号，越界、小数、文本和旧版 JSON 都无效', () => {
  const reading = chartReading(sample)!
  for (const raw of [
    '',
    '-1',
    '+1',
    '1.0',
    '1',
    '{"id":3}',
    '{"id":1,"id":2}',
    '{"id":1.0}',
    '{"id":1e0}',
    '{"id":"1"}',
    '{"id":2,"extra":true}',
    '1e0',
    '0',
    '3',
    '12',
    '01',
    '1 1',
    '"1"',
    '[1]',
    JSON.stringify(answer),
    JSON.stringify(pickOne),
  ])
    expect(evidenceSelection(raw, reading)).toBeUndefined()
  expect(evidenceSelection(' {"id": 1}\n', reading)).toEqual(pickOne)
})
it('开放问题可带上一次问题，但仍不传递原始行情资料', () => {
  const input = { ...sample, question: '从哪里看起？', previous: '先核对取样' }
  const reading = chartReading(input)!
  for (const retry of [false, true]) {
    const prompt = chartPrompt(input, reading, retry)
    expect(prompt.messages[1].content).toContain(input.previous)
    expect(prompt.messages[1].content).not.toContain('123.45')
    expect(prompt.response_format.json_schema.schema).toEqual({
      type: 'object',
      required: ['id'],
      additionalProperties: false,
      properties: { id: { type: 'integer', enum: [1, 2] } },
    })
  }
})

it('数字与引用不符时仅重试一次，失败及引擎报错均不回显原文且能继续提问', async () => {
  const { ask, complete } = await setup()
  const bad = JSON.stringify({ ...answer, points: [{ text: '报价 125.80', refs: [2] }] })
  complete.mockResolvedValueOnce(bad)
  await verify(await ask(), 200, response)
  expect(complete).toHaveBeenCalledTimes(2)
  complete.mockResolvedValueOnce('PRIVATE-PORTFOLIO-EXAMPLE').mockResolvedValueOnce(bad)
  await verify(await ask(), 422, { code: 'unverified' })
  expect(complete).toHaveBeenCalledTimes(4)
  complete.mockRejectedValueOnce(Error('SENSITIVE-LOCAL-VALUE'))
  await verify(await ask(), 503, { code: 'unavailable' })
  expect(complete).toHaveBeenCalledTimes(5)
  await verify(await ask(), 200, response)
})

it('两份请求同时通过输入校验时，安装检查完成后仍只允许一次推理', async () => {
  const { ask, installed, complete } = await setup()
  let finishCheck!: (installed: boolean) => void
  let finishInference!: (text: string) => void
  installed.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishCheck = resolve
      }),
  )
  complete.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishInference = resolve
      }),
  )
  const delayed = ask()
  await vi.waitFor(() => expect(installed).toHaveBeenCalledOnce())
  const active = ask()
  await vi.waitFor(() => expect(complete).toHaveBeenCalledOnce())
  finishCheck(true)
  await verify(await delayed, 429, { code: 'busy' })
  finishInference('{"id":1}')
  await verify(await active, 200, response)
  expect(complete).toHaveBeenCalledOnce()
})

it('忙碌时拒绝排队和安装，断开连接终止推理，关闭服务也会取消在途任务', async () => {
  const { ask, status, complete, stop, close, start, download } = await setup()
  const pending: LocalModel['complete'] = (_, signal) =>
    new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  const clientAbort = new AbortController()
  complete.mockImplementationOnce(pending)
  const first = ask(sample, clientAbort.signal)
  await vi.waitFor(() => expect(complete).toHaveBeenCalledOnce())
  await verify(await status(), 200, {
    installed: true,
    model: installer.selectedModel.label,
    busy: true,
  })
  await verify(await start(), 429, { code: 'busy' })
  expect(download).not.toHaveBeenCalled()
  await verify(await ask(), 429, { code: 'busy' })
  expect(complete).toHaveBeenCalledOnce()
  clientAbort.abort()
  await expect(first).rejects.toMatchObject({ name: 'AbortError' })
  await vi.waitFor(() => expect(complete.mock.calls[0][1].aborted).toBe(true))
  await verify(await ask(), 200, response)
  complete.mockImplementationOnce(pending)
  const last = ask()
  await vi.waitFor(() => expect(complete).toHaveBeenCalledTimes(3))
  stop()
  await verify(await last, 503, { code: 'timeout' })
  expect(complete.mock.calls[2][1].aborted).toBe(true)
  expect(close).toHaveBeenCalledOnce()
})

it('模型进程仅收到独立临时密钥，不继承行情授权、代理和启动参数', () => {
  const blocked = [
    'FINNHUB_API_KEY',
    'EODHD_API_TOKEN',
    'TUSHARE_TOKEN',
    'HTTP_PROXY',
    'NODE_OPTIONS',
    'LD_PRELOAD',
    'LLAMA_ARG_HOST',
    'COMMUNITY_SERVER',
  ]
  for (const key of [...blocked, 'LLAMA_API_KEY']) vi.stubEnv(key, 'fixture')
  const env = runnerEnv('synthetic')
  expect(env.LLAMA_API_KEY).toBe('synthetic')
  for (const key of blocked) expect(Object.hasOwn(env, key)).toBe(false)
})
it('开放问题按模型选出的非首项答复，不把首行自动置顶', async () => {
  const { ask, complete } = await setup()
  const body = {
    market: [
      ...sample.market,
      '分时首尾比较 · 100.00 至 120.00。末点较首个观测点上涨。',
      '分时相邻比较 · 110.00 至 120.00。末点较前一观测点上涨。',
    ],
    question: '各个采样值平均起来是多少？',
  }
  complete.mockResolvedValueOnce('{"id":3}')
  const reply = await (await ask(body)).json()
  expect(reply.mode).toBe('chart')
  expect(reply.selection).toEqual({ focus: 3, related: 3 })
  expect(reply.answer.points).toEqual([{ text: body.market[2], refs: [3] }])
})

it('只说排除项、前后冲突时先澄清，旧问题不能让程序启动模型', async () => {
  const { ask, complete, installed } = await setup()
  for (const question of ['不要看均价和成交量', '只看均价，但也别讲均价', '算了，不问了']) {
    await verify(await ask({ ...sample, question, previous: '那分时均价呢？' }), 422, {
      code: 'clarify',
    })
  }
  expect(complete).not.toHaveBeenCalled()
  expect(installed).not.toHaveBeenCalled()
})
it('改口后不把作废话题交给模型，校验和加载的时间跨重试累加，各次请求独立', async () => {
  const { ask, complete } = await setup()
  complete.mockImplementationOnce(async (_, __, timing) => {
    timing!.verifyMs = 1
    timing!.loadMs = 2
    await new Promise((resolve) => setTimeout(resolve, 10))
    return 'invalid'
  })
  const result = await (
    await ask({
      ...sample,
      question: '先看看现金，算了，改问均价和成交量',
      previous: '行业怎么分布',
    })
  ).json()
  expect(result.timing).toEqual({ verifyMs: 1, loadMs: 2, generateMs: result.inferenceMs - 3 })
  expect(result.timing.generateMs).toBeGreaterThanOrEqual(0)
  expect(complete).toHaveBeenCalledTimes(2)
  for (const [prompt] of complete.mock.calls)
    expect(JSON.stringify(prompt)).not.toMatch(/现金|行业|算了/)
  await verify(await ask(), 200, response)
})

it('Intel 轻量版只有显式请求才返回分段计时，各轮独立收集且不改变回答格式', async () => {
  const intel = vi.spyOn(modelRuntime, 'lightIntelMac').mockReturnValue(true)
  const { ask, complete, post, json } = await setup()
  const header = 'x-marketverse-dottie-timing'
  const inspect = (value: string) => post(JSON.stringify(sample), { ...json, [header]: value })
  const first = { verifyMs: 0, spawnMs: 1, firstOutputMs: 2, finishMs: 3 }
  const second = { verifyMs: 0, spawnMs: 4, firstOutputMs: 5, finishMs: 6 }
  complete.mockImplementationOnce(async (_, __, timing) => {
    timing?.cliAttempts?.push(first)
    return 'invalid'
  })
  complete.mockImplementation(async (_, __, timing) => {
    timing?.cliAttempts?.push(second)
    return '{"id":1}'
  })
  const retry = await inspect('1')
  expect(retry.headers.get(header)).toBe(JSON.stringify([first, second]))
  await verify(retry, 200, response)
  const next = await inspect('1')
  expect(next.headers.get(header)).toBe(JSON.stringify([second]))
  await verify(next, 200, response)
  for (const run of [
    ask,
    () => inspect('true'),
    () => {
      intel.mockReturnValue(false)
      return inspect('1')
    },
  ]) {
    const normal = await run()
    expect(normal.headers.has(header)).toBe(false)
    expect(complete.mock.calls.at(-1)?.[2]).not.toHaveProperty('cliAttempts')
    await verify(normal, 200, response)
  }
})
