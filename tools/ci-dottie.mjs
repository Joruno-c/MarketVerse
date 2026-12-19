// Explicitly opt in to a ~0.66 GB (Mac) or ~5.1 GB (Linux) download
// on a disposable Unix desktop.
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
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { setTimeout as wait } from 'node:timers/promises'
import { smoke } from './ci-smoke.mjs'

// Keep the first request identical to the v2.1.0 native runs for comparison.
// https://github.com/Joruno-c/MarketVerse/actions/runs/50480237215
const daily = {
  question: '请依据模拟日 K 解释收盘价和短期均线的位置。',
  market: [
    '模拟数据，不能视为实盘 · 离线模拟',
    '美股 · NVDA 英伟达 · 信息技术 · 报价 184.62 USD · 较昨收涨跌幅 +3.25%',
    '日 K · 252 根 · 演示量价 · 价格单位 USD',
    '图表末点收盘价 184.62，MA5 183.7574，MA10 179.0298，MA20 173.2527。',
    '图表末点按显示精度比较，收盘价高于 MA5，MA5 高于 MA10，MA10 高于 MA20。仅描述位置，不能据此预测涨跌。',
  ],
}
// Deliberately put the cursor two weeks back. The last close is below the
// cursor but above the previous week, and neither change is the daily quote.
const weekly = {
  question: '请区分周 K 光标与图表末点，说明末点较上期的涨跌幅，以及一根周 K 怎样合并日线。',
  previous: daily.question,
  market: [
    ...daily.market.slice(0, 2),
    '周 K · 3 根 · 演示量价 · 价格单位 USD',
    '每根蜡烛合并周期内全部可用日线，取首日开盘、期间最高最低、末日收盘，成交量逐日相加。累计量不作整期增减比较。日期标注该期最后一个样本日，首尾周期可能不完整。',
    '最近光标定位 · 2026-11-27 开 187.00，高 191.00，低 185.00，收 190.00，量 700',
    '光标与图表末点分属不同周期。光标 2026-11-27 收盘 190.00，末点 2026-12-11 收盘 184.62。末点收盘价低于光标处。',
    '图表末点较上期收盘 +4.71% · 2026-12-11 · 184.62',
    '相邻收盘比较 · 周 K，前期 2026-12-04 收盘 176.31，本期 2026-12-11 收盘 184.62。收盘价上涨，涨跌幅 +4.71%。',
  ],
}
// All fixtures are synthetic. Make the first-to-last, latest step and
// quote use distinct baselines so copying a correct number cannot pass.
const intraday = {
  question: '末点相对首个观测点、前一个观测点各涨跌多少？',
  previous: weekly.question,
  market: [
    daily.market[0],
    '美股 · NVDA 英伟达 · 信息技术 · 报价 110.00 USD · 较昨收涨跌幅 -4.00%',
    '分时 · 3 个点 · 模拟时钟 UTC，按样本顺序排列 · 价格单位 USD',
    '分时均价 · UTC，末点 2026-12-11 20:00:00 价 110.00 USD，截至此处 3 个点的样本算术均价 110.00。按显示精度，价格等于样本算术均价。',
    '分时首尾比较 · UTC · USD，首个观测点 2026-12-11 19:50:00 价 100.00，末点 2026-12-11 20:00:00 价 110.00。末点较首个观测点上涨，涨跌幅 +10.00%。',
    '分时相邻比较 · UTC · USD，前一观测点 2026-12-11 19:55:00 价 120.00，末点 2026-12-11 20:00:00 价 110.00。末点较前一观测点下跌，涨跌幅 -8.33%。标注时间相隔 300 秒，间隔内可能缺报。',
  ],
}
// No selected security or chart. Industry share is deliberately present
// but excluded by the question, which asks for two different denominators.
const portfolio = {
  question: '先不看行业，只问现金占总资产的比例和持仓集中度。',
  previous: intraday.question,
  market: ['模拟行情 · 当前没有选中可用证券，没有可供分析的有效报价或图表。'],
  portfolio: [
    '个人组合（模拟估值）共 4 项持仓。',
    '本次组合摘要不含金额、各项持有数量、成本、流水、分红、损益或历史净值，无法推算收益率或回撤。',
    '现金占总资产 25.0%。总资产包含现金和持仓市值。',
    '持仓市值占总资产 75.0%。分子是全部持仓市值，分母包含现金。',
    '按持仓市值计算（不含现金），最大单项占 40%，前三项合计占 90%。',
    '行业或资产类别中，信息技术占持仓市值 70.0%，占比最高。',
  ],
}
// Only the final Mac follow-up should have exactly one relevant observation.
const cash = { ...portfolio, previous: portfolio.question, question: '现金占总资产的比例是多少？' }
// No fixed focus. The correct topic is the third option, not the first.
const ranking = { market: intraday.market, question: '各个采样值平均起来是多少？' }
const small = process.platform === 'darwin'
const model = small ? 'Qwen3 0.6B · Q8_0' : 'Qwen3 8B · Q4_K_M'

