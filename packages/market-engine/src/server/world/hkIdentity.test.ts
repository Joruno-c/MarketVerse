import type { WorldItem } from '@marketverse/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readHkCompanies } from './asiaIndustry'
import { dojoRows, dojoQuotes } from './dojo'
import { dividendCalendar } from './dojoEvents'
import { dojoHistory } from './dojoHistory'
import { applyHkDojo } from './hkDojo'
import { attachMappedHkStocks, hkSourceConflict, recheckHkStock } from './hkIdentity'
import { figiIssuerLabel, verifyHkCounters } from './hkOpenFigi'

const now = Date.parse('2026-12-13T04:00:00Z')
const day = '2026-12-11',
  symbol = '0123.HK',
  code = '00123'
const hour = (d: string) => new Date(d + 'T16:00:00.000Z')
const headers =
  'symbol,name,summary,currency,sector,h5,industry,exchange,mic,h9,h10,h11,h12,h13,website,h15,isin,h17,h18,h19,h20,delisted'
const finance = {
  symbol,
  name: 'Zebrine Tools Limited',
  website: 'https://www.zebrine.com.hk/',
  isin: 'KYG6471S1084',
  delisted: 'False',
}
const other = {
  symbol: '0987.HK',
  name: 'Other Corporation',
  website: 'https://other.org',
  isin: 'BMG6479N1011',
  delisted: 'True',
}
function csv(row: typeof finance) {
  return [
    row.symbol,
    row.name,
    '',
    'HKD',
    '',
    '',
    '',
    'HKG',
    'XHKG',
    '',
    '',
    '',
    '',
    '',
    row.website,
    '',
    row.isin,
    '',
    '',
    '',
    '',
    row.delisted,
  ].join(',')
}
const profile = {
  ticker: symbol,
  long_name: 'Zebrine New Materials Holdings Limited',
  short_name: 'ZEBRINE MAT',
  zh_short_name: '斑马新材料',
  website: 'http://ZEBRINE.com.hk',
  market: 'hk',
  full_exchange_name: 'HKSE',
  currency: 'HKD',
  quote_type: 'EQUITY',
  first_traded_date: '2004-04-02T00:00:00+00:00',
  isin: null,
  is_delisted: false,
  delisted_at: null,
  symbol: 'ALL_HK',
}
const otherProfile = {
  ...profile,
  ticker: '0900.HK',
  long_name: 'Other Corporation',
  short_name: 'OTHER',
  zh_short_name: '其他企业',
  website: 'https://other.org',
  is_delisted: true,
}
const quote = {
  symbol,
  exchange: 'hk',
  name: '斑马新材料',
  last_price: 10,
  pre_close: 8,
  open: 9,
  high: 11,
  low: 8,
  change: 2,
  change_percent: 25,
  volume: 100,
  amount: 950,
  avg_price: 9.5,
  total_shares: 100_000,
  market_cap: 1_000_000,
  quote_time: hour(day),
}
type Patch = Record<string, unknown>

