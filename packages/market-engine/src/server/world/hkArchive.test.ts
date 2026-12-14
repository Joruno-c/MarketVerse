import { afterEach, describe, it, expect, vi } from 'vitest'
import { calendarListing, type WorldItem } from '@marketverse/shared'
import { parquetMetadataAsync, parquetRead } from 'hyparquet'
import { readHkCompanies } from './asiaIndustry'
import { dojoQuotes, dojoRows } from './dojo'
import { applyHkDojo } from './hkDojo'
import { verifiedArchivedHkIndication } from './hkArchive'
import { dividendCalendar } from './dojoEvents'
import { dojoHistory } from './dojoHistory'
import { marketCalendars } from './marketEvents'

vi.mock('hyparquet', () => ({ parquetRead: vi.fn(), parquetMetadataAsync: vi.fn() }))

const now = Date.parse('2026-12-14T09:00:00Z')
const symbol = '0123.HK',
  code = '00123',
  latest = '2026-12-14'
const header =
  'symbol,name,summary,currency,sector,h5,industry,exchange,mic,h9,h10,h11,h12,h13,website,h15,isin,h17,h18,h19,h20,delisted'
const name = 'Example Machine Tools Limited'
const csv = [
  symbol,
  name,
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
  'https://exampletools.hk',
  '',
  'HK0000000007',
  '',
  '',
  '',
  '',
  'False',
].join(',')
const company = {
  ticker: symbol,
  long_name: name,
  short_name: 'EXAMPLE TOOLS',
  zh_short_name: '测试机床',
  website: 'https://exampletools.hk',
  market: 'hk',
  symbol: 'ALL_HK',
  full_exchange_name: 'HKSE',
  currency: 'HKD',
  quote_type: 'EQUITY',
  first_traded_date: '2015-06-19T00:00:00+00:00',
  is_delisted: false,
  delisted_at: null,
  isin: null,
}
const prior = {
  symbol,
  exchange: 'hk',
  name: company.zh_short_name,
  quote_time: new Date('2026-12-10T09:00:00Z'),
  last_price: 10,
  pre_close: 10,
  open: 10,
  low: 9,
  high: 11,
  volume: 100,
  amount: 1000,
  avg_price: 10,
  total_shares: 1000,
  market_cap: 10000,
  change: 0,
  change_percent: 0,
}
const empty = {
  ...prior,
  quote_time: new Date('2026-12-11T10:10:00Z'),
  low: 10,
  high: 10,
  volume: 0,
  amount: 0,
  avg_price: 0,
}
const outside = {
  ...prior,
  quote_time: empty.quote_time,
  last_price: 11.1,
  change: 1.1,
  change_percent: 11,
  market_cap: 11100,
}
const live = { ...prior, quote_time: empty.quote_time }
const witnesses = Array.from({ length: 1000 }, (_, n) => ({
  ...company,
  ticker: n + 1000 + '.HK',
  long_name: 'Issuer ' + n + ' Limited',
  short_name: 'ISSUER ' + n,
  zh_short_name: '主体' + n,
  website: null,
}))
const transactions = witnesses.flatMap((p) =>
  [prior, live].map((r) => ({ ...r, name: p.zh_short_name, symbol: p.ticker })),
)
const witness: WorldItem = {
  id: 'HKEX:stock:1000.HK:HKD',
  name: witnesses[0].long_name,
  ref: '01000',
  currency: 'HKD',
  market: 'HK',
  exchange: 'HKEX',
  kind: 'stock',
  symbol: '1000.HK',
  category: '股票',
  sector: '待分类',
}
type Patch = Record<string, unknown>
function sample(
  o: {
    issuer?: Patch
    day?: Patch
    previous?: Patch
    additional?: Patch[]
    older?: Patch[]
    limit?: number
    profiles?: Patch[]
    at?: number
  } = {},
) {
  const data = dojoRows(
    [...witnesses.slice(0, o.limit), { ...company, ...o.issuer }, ...(o.profiles ?? [])],
    [...transactions, { ...empty, ...o.day }, { ...prior, ...o.previous }, ...(o.additional ?? [])],
    o.at ?? now,
    o.older,
  )
  return data
}
function attach(
  data: ReturnType<typeof sample>,
  o: {
    file?: string
    item?: Partial<WorldItem>
    day?: string
    collision?: boolean
    copy?: boolean
  } = {},
) {
  const occupied = new Set<string>()
  const equities = readHkCompanies(header + '\n' + (o.file ?? csv), false, occupied)
  const items = new Map<string, WorldItem>([
    [code, { ...equities.get(code)!, ...o.item }],
    [witness.ref!, { ...witness }],
  ])
  const counts = applyHkDojo(items, data, undefined, {
    reserved: occupied,
    latest: o.day ?? latest,
    equities: o.copy ? structuredClone(equities) : equities,
    equityCodes: occupied,
    fundCodes: new Set(o.collision ? [code] : []),
  })
  return { item: items.get(code)!, counts }
}

afterEach(() => vi.restoreAllMocks())

