import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import { localModel, type DottieRequest } from '@marketverse/shared'
import { afterEach, expect, it, vi } from 'vitest'
import { createDottie, parseAnalysis } from './dottie'
import { LocalRuntime, runnerEnv, type LocalModel } from './dottieRuntime'
import { Feeds, gatewayOptions } from './feeds'
import { createLocalApi } from './local'
import { World } from './world'

const sample: DottieRequest = {
  question: '图表和报价差异怎么看？',
  market: ['模拟报价 125.80 USD', '日线末点收盘 123.45 USD'],
}
const answer = {
  overview: '模拟报价高于图表末点。',
  points: [{ text: '报价 125.80，图表末点 123.45，需核对时间。', refs: [1, 2] }],
  guide: '打开专业 K 线核对交易日。',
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
  const post = (body: BodyInit, headers = json, signal?: AbortSignal) =>
    fetch(url + 'ask', { method: 'POST', headers, body, signal })
  return {
    url,
    json,
    post,
    status: () => fetch(url + 'status', { headers: client }),
    ask: (input: unknown = sample, signal?: AbortSignal) =>
      post(JSON.stringify(input), json, signal),
  }
}

async function setup() {
  const runtime = {
    installed: vi.fn<LocalModel['installed']>().mockResolvedValue(true),
    complete: vi.fn<LocalModel['complete']>().mockResolvedValue(JSON.stringify(answer)),
    close: vi.fn<LocalModel['close']>(),
  }
  const api = createDottie(runtime)
  const http = await listen(
    (req, res) =>
      api.handle(req, res, (code, body) => {
        res.writeHead(code)
        res.end(JSON.stringify(body))
      }),
    api.close,
  )
  return { ...http, ...runtime, stop: api.close }
}

async function verify(response: Response, status: number, expected: unknown) {
  expect(response.status).toBe(status)
  expect(await response.json()).toEqual(expected)
}

it('本机网关拒绝跨源请求，测试环境永不启动模型，安装检查故障仅返回错误码', async () => {
  vi.stubEnv('MARKETVERSE_TEST', '1')
  const options = gatewayOptions(() => '')
  const upstream = vi.fn<typeof fetch>()
  const api = createLocalApi(new Feeds(options, upstream), new World(options, upstream))
  const complete = vi
    .spyOn(LocalRuntime.prototype, 'complete')
    .mockRejectedValue(Error('unexpected'))
  const { status, post, ask, json } = await listen(api.handle, api.close)
  const response = await status()
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(response.headers.get('cross-origin-resource-policy')).toBe('same-origin')
  await verify(response, 200, { installed: false, model: localModel, busy: false })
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

it('仅本次明确提供的组合和上一问进入用户消息，后续提问不继承', async () => {
  const { ask, complete, status } = await setup()
  const previous = '这段日线的区间是什么？'
  const holding = '同币种持仓占比 16.25%'
  const combined = {
    ...answer,
    points: [...answer.points, { text: '这项持仓占比 16.25%。', refs: [3] }],
  }
  complete.mockResolvedValueOnce(JSON.stringify(combined))
  await verify(await ask({ ...sample, previous, portfolio: [holding] }), 200, {
    model: localModel,
    answer: combined,
  })
  await verify(await ask(), 200, { model: localModel, answer })
  await verify(await status(), 200, { installed: true, model: localModel, busy: false })
  expect(complete).toHaveBeenCalledTimes(2)
  const [first, second] = complete.mock.calls.map(([input]) => input)
  expect(first).toMatchObject({
    stream: false,
    response_format: { type: 'json_schema' },
    messages: [
      { role: 'system', content: expect.not.stringContaining(holding) },
      { role: 'user', content: expect.stringContaining(holding) },
    ],
  })
  for (const text of [...sample.market, sample.question, previous])
    expect(JSON.stringify(first)).toContain(text)
  for (const text of [previous, holding]) expect(JSON.stringify(second)).not.toContain(text)
})

it('只接收约定的 JSON 回答结构，拒绝非整数和缺失的资料编号', () => {
  expect(parseAnalysis(JSON.stringify(answer), sample.market)).toEqual(answer)
  for (const value of [
    null,
    'text',
    { ...answer, extra: true },
    { ...answer, overview: 42 },
    ...[
      null,
      {},
      { text: '说明', refs: [1], link: 'other' },
      { text: '说明', refs: ['1'] },
      { text: '说明', refs: [1.5] },
      { text: '说明', refs: [3] },
    ].map((point) => ({ ...answer, points: [point] })),
  ])
    expect(parseAnalysis(JSON.stringify(value), sample.market)).toBeUndefined()
})

it('数字与引用不符时仅重试一次，失败及引擎报错均不回显原文且能继续提问', async () => {
  const { ask, complete } = await setup()
  const bad = JSON.stringify({ ...answer, points: [{ text: '报价 125.80', refs: [2] }] })
  complete.mockResolvedValueOnce(bad)
  await verify(await ask(), 200, { model: localModel, answer })
  expect(complete).toHaveBeenCalledTimes(2)
  complete.mockResolvedValueOnce('PRIVATE-PORTFOLIO-EXAMPLE').mockResolvedValueOnce(bad)
  await verify(await ask(), 422, { code: 'unverified' })
  expect(complete).toHaveBeenCalledTimes(4)
  complete.mockRejectedValueOnce(Error('SENSITIVE-LOCAL-VALUE'))
  await verify(await ask(), 503, { code: 'unavailable' })
  expect(complete).toHaveBeenCalledTimes(5)
  await verify(await ask(), 200, { model: localModel, answer })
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
  finishInference(JSON.stringify(answer))
  await verify(await active, 200, { model: localModel, answer })
  expect(complete).toHaveBeenCalledOnce()
})

it('忙碌时拒绝排队，断开连接终止推理，关闭服务也会取消在途任务', async () => {
  const { ask, status, complete, stop, close } = await setup()
  const pending: LocalModel['complete'] = (_, signal) =>
    new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  const clientAbort = new AbortController()
  complete.mockImplementationOnce(pending)
  const first = ask(sample, clientAbort.signal)
  await vi.waitFor(() => expect(complete).toHaveBeenCalledOnce())
  await verify(await status(), 200, { installed: true, model: localModel, busy: true })
  await verify(await ask(), 429, { code: 'busy' })
  expect(complete).toHaveBeenCalledOnce()
  clientAbort.abort()
  await expect(first).rejects.toMatchObject({ name: 'AbortError' })
  await vi.waitFor(() => expect(complete.mock.calls[0][1].aborted).toBe(true))
  await verify(await ask(), 200, { model: localModel, answer })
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