describe('H 股上市资料与香港普通股份额交叉核实', () => {
  const date = '2026-12-18'
  const listing = {
    symbol: '2041.HK',
    name: 'Medcaptain Medical Technology Co. Ltd. Class H',
    website: 'http://www.medcaptain.com',
    isin: 'CNE100007PC4',
    delisted: 'False',
  }
  const master = {
    ...profile,
    ticker: listing.symbol,
    long_name: null,
    short_name: 'MEDCAPTAIN',
    zh_short_name: '麦科田',
    website: 'https://www.medcaptain.com',
    first_traded_date: '2026-09-07T00:00:00+00:00',
  }
  const tick = {
    ...quote,
    symbol: listing.symbol,
    name: '麦科田',
    quote_time: hour(date),
    pre_close: 10,
    change: 0,
    change_percent: 0,
  }
  const prior = { ...tick, quote_time: hour('2026-12-17') }
  const identity = {
    name: 'MEDCAPTAIN MEDICAL TECHNOL-H',
    ticker: '2041',
    securityDescription: '2041',
    exchCode: 'HK',
    securityType: 'Common Stock',
    securityType2: 'Common Stock',
    marketSector: 'Equity',
    figi: 'BBG024R67JJ7',
    compositeFIGI: 'BBG020Q5PSH0',
    shareClassFIGI: 'BBG020Q5PSJ8',
  }
  async function check(
    o: {
      listing?: Partial<typeof listing>
      master?: Patch
      other?: Patch
      tick?: Patch
      prior?: Patch
      identity?: Patch
    } = {},
  ) {
    const equities = readHkCompanies([headers, csv({ ...listing, ...o.listing })].join('\n'))
    const items = new Map(equities)
    const when = Date.parse('2026-12-20T01:00Z')
    const data = dojoRows(
      [{ ...master, ...o.master }, ...(o.other ? [o.other] : [])],
      [
        { ...tick, ...o.tick },
        { ...prior, ...o.prior },
      ],
      when,
    )
    const request = vi.fn<typeof fetch>(async () =>
      Response.json([{ data: [{ ...identity, ...o.identity }] }]),
    )
    const result = await attachMappedHkStocks(items, data, equities, new Set(), date, {
      request,
      now: when,
    })
    return { result, item: items.get('02041')!, request, row: data.get(listing.symbol) }
  }
  it('核实挂牌日、公司域名、完整 H 股名称、股本及三份证券标识，才接入行情', async () => {
    const good = await check()
    expect(good.result).toMatchObject({ count: 1, checked: 1 })
    expect(good.item.quote?.price).toBe(10)
    expect(recheckHkStock(good.item, good.row!, date)).toBe(true)
    for (const identity of [
      { shareClassFIGI: 'BBG000000034' },
      { figi: 'BBG000000016' },
      { compositeFIGI: 'BBG000000025' },
      { name: 'MEDCAPTAIN MEDICAL TECHNOL' },
    ]) {
      const result = await check({ identity })
      expect(result.request).toHaveBeenCalledOnce()
      expect(result.item.quote).toBeUndefined()
    }
  })
  it('空白或冲突的主档、重名、非H股、成交缺失、股数变化均不发起映射', async () => {
    for (const options of [
      { master: { long_name: 'OTHER' } },
      { master: { long_name: undefined } },
      { master: { short_name: 'MED' } },
      { master: { zh_short_name: '其他企业' } },
      { master: { website: 'https://example.org' } },
      { master: { first_traded_date: '2026-09-08T00:00:00+00:00' } },
      { listing: { name: 'Medcaptain Medical Technology Co. Ltd. Class A' } },
      { listing: { isin: 'CNE100007X88' } },
      { tick: { volume: 0 } },
      { prior: { amount: 0 } },
      { prior: { total_shares: 90000, market_cap: 900000 } },
      { tick: { pre_close: 8, change: 2, change_percent: 25 } },
      { other: { ...otherProfile, short_name: 'MEDCAPTAIN' } },
    ]) {
      const result = await check(options)
      expect(result.request).not.toHaveBeenCalled()
      expect(result.item.quote).toBeUndefined()
    }
  })
})
type Options = {
  listing?: Partial<typeof finance>
  master?: Patch
  trade?: Patch
  prior?: Patch[]
  others?: (typeof finance)[]
  profiles?: Patch[]
  funds?: string[]
  item?: Partial<WorldItem>
  latest?: string
  at?: number
  incomplete?: boolean
}
function join(o: Options = {}) {
  const reserved = new Set<string>()
  const raw = [headers, csv({ ...finance, ...o.listing }), ...(o.others ?? []).map(csv)].join('\n')
  const equities = readHkCompanies(raw, false, reserved)
  const items = new Map([[code, { ...equities.get(code)!, ...o.item }]])
  const data = dojoRows(
    [{ ...profile, ...o.master }, ...(o.profiles ?? [])],
    [{ ...quote, ...o.trade }, ...(o.prior ?? []).map((x) => ({ ...quote, ...x }))],
    o.at ?? now,
  )
  const stats = applyHkDojo(
    items,
    data,
    undefined,
    o.incomplete
      ? undefined
      : { reserved, latest: o.latest ?? day, equities, fundCodes: new Set(o.funds) },
  )
  return { stats, data, item: items.get(code)!, items, equities }
}

