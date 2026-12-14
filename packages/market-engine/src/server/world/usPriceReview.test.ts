import { afterEach, describe, expect, it, vi } from 'vitest'
import { calendarListing, filingListing, type WorldBook, type WorldItem } from '@marketverse/shared'
import * as dojo from './dojo'
import { reviewDigest } from './usBusinessEvidence'
import { usProvider } from './us'
import { finishUSReviews } from './usPriceReview'
import { recheckUSRegistry } from './usRegistryIdentity'
import { finishUSReferences } from './usSecurities'
import { validIsin } from './usFinance'
import { registeredIssuers } from './usRegistry'

// Model a prior review with invented identities and prices. The tests never
// depend on the names, IDs, quotes or availability in a real vendor file.
const approved = vi.hoisted(() => new Map<string, string>())
vi.mock('./usPriceEvidence', () => ({ priceReviews: approved }))
const funds = vi.hoisted(() => new Map<string, string>())
vi.mock('./usFundEvidence', () => ({ fundReviews: funds }))
const latest = '2026-12-11',
  now = Date.parse('2026-12-13T14:00:00Z')
function sample(etf = false, reviewedName?: string) {
  const symbol = etf ? 'EXFD' : 'EXAM'
  const company = { name: 'EXAMPLE FINANCE CORP.', exchange: 'NYSE', cik: 123 }
  const profile = {
    name: 'Example Finance Corp.',
    sector: 'Financials',
    industry: 'Banks',
    country: 'United States',
    isin: 'US0378331005',
  }
  const fund = { name: 'Example World Index ETF', isin: 'US5949181045' }
  const item: WorldItem = {
    market: 'US',
    symbol,
    ref: symbol,
    currency: 'USD',
    sector: '金融',
    exchange: 'NYSE',
    name: etf ? 'Example World Index ETF Shares' : 'Example Finance Corporation Common Stock',
    category: etf ? '交易所交易基金' : '股票',
    id: etf ? 'NYSE:etf:EXFD:USD' : 'NYSE:stock:EXAM:USD',
    kind: etf ? 'etf' : 'stock',
  }
  const jan = { listing: item.name, company: company.name }
  const row: dojo.DojoRow = {
    symbol,
    kind: etf ? 'etf' : 'stock',
    date: latest,
    exchange: 'N',
    venue: 'NYSE',
    name: etf ? 'Example World Index ETF' : 'Example Finance',
    company: etf ? fund.name : 'Example Finance Corporation',
    shortName: etf ? 'Example World' : 'Example Finance',
    isin: etf ? fund.isin : undefined,
    currency: 'USD',
    price: 10,
    volume: 100,
    amount: 1000,
    marketCap: 2000,
    totalShares: 200,
    listed: '2020-03-02',
  }
  const key = '123/S000000001/C000000002'
  const prior = { key, entity: 'Example Trust', name: fund.name, title: 'ETF Shares' }
  const series = { key, older: prior, newer: { ...prior } }
  const book: WorldBook = {
    items: [item],
    source: '目录',
    asOf: latest + 'T22:00:00Z',
    notes: [],
    market: 'US',
  }
  const inputs = {
    remaining: new Map([[item.id, row]]),
    records: {
      exchange: new Map([[symbol, company]]),
      exchangeDay: '2026-12-10',
      fund: (s: string) => (s === symbol ? series : undefined),
    },
    profiles: new Map([[item.id, profile]]),
    funds: new Map([[item.id, fund]]),
    issuers: new Map([[item.id, jan]]),
  }
  const identity = etf ? fund : profile
  approved.set(
    symbol,
    reviewDigest([
      item.id,
      reviewedName ?? item.name,
      item.category,
      item.isin,
      row.exchange,
      row.venue,
      row.name,
      row.company,
      row.shortName,
      row.isin,
      row.listed,
      identity.name,
      identity.isin,
      ...(etf
        ? [key, prior.entity, prior.name, prior.title, prior.name, prior.title]
        : [profile.country, company.cik, company.name, jan.listing, jan.company]),
    ]),
  )
  const priced = () => finishUSReviews(book, now, inputs).items[0]
  return { item, book, inputs, row, company, profile, fund, series, jan, priced }
}
afterEach(() => {
  approved.clear()
  funds.clear()
  vi.restoreAllMocks()
})
function checkedFund() {
  const x = sample(true)
  x.row.previous = 8
  x.row.change = 25
  funds.set(x.item.symbol, approved.get(x.item.symbol)!)
  approved.clear()
  return x
}
function listedClass(letter = 'A') {
  const x = sample()
  approved.clear()
  const { item, row, jan, profile, book } = x
  jan.listing = item.name = 'Example Finance Corporation Class ' + letter + ' Common Stock'
  row.company = undefined
  row.name = row.shortName = 'Example Finance Corporation'
  row.previous = 10
  const equity = { name: profile.name, isin: profile.isin, uniqueEquity: true as const }
  const inputs = {
    ...x.inputs,
    profiles: new Map(),
    capital: { master: new Map([[item.symbol, row]]), profiles: new Map([[item.id, equity]]) },
  }
  const read = () => finishUSReviews(book, now, inputs).items[0]
  return { ...x, equity, inputs, read }
}
describe('缺公司栏时复核挂牌普通股的具体股类', () => {
  it.each(['A', 'B'])('使用当天原始价量，不给 %s 类股份分摊发行人股本、分红或市值', (letter) => {
    const { item, row, jan, read } = listedClass(letter)
    const next = read()
    expect(next.quote).toMatchObject({ price: 10, volume: 100, turnover: 1000 })
    expect(next.referenceShares).toBeUndefined()
    expect(next.quote?.marketCap).toBeUndefined()
    expect(next.isin).toBeUndefined()
    expect(item.quote).toBeUndefined()
    expect(filingListing(next, 'public')).toBe(false)
    expect(calendarListing(next, 'public')).toBe(false)
    expect(recheckUSRegistry(next, row, latest, now)).toBe(true)
    expect(recheckUSRegistry(next, { ...row }, latest, now)).toBe(false)
    expect(recheckUSRegistry({ ...next, quote: { ...next.quote! } }, row, latest, now)).toBe(false)
    jan.listing = item.name.replace('Class ', 'Series ')
    expect(recheckUSRegistry(next, row, latest, now)).toBe(false)
    expect(read()).toBe(item)
  })
  it('遗漏登记、有效期、股类、价量和同代原始记录等任一证据时拒绝补价', () => {
    const tests: ((x: ReturnType<typeof listedClass>) => void)[] = [
      (x) => {
        x.jan.listing = x.item.name.replace('Class A', 'Class B')
      },
      (x) => {
        x.item.name = x.jan.listing = x.item.name.replace('Class A', 'Series A')
      },
      (x) => {
        x.jan.company += ' Holdings'
      },
      (x) => {
        x.company.exchange = 'NASDAQ'
      },
      (x) => {
        x.company.cik = 0
      },
      (x) => {
        x.row.company = 'Another Group, Inc.'
      },
      (x) => {
        x.row.shortName = 'Example Finance'
      },
      (x) => {
        x.row.name += ' Class B'
      },
      (x) => {
        x.row.isin = 'US5949181045'
      },
      (x) => {
        x.equity.isin = 'CA0378331005'
      },
      (x) => {
        x.equity.name = 'Example Finance Inc.'
      },
      (x) => {
        x.inputs.capital.profiles.clear()
      },
      (x) => {
        x.inputs.capital.master.set(x.item.symbol, { ...x.row })
      },
      (x) => {
        x.inputs.remaining.clear()
      },
      (x) => {
        x.inputs.records.exchangeDay = '2026-11-28'
      },
      (x) => {
        x.inputs.records.exchangeDay = '2026-12-12'
      },
      (x) => {
        x.row.date = '2026-12-10'
      },
      (x) => {
        x.row.listed = '2026-12-11'
      },
      (x) => {
        x.row.listed = '2026-02-29'
      },
      (x) => {
        x.row.volume = 0
      },
      (x) => {
        x.row.amount = 960
      },
      (x) => {
        x.row.previous = 5
      },
      (x) => {
        x.row.change = 1
      },
      (x) => {
        x.item.nasdaqStatus = { code: 'D', asOf: latest }
      },
      (x) => {
        x.item.note = '身份存疑'
      },
      (x) => {
        x.book.partial = true
      },
      (x) => {
        x.book.items.push({
          ...x.item,
          name: x.item.name.replace('Class A', 'Class B'),
          id: 'NYSE:stock:EXMB:USD',
          symbol: 'EXMB',
          ref: 'EXMB',
        })
      },
      (x) => {
        x.book.items.push({
          ...x.item,
          name: 'Other Company',
          id: 'NYSE:stock:EXMB:USD',
          symbol: 'EXMB',
          ref: 'EXMB',
          isin: x.equity.isin,
        })
      },
    ]
    for (const change of tests) {
      const x = listedClass()
      change(x)
      expect(x.read(), String(change)).toBe(x.item)
    }
  })
  it('同一发行人的另一股类即使代码不被当前登记解析器接受也会否决', () => {
    const x = listedClass()
    const result = registeredIssuers(
      JSON.stringify({
        fields: ['cik', 'name', 'ticker', 'exchange'],
        data: [
          [123, x.company.name, 'EXAM', 'NYSE'],
          [123, x.company.name, 'EXAM-B', 'NYSE'],
        ],
      }),
    )
    expect(result.has('EXAM-B')).toBe(false)
    expect(result.get('EXAM')?.multiple).toBe(true)
    x.inputs.records.exchange = result
    expect(x.read()).toBe(x.item)
  })
})

