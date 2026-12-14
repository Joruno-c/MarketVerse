import * as zlib from 'node:zlib'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { parquetMetadataAsync, parquetRead } from 'hyparquet'
import type { WorldItem } from '@marketverse/shared'
import { filingCapital, filingReports } from './filingCapital'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
vi.mock('hyparquet', () => ({
  parquetRead: vi.fn(),
  parquetMetadataAsync: vi.fn(),
}))

const now = Date.parse('2026-12-14T12:00:00Z')
const stock: WorldItem = {
  id: 'NYSE:stock:EXMP:USD',
  market: 'US',
  symbol: 'EXMP',
  ref: 'EXMP',
  exchange: 'NYSE',
  currency: 'USD',
  kind: 'stock',
  category: '股票',
  sector: '工业',
  name: 'Example Works Inc. Common Stock',
}
const next: WorldItem = {
  ...stock,
  id: 'NASDAQ:stock:OTHER:USD',
  exchange: 'NASDAQ',
  symbol: 'OTHER',
  ref: 'OTHER',
  name: 'Another Company Inc.',
}
const root = 'https://huggingface.co'
const repo = 'CyberMax-tools/figurewell-sec-xbrl-financials'
const dataset = '6ab508c67af45f80cecddd21'
const sha = 'b'.repeat(40)
const issuer = {
  adsh: '0000123456-26-000020',
  cik: '123456',
  ticker: 'EXMP',
  company_name: 'EXAMPLE WORKS INC',
  form: '10-Q',
  fiscal_year: '2026',
  fiscal_period: 'Q2',
  filed_date: '2026-07-31',
  period_end: '2026-06-30',
  accepted_utc: new Date('2026-07-31T13:01:00Z'),
  source_quarter: '2026q3',
  amended_later: false,
}
const another = {
  ...issuer,
  adsh: '0001193125-26-123456',
  cik: '877',
  ticker: 'OTHER',
  company_name: 'Another Company Inc.',
  form: '10-K',
  fiscal_period: 'FY',
}
type Row = Record<string, unknown>
function fact(row: Row, tag = 'CommonStockSharesIssued', value = 51230): Row {
  return { ...row, taxonomy: 'us-gaap', uom: 'shares', duration_quarters: 0, tag, value }
}
const issued = fact(issuer)
const outstanding = fact(issuer, 'CommonStockSharesOutstanding', 49000)
const pair = [issued, outstanding]
const quarters = ['2026q3', '2026q2', '2026q1', '2025q4']
const rootOf = 'https://us.aws.cdn.hf.co/xet-bridge-us/' + dataset + '/'
const target = (s: string) =>
  rootOf + s.repeat(64) + '?Policy=fake&Signature=test&Expires=1900000000'
const filingSize = 400000,
  factSize = 900000
