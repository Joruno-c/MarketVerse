import { afterEach, describe, expect, it, vi } from 'vitest'
import { parquetMetadataAsync, parquetRead } from 'hyparquet'
import type { WorldItem } from '@marketverse/shared'
import { dojoQuotes, dojoRows, type DojoRow } from './dojo'
import { dividendCalendar } from './dojoEvents'
import { referenceQuote } from './referenceQuote'
import { parseMainland } from './mainland'
import { ShanghaiXd } from './mainlandXd'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
vi.mock('hyparquet', () => ({ parquetRead: vi.fn(), parquetMetadataAsync: vi.fn() }))

const now = Date.parse('2026-12-13T02:00:00Z')
const sh: DojoRow = {
  symbol: '600123.SS',
  name: '甲乙科技',
  exchange: 'SH',
  currency: 'CNY',
  venue: 'Shanghai',
  kind: 'stock',
  date: '2026-12-11',
  listed: '2001-01-02',
  price: 10,
  totalShares: 100000,
  marketCap: 1000000,
}
const sz: DojoRow = { ...sh, symbol: '000001.SZ', exchange: 'SZ', venue: 'Shenzhen' }
const hk: DojoRow = { ...sh, symbol: '0123.HK', currency: 'HKD', exchange: 'hk', venue: 'HKSE' }

function item(row = sh): WorldItem {
  const market = row.currency === 'CNY' ? 'CN' : 'HK'
  const exchange = market === 'HK' ? 'HKEX' : row.exchange === 'SH' ? 'SSE' : 'SZSE'
  const symbol = row.symbol.replace(/\.SS$/, '.SH')
  const id = [exchange, 'stock', symbol, row.currency].join(':')
  return {
    id,
    market,
    exchange,
    symbol,
    kind: 'stock',
    category: '股票',
    sector: '科技',
    name: row.name,
    alias: market === 'HK' ? row.name : undefined,
    ref:
      market === 'HK'
        ? symbol.slice(0, -3).padStart(5, '0')
        : (exchange === 'SSE' ? '1.' : '0.') + symbol.slice(0, 6),
    currency: market === 'HK' ? 'HKD' : 'CNY',
    referenceShares: { source: 'AlphaDojo', date: row.date, count: row.totalShares! },
    quote: referenceQuote(id, row),
  }
}
const dir = (rows: DojoRow[] = [sh, sz, hk]) =>
  vi.spyOn(dojoQuotes, 'peek').mockResolvedValue(new Map(rows.map((r) => [r.symbol, r])))

type Row = {
  symbol: string | null
  event_type: string
  notice_date: string
  level1_content: string
}
const line = (symbol: string | null, notice_date: string, level1_content: string): Row => ({
  symbol,
  notice_date,
  level1_content,
  event_type: '分红送转',
})
function cn(
  amount = '2.4900',
  ex = '2026-09-24',
  record = '2026-09-23',
  issuer = sh,
  year = ex.slice(0, 4),
) {
  return line(
    issuer.symbol,
    record,
    year + '中期分配10派' + amount + '元(含税)，股权登记日' + record + '，除权除息日' + ex,
  )
}
function hong(ex = '2026-05-15', pay = '2026-06-01', notice = '2026-05-13', cash = '港币5.3元') {
  return line(
    hk.symbol,
    notice,
    '2025年度末期每股派' + cash + '，除权除息日' + ex + '，派息日' + pay,
  )
}
const us: DojoRow = {
  ...sh,
  symbol: 'ABCD',
  company: 'Testing Systems Inc.',
  exchange: 'OQ',
  venue: 'NasdaqGS',
  currency: 'USD',
}
function usItem(row = us): WorldItem {
  const symbol = row.symbol.replace(/-([A-Z])$/, '.$1')
  const exchange = row.exchange === 'N' ? 'NYSE' : row.exchange === 'AM' ? 'NYSEAMERICAN' : 'NASDAQ'
  const id = [exchange, 'stock', symbol, 'USD'].join(':')
  return {
    id,
    symbol,
    exchange,
    ref: symbol,
    currency: 'USD',
    market: 'US',
    sector: '信息技术',
    kind: 'stock',
    category: '股票',
    name: 'Testing Systems Inc. - Common Stock',
    quote: referenceQuote(id, row),
    referenceShares: { source: 'AlphaDojo', date: row.date, count: row.totalShares! },
  }
}
function american(
  ex = '2026-11-19',
  pay = '2026-12-10',
  notice = '2026-09-15',
  symbol = us.symbol,
  distribution = '季度分配每1股派0.98美元股息',
) {
  return line(
    symbol,
    notice,
    ex.slice(0, 4) + distribution + '，除权除息日' + ex + '，派息日' + pay,
  )
}
const names: (keyof Row)[] = ['event_type', 'symbol', 'notice_date', 'level1_content']
const size = 2097152
const target =
  'https://us.aws.cdn.hf.co/xet-bridge-us/6a3141bad3d77f33c4a3f73a/' +
  'd'.repeat(64) +
  '?Policy=test&Signature=test&Expires=1900000000'
const head = (location = target, bytes = size) =>
  new Response(null, { status: 302, headers: { location, 'x-linked-size': String(bytes) } })