const short: Options = {
  listing: { name: 'ZeBRine DI', website: '', isin: 'CNE100007ND7' },
  master: { short_name: 'Ｚｅｂｒｉｎｅ   DI', long_name: null, website: null },
}
const missing = (o: Options) => {
  const result = join(o)
  expect(result.stats.supplemental).toBe(0)
  expect(result.item.quote).toBeUndefined()
  expect(result.item.referenceShares).toBeUndefined()
}
afterEach(() => vi.restoreAllMocks())

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
describe('港元普通股 ISIN 与挂牌身份补核', () => {
  const response = {
    ticker: '123',
    securityDescription: '123',
    exchCode: 'HK',
    marketSector: 'Equity',
    securityType: 'Common Stock',
    securityType2: 'Common Stock',
    name: 'ZEBRINE NEW MATERIALS HOLDIN',
    figi: 'BBG000000016',
    compositeFIGI: 'BBG000000025',
    shareClassFIGI: 'BBG000000034',
  }
  const fixture = (o: Options = {}) =>
    join({
      ...o,
      listing: {
        name: 'Former Issuer Holdings Limited',
        website: 'https://former.example',
        ...o.listing,
      },
    })
  const verify = (
    sample: ReturnType<typeof join>,
    request: typeof fetch,
    latest = day,
    funds = new Set<string>(),
  ) =>
    attachMappedHkStocks(sample.items, sample.data, sample.equities, funds, latest, {
      request,
      now,
      hk: 'not-a-key',
      eod: 'not-a-key',
    })
  it('只提交公共挂牌 ISIN，重用核验结果且保留原始证券身份、日期与成交证据', async () => {
    const sample = fixture()
    const request = vi.fn<typeof fetch>(async () => Response.json([{ data: [response] }]))
    expect(sample.item.quote).toBeUndefined()
    expect(await verify(sample, request)).toMatchObject({ count: 1, checked: 1, incomplete: false })
    expect(await verify(fixture(), request)).toMatchObject({ count: 1 })
    expect(request).toHaveBeenCalledTimes(1)
    const [url, init] = request.mock.calls[0]
    expect(url).toBe('https://api.openfigi.com/v3/mapping')
    expect(init).toMatchObject({
      method: 'POST',
      redirect: 'error',
      headers: { 'content-type': 'application/json' },
    })
    expect(JSON.parse(String(init?.body))).toEqual([
      {
        idType: 'ID_ISIN',
        idValue: finance.isin,
        micCode: 'XHKG',
        currency: 'HKD',
        marketSecDes: 'Equity',
      },
    ])
    expect(JSON.stringify(init)).not.toContain('not-a-key')
    const matched = sample.items.get(code)!,
      row = sample.data.get(symbol)!
    expect(matched).toMatchObject({
      id: sample.item.id,
      isin: finance.isin,
      alias: quote.name,
      quote: {
        source: 'AlphaDojo · 交易日参考价',
        timestamp: day + 'T00:00:00.000Z',
        price: 10,
        volume: 100,
        turnover: 950,
      },
      referenceShares: { count: 100000, date: day },
    })
    expect(recheckHkStock(matched, row, day)).toBe(true)
    expect(recheckHkStock(structuredClone(matched), row, day)).toBe(false)
    expect(recheckHkStock(matched, { ...row }, day)).toBe(false)
    expect(recheckHkStock(matched, row, '2026-12-14')).toBe(false)
    expect(hkSourceConflict(matched, { now, request, hkEodBulk: true })).toBe(true)
    expect(hkSourceConflict(matched, { now, request })).toBe(false)
    matched.quote!.price = 11
    expect(recheckHkStock(matched, row, day)).toBe(false)
  })
  it('不接受缩短的前缀、异币、其他证券或场所、错序、重复映射及有错误标记的响应', async () => {
    for (const mutation of [
      { name: 'ZEBRINE NEW MATERIALS' },
      { ticker: '124' },
      { securityDescription: '0123' },
      { isin: other.isin },
      { currency: 'CNY' },
      { exchCode: 'US' },
      { micCode: 'XSHG' },
      { marketSector: 'Index' },
      { securityType: 'ETF' },
      { securityType2: 'Depositary Receipt' },
      { suspended: true },
      { halted: true },
      { delisted: true },
      { active: false },
      { shareClassFIGI: response.figi },
      { figi: 'BBG000000015' },
      { compositeFIGI: undefined },
    ]) {
      const sample = fixture()
      expect(
        (
          await verify(sample, async () =>
            Response.json([{ data: [{ ...response, ...mutation }] }]),
          )
        ).count,
      ).toBe(0)
      expect(sample.items.get(code)?.quote).toBeUndefined()
    }
    for (const payload of [
      [],
      [{}],
      [{ warning: 'error', data: [response] }],
      [{ data: [response, response] }],
      [{ data: [response] }, null],
    ])
      expect((await verify(fixture(), async () => Response.json(payload))).count).toBe(0)
    expect(figiIssuerLabel('Example Holdings Limited', true)).toBe('EXAMPLE HOLDINGS LTD-H')
    expect(figiIssuerLabel('Example Holdings Trust', false)).toBeUndefined()
  })
  it('不查询无成交、独立目录或主档重复、其他币种、冲突标识、旧交易日、基金或已有行情', async () => {
    const request = vi.fn<typeof fetch>()
    for (const options of [
      { trade: { volume: 0, amount: 0, avg_price: 0, open: 10, low: 10, high: 10 } },
      { others: [{ ...other, isin: finance.isin }] },
      {
        profiles: [
          { ...otherProfile, long_name: 'Zebrine New Materials Holdings Overseas Limited' },
        ],
      },
      { profiles: [{ ...otherProfile, zh_short_name: profile.zh_short_name }] },
      { master: { currency: 'CNY' } },
      { master: { isin: other.isin } },
      { trade: { last_price: 11.2 } },
      { listing: { isin: 'KYG6471S1082' } },
      { listing: { name: 'Former Issuer Warrants' } },
      { item: { note: '停牌' } },
      { item: { ref: '00124' } },
      { trade: { amount: 1 } },
    ])
      expect((await verify(fixture(options), request)).count).toBe(0)
    expect((await verify(fixture(), request, '2026-12-14')).count).toBe(0)
    expect((await verify(fixture(), request, day, new Set([code]))).count).toBe(0)
    expect((await verify(join(), request)).count).toBe(0)
    expect(request).not.toHaveBeenCalled()
  })
  it('同一 FIGI 出现在两个 ISIN 上时均不采用，不能凭响应位置错配股票', async () => {
    const counters = [
      { isin: finance.isin, ticker: '123', issuer: response.name },
      { isin: other.isin, ticker: '987', issuer: 'OTHER ISSUER LTD' },
    ]
    const results = [
      { data: [response] },
      {
        data: [
          { ...response, name: 'OTHER ISSUER LTD', ticker: '987', securityDescription: '987' },
        ],
      },
    ]
    for (const payload of [results, [...results].reverse()]) {
      const request = vi.fn<typeof fetch>(async () => Response.json(payload))
      expect((await verifyHkCounters(counters, day, { now, request })).verified.size).toBe(0)
    }
  })
  it('服务不可用时短期退避，不清除其他行情，不把网络响应显示给用户', async () => {
    const request = vi.fn<typeof fetch>(async () => new Response('server-only', { status: 500 }))
    const sample = fixture()
    for (let i = 0; i < 2; i++)
      expect(await verify(sample, request)).toMatchObject({ count: 0, incomplete: true })
    expect(request).toHaveBeenCalledTimes(1)
    expect(sample.items.get(code)).toBe(sample.item)
  })
  it('单次最多十项、整表最多五批，遇取消、非默认来源不发请求', async () => {
    const counters = Array.from({ length: 55 }, (_, i) => ({
      isin: finance.isin,
      ticker: String(i + 100),
      issuer: response.name,
    }))
    const request = vi.fn<typeof fetch>(async (_, init) => {
      const jobs = JSON.parse(String(init?.body))
      expect(jobs.length).toBeLessThanOrEqual(10)
      return Response.json(jobs.map(() => ({ warning: 'not found' })))
    })
    const result = await verifyHkCounters(counters, day, { request, now })
    expect(result.checked).toBe(50)
    expect(result.incomplete).toBe(true)
    expect(request).toHaveBeenCalledTimes(5)
    for (const option of [
      { signal: AbortSignal.abort() },
      { eastmoney: true },
      { hkEodBulk: true },
      { hkex: true },
      { tushareHKWorld: true },
    ])
      await expect(verifyHkCounters(counters, day, { request, now, ...option })).rejects.toThrow()
    expect(request).toHaveBeenCalledTimes(5)
  })
})

