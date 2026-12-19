import { afterEach, expect, it, vi } from 'vitest'
import { fx, quoteFor, quotes } from '@marketverse/market-engine'
import { appendSplit, type Portfolio } from '@marketverse/portfolio-engine'
import { chartReading, supportedAnalysis, type Instrument, type Quote } from '@marketverse/shared'
import * as storage from '@marketverse/storage'
import type { GrowthView } from '../growth/store'
import {
  citySelectionKey,
  loadPortfolioFocus,
  portfolioBrief,
  portfolioCurrent,
  portfolioFocus,
  rememberOpenedCity,
} from './dottiePortfolio'
import { newCity, transaction } from './model'
import { openPositions, valuation } from './valuation'

const mark = (symbol: string, price: number, mode: Quote['mode'] = 'demo'): Quote => ({
  ...quotes.find((q) => q.symbol === symbol)!,
  price,
  mode,
  timestamp: new Date().toISOString(),
})
const nvda = mark('NVDA', 40)
const apple = mark('AAPL', 30)
const tesla = mark('TSLA', 20)
const btc = mark('BTC', 10)
const demo = [nvda, apple, tesla, btc]
const view = { selected: nvda.id, stress: false, replay: false }

function city(data: Quote[] = demo, cash = '100') {
  const p = newCity('隐私城市', cash)
  for (const q of data)
    p.transactions.push(transaction('set', '9712.85', q, '1', q.currency === 'USD' ? '1' : '0.125'))
  return p
}

function brief(data: Quote[], id: string, cash = '100') {
  const p = city(data, cash)
  const result = valuation(p, openPositions(p), data, false)
  return portfolioBrief(portfolioFocus(p, result, data, false, false), id)
}