describe('港股整表断档的历史股本', () => {
  it('只附原日期与参考股本，区间外不升级，往前仅披露经核验的真实成交', () => {
    for (const day of [empty, outside]) {
      const data = sample({ day })
      const { item, counts } = attach(data)
      expect(counts).toMatchObject({ priced: 1, noVolume: 0, outsideRange: 0, archivedStocks: 1 })
      expect(data.has(symbol)).toBe(false)
      expect(item.quote).toBeUndefined()
      expect(item.referenceShares).toEqual({ source: 'AlphaDojo', date: '2026-12-11', count: 1000 })
      expect(item.hkIndication).toEqual({
        source: 'AlphaDojo',
        date: '2026-12-11',
        basis: day === empty ? 'noVolume' : 'outsideRange',
        price: day.last_price,
        archive: true,
        priorTrade: { date: '2026-12-10', price: 10, volume: 100, amount: 1000, totalShares: 1000 },
      })
      expect(calendarListing(item, 'public')).toBe(true)
      expect(verifiedArchivedHkIndication(item, data.hkIndications!.get(symbol)!, now)).toBe(true)
    }
    const zero = attach(sample({ previous: { ...empty, quote_time: prior.quote_time } })).item
    expect(zero.hkIndication?.archive).toBe(true)
    expect(zero.hkIndication?.priorTrade).toBeUndefined()
  })
  it('哪怕只有一条新行、未知证券、异常日期、局部切片或样本宽度不足都不回退', () => {
    const fresh = { ...prior, symbol: '9999.HK', quote_time: new Date('2026-12-14T09:00:00Z') }
    for (const signal of [
      fresh,
      { ...fresh, symbol: '9472.HK', amount: 0, volume: 0 },
      { ...fresh, symbol: 'wrong' },
      { ...fresh, exchange: 'SH' },
      { ...fresh, exchange: 'HK', symbol: 'abc' },
      { ...fresh, quote_time: new Date('2026-12-13T16:00:00Z') },
      { ...fresh, quote_time: new Date('2026-12-15T09:00:00Z') },
      { ...fresh, quote_time: new Date(NaN) },
      { ...fresh, quote_time: new Date(0) },
      { ...fresh, quote_time: null },
    ]) {
      expect(sample({ additional: [signal] }).hkIndications?.has(symbol)).toBe(false)
    }
    expect(sample({ older: [fresh] }).hkIndications?.has(symbol)).toBe(false)
    expect(sample({ limit: 255 }).hkIndications?.has(symbol)).toBe(false)
    expect(dojoRows([company], [empty, prior], now).hkIndications?.has(symbol)).toBe(false)
    expect(
      sample({ at: Date.parse('2026-12-14T08:09:59Z') }).hkIndications?.get(symbol)?.archive,
    ).toBeUndefined()
    expect(
      sample({
        additional: [{ ...fresh, exchange: 'SH', symbol: '600001.SS' }],
      }).hkIndications?.get(symbol)?.archive,
    ).toBe(true)
  })
  it('逐项拒绝重复、跨午夜、错上市日、跨股本、断链和量额异常，不放宽普通身份规则', () => {
    // Batch all failures together so every bad instrument has the same valid market context.
    const cases: { issuer?: Patch; day?: Patch; previous?: Patch; duplicate?: boolean }[] = [
      { day: { amount: 1 } },
      { day: { avg_price: 1 } },
      { day: { total_shares: 0 } },
      { day: { market_cap: 7500 } },
      { day: { change_percent: 2 } },
      { day: { ...outside, amount: 930 } },
      { day: { change: 0.1 } },
      { day: { quote_time: new Date('2026-12-11T16:00:00Z') } },
      { day: { quote_time: new Date('2026-12-11T08:09:59Z') } },
      { previous: { amount: 990 } },
      { previous: { avg_price: 9 } },
      { previous: { volume: 50 } },
      { previous: { open: 13 } },
      { previous: { total_shares: 2000, market_cap: 20000 } },
      { previous: { last_price: 10.1, market_cap: 10100, change_percent: 1, change: 0.1 } },
      { previous: { name: '其他公司' } },
      { duplicate: true },
      { issuer: { first_traded_date: '2026-12-11T00:00:00+00:00' } },
      { issuer: { is_delisted: true } },
      { issuer: { currency: 'USD' } },
      { issuer: { quote_type: 'ETF' } },
      { issuer: { zh_short_name: '异名' } },
    ]
    const profiles: Patch[] = [...witnesses],
      raw: Patch[] = [...transactions]
    for (const [j, test] of cases.entries()) {
      const ticker = 2000 + j + '.HK',
        name = '示例' + j
      profiles.push({
        ...company,
        ticker,
        long_name: 'Sample ' + j,
        short_name: 'SAM ' + j,
        zh_short_name: name,
        website: null,
        ...test.issuer,
      })
      raw.push(
        { ...empty, ...test.day, name, symbol: ticker },
        { ...prior, name, symbol: ticker, ...test.previous },
      )
      if (test.duplicate) raw.push({ ...empty, name, symbol: ticker })
    }
    const data = dojoRows([...profiles, company], [...raw, prior, empty], now)
    expect([...data.hkIndications!.keys()]).toEqual([symbol])
  })
  it('不接受克隆目录、重复占码、模糊名称、旧凭据或串用其他批次', () => {
    const data = sample()
    for (const change of [
      { file: csv.replace(name, 'Example Machine Tools Ltd.') },
      { file: csv.replace('exampletools.hk', 'otherholding.hk') },
      { file: csv.replace('HK0000000007', 'HK0000000008') },
      { item: { alias: '其他名字' } },
      { item: { note: '待验证', industryFromIssuer: true as const } },
      { day: '2026-12-11' },
      { copy: true },
      { collision: true },
    ])
      expect(attach(data, change).item.hkIndication).toBeUndefined()
    const { item } = attach(data),
      row = data.hkIndications!.get(symbol)!
    expect(verifiedArchivedHkIndication({ ...item }, row, now)).toBe(true)
    expect(verifiedArchivedHkIndication(structuredClone(item), row, now)).toBe(false)
    expect(verifiedArchivedHkIndication(item, sample().hkIndications!.get(symbol)!, now)).toBe(
      false,
    )
    expect(verifiedArchivedHkIndication(item, { ...row }, now)).toBe(false)
    expect(verifiedArchivedHkIndication(item, row, now - 1)).toBe(false)
    expect(verifiedArchivedHkIndication(item, row, now + 86400000)).toBe(false)
    item.referenceShares!.count++
    expect(verifiedArchivedHkIndication(item, row, now)).toBe(false)
    const copy = structuredClone(data.hkIndications)!
    delete copy.get(symbol)!.archive
    expect(
      attach(Object.assign(new Map(data), { hkIndications: copy })).item.hkIndication,
    ).toBeUndefined()
  })
  it('真实日线入口拒绝无价证券，事件入口仅允许同批未篡改的历史凭据', async () => {
    const data = sample(),
      { item } = attach(data)
    const request = vi.fn<typeof fetch>(async () => new Response('', { status: 404 }))
    const opts = { now, request }
    const peek = vi.spyOn(dojoQuotes, 'peek').mockResolvedValue(data)
    await expect(dojoHistory(item, opts)).rejects.toMatchObject({ code: 'unsupported' })
    for (const invalid of [
      structuredClone(item),
      { ...item, hkIndication: { ...item.hkIndication!, archive: undefined } },
      { ...item, alias: '财务公司' },
    ])
      await expect(dividendCalendar(invalid, opts)).rejects.toMatchObject({ code: 'unsupported' })
    for (const source of [
      { hkex: true },
      { hkLocal: { listing: new Uint8Array() } },
      { tushareHKWorld: true },
      { hkEodBulk: true },
      { eastmoney: true },
    ])
      await expect(dividendCalendar(item, { ...opts, ...source })).rejects.toMatchObject({
        code: 'unsupported',
      })
    peek.mockResolvedValue(sample())
    await expect(dividendCalendar(item, opts)).rejects.toMatchObject({ code: 'unsupported' })
    expect(request).not.toHaveBeenCalled()
    peek.mockResolvedValue(data)
    // Stub only the physical event file, leaving both public calendar
    // entry points, provenance checks and event parsing intact.
    const entry: Record<string, string> = {
      symbol,
      event_type: '分红送转',
      notice_date: '2026-05-13',
      level1_content: '2025年度末期每股派港币5.3元，除权除息日2026-05-15，派息日2026-06-01',
    }
    vi.spyOn(await import('./dojo'), 'dojoEventFile').mockResolvedValue({
      byteLength: 128,
      slice: async () => new ArrayBuffer(8),
    })
    vi.mocked(parquetMetadataAsync).mockResolvedValue({
      num_rows: 1n,
      row_groups: [
        {
          num_rows: 1n,
          columns: Object.keys(entry).map((key, n) => ({
            meta_data: {
              path_in_schema: [key],
              type: 'BYTE_ARRAY',
              codec: 'SNAPPY',
              num_values: 1n,
              data_page_offset: BigInt(4 + n * 8),
              total_compressed_size: 8n,
              total_uncompressed_size: 64n,
            },
          })),
        },
      ],
    } as unknown as Awaited<ReturnType<typeof parquetMetadataAsync>>)
    vi.mocked(parquetRead).mockImplementation(async (options) => {
      const key = options.columns![0]
      options.onPage?.({ pathInSchema: [key], rowStart: 0, rowEnd: 1, columnData: [entry[key]] })
    })
    const calendar = await dividendCalendar(item, opts)
    expect(calendar).toMatchObject({
      id: item.id,
      referenceDate: '2026-12-11',
      reminders: [{ exDate: '2026-05-15' }],
    })
    expect(await marketCalendars([item], opts)).toEqual([calendar])
    expect(request).not.toHaveBeenCalled()
    await expect(dividendCalendar(item, { ...opts, now: now + 86400000 })).rejects.toMatchObject({
      code: 'unsupported',
    })
  })
})