function meta(rows: number, parts: number, filing: boolean) {
  const keys = Object.keys(issuer).filter((k) => filing || k !== 'amended_later')
  if (!filing) keys.push('taxonomy', 'tag', 'uom', 'duration_quarters', 'value')
  const types: Record<string, string> = {
    amended_later: 'BOOLEAN',
    accepted_utc: 'INT64',
    duration_quarters: 'INT32',
    value: 'DOUBLE',
  }
  return {
    num_rows: BigInt(rows + parts - 1),
    row_groups: Array.from({ length: parts }, (_, i) => {
      const n = BigInt(i === 0 ? rows : 1)
      return {
        num_rows: n,
        columns: keys.map((k, j) => ({
          meta_data: {
            codec: 'ZSTD',
            path_in_schema: [k],
            type: types[k] ?? 'BYTE_ARRAY',
            num_values: n,
            total_compressed_size: 8n,
            total_uncompressed_size: 12n,
            data_page_offset: BigInt(4 + 300 * i + j * 8),
            statistics: { min_value: quarters[i], max_value: quarters[i] },
          },
        })),
      }
    }),
  }
}
function fixture(filings: Row[] = [issuer], facts: Row[] = pair) {
  const catalog: Row = {
    id: repo,
    _id: dataset,
    private: false,
    gated: false,
    disabled: false,
    sha,
    cardData: { license: 'cc0-1.0' },
  }
  const build: Row = {
    built_at: '2026-10-08T11:22:33Z',
    source: 'SEC Financial Statement Data Sets (DERA)',
    quarters: [...quarters],
    filed_from: '2025-10-01',
    filed_to: '2026-09-30',
    filings: filings.length,
    facts: facts.length + 3,
  }
  const fm = meta(filings.length, 1, true),
    dm = meta(facts.length, 4, false)
  const control = {
    location: target('a'),
    commit: sha,
    size: filingSize,
    partial: 206,
    corrupt: false,
    oversize: false,
    misaligned: false,
  }
  const request = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url === root + '/api/datasets/' + repo) return Response.json(catalog)
    if (url === root + '/datasets/' + repo + '/raw/' + sha + '/meta.json')
      return Response.json(build)
    if (init?.method === 'HEAD' && init.redirect === 'manual') {
      const prefix = root + '/datasets/' + repo + '/resolve/' + sha + '/data/'
      if (url !== prefix + 'filings.parquet' && url !== prefix + 'facts.parquet')
        throw Error('unknown file')
      const first = url === prefix + 'filings.parquet'
      return new Response(null, {
        status: 302,
        headers: {
          'x-repo-commit': control.commit,
          'x-linked-size': String(first ? control.size : factSize),
          location: first ? control.location : target('b'),
        },
      })
    }
    if (!(url === target('a') || url === target('b')) || init?.redirect !== 'error')
      throw Error('unknown host')
    const [a, b] = new Headers(init.headers).get('Range')!.slice(6).split('-').map(Number)
    if (b - a > 1000) throw Error('unbounded request')
    return new Response(new Uint8Array(b - a + 1), {
      status: control.partial,
      headers: {
        'content-range':
          'bytes ' +
          a +
          '-' +
          (control.corrupt ? b + 1 : b) +
          '/' +
          (url === target('a') ? filingSize : factSize),
      },
    })
  })
  vi.mocked(parquetMetadataAsync).mockImplementation(async (file) => {
    await file.slice(file.byteLength - 16, file.byteLength)
    return (file.byteLength === filingSize ? fm : dm) as unknown as Awaited<
      ReturnType<typeof parquetMetadataAsync>
    >
  })
  vi.mocked(parquetRead).mockImplementation(async (options) => {
    const first = options.file.byteLength === filingSize
    const rows = first ? filings : facts
    const m = first ? fm : dm
    if (options.rowStart !== 0 || options.rowEnd !== rows.length)
      throw Error('unexpected partition')
    await options.file.slice(4, 4 + m.row_groups[0].columns.length * 8)
    const bytes = new Uint8Array([1, 2, 3])
    if (typeof zlib.zstdCompressSync === 'function') {
      const size = control.oversize ? 32 * 1024 * 1024 : bytes.length
      options.compressors!.ZSTD!(zlib.zstdCompressSync(bytes), size)
    }
    for (const [idx, key] of options.columns!.entries()) {
      const step = (idx % 3) + 1
      for (let j = 0; j < rows.length; j += step) {
        const end = Math.min(j + step, rows.length)
        options.onPage?.({
          pathInSchema: [key],
          rowStart: control.misaligned ? j + 1 : j,
          rowEnd: end,
          columnData: rows.slice(j, end).map((x) => x[key]) as never,
        })
      }
    }
  })
  return { request, now, build, catalog, fm, dm, control }
}
afterEach(() => {
  vi.clearAllMocks()
})

