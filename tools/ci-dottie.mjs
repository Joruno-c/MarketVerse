// Explicitly opt in to a 2.6–5.1 GB download on a disposable Unix desktop.
// Exercise the installed product with the same HTTP actions used by Dottie's UI.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { log } from 'node:console'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { request } from 'node:http'
import { Buffer } from 'node:buffer'
import { totalmem } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { setTimeout as wait } from 'node:timers/promises'
import { smoke } from './ci-smoke.mjs'

const market = [
  '模拟数据，不能视为实盘 · 离线模拟',
  '美股 · NVDA 英伟达 · 信息技术 · 报价 184.62 USD · 较昨收涨跌幅 +3.25%',
  '日 K · 252 根 · 演示量价 · 价格单位 USD',
  '图表末点收盘价 184.62，MA5 183.7574，MA10 179.0298，MA20 173.2527。',
  '图表末点按显示精度比较，收盘价高于 MA5，MA5 高于 MA10，MA10 高于 MA20。仅描述位置，不能据此预测涨跌。',
]
const small = process.platform === 'darwin' && totalmem() < 16 * 1024 ** 3
const model = small ? 'Qwen3 4B · Q4_K_M' : 'Qwen3 8B · Q4_K_M'

async function digest(file) {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(file)) hash.update(bytes)
  return hash.digest('hex')
}

async function checkModel({ address, target, archive, home }) {
  assert.equal(address, 'http://127.0.0.1:5173/')
  log(target, 'SHA-256', await digest(archive))
  // A cold CPU can legitimately take longer than fetch's header deadline.
  function api(endpoint, body) {
    const bytes = body ? Buffer.from(JSON.stringify(body)) : undefined
    return new Promise((resolve, reject) => {
      const req = request(
        address + 'api/dottie/' + endpoint,
        {
          method: bytes ? 'POST' : 'GET',
          agent: false,
          headers: {
            'X-MarketVerse': '1',
            ...(bytes && {
              Origin: address.slice(0, -1),
              'Content-Type': 'application/json',
              'Content-Length': bytes.length,
            }),
          },
          signal: globalThis.AbortSignal.timeout(endpoint === 'ask' ? 440_000 : 15_000),
        },
        (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('error', reject)
          res.on('data', (part) => {
            text += part
            if (text.length > 65536) res.destroy(Error('响应超出预期'))
          })
          res.on('end', () => {
            try {
              const data = JSON.parse(text)
              assert(
                [200, 202].includes(res.statusCode),
                endpoint + ' HTTP ' + res.statusCode + ' ' + (data.code ?? ''),
              )
              resolve(data)
            } catch (error) {
              reject(error)
            }
          })
        },
      )
      req.on('error', reject)
      req.end(bytes)
    })
  }
  const blank = await api('install')
  assert.equal(blank.supported, true)
  assert.equal(blank.stage, 'idle')
  assert.equal(blank.downloaded, 0)
  const bytes = small ? 2497280256 : 5027783488
  assert(blank.total > bytes && blank.total < bytes + 32_000_000)
  const end = Date.now() + 25 * 60_000
  let state = await api('install', { action: 'start' })
  let previous = ''
  while (true) {
    const progress =
      state.stage + ' ' + Math.floor((10 * state.downloaded) / state.total) * 10 + '%'
    if (progress !== previous) log(target, progress)
    previous = progress
    assert.equal(state.total, blank.total)
    if (state.stage === 'done') break
    assert(
      ['checking', 'engine', 'extracting', 'model', 'verifying'].includes(state.stage),
      state.message ?? state.stage,
    )
    assert(Date.now() < end, '下载或校验超时')
    await wait(2500)
    state = await api('install')
  }
  assert.equal(state.downloaded, blank.total)
  assert.deepEqual(await api('status'), { installed: true, busy: false, model })
  const build = target === 'macos-x64' ? 'b13000' : 'b13410'
  const engine = join(home, '.marketverse', 'dottie', build)
  const executable = target.startsWith('macos-') ? 'llama-completion' : 'llama-server'
  log('Dottie', executable, Math.round(totalmem() / 1024 ** 2), 'MiB')
  execFileSync(join(engine, executable), ['--version'], {
    cwd: engine,
    env: { HOME: home, PATH: '/usr/bin:/bin' },
    stdio: 'inherit',
    timeout: 30000,
  })
  const started = Date.now()
  const { answer, model: name } = await api('ask', {
    question: '请依据模拟日 K 解释收盘价和短期均线的位置。',
    market,
  })
  assert.equal(name, model)
  assert.match(answer.overview, /\p{Script=Han}/u)
  assert(answer.points.length >= 1 && answer.points.length <= 3)
  const refs = answer.points.flatMap((point) => {
    assert(point.text && point.refs.length > 0)
    return point.refs
  })
  assert(refs.every((n) => Number.isInteger(n) && n >= 1 && n <= market.length))
  assert(refs.includes(4) || refs.includes(5))
  assert.match([answer.overview, ...answer.points.map((p) => p.text)].join(' '), /均线|MA|移动平均/)
  assert(answer.guide)
  log(
    'DOTTIE_NATIVE_PASS',
    target,
    build,
    model,
    Date.now() - started + 'ms',
    refs,
    answer.overview,
  )
}

if (import.meta.main) {
  assert(process.platform === 'darwin' || process.platform === 'linux')
  assert.deepEqual(process.argv.slice(2), ['--install-and-ask'])
  await smoke(checkModel)
}