describe('supplemental cross-source HK stock evidence', () => {
  it('只在同日完整港股批次核对后把本地时钟作为日期标签，拒绝混杂时间和不完整批次', () => {
    const at = Date.parse(day + 'T09:00:00Z')
    const clock = (time: string) => new Date(day + 'T' + time + 'Z')
    const profiles = Array.from({ length: 1000 }, (_, i) => ({
      ...profile,
      long_name: 'Clock Witness ' + i + ' Limited',
      short_name: 'CW ' + i,
      zh_short_name: '样本' + i,
      website: null,
      ticker: 1000 + i + '.HK',
    }))
    const cohort = profiles.map((p, i) => ({
      symbol: p.ticker,
      name: p.zh_short_name,
      quote_time: clock(i < 16 ? '10:45:00' : i < 744 ? '14:45:00' : '16:08:42'),
    }))
    const trade = { quote_time: clock('15:55:21') }
    const base = { at, profiles, prior: cohort, trade }
    const { item, data } = join(base)
    expect(item.quote?.timestamp).toBe(day + 'T00:00:00.000Z')
    expect(item.referenceShares?.count).toBe(100000)
    expect(recheckHkStock(item, data.get(symbol)!, day)).toBe(true)
    expect(trade.quote_time.toISOString()).toBe(day + 'T15:55:21.000Z')
    missing({ ...base, at: Date.parse(day + 'T08:09:59Z') })
    missing({ ...base, prior: cohort.slice(1) })
    missing({ ...base, prior: cohort.slice(0, -1) })
    missing({ ...base, prior: [...cohort.slice(1), { ...cohort[0], avg_price: 15 }] })
    missing({ ...base, prior: [...cohort.slice(1), { ...cohort[0], name: '旧称' }] })
    for (const quote_time of [
      clock('07:59:59'),
      clock('12:01:00'),
      clock('16:10:01'),
      new Date('2026-12-12T09:30:00Z'),
      new Date(NaN),
    ])
      missing({ ...base, prior: [...cohort, { symbol: '8001.HK', quote_time }] })
    missing({ ...base, prior: [...cohort, cohort[0]] })
    missing({ ...base, trade: { quote_time: clock('16:05:00') } })
    missing({ ...base, trade: { ...trade, change: 1.9 } })
    missing({ ...base, master: { currency: 'CNY' } })
    missing({ ...base, listing: { website: 'https://other.org' } })
  })

  it('binds only locally verified directory and master records without retaining website fields', () => {
    const { item, stats, data, equities } = join()
    expect(stats).toMatchObject({ supplemental: 1, priced: 1, noVolume: 0, outsideRange: 0 })
    expect(item.note).toContain('域名')
    expect(item).toMatchObject({
      alias: quote.name,
      id: 'HKEX:stock:0123.HK:HKD',
      ref: code,
      isin: finance.isin,
      referenceShares: { date: day, count: 100000, source: 'AlphaDojo' },
      quote: {
        timestamp: day + 'T00:00:00.000Z',
        price: 10,
        change: 25,
        absoluteChange: 2,
        volume: 100,
        turnover: 950,
        marketCap: 1000000,
        source: 'AlphaDojo · 交易日参考价',
      },
    })
    expect(JSON.stringify([item, [...data], [...equities]])).not.toMatch(
      /https?:|zebrine\.|website|fingerprint/i,
    )
    expect(equities.get(code)?.quote).toBeUndefined()
    expect(data.get(symbol)?.shortName).toBeUndefined()
    const untouched = new Map([[code, { ...equities.get(code)! }]])
    const copy = new Map([[code, { ...equities.get(code)! }]])
    expect(
      applyHkDojo(untouched, data, undefined, {
        reserved: new Set(),
        latest: day,
        equities: copy,
        fundCodes: new Set(),
      }).priced,
    ).toBe(0)
    expect(
      applyHkDojo(untouched, structuredClone(data), undefined, {
        reserved: new Set(),
        latest: day,
        equities,
        fundCodes: new Set(),
      }).priced,
    ).toBe(0)
  })
  it('needs an uncommon complete English term or an uncommon ordered phrase in both long names', () => {
    missing({ master: { long_name: 'Zebrinet Finance Limited' } })
    missing({
      listing: { name: 'Beijing New Medical Limited' },
      master: { long_name: 'New Medical Technologies International' },
    })
    missing({
      listing: { name: '7632 Electronics Limited' },
      master: { long_name: '7632 Holdings' },
    })
    missing({ listing: { name: 'São Paulo Holdings' }, master: { long_name: 'Paulo Medical LLC' } })
    missing({ others: [{ ...other, name: 'Zebrine Industries' }] })
    missing({ profiles: [{ ...otherProfile, long_name: 'Zebrine Industries' }] })
    const listing = { name: 'Vega Luna Communications' }
    const others = [{ ...other, name: 'Luna Vega Industrial' }]
    const profiles = [{ ...otherProfile, long_name: 'Luna Vega Company' }]
    const master = { long_name: 'Vega Luna Holding Company' }
    expect(join({ listing, others, profiles, master }).stats.supplemental).toBe(1)
    missing({ listing, others, profiles, master: { long_name: 'Luna Vega Trading Company' } })
    missing({ listing, others, profiles, master: { long_name: 'Vega Star Luna Trading Company' } })
  })
  it('rejects duplicated codes, reused identifiers, incomplete lists and ETF collisions', () => {
    missing({ others: [{ ...other, symbol: '00123.HK' }] })
    missing({ others: [{ ...other, isin: finance.isin }] })
    missing({ profiles: [{ ...otherProfile, ticker: '00123.HK' }] })
    missing({ profiles: [{ ...otherProfile, ticker: symbol, quote_type: 'BAD' }] })
    missing({ profiles: [{ ...otherProfile, zh_short_name: '  斑马新材料  ' }] })
    missing({ funds: [code] })
    missing({ incomplete: true })
    missing({ listing: { isin: 'KYG6471S1083' } })
    missing({ listing: { isin: '' } })
    missing({ listing: { isin: 'US0378331005' } })
    missing({ master: { isin: 'BMG6479N1011' } })
    missing({ master: { isin: 'malformed' } })
    missing({ item: { alias: '不同公司' } })
    missing({ item: { ref: '00124' } })
    missing({ item: { id: 'HKEX:stock:9999.HK:HKD' } })
    missing({ item: { market: 'CN' } })
    missing({ item: { category: 'ETF' } })
    missing({ item: { exchange: 'SSE' } })
    missing({ item: { kind: 'security' } })
    missing({ item: { currency: 'CNY' } })
    const orig = join().item.quote!
    const keep = join({ item: { quote: orig } })
    expect(keep.stats.supplemental).toBe(0)
    expect(keep.item.quote).toBe(orig)
  })
  it('never follows or accepts malformed, hosted, ambiguous or conflicting issuer sites', () => {
    for (const website of [
      'ftp://zebrine.com',
      'http://sub.zebrine.com',
      'http://github.com',
      'https://zebrine.wordpress.com',
      'https://wordpress.com',
      'https://com.hk',
      'https://org.cn',
      'https://example.com',
      'https://zebrine.com/./',
      'https://zebrine.com:443/',
      'http://me@zebrine.com',
      'https://xn--foobar.com',
      'https://zebrine.com/?x=1',
      'https://zebrine.com#',
      'https://zebrine.com/#data',
      'https://127.0.0.1',
      'https://localhost',
      'https://[::1]',
      'https://zebrine.com//',
      'https://zebrine.com\\evil',
      'https://zebrine.com./',
      'https://zebrine.com/path',
      'https://www.www.zebrine.com',
    ]) {
      missing({ listing: { website }, master: { website } })
      missing({ ...short, master: { ...short.master, website } })
    }
    missing({ profiles: [{ ...otherProfile, website: finance.website }] })
    missing({ profiles: [{ ...otherProfile, website: finance.website + 'other-group' }] })
    missing({ others: [{ ...other, website: profile.website }] })
    missing({ master: { website: 'https://zebrine.cn' } })
    missing({ master: { website: undefined } })
  })
  it('uses an exact unique full English short name only on a validated CNE share with no site contradiction', () => {
    const { stats, item } = join(short)
    expect(stats.supplemental).toBe(1)
    expect(item.note).toContain('完整英文简称')
    missing({ ...short, listing: { ...short.listing, isin: finance.isin } })
    missing({ ...short, listing: { ...short.listing, name: 'Zebrine' } })
    missing({ ...short, listing: { ...short.listing, name: 'Zebrine DI Ltd' } })
    missing({ ...short, listing: { ...short.listing, name: 'Zebrine-DI' } })
    missing({ ...short, listing: { ...short.listing, name: 'Zebrine DI-H' } })
    missing({ ...short, profiles: [{ ...otherProfile, short_name: 'Zebrine DI' }] })
    missing({ ...short, others: [{ ...other, name: 'Zebrine DI' }] })
    missing({
      ...short,
      listing: { ...short.listing, website: finance.website },
      master: { ...short.master, website: 'https://wrong.org' },
    })
    missing({ ...short, master: { ...short.master, zh_short_name: '斑马新材' } })
    missing({ ...short, master: { ...short.master, short_name: 'Zebrine DI ADR' } })
    missing({
      ...short,
      master: { ...short.master, short_name: 'China Limited' },
      listing: { ...short.listing, name: 'China Limited' },
    })
  })
  it('does not infer a common stock across markets, status, currency, ambiguous classes or secondary counters', () => {
    for (const master of [
      { market: 'us' },
      { currency: 'USD' },
      { full_exchange_name: 'HKEX' },
      { quote_type: 'ETF' },
      { is_delisted: true },
      { is_delisted: null },
      { delisted_at: day },
      { first_traded_date: null },
      { first_traded_date: '2026-12-12' },
      { first_traded_date: '2026-02-31' },
      { first_traded_date: '2005-10-14invalid' },
      { zh_short_name: '斑马新材料-B' },
      { short_name: 'Zebrine-S' },
      { short_name: 'Zebrine-R' },
      { long_name: 'Zebrine Class A Materials' },
      { long_name: 'Zebrine Depositary Receipts' },
      { long_name: 'Zebrine Preferred' },
    ])
      missing({ master })
    for (const name of [
      '斑马新材料-U',
      '斑马新材料-R',
      '斑马存托',
      'ZEBRINE',
      '斑马认购',
      '斑马-PF',
      '斑马新材料-W',
      '斑马新材料-B',
    ])
      missing({ master: { zh_short_name: name }, trade: { name } })
    const name = '斑马医药-B'
    expect(
      join({ master: { zh_short_name: name, short_name: 'ZEBRINE-B' }, trade: { name } }).stats
        .supplemental,
    ).toBe(1)
  })
})