describe('按整批目录匹配财报', () => {
  const rows = [...pair, fact(another), fact(another, 'CommonStockSharesOutstanding', 42120)]
  it('loads once, preserves directory order and rechecks issuer names on each batch', async () => {
    const o = fixture([issuer, another], rows)
    const batch = await filingReports([next, stock], o)
    expect(batch.map((r) => r.id)).toStrictEqual([next.id, stock.id])
    expect(batch[0]).toMatchObject({ issued: 51230, outstanding: 42120, cik: another.cik })
    expect(batch[1]).toMatchObject({ issued: 51230, outstanding: 49000, cik: issuer.cik })
    expect(o.request).toHaveBeenCalledTimes(8)
    batch[0].issued = 0
    const retry = await filingReports([{ ...stock, name: 'Another Company Inc.' }, next], o)
    expect(retry).toEqual([await filingCapital(next, o)])
    expect(retry[0].issued).toBe(51230)
    expect(o.request).toHaveBeenCalledTimes(8)
    expect(JSON.stringify(o.request.mock.calls)).not.toMatch(/EXMP|OTHER|Example|123456/)
  })
  it('does not load a table for duplicate, unqualified or absent listings', async () => {
    const o = fixture()
    for (const items of [
      [],
      [stock, stock],
      [{ ...stock, kind: 'etf' as const }, stock],
      [{ ...next, market: 'CN' as const }],
    ]) {
      expect(await filingReports(items, o)).toEqual([])
    }
    expect(o.request).not.toHaveBeenCalled()
  })
  it('removes every member of a ticker, filing or issuer conflict and keeps unaffected issuers', async () => {
    const o = fixture([issuer, another], rows)
    for (const duplicate of [
      stock,
      { ...stock, exchange: 'NASDAQ', id: 'NASDAQ:stock:EXMP:USD' },
      { ...stock, name: 'Other Issuer Inc.' },
    ]) {
      expect((await filingReports([stock, next, duplicate], o)).map((r) => r.id)).toEqual([next.id])
    }
    for (const conflict of [{ adsh: issuer.adsh }, { cik: issuer.cik }]) {
      const other = { ...another, ...conflict }
      const invalid = fixture(
        [issuer, other],
        [...pair, fact(other), fact(other, 'CommonStockSharesOutstanding', 42120)],
      )
      expect(await filingReports([stock, next], invalid)).toEqual([])
    }
  })
})