function selected(p: Portfolio, preference: string | null = p.id) {
  const getItem = vi.fn(() => preference)
  vi.stubGlobal('localStorage', { getItem })
  rememberOpenedCity(p.id, preference)
  const read = vi.spyOn(storage, 'readExistingPortfolio').mockResolvedValue(structuredClone(p))
  return { read, getItem }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('按总资产算现金与当前持仓，按持仓市值算集中度和行业，摘要不含账本原文', () => {
  const p = city()
  const before = structuredClone(p)
  const result = valuation(p, openPositions(p), demo, false)
  const focus = portfolioFocus(p, result, demo, false, false, view)
  expect(focus).toEqual({
    status: 'ready',
    real: false,
    count: 4,
    ids: demo.map((q) => q.id),
    selected: nvda.id,
  })
  const text = portfolioBrief(focus, nvda.id).join('')
  expect(text).toContain('模拟估值')
  expect(text).toContain('共 4 项持仓')
  expect(text).toContain('现金占总资产 50.0%')
  expect(text).toContain('最大单项占 40%，前三项合计占 90%')
  expect(text).toContain('当前标的占总资产 20.0%')
  expect(text).toContain('该项为最大持仓')
  expect(text).toContain('信息技术占持仓市值 70.0%')
  for (const privateValue of [
    p.id,
    p.name,
    p.transactions[0].id,
    '9712.85',
    '200',
    '100',
    'NVDA',
    nvda.name,
    nvda.id,
  ])
    expect(text).not.toContain(privateValue)
  expect(portfolioBrief(focus, mark('VOO', 10).id).join('')).toContain('未持有当前标的')
  expect(portfolioBrief(focus, 'NVDA')).toEqual(portfolioBrief(focus))
  expect(portfolioBrief({ ...focus })).toEqual([])
  expect(p).toEqual(before)
})

it('每项证据可单独引用，当前标的和组合的最大类别分开计算', () => {
  const lines = brief(demo, btc.id)
  expect(lines).toContain('持仓市值占总资产 50.0%。分子是全部持仓市值，分母包含现金。')
  expect(lines).toContain('当前标的占总资产 5.0%。总资产包含现金。')
  expect(lines).toContain('当前标的占持仓市值 10%，不含现金。另有市值更高的持仓。')
  expect(lines).toContain('行业或资产类别中，信息技术占持仓市值 70.0%，占比最高。')
  expect(lines).toContain('所属类别加密资产占持仓市值 10.0%。')
  expect(
    lines.some((line) => /^本次组合摘要不含.+分红、损益.+无法推算收益率或回撤/.test(line)),
  ).toBe(true)
  for (const [i, text] of lines.entries()) {
    const answer = {
      overview: '模拟估值',
      points: [{ text, refs: [i + 1] }],
      guide: '请核对当前组合。',
    }
    expect(supportedAnalysis(answer, lines)).toBe(true)
  }
})

it('总仓位与现金分别按原金额算，半个显示单位时说明尾差，不以相减代替独立舍入', () => {
  const data = [mark('NVDA', 33.35), mark('BTC', 10)]
  const text = brief(data, btc.id, '56.65').join('')
  expect(text).toContain('持仓市值占总资产 43.4%')
  expect(text).toContain('现金占总资产 56.7%')
  expect(text).toContain('分别四舍五入，合计有尾差')
  expect(text).toContain('当前标的占总资产 10.0%')
  expect(text).toContain('当前标的占持仓市值 23.07%')
})

it('组合问题直接引用授权时生成的摘要，没有行情图表时也不混用标的、行业与总仓位', () => {
  const portfolio = brief(demo, btc.id)
  const market = ['模拟行情 · 当前没有有效图表']
  for (const [question, expected] of [
    ['只问现金占比', '现金占总资产 50.0%'],
    ['组合总仓位多少？', '持仓市值占总资产 50.0%'],
    ['当前标的占持仓市值多少？', '当前标的占持仓市值 10%'],
    ['当前标的所属行业占比？', '所属类别加密资产占持仓市值 10.0%'],
    ['哪个行业占比最高？', '行业或资产类别中，信息技术占持仓市值 70.0%'],
    ['我收到多少分红？', '本次组合摘要不含'],
  ]) {
    const plan = chartReading({ question, market, portfolio })!
    const answer = plan.render({ focus: plan.options.length, related: plan.options.length })!
    const first = answer.points[0]
    expect(first.text.startsWith(expected), question).toBe(true)
    expect(first.refs).toEqual([market.length + portfolio.indexOf(first.text) + 1])
  }
})

it('所有内置类别并列时，摘要仍在请求与单条引用长度限制内', () => {
  const groups = new Map<string, Quote>()
  for (const q of quotes) {
    groups.set(q.kind === 'crypto' ? '加密资产' : q.sector, { ...q, price: 100 / fx[q.currency] })
  }
  const data = [...groups.values()]
  expect(data.length).toBeGreaterThan(2)
  const lines = brief(data, data[0].id)
  expect(lines.length).toBeLessThanOrEqual(16)
  expect(lines.join('').length).toBeLessThanOrEqual(900)
  expect(lines.every((line) => line.length <= 300)).toBe(true)
  const tied = lines.find((line) => line.startsWith('行业或资产类别中'))
  expect(tied).toContain('并列最高')
  for (const sector of groups.keys()) expect(tied).toContain(sector)
})

it('所选证券不在组合时，保留组合集中度，不借用持仓权重或所在行业', () => {
  const lines = brief([nvda, apple], btc.id)
  expect(lines).toContain('组合未持有当前标的。')
  expect(lines.join('')).toContain('最大单项占 57.14%，前三项合计占 100%')
  expect(lines.join('')).toContain('持仓不足三项，合计按实际的 2 项计算')
  expect(lines.join('')).not.toMatch(/当前标的占|所属类别|加密资产/)
})

it('行业与持仓市值并列时保留并列，区别于不同市值四舍五入后显示相同', () => {
  const ties = brief([nvda, mark('BTC', 40)], btc.id)
  expect(ties.join('')).toContain('信息技术、加密资产各占持仓市值 50.0%，并列最高')
  expect(ties.join('')).toContain('该项与其他持仓并列最大')
  const close = brief([nvda, mark('BTC', 39.99)], btc.id)
  expect(close.join('')).toContain('信息技术占持仓市值 50.0%，占比最高')
  expect(close.join('')).toContain('另有市值更高的持仓')
  expect(close.join('')).not.toContain('并列')
})

it('当前标的与最大持仓都以持仓市值为分母时，百分比在相同精度下四舍五入', () => {
  const data = [mark('NVDA', 133.38), mark('AAPL', 133.33), mark('BTC', 133.29)]
  const result = brief(data, nvda.id, '600').join('')
  expect(result).toContain('现金占总资产 60.0%')
  expect(result).toContain('当前标的占总资产 13.3%')
  expect(result).toContain('当前标的占持仓市值 33.35%')
  expect(result).toContain('最大单项占 33.35%')
  expect(result).toContain('该项为最大持仓')
})

it('四舍五入到零或全部时保留实际还有持仓的说明', () => {
  const data = [mark('NVDA', 20000), mark('BTC', 0.01)]
  const small = brief(data, btc.id, '0.01').join('')
  expect(small).toContain('当前标的占持仓市值 0%（四舍五入后显示为零，实际非零）')
  expect(small).toContain('当前标的占总资产 0.0%（四舍五入后显示为零，实际非零）')
  expect(small).toContain('占比经过四舍五入，其他持仓仍有市值')
  expect(small).not.toContain('组合未持有')
  const large = brief(data, nvda.id, '0.01').join('')
  expect(large).toContain('当前标的占持仓市值 100%（四舍五入后显示为全部，仍有其他部分）')
  expect(large).toContain('现金占总资产 0.0%（四舍五入后显示为零，实际非零）')
})

it('缺价和缺汇率按整本账暂停估值，不代入成本、外部字段或部分权重', () => {
  const hk = mark('0700.HK', 80, 'delayed')
  const live = mark('AAPL', 70, 'live')
  const p = city([nvda, live, hk])
  const data = [live, hk, nvda]
  const result = valuation(p, openPositions(p), data, true)
  const focus = portfolioFocus(p, result, data, true, false, view)
  expect(focus).toMatchObject({ status: 'pending', count: 3, ids: [], selected: undefined })
  const text = portfolioBrief(focus, live.id).join('')
  expect(text).toContain('缺少报价 1 项，缺少汇率 1 项')
  expect(text).toContain('暂不可估值')
  expect(text).not.toMatch(/%|9712|AAPL|NVDA|0700/)
})

it('压力预演和回放不暴露当前仓位，也不读取个人库', async () => {
  const p = city()
  const { read } = selected(p)
  const result = valuation(p, openPositions(p), demo, false, undefined, 15)
  for (const status of ['stress', 'replay'] as const) {
    const focus = portfolioFocus(p, result, demo, false, false, { ...view, [status]: true })
    expect(focus).toEqual({ status, count: 0, ids: [], real: false })
    expect(portfolioBrief(focus, nvda.id)).toEqual([])
    expect(await portfolioCurrent(focus)).toBe(false)
  }
  expect(read).not.toHaveBeenCalled()
})

it('持仓与行情源、时间或报价不同以及模拟拆股时不借用首页 K 线', () => {
  const p = city([nvda])
  const result = valuation(p, openPositions(p), demo, false)
  for (const replaced of [{ source: '另一个来源' }, { timestamp: '2000-01-01' }, { price: 99 }]) {
    const focus = portfolioFocus(p, result, [{ ...nvda, ...replaced }], false, false, view)
    expect(focus.ids).toEqual([])
    expect(focus.selected).toBeUndefined()
    const text = portfolioBrief(focus, nvda.id).join('')
    expect(text).toContain('行情口径不同')
    expect(text).not.toMatch(/当前标的占|组合未持有|所属类别/)
  }
  const split = appendSplit(p, nvda, new Date(Date.now() + 1000).toISOString(), {
    mode: 'demo',
    factor: '2',
    quantityAdjusted: false,
    id: crypto.randomUUID(),
  })
  const adjusted = valuation(split, openPositions(split), demo, false)
  expect(portfolioFocus(split, adjusted, demo, false, false, view).ids).toEqual([])
  const incompatible = valuation(split, openPositions(split), demo, true)
  const focus = portfolioFocus(split, incompatible, demo, true, false)
  expect(portfolioBrief(focus).join('')).toContain('拆股口径不同')
})

it('空城、全现金和不足一美分的仓位不产生虚假集中度', () => {
  for (const cash of ['0', '100']) {
    const p = newCity('空城', cash)
    const result = valuation(p, openPositions(p), [], true)
    const text = portfolioBrief(portfolioFocus(p, result, [], true, false)).join('')
    expect(text).toContain('共 0 项持仓')
    expect(text).toContain('组合没有持仓，无法计算持仓集中度和行业占比。')
    expect(text).not.toMatch(/最大单项|前三项|NaN|Infinity/)
    if (cash === '0') expect(text).not.toContain('%')
    else {
      expect(text).toContain('现金占总资产 100.0%')
      expect(text).toContain('持仓市值占总资产 0.0%')
    }
  }
  const p = city([btc])
  const result = valuation(p, openPositions(p), [{ ...btc, price: 0.001 }], false)
  expect(portfolioBrief(portfolioFocus(p, result, demo, false, false)).join('')).not.toContain('%')
})

it('现金和仓位各半美分时不把两者都报成总资产的 100%，超大金额按十进制算占比', () => {
  const small = newCity('零头', '0.005')
  const tiny = mark('BTC', 0.005)
  small.transactions.push(transaction('set', '1', tiny))
  const result = valuation(small, openPositions(small), [tiny], false)
  expect(result.summary).toMatchObject({ total: 0.01, cash: 0.01, holdings: [{ value: 0.01 }] })
  expect(
    portfolioBrief(portfolioFocus(small, result, [tiny], false, false), btc.id).join(''),
  ).not.toContain('%')
  const large = newCity('大额', '0')
  const prices = [mark('BTC', 1.25e12), mark('AAPL', 3.75e12)]
  for (const q of prices)
    large.transactions.push(transaction('set', '1000000000000', q, '1000000000000'))
  const big = valuation(large, openPositions(large), prices, false)
  expect(big.summary?.total).toBe(5e24)
  const focus = portfolioFocus(large, big, prices, false, false)
  expect(portfolioBrief(focus, btc.id).join('')).toContain('当前标的占总资产 25.0%')
})

it('全市场导入的持仓不加入行情选择器，名称与分类不能注入摘要，也不能被忽略', async () => {
  const external: Instrument = {
    id: 'NASDAQ:stock:TESTX:USD',
    symbol: 'TESTX',
    name: '外部私密文字',
    market: 'US',
    currency: 'USD',
    exchange: 'NASDAQ',
    kind: 'stock',
    sector: '泄露账本',
    category: '外部分类',
  }
  const live = mark('NVDA', 40, 'live')
  const q: Quote = {
    ...quoteFor(external),
    price: 10,
    mode: 'live',
    source: '外部行情',
    timestamp: live.timestamp,
  }
  const p = city([live, q])
  p.instruments = [external]
  selected(p)
  const pending = await loadPortfolioFocus([live], true, undefined, new Map())
  expect(pending).toMatchObject({ status: 'pending', count: 2 })
  expect(portfolioBrief(pending!).join('')).toContain('缺少报价 1 项')
  const full = await loadPortfolioFocus([live, q], true, undefined, new Map())
  expect(full).toMatchObject({ status: 'ready', count: 2, ids: [nvda.id] })
  const text = portfolioBrief(full!, q.id).join('')
  expect(text).toContain('最大单项占 80%')
  expect(text).toContain('部分持仓的行业未知')
  expect(text).not.toMatch(/外部|TESTX|泄露/)
})

it('主页只读本页有效价格及汇率，过期失效，待复核行情不能用于计算权重', async () => {
  const q = mark('0700.HK', 100, 'delayed')
  const p = city([q])
  const { read } = selected(p, null)
  const fx = { rates: { USD: 1, HKD: 0.125, CNY: 0.15 }, asOf: '不应转发', source: '私人来源' }
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const fresh = await loadPortfolioFocus([q], true, fx, new Map())
  expect(fresh).toMatchObject({ status: 'ready', count: 1, ids: [q.id] })
  expect(read.mock.calls[0][0]).toBe(p.id)
  const text = portfolioBrief(fresh!, q.id).join('')
  expect(text).toContain('真实行情，含延时')
  expect(text).toContain('当前标的占总资产 11.1%')
  expect(text).not.toMatch(/私人来源|不应转发|0700/)
  expect(await portfolioCurrent(fresh!)).toBe(true)
  const review = { quote: q, anchor: { source: q.source }, needsReview: true } as GrowthView
  const blocked = await loadPortfolioFocus([q], true, fx, new Map([[q.id, review]]))
  expect(blocked?.status).toBe('pending')
  expect(portfolioBrief(blocked!).join('')).toContain('待核对')
  expect(portfolioBrief(blocked!).join('')).not.toContain('%')
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse(q.timestamp) + 15 * 86400000)
  expect(await portfolioCurrent(fresh!)).toBe(false)
  const stale = await loadPortfolioFocus([q], true, fx, new Map())
  expect(stale?.status).toBe('pending')
  expect(fetch).not.toHaveBeenCalled()
})