function transport() {
  return vi.fn<typeof fetch>(async (url, init) => {
    if (init?.method === 'HEAD') return head()
    if (String(url) !== target || init?.redirect !== 'error') throw Error('unexpected URL')
    const [start, end] = new Headers(init.headers).get('Range')!.slice(6).split('-').map(Number)
    if (end - start > 1024) throw Error('unexpected range')
    return new Response(new Uint8Array(end - start + 1), {
      status: 206,
      headers: { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size },
    })
  })
}
function fixture(...groups: Row[][]) {
  const metadata = {
    num_rows: BigInt(groups.flat().length),
    row_groups: groups.map((g, k) => ({
      num_rows: BigInt(g.length),
      columns: names.map((name, n) => ({
        meta_data: {
          path_in_schema: [name],
          type: 'BYTE_ARRAY',
          codec: 'SNAPPY',
          num_values: BigInt(g.length),
          total_compressed_size: 8n,
          total_uncompressed_size: 20n,
          data_page_offset: BigInt(4 + 8 * (4 * k + n)),
        },
      })),
    })),
  }
  vi.mocked(parquetMetadataAsync).mockImplementation(async (file) => {
    await file.slice(size - 16, size)
    return metadata as unknown as Awaited<ReturnType<typeof parquetMetadataAsync>>
  })
  const rows = groups.flat()
  vi.mocked(parquetRead).mockImplementation(async (options) => {
    const key = options.columns![0] as keyof Row
    const first = options.rowStart!,
      end = options.rowEnd!
    const group = groups.findIndex((_, n) => groups.slice(0, n).flat().length === first)
    const start = Number(
      metadata.row_groups[group].columns[names.indexOf(key)].meta_data.data_page_offset,
    )
    await options.file.slice(start, start + 8)
    const step = names.indexOf(key) + 1
    for (let a = first; a < end; a += step) {
      const b = Math.min(end, a + step)
      const columnData = rows.slice(a, b).map((r) => {
        const text = r[key]
        const decode = options.parsers?.stringFromBytes
        return decode && text ? decode(new TextEncoder().encode(text)) : text
      })
      options.onPage?.({ pathInSchema: [key], rowStart: a, rowEnd: b, columnData })
    }
  })
  const request = transport()
  return { request, now, metadata }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('公开股息日历与证券身份', () => {
  it('恢复原名的沪市证券要核对上个交易日的 XD 与前一交易日的登记，不能借用今日或旧派息', async () => {
    const at = Date.parse('2026-12-14T11:45:00+08:00'),
      code = '601988',
      symbol = '601988.SS'
    const master = dojoRows(
      [
        {
          symbol: 'ALL_CN',
          market: 'CN',
          ticker: symbol,
          full_exchange_name: 'Shanghai',
          quote_type: 'EQUITY',
          currency: 'CNY',
          is_delisted: false,
          first_traded_date: '2006-07-05',
          long_name: 'Bank of China Limited',
        },
      ],
      ['2026-12-11', '2026-12-10', '2026-12-09'].map((day, n) => ({
        symbol,
        exchange: 'SH',
        name: n ? '中国银行' : 'XD中国银',
        quote_time: new Date(day + 'T15:00:00Z'),
        last_price: 10,
        open: 10,
        high: 10,
        low: 10,
        volume: 100,
        amount: 1000,
        avg_price: 10,
        pre_close: 10,
        change: 0,
        change_percent: 0,
        total_shares: 100000,
        market_cap: 1000000,
      })),
      at,
    )
    const row = master.get(symbol)!
    const xd = new ShanghaiXd()
    const list = [
      [
        code,
        '中国银行',
        11,
        10,
        1,
        10,
        1000,
        10500,
        10,
        11,
        10,
        'ES',
        'ASH',
        '中国银行',
        20060705,
        'T111    ',
      ],
    ]
    const [original] = parseMainland(
      { date: 20261214, time: 114500, begin: 0, end: 1, total: 1, list },
      'sh',
      false,
      at,
      xd,
    )
    const tag = { name: '中国银行', sector: '金融', industry: '综合性银行' }
    const items = new Map([[code, { ...original, ...tag }]])
    expect(
      xd.applyShares(items, master, { date: '2026-06', tags: new Map([[code, tag]]) }, at),
    ).toBe(1)
    dir([row])
    const verified = items.get(code)!
    const good = cn('1.23', '2026-12-11', '2026-12-10', row)
    const old = cn('1.23', '2026-09-24', '2026-09-23', row)
    const ok = { ...fixture([old, good]), now: at }
    await expect(dividendCalendar({ ...verified }, ok)).rejects.toThrow('unsupported')
    expect(ok.request).not.toHaveBeenCalled()
    const result = await dividendCalendar(verified, ok)
    expect(result.reminders[0]).toMatchObject({ exDate: '2026-12-11', recordDate: '2026-12-10' })
    for (const rows of [
      [old],
      [old, cn('1.23', '2026-12-14', '2026-12-11', row)],
      [old, cn('1.23', '2026-12-11', '2026-12-09', row)],
      [old, good, cn('1.24', '2026-12-11', '2026-12-10', row)],
    ])
      await expect(dividendCalendar(verified, { ...fixture(rows), now: at })).rejects.toThrow(
        'unsupported',
      )
  })
  it('沪市 XD 的日期必须有当日派息资料和前交易日登记，旧公告或复制的显示名无效', async () => {
    const at = Date.parse('2026-12-14T09:45:00+08:00')
    const row = {
      ...sh,
      amount: 5000,
      volume: 500,
      priorShares: ['2026-12-10', '2026-12-09'].map((date) => ({ date, count: 100000 })),
    }
    const xd = new ShanghaiXd()
    const list = [
      [
        '600123',
        'XD甲乙科',
        11,
        10,
        1,
        10,
        1000,
        10500,
        10,
        11,
        10,
        'ES',
        'ASH',
        'XD甲乙科技',
        20010102,
        'T111    ',
      ],
    ]
    const [entry] = parseMainland(
      { date: 20261214, time: 94500, begin: 0, end: 1, total: 1, list },
      'sh',
      false,
      at,
      xd,
    )
    const items = new Map([['600123', entry]])
    const tags = new Map([['600123', { name: row.name, sector: '信息技术', industry: '电子元件' }]])
    expect(xd.apply(items, new Map([[row.symbol, row]]), { date: '2026-06', tags }, at)).toBe(1)
    dir([row])
    const verified = items.get('600123')!
    const valid = cn('1.23', '2026-12-14', '2026-12-11')
    const ok = { ...fixture([cn(), valid]), now: at }
    await expect(dividendCalendar({ ...verified }, ok)).rejects.toThrow('unsupported')
    expect(ok.request).not.toHaveBeenCalled()
    const result = await dividendCalendar(verified, ok)
    expect(result.reminders[0]).toMatchObject({
      exDate: '2026-12-14',
      recordDate: '2026-12-11',
      perUnit: '0.123',
    })
    for (const rows of [
      [cn()],
      [cn(), cn('1.23', '2026-12-14', '2026-12-10')],
      [cn(), valid, cn('1.231', '2026-12-14', '2026-12-11')],
    ]) {
      await expect(dividendCalendar(verified, { ...fixture(rows), now: at })).rejects.toThrow(
        'unsupported',
      )
    }
  })
  it('refuses unsupported listings, foreign identifiers, stale references and missing snapshots before any request', async () => {
    const request = transport(),
      s = item(),
      h = item(hk)
    const candidates: WorldItem[] = [
      { ...s, kind: 'etf' },
      { ...s, market: 'US' },
      { ...s, exchange: 'BSE' },
      { ...s, currency: 'USD' },
      { ...s, id: 'untrusted' },
      { ...s, ref: '0.600123' },
      { ...s, referenceShares: undefined },
      { ...s, referenceShares: { ...s.referenceShares!, date: '2026-06-30' } },
      { ...s, referenceShares: { ...s.referenceShares!, count: 987 } },
      { ...s, quote: { ...s.quote!, price: 11 } },
      { ...s, quote: { ...s.quote!, timestamp: '2026-12-10T00:00:00.000Z' } },
      { ...s, name: '错配公司' },
      { ...h, alias: '错误别名' },
      { ...h, ref: '0123' },
    ]
    await expect(dividendCalendar(s, { request, now })).rejects.toThrow('unsupported')
    const peek = dir()
    for (const i of candidates)
      await expect(dividendCalendar(i, { request, now })).rejects.toThrow('unsupported')
    for (const overrides of [{ eastmoney: true }, { marketHistory: true }, { parquetSample: true }])
      await expect(dividendCalendar(s, { request, now, ...overrides })).rejects.toThrow(
        'unsupported',
      )
    for (const change of [
      { exchange: 'SZ' },
      { venue: 'Shenzhen' },
      { symbol: '600123.SH' },
      { listed: undefined },
      { listed: '2027-01-01' },
      { listed: '2026-02-29' },
      { kind: 'etf' as const },
      { totalShares: 1 },
      { marketCap: 1 },
      { date: '2026-12-10' },
      { isin: 'XX0000000002' },
    ]) {
      peek.mockResolvedValue(new Map([[sh.symbol, { ...sh, ...change }]]))
      await expect(
        dividendCalendar({ ...s, isin: 'XX0000000001' }, { request, now }),
      ).rejects.toThrow('unsupported')
    }
    expect(request).not.toHaveBeenCalled()
  })

  it('joins non-aligned pages and all row groups only once, sends no ticker or credentials and preserves decimal amounts', async () => {
    dir()
    const fine = '0.' + '0'.repeat(22) + '1'
    const { request } = fixture(
      [cn(), cn('256', '2025-06-26', '2025-06-25', sz), cn(fine, '2026-06-12', '2026-06-11')],
      [hong(), cn(), line(null, '2026-09-23', cn('9').level1_content)],
    )
    const options = { request, now, eod: 'private-test', alpacaSecret: 'another-secret' }
    const [a, b, c] = await Promise.all(
      [item(), item(sz), item(hk)].map((i) => dividendCalendar(i, options)),
    )
    expect(a.id).toBe(item().id)
    expect(a.referenceDate).toBe(sh.date)
    expect(a.checkedAt).toBe(new Date(now).toISOString())
    expect(a.reminders).toStrictEqual([
      { exDate: '2026-09-24', recordDate: '2026-09-23', perUnit: '0.249', currency: 'CNY' },
      {
        exDate: '2026-06-12',
        recordDate: '2026-06-11',
        perUnit: '0.' + '0'.repeat(23) + '1',
        currency: 'CNY',
      },
    ])
    expect(b.reminders[0].perUnit).toBe('25.6')
    expect(c.reminders).toStrictEqual([
      { exDate: '2026-05-15', payDate: '2026-06-01', reported: { amount: '5.3', currency: 'HKD' } },
    ])
    expect(request).toHaveBeenCalledTimes(10)
    expect(request.mock.calls[0][0]).toBe(
      'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind/resolve/main/data.parquet',
    )
    expect(request.mock.calls[0][1]?.redirect).toBe('manual')
    expect(JSON.stringify(request.mock.calls)).not.toMatch(
      /private-test|another-secret|600123|0123\.HK|000001/,
    )
    expect(JSON.stringify(a)).not.toMatch(/Signature|Policy|notice|甲乙科技|派|股权登记日/)
    a.reminders[0].perUnit = '9'
    const reused = await dividendCalendar(item(), { request, now: now + 11 * 3600000 })
    expect(reused.reminders[0].perUnit).toBe('0.249')
    expect(reused.checkedAt).toBe(a.checkedAt)
    expect(request).toHaveBeenCalledTimes(10)
    const fresh = await dividendCalendar(item(), { request, now: now + 12 * 3600000 })
    expect(fresh.checkedAt).not.toBe(a.checkedAt)
    expect(request).toHaveBeenCalledTimes(20)
  })
})

describe('美股普通股除息日历', () => {
  it('checks the exchange, name, class and master against a live US reference without sending the ticker', async () => {
    const nyse = { ...us, symbol: 'ABCD-B', venue: 'NYSE', exchange: 'N' }
    const americanVenue = { ...us, symbol: 'ABCA', venue: 'NYSE American', exchange: 'AM' }
    dir([us, nyse, americanVenue, sh, hk])
    const options = fixture(
      [cn(), american(), hong(), american('2026-11-02', '2026-11-13', '2026-10-01', 'ABCD.A')],
      [
        american('2026-10-13', '2026-11-13', '2026-10-01', 'ABCD.B'),
        american('2026-09-11', '2026-10-01', '2026-08-10', 'ABCA', '月度分配每1股派0.2美元股息'),
      ],
    )
    const stock = usItem()
    stock.quote = {
      ...stock.quote!,
      source: 'EODHD · 公开样本',
      price: 11,
      timestamp: '2026-12-11T21:00:00.000Z',
    }
    const [regular, cls, am, mainland, hongkong] = await Promise.all(
      [stock, usItem(nyse), usItem(americanVenue), item(), item(hk)].map((i) =>
        dividendCalendar(i, options),
      ),
    )
    expect(regular.reminders).toStrictEqual([
      {
        exDate: '2026-11-19',
        payDate: '2026-12-10',
        reported: { amount: '0.98', currency: 'USD' },
      },
    ])
    expect(cls.reminders).toStrictEqual([
      {
        exDate: '2026-10-13',
        payDate: '2026-11-13',
        reported: { amount: '0.98', currency: 'USD' },
      },
    ])
    expect(am.reminders).toStrictEqual([
      { exDate: '2026-09-11', payDate: '2026-10-01', reported: { amount: '0.2', currency: 'USD' } },
    ])
    expect(mainland.reminders[0]?.currency).toBe('CNY')
    expect(hongkong.reminders[0]?.payDate).toBe('2026-06-01')
    expect(options.request).toHaveBeenCalledTimes(10)
    expect(JSON.stringify(options.request.mock.calls)).not.toMatch(/ABCD|ABCA|Testing Systems/)
  })

  it('withholds on unsuitable categories, depositary receipts, ambiguous class mappings and exchange or issuer conflicts', async () => {
    const options = fixture([american()])
    const stock = usItem()
    const peek = dir([us])
    const blocked: WorldItem[] = [
      { ...stock, kind: 'etf' },
      { ...stock, category: '美国存托凭证' },
      { ...stock, category: '基金或信托证券' },
      { ...stock, category: '房地产投资信托' },
      { ...stock, ref: 'OTHER' },
      { ...stock, name: 'Another Corporation' },
      { ...stock, name: 'Testing Systems Inc. - ADR' },
      { ...stock, name: 'Testing Systems Inc. - American Depositary Shares' },
      { ...stock, exchange: 'NYSE', id: 'NYSE:stock:ABCD:USD' },
      { ...stock, currency: 'HKD', id: 'NASDAQ:stock:ABCD:HKD' },
    ]
    for (const i of blocked)
      await expect(dividendCalendar(i, options)).rejects.toThrow('unsupported')
    for (const change of [
      { company: undefined },
      { company: 'Testing Systems Inc. ADR' },
      { name: '某存托凭证' },
      { venue: 'NYSE' },
      { exchange: 'N' },
      { symbol: 'ABCD-A' },
      { listed: '2026-12-12' },
    ]) {
      peek.mockResolvedValue(new Map([[us.symbol, { ...us, ...change }]]))
      await expect(dividendCalendar(stock, options)).rejects.toThrow('unsupported')
    }
    const klass = { ...us, symbol: 'ABCD-B' }
    peek.mockResolvedValue(
      new Map([
        [klass.symbol, klass],
        ['ABCD.B', { ...klass, symbol: 'ABCD.B' }],
      ]),
    )
    await expect(dividendCalendar(usItem(klass), options)).rejects.toThrow('unsupported')
    peek.mockResolvedValue(new Map([[klass.symbol, klass]]))
    await expect(
      dividendCalendar(
        { ...usItem(klass), name: 'Testing Systems Inc. Class A Common Stock' },
        options,
      ),
    ).rejects.toThrow('unsupported')
    expect(options.request).not.toHaveBeenCalled()
  })

  it.each([
    ['2026-12-14', '2026-12-11', '2026-12-14T05:00:00Z', '2026-12-03', '2026-12-22'],
    ['2026-07-06', '2026-07-02', '2026-07-06T04:00:00Z', '2026-06-15', '2026-07-20'],
  ])(
    'applies the New York date at %s even with an Asian cache already populated',
    async (ex, last, boundary, notice, pay) => {
      const master = { ...us, date: last }
      const hkRow = { ...hk, date: ex === '2026-07-06' ? '2026-07-03' : last }
      dir([master, hkRow])
      const { request } = fixture([hong(), american(ex, pay, notice)])
      const before = { request, now: Date.parse(boundary) - 1 }
      await dividendCalendar(item(hkRow), before)
      const pending = await dividendCalendar(usItem(master), before)
      expect(pending.reminders).toEqual([])
      expect(pending.scheduled?.[0].exDate).toBe(ex)
      const after = await dividendCalendar(usItem(master), { request, now: Date.parse(boundary) })
      expect(after.scheduled).toBeUndefined()
      expect(after.reminders).toStrictEqual([
        { exDate: ex, payDate: pay, reported: { amount: '0.98', currency: 'USD' } },
      ])
      expect(request).toHaveBeenCalledTimes(6)
    },
  )

  it('rejects estimates, inconsistent specials, mixed currencies, ADRs, conflicts, missing dates and market closures', async () => {
    dir([us])
    for (const text of [
      '季度分配每1份ADR派1美元股息',
      '月度分配每10股派1美元股息',
      '季度分配每1股派0美元股息',
      '特别股息每1股派1美元股息，特别股息每1股派1美元股息',
      '季度分配每1股派1美元股息，特别股息每1股派0美元股息',
      '季度分配每1股派1美元股息，特别股息每1股派1港元股息',
      '季度分配每1股派0.1港元股息',
      '季度分配每1股派1美元股息(计算值)',
      '年度分配每1股送1股',
    ]) {
      const options = fixture([cn(), american(undefined, undefined, undefined, undefined, text)])
      expect((await dividendCalendar(usItem(), options)).reminders).toEqual([])
    }
    const options = fixture(
      [
        cn(),
        american(),
        american('2025-01-09', '2025-02-03', '2024-12-16'),
        american('2025-07-04', '2025-08-01', '2025-06-01'),
        american('2026-11-26', '2026-12-01', '2026-10-01'),
        american('2026-12-12', '2026-12-15', '2026-10-01'),
        american('2026-12-10', '2026-12-10'),
        american('2026-11-10', '2026-11-23', '2026-11-11'),
        american('2026-10-13', '2026-10-01'),
        american('2026-10-14', '', '2026-09-17'),
        american('2026-10-15', '2026-11-31'),
        american('2026-10-16', '2026-11-16', '2025-11-30'),
        american('2026-10-20', '2027-09-07'),
      ],
      [american('2026-11-19', '2026-12-11')],
    )
    expect((await dividendCalendar(usItem(), options)).reminders).toEqual([])
  })

  it('drops old-company events including announcements prior to the verified listing', async () => {
    dir([{ ...us, listed: '2026-10-01' }])
    const options = fixture([
      american(),
      american('2026-10-05', '2026-10-20', '2026-10-01'),
      american('2026-09-10', '2026-10-07', '2026-08-10'),
    ])
    expect((await dividendCalendar(usItem(), options)).reminders).toEqual([
      {
        exDate: '2026-10-05',
        payDate: '2026-10-20',
        reported: { amount: '0.98', currency: 'USD' },
      },
    ])
  })
})

describe('港股独立资料的日历核对', () => {
  it.each(['noVolume', 'outsideRange'] as const)(
    'validates %s separately and never creates a quote',
    async (basis) => {
      const raw = { ...hk, basis }
      const master = Object.assign(new Map<string, DojoRow>(), {
        hkIndications: new Map([[hk.symbol, raw]]),
      })
      const peek = vi.spyOn(dojoQuotes, 'peek').mockResolvedValue(master)
      const indication = { source: 'AlphaDojo' as const, date: hk.date, basis, price: hk.price }
      const stock: WorldItem = { ...item(hk), quote: undefined, hkIndication: indication }
      const options = fixture([hong()])
      const invalid: WorldItem[] = [
        { ...stock, hkIndication: undefined },
        { ...stock, quote: item(hk).quote },
        {
          ...stock,
          hkIndication: {
            ...indication,
            basis: basis === 'noVolume' ? 'outsideRange' : 'noVolume',
          },
        },
        { ...stock, hkIndication: { ...indication, archive: true } },
        { ...stock, hkIndication: { ...indication, price: 11 } },
        { ...stock, hkIndication: { ...indication, date: '2026-12-10' } },
        { ...stock, hkIndication: { ...indication, source: 'file' as 'AlphaDojo' } },
        { ...stock, referenceShares: { ...stock.referenceShares!, count: 1 } },
        { ...stock, alias: '另一个名字' },
        { ...item(), hkIndication: indication, quote: undefined },
      ]
      for (const row of invalid)
        await expect(dividendCalendar(row, options)).rejects.toThrow('unsupported')
      peek.mockResolvedValue(new Map([[hk.symbol, hk]]))
      await expect(dividendCalendar(stock, options)).rejects.toThrow('unsupported')
      master.set(hk.symbol, hk)
      peek.mockResolvedValue(master)
      await expect(dividendCalendar(stock, options)).rejects.toThrow('unsupported')
      master.clear()
      expect(options.request).not.toHaveBeenCalled()
      const result = await dividendCalendar(stock, options)
      expect(result.reminders).toStrictEqual([
        {
          exDate: '2026-05-15',
          payDate: '2026-06-01',
          reported: { amount: '5.3', currency: 'HKD' },
        },
      ])
      expect(stock.quote).toBeUndefined()
      expect(result).not.toHaveProperty('price')
    },
  )
})

describe('分红文本、日期与冲突', () => {
  it('omits proposals, estimates, ambiguous currencies, stock bonuses and conflicting entries including across row groups', async () => {
    dir()
    const hkLine = hong()
    const options = fixture(
      [
        cn(),
        cn('10', '2026-06-12', '2026-06-11'),
        hkLine,
        cn('10', '2026-03-13', '2026-03-12', sz),
      ],
      [
        cn('9'),
        { ...hkLine, level1_content: hkLine.level1_content + '(董事会预案)' },
        hong('2026-08-13', '2026-09-25', '2026-08-04', '美元0.1元(相当于港币0.784元(计算值))'),
        {
          ...cn('10', '2026-06-12', '2026-06-11'),
          level1_content: cn('10', '2026-06-12', '2026-06-11').level1_content.replace(
            '10派',
            '10送3派',
          ),
        },
        hong('2026-05-14', '2026-05-28', '2026-05-08', '港币0.00元'),
        hong('2026-06-12', '2026-06-11', '2026-06-05'),
        hong('2026-06-11', '2026-12-12', '2026-06-01'),
        hong('2026-06-10', '2026-06-31', '2026-06-03'),
        hong('2026-06-09', '2026-06-18', '2026-06-24'),
        { ...cn('0.05', '2025-09-24', '2025-09-23'), event_type: '股东大会' },
      ],
    )
    expect((await dividendCalendar(item(), options)).reminders).toEqual([])
    expect((await dividendCalendar(item(hk), options)).reminders).toEqual([])
    expect((await dividendCalendar(item(sz), options)).reminders).toHaveLength(1)
  })
  it('does not infer currency, announcement, record or payment dates from invalid free text', async () => {
    dir()
    const options = fixture([
      hong(),
      ...['0', '00.10', '-7', '0.0', '1e4', '1.0美元', '12,345', '1.' + '3'.repeat(24)].map((v) =>
        cn(v),
      ),
      cn('10', '2026-02-29', '2026-02-27'),
      cn('11', '2026-09-25', '2026-09-24'),
      cn('20', '2026-10-01', '2026-09-30'),
      cn('5', '2026-09-26', '2026-09-24'),
      cn('30', '2026-10-19', '2026-10-20'),
      cn('40', '2026-10-20', '2026-09-15'),
      cn('10', '2026-12-14', '2026-12-11'),
      cn('1', '2024-12-12', '2024-12-11'),
      cn('10', '2026-08-12', '2026-08-11', sh, '2023'),
      { ...cn(), notice_date: '2026-09-22' },
      ...['(股东大会预案)', '(预披露)', '<script>'].map((text) => ({
        ...cn(),
        level1_content: cn().level1_content + text,
      })),
      { ...cn(), level1_content: cn().level1_content.replace('含税', '税后') },
    ])
    expect((await dividendCalendar(item(), options)).reminders).toEqual([])
    expect((await dividendCalendar(item(hk), options)).reminders[0]).not.toHaveProperty('currency')
  })
  it('excludes records predating a new listing and accepts known future payment dates after ex-date', async () => {
    dir([
      { ...sh, listed: '2026-09-24' },
      { ...hk, listed: '2026-05-14' },
    ])
    const options = fixture([cn(), hong(), hong('2026-12-10', '2027-01-06', '2026-12-07')])
    expect((await dividendCalendar(item(), options)).reminders).toEqual([])
    expect((await dividendCalendar(item(hk), options)).reminders).toEqual([
      { exDate: '2026-12-10', payDate: '2027-01-06', reported: { amount: '5.3', currency: 'HKD' } },
    ])
  })
  it('uses Shanghai/Hong Kong civil dates and returns the latest twenty in descending order only', async () => {
    dir()
    const days = (start: string, n: number) =>
      new Date(Date.parse(start) + n * 86400000).toISOString().slice(0, 10)
    const options = fixture([
      ...Array.from({ length: 24 }, (_, i) =>
        cn('20', days('2025-01-07', 7 * i), days('2025-01-06', 7 * i)),
      ),
      cn('40', '2026-12-14', '2026-12-11'),
    ])
    const r = await dividendCalendar(item(), {
      ...options,
      now: Date.parse('2026-12-13T16:00:01Z'),
    })
    expect(r.reminders).toHaveLength(20)
    expect(r.reminders[0]).toMatchObject({ exDate: '2026-12-14', perUnit: '4' })
    expect(r.reminders.at(-1)?.exDate).toBe(days('2025-01-07', 5 * 7))
  })
})

describe('按原币核对现金和送转，绝不创建收款或股数调整', () => {
  it('港股保留单笔原币金额，折合港币不作第二笔派息，仅接受明确字段', async () => {
    dir()
    for (const [cash, amount, currency] of [
      ['人民币0.2029元(相当于港币0.23425612元)', '0.2029', 'CNY'],
      ['美元0.10元(相当于港币0.783188元)', '0.10', 'USD'],
    ] as const) {
      const options = fixture([hong('2026-07-02', '2026-08-21', '2026-07-13', cash), cn()])
      const values = await dividendCalendar(item(hk), options)
      expect(values.reminders).toStrictEqual([
        {
          exDate: '2026-07-02',
          payDate: '2026-08-21',
          reported: { amount, currency, equivalentOmitted: true },
        },
      ])
      values.reminders[0].reported!.amount = '99'
      expect((await dividendCalendar(item(hk), options)).reminders[0].reported?.amount).toBe(amount)
    }
    for (const cash of [
      '美元1元(相当于港币0元)',
      '港元1元(相当于港币1元)',
      '人民币1元(相当于港币1.1元(计算值))',
      '港币1元，特别股息每股派人民币1元',
      '人民币1元(相当于港币1.2元)，特别股息每股派人民币1元',
      '港币1元，特别股息每股派港币0元',
      '港币1元(可选择以股代息)(董事会预案)',
      '人民币1元(相当于港币1元)(董事会预案)',
      '美元0元(相当于港币1元)',
    ]) {
      const options = fixture([hong(undefined, undefined, undefined, cash), cn()])
      expect((await dividendCalendar(item(hk), options)).reminders).toEqual([])
    }
    expect(
      (
        await dividendCalendar(
          item(hk),
          fixture([
            hong(),
            cn(),
            hong(undefined, undefined, undefined, '人民币1元(相当于港币1.1元)'),
          ]),
        )
      ).reminders,
    ).toEqual([])
  })
  it('三地的单独特别股息独立标注，普通和特别股息同日并列时不合计', async () => {
    dir([us, hk, sh])
    const base = cn('2')
    const special = { ...base, level1_content: base.level1_content.replace('中期分配', '特别分配') }
    const hongSpecial = hong('2026-07-02', '2026-08-21', '2026-07-13', '港币0.11元')
    const o = fixture([
      special,
      {
        ...hongSpecial,
        level1_content: hongSpecial.level1_content.replace('年度末期', '年度特别股息'),
      },
      hong(
        undefined,
        undefined,
        undefined,
        '人民币0.005元(相当于港币0.00537元)，特别股息每股派人民币0.141元(相当于港币0.15133元)',
      ),
      american(
        undefined,
        undefined,
        undefined,
        undefined,
        '季度分配每1股派0.5美元股息，特别股息每1股派2.5美元股息',
      ),
      american('2026-08-10', '2026-08-28', '2026-07-20', us.symbol, '特别股息每1股派0.39美元股息'),
    ])
    expect((await dividendCalendar(item(), o)).reminders).toMatchObject([
      { specialOnly: true, perUnit: '0.2' },
    ])
    expect((await dividendCalendar(usItem(), o)).reminders).toMatchObject([
      { reported: { amount: '0.5', additionalSpecial: '2.5', currency: 'USD' } },
      { specialOnly: true, reported: { amount: '0.39', currency: 'USD' } },
    ])
    expect((await dividendCalendar(item(hk), o)).reminders).toMatchObject([
      { specialOnly: true, reported: { amount: '0.11', currency: 'HKD' } },
      {
        reported: {
          amount: '0.005',
          additionalSpecial: '0.141',
          currency: 'CNY',
          equivalentOmitted: true,
        },
      },
    ])
  })
  it('以股代息仅标记可选择，同日修订冲突时整条丢弃', async () => {
    dir()
    const choice = hong(undefined, undefined, undefined, '港币0.1元(可选择以股代息)')
    const o = fixture([choice, cn()])
    expect((await dividendCalendar(item(hk), o)).reminders).toMatchObject([
      { reported: { amount: '0.1', currency: 'HKD', scripOptional: true } },
    ])
    expect((await dividendCalendar(item(hk), fixture([choice, hong(), cn()]))).reminders).toEqual(
      [],
    )
  })
  it('沪深现金按每股展示，送股和转增保留每十股原值，互相冲突时整日舍弃', async () => {
    dir()
    const sample = cn('39.74')
    const mix = (label: string) => ({
      ...sample,
      level1_content: sample.level1_content.replace('10派', '10' + label + '派'),
    })
    for (const [text, expected] of [
      ['送8转12', { bonus: '8', transfer: '12' }],
      ['转2.500000', { transfer: '2.500000' }],
      ['送1', { bonus: '1' }],
    ] as const) {
      const o = fixture([mix(text), hong()])
      const data = await dividendCalendar(item(), o)
      expect(data.reminders).toStrictEqual([
        {
          exDate: '2026-09-24',
          recordDate: '2026-09-23',
          currency: 'CNY',
          perUnit: '3.974',
          sharesPerTen: expected,
        },
      ])
      data.reminders[0].sharesPerTen!.bonus = '0'
      expect((await dividendCalendar(item(), o)).reminders[0].sharesPerTen).toEqual(expected)
    }
    for (const text of [
      '转0',
      '转0.00',
      '送0转1',
      '送00',
      '转3转2',
      '送-1',
      '转100',
      '转3股',
      '送1e2',
      '转1.1234567',
    ]) {
      const o = fixture([mix(text), hong()])
      expect((await dividendCalendar(item(), o)).reminders).toEqual([])
    }
    expect(
      (await dividendCalendar(item(), fixture([sample, hong(), mix('转1')]))).reminders,
    ).toEqual([])
  })
})

describe('未来 30 个当地自然日的除息安排', () => {
  it('单独保留离现在最近的预告，共用同一次市场读取', async () => {
    dir([us, hk, sh])
    const first = american('2026-12-14', '2026-12-23', '2026-12-10')
    const last = american('2027-01-11', '2027-01-18', '2026-12-01')
    const outside = american('2027-01-12', '2027-01-25', '2026-12-01')
    const x = fixture(
      [american(), outside, last, first],
      [
        first,
        cn('0.4', '2026-12-14', '2026-12-11'),
        hong('2026-12-15', '2026-12-23', '2026-12-10'),
      ],
    )
    const result = await dividendCalendar(usItem(), x)
    expect(result.reminders.map((r) => r.exDate)).toEqual(['2026-11-19'])
    expect(result.scheduled?.map((r) => r.exDate)).toEqual(['2026-12-14', '2027-01-11'])
    result.scheduled![0].reported!.amount = '9'
    const fresh = await dividendCalendar(usItem(), x)
    expect(fresh.scheduled?.[0].reported?.amount).toBe('0.98')
    expect((await dividendCalendar(item(), x)).scheduled).toEqual([
      { exDate: '2026-12-14', recordDate: '2026-12-11', currency: 'CNY', perUnit: '0.04' },
    ])
    expect((await dividendCalendar(item(hk), x)).scheduled?.[0]).toEqual({
      exDate: '2026-12-15',
      payDate: '2026-12-23',
      reported: { amount: '5.3', currency: 'HKD' },
    })
    // One HEAD, one footer, four column ranges in each of two row groups.
    expect(x.request).toHaveBeenCalledTimes(10)
  })
  it('对预案、晚于当地今天的来源记录、闭市日、异文和日期冲突逐日排除', async () => {
    dir([us, sh, hk])
    const guess = hong('2026-12-15', '2026-12-29', '2026-12-09')
    guess.level1_content += '(董事会预案)'
    const x = fixture([
      american(),
      guess,
      cn('2', '2026-12-16', '2026-12-15'),
      american('2026-12-15', '2026-12-30', '2026-12-09'),
      american('2026-12-25', '2026-12-30', '2026-12-09'),
      american('2026-12-16', '2026-12-30', '2026-12-13'),
      american('2026-12-15', '2026-12-31', '2026-12-09'),
    ])
    for (const asset of [usItem(), item(), item(hk)])
      expect((await dividendCalendar(asset, x)).scheduled).toBeUndefined()
  })
})

describe('有界读取与退避', () => {
  it('does not fetch full files, other redirect targets, oversized data or incorrect ranges even after a previous failure', async () => {
    dir()
    for (const response of [
      head(target.replace('hf.co', 'invalid.test')),
      head(target, 101 * 1024 * 1024),
      head(target.replace('6a3141', '6a3142')),
    ]) {
      const options = fixture([cn()])
      options.request.mockResolvedValueOnce(response)
      await expect(dividendCalendar(item(), options)).rejects.toThrow('offline')
      expect(options.request).toHaveBeenCalledOnce()
    }
    for (const status of [200, 206, 302]) {
      const options = fixture([cn()])
      options.request.mockResolvedValueOnce(head()).mockResolvedValueOnce(
        new Response(new Uint8Array(16), {
          status,
          headers: { 'Content-Range': 'bytes 0-15/' + size, location: 'https://invalid.test' },
        }),
      )
      await expect(dividendCalendar(item(), options)).rejects.toThrow('offline')
      await expect(dividendCalendar(item(hk), { ...options, now: now + 59000 })).rejects.toThrow(
        'offline',
      )
      expect(options.request).toHaveBeenCalledTimes(2)
      expect(
        (await dividendCalendar(item(), { ...options, now: now + 62000 })).reminders,
      ).toHaveLength(1)
    }
  })
  it('checks columns, overlap, total rows and page continuity before composing the index', async () => {
    dir()
    for (const error of ['count', 'overlap', 'schema', 'limit', 'partial', 'oversize']) {
      const options = fixture([cn()])
      const cols = options.metadata.row_groups[0].columns
      if (error === 'count') options.metadata.num_rows = 2n
      if (error === 'overlap') cols[1].meta_data.data_page_offset = 6n
      if (error === 'schema') cols[1].meta_data.path_in_schema = ['event_type']
      if (error === 'limit') cols[0].meta_data.total_uncompressed_size = 140n * 1024n * 1024n
      if (error === 'oversize') cols[2].meta_data.total_compressed_size = 5000000n
      if (error === 'partial') vi.mocked(parquetRead).mockResolvedValueOnce(undefined)
      await expect(dividendCalendar(item(), options)).rejects.toThrow('offline')
      expect(options.request).toHaveBeenCalledTimes(error === 'partial' ? 3 : 2)
    }
  })
  it('avoids starting on cancellation and lets another reader complete a shared request', async () => {
    dir()
    const options = fixture([cn(), hong()])
    const stopped = AbortSignal.abort()
    await expect(dividendCalendar(item(), { ...options, signal: stopped })).rejects.toThrow()
    expect(options.request).not.toHaveBeenCalled()
    const first = new AbortController()
    options.request.mockImplementationOnce(async () => {
      first.abort()
      return head()
    })
    const a = dividendCalendar(item(), { ...options, signal: first.signal })
    const b = dividendCalendar(item(hk), options)
    await expect(a).rejects.toThrow()
    expect((await b).reminders).toHaveLength(1)
  })
  it('respects Retry-After for the shared table', async () => {
    dir()
    const options = fixture([cn()])
    options.request.mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { 'Retry-After': '300' } }),
    )
    await expect(dividendCalendar(item(), options)).rejects.toThrow('throttled')
    await expect(dividendCalendar(item(hk), { ...options, now: now + 290000 })).rejects.toThrow(
      'throttled',
    )
    expect(options.request).toHaveBeenCalledOnce()
  })
})