async function digest(file) {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(file)) hash.update(bytes)
  return hash.digest('hex')
}

function verifyReply({ model: name, answer, mode, selection, inferenceMs }, input) {
  assert.equal(name, model)
  if (input === cash) {
    assert.equal(mode, 'snapshot')
    assert.equal(inferenceMs, 0)
    assert.deepEqual(selection, { focus: 1, related: 1 })
  } else {
    assert.equal(mode, 'chart')
    assert.equal(selection.focus, input === ranking ? 3 : 1)
    assert(Number.isInteger(selection.related) && selection.related >= 1 && selection.related <= 9)
    assert(Number.isFinite(inferenceMs) && inferenceMs >= 1)
  }
  assert.match(answer.overview, /\p{Script=Han}/u)
  assert(answer.points.length >= 1 && answer.points.length <= 3)
  const facts = [...input.market, ...(input.portfolio ?? [])]
  const refs = answer.points.flatMap((point) => {
    assert(point.text && Array.isArray(point.refs) && point.refs.length === 1)
    assert.equal(point.text, facts[point.refs[0] - 1])
    return point.refs
  })
  assert(refs.every((n) => Number.isInteger(n) && n >= 1 && n <= facts.length))
  assert.equal(new Set(refs).size, refs.length)
  assert(answer.guide)

  // Check each relationship and its citation together. Valid numbers alone
  // would also allow an inverted comparison or a stale daily answer.
  const expectPoint = (line, claim) =>
    assert(
      answer.points.some((p) => p.refs.includes(line) && p.text.includes(claim)),
      '解读与第 ' + line + ' 行资料不符，缺少「' + claim + '」',
    )
  const text = [answer.overview, ...answer.points.map((p) => p.text), answer.guide].join(' ')
  if (input === daily) {
    expectPoint(5, '收盘价高于 MA5，MA5 高于 MA10，MA10 高于 MA20')
  } else if (input === weekly) {
    expectPoint(4, '合并周期内全部可用日线')
    expectPoint(6, '末点收盘价低于光标处')
    expectPoint(8, '收盘价上涨，涨跌幅 +4.71%')
    assert.doesNotMatch(text, /(?:未|没有|没|无法)(?:体现|反映|显示)(?:此|这|该|涨幅|变化)|3\.25%/)
  } else if (input === ranking) {
    assert.deepEqual(refs, [4])
    expectPoint(4, '价格等于样本算术均价')
  } else if (input === intraday) {
    assert.equal(answer.overview, '模拟行情 · 分时 · 末点较首个观测点上涨，涨跌幅 +10.00%')
    assert.deepEqual(refs, [5, 6])
    expectPoint(5, '末点较首个观测点上涨，涨跌幅 +10.00%')
    expectPoint(6, '末点较前一观测点下跌，涨跌幅 -8.33%')
    assert.doesNotMatch(text, /4\.00%|4\.71%|周 K/)
  } else if (input === portfolio) {
    assert.equal(answer.overview, '个人组合 · 模拟估值 · 现金占总资产 25.0%')
    assert.deepEqual(refs, [4, 6])
    expectPoint(4, '现金占总资产 25.0%')
    expectPoint(6, '按持仓市值计算（不含现金），最大单项占 40%，前三项合计占 90%')
    assert.doesNotMatch(text, /行业|70\.0%|75\.0%|分时/)
  } else {
    assert.equal(input, cash)
    assert.equal(answer.overview, '个人组合 · 模拟估值 · 现金占总资产 25.0%')
    assert.deepEqual(refs, [4])
    expectPoint(4, '现金占总资产 25.0%')
    assert.doesNotMatch(text, /行业|最大单项|前三项|70\.0%|75\.0%|分时/)
  }
  return refs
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
  const bytes = small ? 639446688 : 5027783488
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
  async function ask(input, marker) {
    const started = performance.now()
    const reply = await api('ask', input)
    const elapsed = Math.round(performance.now() - started)
    const refs = verifyReply(reply, input)
    log(
      marker,
      target,
      build,
      model,
      elapsed + 'ms',
      refs,
      reply.answer.overview,
      'inferenceMs=' + reply.inferenceMs,
    )
  }
  await ask(daily, 'DOTTIE_NATIVE_PASS')
  await ask(weekly, 'DOTTIE_FOLLOWUP_PASS')
  await ask(intraday, 'DOTTIE_INTRADAY_PASS')
  await ask(portfolio, 'DOTTIE_PORTFOLIO_PASS')
  await ask(ranking, 'DOTTIE_RANKING_PASS')
  if (small) await ask(cash, 'DOTTIE_SNAPSHOT_PASS')
  assert.deepEqual(await api('status'), { installed: true, busy: false, model })
}

if (import.meta.main) {
  assert(process.platform === 'darwin' || process.platform === 'linux')
  assert.deepEqual(process.argv.slice(2), ['--install-and-ask'])
  await smoke(checkModel)
}