describe('ETF 的连续份额登记与发行人核对', () => {
  it('独立证据不能覆盖旧记录或跨产品复用', async () => {
    const { fundReviews } =
      await vi.importActual<typeof import('./usFundEvidence')>('./usFundEvidence')
    const { priceReviews } =
      await vi.importActual<typeof import('./usPriceEvidence')>('./usPriceEvidence')
    expect(fundReviews.size).toBe(65)
    expect(new Set([...fundReviews.values(), ...priceReviews.values()]).size).toBe(
      fundReviews.size + priceReviews.size,
    )
    for (const [ticker, digest] of fundReviews) {
      expect(ticker).toMatch(/^[A-Z]{1,6}$/)
      expect(priceReviews.has(ticker)).toBe(false)
      expect(digest).toMatch(/^[a-f0-9]{32}$/)
    }
  })
  it('仅按当前成交更新价格，历史沿用同一份额证据', () => {
    const { priced, row, series } = checkedFund()
    const first = priced()
    expect(first.quote?.price).toBe(10)
    expect(first.referenceShares).toBeUndefined()
    expect(first.quote?.marketCap).toBeUndefined()
    expect(recheckUSRegistry(first, row, latest, now)).toBe(true)
    row.price = 12
    row.amount = 1200
    row.change = 50
    const current = priced()
    expect(current.quote?.price).toBe(12)
    expect(recheckUSRegistry(first, row, latest, now)).toBe(false)
    expect(recheckUSRegistry(current, row, latest, now)).toBe(true)
    series.older.name = 'Example 2x World Index ETF'
    expect(recheckUSRegistry(current, row, latest, now)).toBe(false)
  })
  it('拒绝不同挂牌对同一 ISIN 的冲突声明、过期主档或价量冲突', () => {
    const reject: ((x: ReturnType<typeof checkedFund>) => void)[] = [
      (x) => x.inputs.funds.set('ARCA:etf:OTHER:USD', x.fund),
      (x) =>
        x.book.items.push({
          ...x.item,
          id: 'ARCA:etf:OTHER:USD',
          symbol: 'OTHER',
          exchange: 'ARCA',
          ref: 'OTHER',
          isin: x.fund.isin,
        }),
      (x) => x.inputs.funds.clear(),
      (x) => (x.inputs.records.fund = () => undefined),
      (x) => (x.series.older.key += '2'),
      (x) => (x.series.newer.entity += ' II'),
      (x) => (x.series.newer.title = 'Class B'),
      (x) => (x.item.name += ' 3x Bull'),
      (x) => (x.item.category = '交易所交易票据'),
      (x) => (x.row.name += ' 2x Inverse'),
      (x) => (x.row.shortName += ' I'),
      (x) => (x.row.isin = undefined),
      (x) => (x.row.venue = 'NYSEArca'),
      (x) => (x.row.date = '2026-12-10'),
      (x) => (x.row.previous = 0),
      (x) => (x.row.amount = 975),
      (x) => (x.row.change = 24.9),
      (x) => (x.book.partial = true),
    ]
    for (const change of reject) {
      const x = checkedFund()
      change(x)
      expect(x.priced(), String(change)).toBe(x.item)
    }
  })
  it('ISIN 尾数正确也要核对美国证券编号内部校验位', () => {
    const { row, item, fund, series, priced } = checkedFund()
    fund.isin = row.isin = 'US5949181052'
    expect(validIsin(fund.isin)).toBe(true)
    const { key, older, newer } = series
    funds.set(
      item.symbol,
      reviewDigest([
        item.id,
        item.name,
        item.category,
        item.isin,
        row.exchange,
        row.venue,
        row.name,
        row.company,
        row.shortName,
        row.isin,
        row.listed,
        fund.name,
        fund.isin,
        key,
        newer.entity,
        older.name,
        older.title,
        newer.name,
        newer.title,
      ]),
    )
    expect(priced()).toBe(item)
  })
})
describe('限期复核的美股交易日参考价', () => {
  it('静态表仅存代码与独立身份字段摘要', async () => {
    const { priceReviews } =
      await vi.importActual<typeof import('./usPriceEvidence')>('./usPriceEvidence')
    expect(priceReviews.size).toBe(112)
    expect(new Set(priceReviews.values()).size).toBe(priceReviews.size)
    for (const [symbol, digest] of priceReviews) {
      expect(symbol).toMatch(/^[A-Z]{1,6}$/)
      expect(digest).toMatch(/^[a-f0-9]{32}$/)
    }
  })
  it.each([false, true])('仅采用当日原价，不附股本与市值，不修改原始输入（ETF=%s）', (etf) => {
    const { item, priced, row } = sample(etf)
    row.price = 12.5
    row.amount = 1250
    const current = priced()
    expect(current.quote).toEqual({
      id: item.id,
      timestamp: latest + 'T00:00:00.000Z',
      price: 12.5,
      volume: 100,
      turnover: 1250,
      mode: 'delayed',
      source: 'AlphaDojo · 交易日参考价',
    })
    expect(current.referenceShares).toBeUndefined()
    expect(item.quote).toBeUndefined()
    expect(row.totalShares).toBe(200)
  })
  it('独立复核的股本随已审价记录一起验签，改写或替换快照时不能查询历史', () => {
    const { row, item, book, inputs } = sample()
    row.priorShares = [{ date: '2026-12-10', count: 199 }]
    const capital = { master: new Map([[item.symbol, row]]), profiles: inputs.profiles }
    const current = finishUSReviews(book, now, { ...inputs, capital }).items[0]
    expect(current.referenceShares).toEqual({
      source: 'AlphaDojo',
      date: latest,
      count: 200,
      previous: row.priorShares,
    })
    expect(current.quote?.marketCap).toBeUndefined()
    expect(recheckUSRegistry(current, row, latest, now)).toBe(true)
    expect(recheckUSRegistry({ ...current, referenceShares: undefined }, row, latest, now)).toBe(
      false,
    )
    expect(recheckUSRegistry(current, { ...row }, latest, now)).toBe(false)
    const ref = { ...current.referenceShares!, count: 201 }
    expect(recheckUSRegistry({ ...current, referenceShares: ref }, row, latest, now)).toBe(false)
    expect(
      finishUSReviews({ ...book, items: [{ ...item, referenceShares: ref }] }, now, {
        ...inputs,
        capital,
      }).items[0].quote,
    ).toBeUndefined()
    const other = { ...capital, master: new Map([[item.symbol, { ...row }]]) }
    const quoteOnly = finishUSReviews(book, now, { ...inputs, capital: other }).items[0]
    expect(quoteOnly.quote).toEqual(current.quote)
    expect(quoteOnly.referenceShares).toBeUndefined()
  })
  it('挂牌、交易所、SEC、行业原名或独立身份任一改变均留空', () => {
    const reject: ((x: ReturnType<typeof sample>) => void)[] = [
      (x) => x.inputs.remaining.clear(),
      (x) => x.inputs.issuers.clear(),
      (x) => x.inputs.profiles.clear(),
      (x) => x.inputs.records.exchange.clear(),
      (x) => (x.inputs.records.exchangeDay = '2026-10-20'),
      (x) => x.company.cik++,
      (x) => (x.company.exchange = 'NASDAQ'),
      (x) => (x.company.name = 'Example Finance Corp.'),
      (x) => (x.profile.country = 'Canada'),
      (x) => (x.profile.isin = 'US5949181045'),
      (x) => (x.profile.name = 'Example Finance Incorporated'),
      (x) => (x.jan.listing += ' ADR'),
      (x) => (x.jan.company += ' Trust'),
      (x) => (x.item.name += ' Class A'),
      (x) => (x.row.shortName += ' 2'),
      (x) => (x.row.name += ' Class B'),
      (x) => (x.row.company = 'Example Finance Corp.'),
      (x) => (x.row.isin = x.profile.isin),
      (x) => (x.row.symbol += 'A'),
      (x) => (x.row.listed = '2021-01-04'),
      (x) => (x.row.date = '2026-12-10'),
      (x) => (x.row.amount = 1),
      (x) => (x.row.price = NaN),
      (x) => (x.row.volume = 0),
      (x) => (x.item.nasdaqStatus = { code: 'D', asOf: latest }),
      (x) => (x.item.usNonCommon = 'trust'),
      (x) => (x.item.note = '来源冲突'),
      (x) => (x.book.partial = true),
      (x) => (x.book.asOf = '2026-12-10T23:00Z'),
      (x) => (x.book.asOf = '2026-12-14T00:00Z'),
      () => approved.clear(),
    ]
    for (const mutate of reject) {
      const test = sample()
      mutate(test)
      expect(test.priced(), String(mutate)).toBe(test.item)
    }
  })
  it('ETF 锁定两期登记、注册人、份额、杠杆与相同 ISIN', () => {
    const reject: ((x: ReturnType<typeof sample>) => void)[] = [
      (x) => x.inputs.funds.clear(),
      (x) => (x.inputs.records.fund = () => undefined),
      (x) => (x.series.key += '1'),
      (x) => (x.series.older.key += '1'),
      (x) => (x.series.newer.key += '1'),
      (x) => (x.series.newer.name += ' Growth'),
      (x) => (x.series.older.title = 'Investor Shares'),
      (x) => (x.series.older.entity += ' II'),
      (x) => (x.fund.name += ' Index'),
      (x) => (x.row.isin = undefined),
      (x) => (x.row.isin = x.profile.isin),
      (x) => (x.item.name += ' 2x'),
      (x) => (x.row.name += ' Inverse ETF'),
      (x) => (x.row.shortName += ' ETN'),
    ]
    for (const mutate of reject) {
      const test = sample(true)
      mutate(test)
      expect(test.priced(), String(mutate)).toBe(test.item)
    }
  })
  it('更名仅认核实过的挂牌与旧主档组合，不能自动跟随下一次更名或份额切换', () => {
    const reviewed = 'Example Global Income ETF'
    const { item, row, series, priced } = sample(true, reviewed)
    for (const name of [item.name, 'Example Global Income+ ETF', 'Example Global Income 2x ETF']) {
      item.name = name
      expect(priced()).toBe(item)
    }
    item.name = reviewed
    const current = priced()
    expect(current.quote).toBeDefined()
    expect(recheckUSRegistry(current, row, latest, now)).toBe(true)
    const { older, newer } = series
    // A replacement share class can agree across all three files and still be unreviewed.
    series.key = older.key = newer.key = '123/S000000001/C000000003'
    expect(priced()).toBe(item)
    expect(recheckUSRegistry(current, row, latest, now)).toBe(false)
  })
  it('不覆盖他源报价，同代码冲突不能通过复核层恢复', () => {
    const { book, inputs, item, row } = sample()
    const prior = {
      ...item,
      quote: {
        id: item.id,
        price: 20,
        timestamp: book.asOf,
        mode: 'delayed' as const,
        source: '其他',
      },
    }
    expect(finishUSReviews({ ...book, items: [prior] }, now, inputs).items[0]).toBe(prior)
    inputs.remaining.clear()
    const duplicate = { ...item, id: 'NASDAQ:stock:EXAM:USD', exchange: 'NASDAQ' }
    const base = finishUSReferences(
      { ...book, items: [item, duplicate] },
      new Map([[row.symbol, row]]),
      now,
      new Map(),
      inputs.remaining,
    )
    expect(inputs.remaining.size).toBe(0)
    expect(finishUSReviews(base, now, inputs)).toBe(base)
  })
  it.each([false, true])(
    '图表绑定相同主档，回放时再次检查证据并拒绝过期或复制（ETF=%s）',
    async (etf) => {
      const { priced, row, company, series } = sample(etf)
      const current = priced()
      expect(recheckUSRegistry(current, row, latest, now)).toBe(true)
      expect(recheckUSRegistry(current, row, latest, Date.parse('2027-06-01T12:00Z'))).toBe(false)
      expect(recheckUSRegistry(current, row, '2026-12-10', now)).toBe(false)
      expect(recheckUSRegistry(current, { ...row }, latest, now)).toBe(false)
      const copy = { ...current, quote: { ...current.quote! } }
      expect(recheckUSRegistry(copy, row, latest, now)).toBe(false)
      expect(recheckUSRegistry({ ...copy, note: undefined }, row, latest, now)).toBe(false)
      const request = vi.fn<typeof fetch>()
      const peek = vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(new Map([[row.symbol, row]]))
      const arch = vi.spyOn(dojo, 'dojoArchive').mockRejectedValue(new Error('checked'))
      await expect(usProvider.history!(current, { now, request })).rejects.toMatchObject({
        code: 'offline',
      })
      expect(arch).toHaveBeenCalledTimes(1)
      if (etf) series.newer.title = 'Other Shares'
      else company.cik++
      await expect(usProvider.history!(current, { now, request })).rejects.toMatchObject({
        code: 'unsupported',
      })
      expect(peek).toHaveBeenCalledTimes(2)
      expect(arch).toHaveBeenCalledTimes(1)
      expect(request).not.toHaveBeenCalled()
    },
  )
})