it('另一标签改账、切换城市、记录丢失或拒绝本机读取时终止本次使用', async () => {
  const p = city()
  const { getItem, read } = selected(p)
  const load = () => loadPortfolioFocus(demo, false, undefined, new Map())
  const focus = await load()
  expect(getItem).toHaveBeenCalledWith(citySelectionKey)
  expect(await portfolioCurrent(focus!)).toBe(true)
  const changed = structuredClone(p)
  changed.transactions.push(transaction('set', '50', nvda, '2'))
  read.mockResolvedValueOnce(changed)
  expect(await portfolioCurrent(focus!)).toBe(false)
  read.mockResolvedValueOnce(changed)
  const revised = await load()
  expect(portfolioBrief(revised!, nvda.id).join('')).toContain('当前标的占总资产 33.3%')
  read.mockResolvedValueOnce(undefined)
  expect(await load()).toBeUndefined()
  read.mockRejectedValueOnce(new Error('隐私记录'))
  expect(await load()).toBeUndefined()
  const another = crypto.randomUUID()
  getItem.mockReturnValueOnce(p.id).mockReturnValue(another)
  expect(await load()).toBeUndefined()
  read.mockClear()
  expect(await portfolioCurrent(focus!)).toBe(false)
  expect(await load()).toBeUndefined()
  expect(read).not.toHaveBeenCalled()
})