describe('freshness and independence of daily evidence', () => {
  const prior1 = { quote_time: hour('2026-12-10'), total_shares: 99_000, market_cap: 990_000 }
  const prior2 = { quote_time: hour('2026-12-09'), total_shares: 90_000, market_cap: 900_000 }
  it('excludes stale, future and invalid, duplicate or zero trades and never upgrades indications', () => {
    missing({ trade: { quote_time: prior1.quote_time } })
    missing({ at: Date.parse(day + 'T06:30:00Z') })
    missing({ at: Date.parse(day + 'T09:00:00Z') })
    missing({ latest: '2026-12-14' })
    missing({ prior: [{}] })
    for (const trade of [
      { volume: 0, amount: 0, avg_price: 0, high: 10, low: 10, open: 10 },
      { high: 9.9 },
      { open: 11.1 },
      { change: 2.1 },
      { pre_close: 0 },
      { change_percent: 26 },
      { market_cap: 1_500_000 },
      { total_shares: 0 },
      { amount: 1250, avg_price: 12.5 },
      { avg_price: 10 },
      { volume: 0 },
      { amount: 0 },
      { market_cap: Infinity },
      { exchange: 'SH' },
      { name: '斑马集团' },
      { name: '斑马新材料-R' },
    ])
      missing({ trade })
  })
  it('includes prior share counts only for unbroken days that passed the same quantity and name checks', () => {
    const previous = (prior: Patch[], master?: Patch) =>
      join({ prior, master }).item.referenceShares?.previous ?? []
    expect(previous([prior1, prior2])).toEqual([
      { date: '2026-12-10', count: 99000 },
      { date: '2026-12-09', count: 90000 },
    ])
    for (const error of [
      { amount: 945 },
      { avg_price: 10 },
      { change: 1 },
      { volume: 0 },
      { name: '旧公司' },
      { market_cap: 1 },
    ])
      expect(previous([{ ...prior1, ...error }, prior2])).toEqual([])
    expect(previous([prior2])).toEqual([])
    expect(previous([prior1, prior1, prior2])).toEqual([])
    expect(previous([prior1, prior2], { first_traded_date: '2026-12-10' })).toHaveLength(1)
    expect(previous([prior1, prior2], { first_traded_date: day })).toEqual([])
    const data = join({ prior: [{ ...prior1, amount: 945 }, prior2] }).data.get(symbol)
    expect(data?.priorShares).toHaveLength(2) // no mutation of the standard source row
  })
  it('rechecks a present, valid and unchanged issuer and fresh source without mutating concurrent joins', () => {
    const { item, data } = join(),
      row = data.get(symbol)!
    expect(recheckHkStock(item, row, day)).toBe(true)
    expect(recheckHkStock({ ...item, industry: '其他' }, join().data.get(symbol)!, day)).toBe(true)
    expect(recheckHkStock(structuredClone(item), row, day)).toBe(false)
    expect(recheckHkStock({ ...item, name: 'New Company' }, row, day)).toBe(false)
    expect(recheckHkStock({ ...item, alias: '新简称' }, row, day)).toBe(false)
    expect(recheckHkStock({ ...item, note: undefined }, row, day)).toBe(false)
    expect(recheckHkStock(item, row, '2026-12-14')).toBe(false)
    expect(recheckHkStock(item, { ...row }, day)).toBe(false)
    for (const master of [
      { first_traded_date: '2002-01-01' },
      { short_name: 'OTHER' },
      { website: 'https://wrong.net' },
      { zh_short_name: '错误企业' },
    ]) {
      expect(recheckHkStock(item, join({ master }).data.get(symbol)!, day)).toBe(false)
    }
    expect(
      recheckHkStock(item, join({ trade: { volume: 200, amount: 1900 } }).data.get(symbol)!, day),
    ).toBe(false)
    expect(recheckHkStock(item, row, day)).toBe(true)
  })
  it('blocks calendars and daily bars before network access when only a copied alias or an obsolete proof survives', async () => {
    const { item, data } = join()
    const request = vi.fn<typeof fetch>(async () => {
      throw new Error('no network')
    })
    const peek = vi.spyOn(dojoQuotes, 'peek').mockResolvedValue(data)
    const both = (i: WorldItem, at = now) => [
      dojoHistory(i, { now: at, request }),
      dividendCalendar(i, { now: at, request }),
    ]
    const reject = async (i: WorldItem, at = now) => {
      for (const p of both(i, at)) await expect(p).rejects.toMatchObject({ code: 'unsupported' })
    }
    await reject(structuredClone(item))
    for (const flag of [
      { hkex: true },
      { hkLocal: { listing: new Uint8Array() } },
      { tushareHKWorld: true },
      { hkEodBulk: true },
      { eastmoney: true },
    ]) {
      await expect(dojoHistory(item, { now, request, ...flag })).rejects.toMatchObject({
        code: 'unsupported',
      })
      await expect(dividendCalendar(item, { now, request, ...flag })).rejects.toMatchObject({
        code: 'unsupported',
      })
    }
    await reject(item, Date.parse('2026-12-14T17:00:00Z'))
    peek.mockResolvedValue(join({ master: { website: 'https://conflict.com' } }).data)
    await reject(item)
    expect(request).not.toHaveBeenCalled()
    peek.mockResolvedValue(data)
    for (const p of both(item)) await expect(p).rejects.toMatchObject({ code: 'offline' })
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls.map(([url]) => String(url)).sort()).toEqual(
      ['dojo_event_remind', 'dojo_stock_kline'].map(
        (name) =>
          'https://huggingface.co/datasets/AlphaDojo/' + name + '/resolve/main/data.parquet',
      ),
    )
  })
})