describe('按申报季度读取普通股数据', () => {
  it('coalesces a single bounded read for different issuers, excludes comparisons and returns only the raw pair', async () => {
    const source = fixture(
      [issuer, another],
      [
        ...pair,
        { ...issued, period_end: '2025-12-31', value: 77 },
        fact(another),
        fact(another, 'CommonStockSharesOutstanding', 51230),
      ],
    )
    const opts = {
      request: source.request,
      now,
      eod: 'never-send',
      alpacaKey: 'another-secret',
      publish: vi.fn(),
    }
    const [a, b] = await Promise.all([filingCapital(stock, opts), filingCapital(next, opts)])
    expect(a).toStrictEqual({
      id: stock.id,
      cik: '123456',
      issuer: 'EXAMPLE WORKS INC',
      periodMonth: '2026-06',
      filed: '2026-07-31',
      form: '10-Q',
      accession: issuer.adsh,
      quarter: '2026q3',
      issued: 51230,
      outstanding: 49000,
    })
    expect(b).toMatchObject({
      id: next.id,
      form: '10-K',
      issued: 51230,
      outstanding: 51230,
      accession: another.adsh,
      cik: another.cik,
    })
    expect(source.request).toHaveBeenCalledTimes(8)
    expect(JSON.stringify(source.request.mock.calls)).not.toMatch(
      /EXMP|OTHER|Example|never-send|another-secret|123456/,
    )
    expect(opts.publish).not.toHaveBeenCalled()
    a!.issued = 0
    const cached = await filingCapital(stock, { ...opts, now: now + 5 * 3600000 })
    expect(cached!.issued).toBe(51230)
    expect(source.request).toHaveBeenCalledTimes(8)
    await filingCapital(stock, { ...opts, now: now + 6 * 3600000 })
    expect(source.request).toHaveBeenCalledTimes(16)
  })

  it('rejects incompatible securities before network use and requires issuer agreement after lookup', async () => {
    const options = fixture()
    const blocked: WorldItem[] = [
      { ...stock, category: '美国存托凭证' },
      { ...stock, name: 'Example Works Inc. Sponsored ADR' },
      { ...stock, name: 'Example Works Inc. Class A' },
      { ...stock, kind: 'etf' },
      { ...stock, currency: 'HKD' },
      { ...stock, id: 'NYSE:stock:OTHER:USD' },
      { ...stock, market: 'CN' },
      { ...stock, exchange: 'HKEX' },
      { ...stock, symbol: 'EXMP.B', ref: 'EXMP.B', id: 'NYSE:stock:EXMP.B:USD' },
      { ...stock, ref: 'OTHER' },
    ]
    for (const item of blocked) expect(await filingCapital(item, options)).toBeUndefined()
    for (const flags of [{ parquetSample: true }, { marketHistory: true }])
      expect(await filingCapital(stock, { ...options, ...flags })).toBeUndefined()
    expect(options.request).not.toHaveBeenCalled()
    expect(
      await filingCapital({ ...stock, name: 'Example Components Inc.' }, options),
    ).toBeUndefined()
    expect(await filingCapital(next, options)).toBeUndefined()
  })
  it('keeps public US filings available with Asian quote sources enabled', async () => {
    const options = fixture()
    const result = await filingCapital(stock, {
      ...options,
      eastmoney: true,
      tencent: true,
      hkex: true,
    })
    expect(result?.accession).toBe(issuer.adsh)
    expect(
      options.request.mock.calls.every(([url]) =>
        ['huggingface.co', 'us.aws.cdn.hf.co'].includes(new URL(String(url)).hostname),
      ),
    ).toBe(true)
  })
  it('does not join a different ticker, issuer, date, unit, taxonomy, source, fiscal period or filing', async () => {
    for (const patch of [
      { ticker: 'OTHER' },
      { cik: '7' },
      { adsh: another.adsh },
      { company_name: 'Changed Co.' },
      { form: '10-K' },
      { accepted_utc: new Date('2026-07-31T13:01:01Z') },
      { filed_date: '2026-07-30' },
      { period_end: '2026-03-31' },
      { period_end: '2026-09-30' },
      { fiscal_year: '2025' },
      { fiscal_period: 'Q1' },
      { duration_quarters: 1 },
      { uom: 'USD' },
      { taxonomy: 'ifrs-full' },
      { value: 15.2 },
      { value: '50000' },
      { value: -1 },
      { value: 0 },
      { value: 2 ** 53 },
      { value: 60000 },
      { tag: 'WeightedAverageNumberOfSharesOutstandingBasic' },
    ]) {
      const options = fixture([issuer], [issued, { ...outstanding, ...patch }])
      expect(await filingCapital(stock, options)).toBeUndefined()
    }
    for (const rows of [
      [issued],
      [outstanding],
      [...pair, issued],
      [...pair, { ...outstanding, value: 10 }],
    ]) {
      expect(await filingCapital(stock, fixture([issuer], rows))).toBeUndefined()
    }
  })
  it('withholds amendments, stale facts, invalid reporting months and competing mappings anywhere in the release', async () => {
    for (const patch of [
      { amended_later: true },
      { amended_later: null },
      { form: '10-Q/A' },
      { form: '20-F' },
      { adsh: '0000123456-25-000012' },
      { adsh: '0000/../../secret' },
      { cik: '00123456' },
      { period_end: '2026-06-29' },
      { period_end: '2026-07-32' },
      { period_end: '2026-02-28' },
      { filed_date: '2026-10-01' },
      { accepted_utc: new Date('2026-11-02') },
      { fiscal_period: 'FY' },
      { company_name: 'EXAMPLE WORKS INC <img>' },
      { company_name: 'Example Works ADR' },
    ]) {
      const options = fixture(
        [{ ...issuer, ...patch }],
        pair.map((x) => ({ ...x, ...patch })),
      )
      expect(await filingCapital(stock, options)).toBeUndefined()
    }
    for (const row of [
      issuer,
      { ...issuer, adsh: another.adsh, form: '10-Q/A' },
      { ...another, ticker: issuer.ticker, source_quarter: '2026q1' },
      { ...another, cik: issuer.cik, source_quarter: '2025q4' },
      { ...issuer, adsh: another.adsh, period_end: '2026-07-31', filed_date: '2026-08-12' },
    ]) {
      expect(await filingCapital(stock, fixture([issuer, row]))).toBeUndefined()
    }
  })
  it('renews at New York quarter rollover and never silently falls back to the old quarter', async () => {
    const options = fixture()
    const edge = Date.parse('2027-01-01T05:00:00Z')
    expect(await filingCapital(stock, { ...options, now: edge - 1 })).toBeDefined()
    await expect(filingCapital(stock, { ...options, now: edge })).rejects.toThrow('offline')
    expect(options.request).toHaveBeenCalledTimes(10)
  })
})

