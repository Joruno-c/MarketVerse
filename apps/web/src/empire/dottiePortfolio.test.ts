import { afterEach, expect, it, vi } from 'vitest'
import { quoteFor, quotes } from '@marketverse/market-engine'
import { appendSplit, type Portfolio } from '@marketverse/portfolio-engine'
import type { Instrument, Quote } from '@marketverse/shared'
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

function city(data: Quote[] = demo) {
  const p = newCity('隐私城市', '100')
  for (const q of data)
    p.transactions.push(transaction('set', '9712.85', q, '1', q.currency === 'USD' ? '1' : '0.125'))
  return p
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
    expect(portfolioBrief(focus, nvda.id).join('')).toContain('行情口径不同')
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
    expect(text).not.toMatch(/最大单项|前三项|NaN|Infinity/)
    if (cash === '0') expect(text).not.toContain('%')
    else expect(text).toContain('现金占总资产 100.0%')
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