describe('来源、范围、超时和失败冷却', () => {
  it('requires a public CC0 record, a single pinned commit and a complete quarter manifest', async () => {
    for (const patch of [
      { _id: 'other' },
      { id: 'different' },
      { sha: '../main' },
      { private: true },
      { gated: 'auto' },
      { disabled: true },
      { cardData: { license: 'other' } },
    ]) {
      const options = fixture()
      Object.assign(options.catalog, patch)
      await expect(filingCapital(stock, options)).rejects.toThrow('offline')
      expect(options.request).toHaveBeenCalledOnce()
    }
    for (const patch of [
      { source: 'unknown' },
      { quarters: ['2026q3', '2026q2', '2026q1', '2025q3'] },
      { built_at: '2027-01-30T00:00:00Z' },
      { built_at: '2026-10-01T03:59:59Z' },
      { filed_to: '2026-09-29' },
      { filed_from: '2025-09-30' },
      { facts: 30000000 },
      { filings: -10 },
    ]) {
      const options = fixture()
      Object.assign(options.build, patch)
      await expect(filingCapital(stock, options)).rejects.toThrow('offline')
      expect(options.request).toHaveBeenCalledTimes(2)
    }
  })
  it('never follows unrelated locations, full responses, mismatched ranges, oversized pages or compressed bodies', async () => {
    for (const patch of [
      { location: target('a').replace('hf.co', 'hf.co.test') },
      { location: target('a').replace(dataset, 'a'.repeat(24)) },
      { location: target('a').replace('Signature', 'unsigned') },
      { location: target('a') + '#not-valid' },
      { commit: 'c'.repeat(40) },
      { size: 10 * 1024 * 1024 },
      { partial: 200 },
      { corrupt: true },
      { oversize: true },
      { misaligned: true },
    ]) {
      const options = fixture()
      Object.assign(options.control, patch)
      await expect(filingCapital(stock, options)).rejects.toThrow('offline')
      expect(options.request.mock.calls.length).toBeLessThan(6)
    }
  })
  it('checks complete row groups, source partition, codec, total sizes, column integrity and tag-page alignment', async () => {
    for (const mode of [
      'overlap',
      'absent',
      'codec',
      'expanded',
      'rows',
      'cut',
      'wrongQuarter',
      'ambiguous',
      'wrongTag',
      'otherPath',
      'name',
    ]) {
      const source = fixture()
      const meta = source.dm
      const first = meta.row_groups[0].columns
      const end = first.find((c) => c.meta_data.path_in_schema[0] === 'source_quarter')!.meta_data
      if (mode === 'overlap') first[1].meta_data.data_page_offset = 5n
      if (mode === 'absent') first.splice(0, 1)
      if (mode === 'codec') end.codec = 'UNKNOWN'
      if (mode === 'expanded') end.total_uncompressed_size = 16000000n
      if (mode === 'rows') meta.num_rows = 80n
      if (mode === 'cut') meta.row_groups.pop()
      if (mode === 'wrongQuarter') end.statistics.min_value = '2026q4'
      if (mode === 'ambiguous') end.statistics.max_value = '2026q2'
      if (mode === 'wrongTag') end.type = 'DOUBLE'
      if (mode === 'otherPath') Object.assign(first[1], { file_path: './external' })
      if (mode === 'name') end.path_in_schema = ['other']
      await expect(filingCapital(stock, source)).rejects.toThrow('offline')
    }
    const source = fixture([issuer], [{ ...issued, source_quarter: '2025q4' }, outstanding])
    await expect(filingCapital(stock, source)).rejects.toThrow('offline')
    const missing = fixture([{ ...issuer, source_quarter: '2026q2' }], pair)
    await expect(filingCapital(stock, missing)).rejects.toThrow('offline')
  })
  it('keeps cancellation local to each concurrent consumer', async () => {
    const options = fixture()
    await expect(
      filingCapital(stock, { ...options, signal: AbortSignal.abort() }),
    ).rejects.toThrow()
    expect(options.request).not.toHaveBeenCalled()
    const controller = new AbortController()
    options.request.mockImplementationOnce(async () => {
      controller.abort()
      return Response.json(options.catalog)
    })
    const a = filingCapital(stock, { ...options, signal: controller.signal })
    const b = filingCapital(stock, options)
    await expect(a).rejects.toThrow()
    expect(await b).toBeDefined()
  })
  it('honours a server rate limit for other symbols and recovers only after the cooldown', async () => {
    const options = fixture()
    options.request
      .mockResolvedValueOnce(Response.json(options.catalog))
      .mockResolvedValueOnce(Response.json(options.build))
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'retry-after': '300' } }))
    await expect(filingCapital(stock, options)).rejects.toThrow('throttled')
    await expect(filingCapital(next, { ...options, now: now + 295000 })).rejects.toThrow(
      'throttled',
    )
    expect(options.request).toHaveBeenCalledTimes(3)
    expect(await filingCapital(stock, { ...options, now: now + 310000 })).toBeDefined()
  })
})
