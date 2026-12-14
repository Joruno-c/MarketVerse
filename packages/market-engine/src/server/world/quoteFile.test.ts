import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Market } from '@marketverse/shared'
import { parseQuoteFile, quoteColumns, QuoteFileError } from './quoteFile'

const now = Date.parse('2026-12-11T22:00:00.000Z')
const fixture = {
  market: 'US',
  assetId: 'NASDAQ:stock:FAKE:USD',
  symbol: 'FAKE',
  name: '示例, "公司"',
  board: '测试板',
  category: '股票',
  sector: '科技',
  industry: '软件',
  isin: 'US0000000001',
  price: '12.3500',
  changePct: '-1.25',
  volume: '500',
  turnover: '6175',
  marketCap: '1000000',
  timestamp: '2026-12-11T21:00:00Z',
  source: '测试来源',
}
type Fields = Partial<typeof fixture>
const hk: Fields = { market: 'HK', assetId: 'HKEX:stock:0123.HK:HKD', symbol: '0123.HK', isin: '' }
const cn: Fields = {
  market: 'CN',
  assetId: 'SSE:stock:600001.SH:CNY',
  symbol: '600001.SH',
  isin: '',
}
const crypto: Fields = {
  market: 'CRYPTO',
  assetId: 'COINLORE:crypto:C90:USD',
  symbol: 'BTC',
  category: '加密资产',
  isin: '',
}

function row(overrides: Fields = {}) {
  return Object.values({ ...fixture, ...overrides })
    .map((s) => (/[,"\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s))
    .join(',')
}
const bytes = (s: string) => new TextEncoder().encode(s)
function parse(lines: string[], market: Market = 'US') {
  return parseQuoteFile(bytes([quoteColumns, ...lines].join('\n')), market, now)
}
function error(fn: () => unknown) {
  try {
    fn()
  } catch (e) {
    if (e instanceof QuoteFileError) return e.help
    throw e
  }
  throw new Error('Expected the whole file to fail validation')
}

describe('自备行情文件完整性', () => {
  it('保留混合身份的目录行但不采用价格，旧证券与未来不同代码独立校验', () => {
    const mixed = {
      assetId: 'NASDAQ:stock:NXTC:USD',
      symbol: 'NXTC',
      name: 'Avere Therapeutics, Inc. - Common Stock',
    }
    const later = {
      ...mixed,
      assetId: 'NASDAQ:stock:AVRX:USD',
      symbol: 'AVRX',
      timestamp: '2026-12-15T21:00:00Z',
    }
    const [blocked, ordinary, other] = parseQuoteFile(
      bytes([quoteColumns, row(mixed), row(), row(later)].join('\n')),
      'US',
      Date.parse('2026-12-15T21:01:00Z'),
    ).items
    expect(blocked.quote).toBeUndefined()
    expect(blocked.isin).toBeUndefined()
    expect(blocked.note).toContain('不采用')
    expect(ordinary.quote).toBeDefined()
    expect(other.quote).toBeDefined()
    expect(
      parse([row({ ...mixed, name: 'NextCure, Inc. - Common Stock' })]).items[0].quote,
    ).toBeDefined()
    expect(error(() => parse([row({ ...mixed, price: 'bad' }), row()]))).toContain('价格')
  })
  it('parses one temporary UTF-8 BOM + CRLF file with all four markets, preserving quoted text and units', async () => {
    expect(quoteColumns).toBe(Object.keys(fixture).join(','))
    const dir = await mkdtemp(join(tmpdir(), 'marketverse-quotes-'))
    const file = join(dir, '四地测试.csv')
    try {
      const content = [
        quoteColumns,
        row(),
        row({ ...hk, source: '  自备, "参考"  ' }),
        row(cn),
        row({
          ...crypto,
          turnover: '101.2',
          volume: '0.25',
          timestamp: '2026-12-11T21:59:59.123Z',
        }),
        row({
          ...crypto,
          assetId: 'COINLORE:crypto:C987654:USD',
          price: '0.000000000000000000000001',
        }),
        row({
          assetId: 'ARCA:etf:TST:USD',
          symbol: 'TST',
          category: 'ETF',
          timestamp: '2026-12-10T21:00:00Z',
        }),
        row({ assetId: 'NASDAQ:security:T_A:USD', symbol: 'T$A', category: '优先股' }),
        row({ ...hk, assetId: 'HKEX:security:12345.HK:EUR', symbol: '12345.HK', category: '债券' }),
        row({ ...cn, assetId: 'BSE:stock:920012.BJ:CNY', symbol: '920012.BJ' }),
        row({ ...cn, assetId: 'SZSE:stock:000001.SZ:CNY', symbol: '000001.SZ' }),
        '',
        '',
      ].join('\r\n')
      await writeFile(file, '\ufeff' + content, { encoding: 'utf8', flag: 'wx' })
      const data = await readFile(file)
      const us = parseQuoteFile(data, 'US', now)
      expect(us).toMatchObject({ market: 'US', asOf: '2026-12-11T21:00:00.000Z' })
      expect(us.items.map((a) => a.id)).toEqual([
        fixture.assetId,
        'ARCA:etf:TST:USD',
        'NASDAQ:security:T_A:USD',
      ])
      expect(us.notes.join(' ')).toContain('2026-12-10T21:00:00.000Z')
      expect(us.items[0]).toMatchObject({
        name: '示例, "公司"',
        exchange: 'NASDAQ',
        kind: 'stock',
        isin: fixture.isin,
        quote: {
          id: fixture.assetId,
          source: '本机文件 · 测试来源',
          mode: 'delayed',
          timestamp: us.asOf,
          price: 12.35,
          change: -1.25,
          volume: 500,
          turnover: 6175,
          marketCap: 1000000,
        },
      })
      expect(us.items[0].quote?.turnover24h).toBeUndefined()
      const hkBook = parseQuoteFile(data, 'HK', now)
      expect(hkBook.items.map((a) => a.currency)).toEqual(['HKD', 'EUR'])
      expect(hkBook.items[0].quote?.source).toBe('本机文件 · 自备, "参考"')
      expect(hkBook.items[1].kind).toBe('security')
      expect(parseQuoteFile(data, 'CN', now).items.map((a) => a.exchange)).toEqual([
        'SSE',
        'BSE',
        'SZSE',
      ])
      const coins = parseQuoteFile(data, 'CRYPTO', now)
      expect(coins.items.map((a) => a.symbol)).toEqual(['BTC', 'BTC'])
      expect(coins.items[0].quote).toMatchObject({
        volume: 0.25,
        turnover24h: 101.2,
        timestamp: '2026-12-11T21:59:59.123Z',
      })
      expect(coins.items[0].quote?.turnover).toBeUndefined()
      expect(coins.items[1].quote?.price).toBe(1e-24)
    } finally {
      await unlink(file).catch(() => undefined)
      await rmdir(dir)
    }
  })
  it('fails atomically on corrupt or duplicate rows, including other markets, without exposing their text', () => {
    const partial = [row(), row(hk), row({ ...cn, volume: 'secret-invalid-input' })]
    const reason = error(() => parse(partial))
    expect(reason).toContain('第 4 行')
    expect(reason).toContain('成交量')
    expect(reason).not.toContain('secret-invalid-input')
    expect(error(() => parse([row(), row(hk), row({ ...hk, name: '另一个同编号' })]))).toContain(
      '重复',
    )
    expect(error(() => parse([row(), row({ price: '50' })]))).toContain('重复')
    expect(
      error(() => parse([row(), row(crypto), row({ ...crypto, symbol: 'INCONSISTENT' })])),
    ).toContain('重复')
    expect(error(() => parse([row(cn)]))).toContain('未包含')
    expect(error(() => parse([]))).toContain('未包含')
  })
  it('checks UTF-8, header, row count, per-line and binary limits before using file data', () => {
    expect(error(() => parseQuoteFile(Uint8Array.of(0xff, 0xfe, 0), 'US', now))).toContain('UTF-8')
    for (const header of [
      '',
      quoteColumns.toUpperCase(),
      quoteColumns + ',extra',
      quoteColumns.replace('industry', ''),
    ]) {
      expect(error(() => parseQuoteFile(bytes(header + '\n' + row()), 'US', now))).toContain('表头')
    }
    expect(error(() => parse(['x\n'.repeat(150001)]))).toContain('150,000')
    expect(error(() => parse(['x'.repeat(4097)]))).toContain('第 2 行')
    expect(error(() => parseQuoteFile(new Uint8Array(64000001), 'US', now))).toContain('64 MB')
  })
  it('rejects malformed, truncated or multiline records and embedded invisible characters', () => {
    for (const bad of [
      row() + ',',
      row().slice(0, row().lastIndexOf(',')),
      row().replace('"示例', '示例'),
      row().replace('公司"""', '公司""'),
      row().replace('测试板', '"测试板"xx'),
      row().replace('测试板', '测试"板'),
      row().replace('测试板', '"测试板'),
      row({ name: '测试\n续行' }),
      row({ name: '测试\r续行' }),
      row({ source: '\u200b' }),
      row({ industry: '\u202e行业' }),
      row({ name: '测试\u0000' }),
      row({ name: '第一\u2028第二' }),
      row({ source: '来源\t' }),
      row({ source: '来源\r' }),
    ])
      expect(() => parse([bad])).toThrow(QuoteFileError)
    expect(() => parse([row(), '', row(cn)])).toThrow(QuoteFileError)
  })
  it('trims regular whitespace, rejects blank required fields, spreadsheet formulas, markup and overlong cells', () => {
    const cleaned = parse([
      row({
        price: '  12.50  ',
        symbol: ' FAKE ',
        sector: ' 科技 ',
        name: ' 测试 ',
        isin: ' ',
        board: ' ',
        industry: ' ',
      }),
    ]).items[0]
    expect(cleaned).toMatchObject({
      sector: '科技',
      symbol: 'FAKE',
      name: '测试',
      quote: { price: 12.5 },
    })
    expect(cleaned.board).toBeUndefined()
    expect(cleaned.industry).toBeUndefined()
    expect(cleaned.isin).toBeUndefined()
    const source = '源'.repeat(96 - '本机文件 · '.length)
    expect(parse([row({ source })]).items[0].quote?.source).toHaveLength(96)
    const bad: Fields[] = [
      ...[
        'market',
        'assetId',
        'symbol',
        'name',
        'category',
        'sector',
        'price',
        'source',
        'timestamp',
      ].map((key) => ({ [key]: ' 　' })),
      { name: ' =A1' },
      { board: ' @SUM(A1)' },
      { sector: '<url>' },
      { source: 'https://example.invalid' },
      { industry: '+A1' },
      { category: '-B1' },
      { name: '项'.repeat(401) },
      { board: '板'.repeat(97) },
      { industry: '业'.repeat(97) },
      { source: source + '源' },
      { isin: 'CN123' },
      { isin: 'us1234567801' },
      { ...crypto, symbol: 'X'.repeat(81) },
    ]
    for (const fields of bad)
      expect(() => parse([row(fields)], fields.market === 'CRYPTO' ? 'CRYPTO' : 'US')).toThrow(
        QuoteFileError,
      )
  })
  it('validates the complete ID, country, ticker, kind and currency before market filtering', () => {
    const bad: Fields[] = [
      { market: 'FX' },
      { assetId: 'FAKE' },
      { assetId: 'NASDAQ:stock:FAKE:USD:suffix' },
      { assetId: 'NAS:stock:FAKE:USD' },
      { assetId: 'NASDAQ:stock:DIFFERENT:USD' },
      { assetId: 'NASDAQ:stock:FAKE:HKD' },
      { assetId: 'NASDAQ:bond:FAKE:USD' },
      { assetId: 'NASDAQ:crypto:FAKE:USD' },
      { assetId: 'NASDAQ:security:fake:USD', symbol: 'fake' },
      { assetId: 'NASDAQ:security:_FAKE:USD', symbol: '$FAKE' },
      { assetId: 'NASDAQ:security:FAKE:GBP' },
      { assetId: 'NASDAQ:stock:FAKE:usd' },
      { assetId: 'NASDAQ:stock:FAKE:USD', symbol: 'FAKE', market: 'CN' },
      { ...hk, assetId: 'HKEX:stock:00123.HK:HKD', symbol: '00123.HK' },
      { ...hk, assetId: 'HKEX:stock:0123.HK:EUR' },
      { ...hk, assetId: 'HKEX:security:1234.HK:HKD' },
      { ...cn, assetId: 'SZSE:stock:600001.SH:CNY' },
      { ...cn, assetId: 'SSE:stock:600001.SH:USD' },
      { ...cn, assetId: 'SSE:security:600001.SH:CNY' },
      { ...crypto, assetId: 'COINLORE:crypto:BTC:USD' },
      { ...crypto, assetId: 'COINLORE:crypto:C00090:USD' },
      { ...crypto, assetId: 'COINLORE:crypto:C0:USD' },
      { ...crypto, assetId: 'COINLORE:crypto:C90:CNY' },
      { ...crypto, assetId: 'COINLORE:crypto:C1234567890123456:USD' },
      { ...crypto, assetId: 'OTHER:crypto:C90:USD' },
    ]
    for (const fields of bad)
      expect(() =>
        parse([row({ assetId: 'NYSE:stock:TEST:USD', symbol: 'TEST' }), row(fields)]),
      ).toThrow(QuoteFileError)
  })
})

describe('自备行情的时间和数值', () => {
  it('accepts only valid UTC instants and allows at most 60 seconds of positive skew', () => {
    for (const timestamp of [
      '2026-02-29T14:30:00Z',
      '2026-12-11T24:00:00Z',
      '2026-12-11T21:00:00.1Z',
      '2026-12-11',
      '2026-12-11T21:00:00',
      '2026-12-11T21:00:00+00:00',
      '2026-12-11T22:01:00.001Z',
      '  ',
    ])
      expect(() => parse([row({ timestamp })])).toThrow(QuoteFileError)
    expect(parse([row({ timestamp: '2026-12-11T22:01:00Z' })]).asOf).toBe(
      '2026-12-11T22:01:00.000Z',
    )
    expect(parse([row({ timestamp: '1968-02-29T21:00:00Z' })]).asOf).toBe(
      '1968-02-29T21:00:00.000Z',
    )
    expect(() => parseQuoteFile(bytes(quoteColumns + '\n' + row()), 'US', NaN)).toThrow(
      QuoteFileError,
    )
  })
  it('flags historical timestamps after one day for crypto and fourteen days for equities', () => {
    for (const [market, fields, days] of [
      ['US', {}, 14],
      ['HK', hk, 14],
      ['CN', cn, 14],
      ['CRYPTO', crypto, 1],
    ] as const) {
      const at = (ms: number) =>
        parse(
          [row({ ...fields, timestamp: new Date(now - days * 86400000 - ms).toISOString() })],
          market,
        ).items[0]
      expect(at(0).note).toBeUndefined()
      expect(at(1).note).toContain('历史文件')
      expect(at(1).quote?.price).toBe(12.35)
    }
  })
  it('distinguishes unknown, zero and finite exact decimal values (including market cap and microprices)', () => {
    const q = (fields: Fields) => parse([row(fields)]).items[0].quote!
    const absent = q({ volume: '', turnover: ' ', changePct: '', marketCap: '' })
    for (const key of ['volume', 'turnover', 'change', 'marketCap'] as const)
      expect(absent[key]).toBeUndefined()
    expect(q({ volume: '0', turnover: '0.00', changePct: '-0', marketCap: '0' })).toMatchObject({
      volume: 0,
      turnover: 0,
      change: 0,
      marketCap: 0,
    })
    expect(
      q({
        price: '123.450000000000000000000000',
        volume: '0.00000012345',
        changePct: '-0.0000002',
        marketCap: '9007199254740991',
      }),
    ).toMatchObject({
      price: 123.45,
      volume: 1.2345e-7,
      change: -2e-7,
      marketCap: Number.MAX_SAFE_INTEGER,
    })
    expect(q({ changePct: '-99.999' }).change).toBe(-99.999)
    expect(q({ changePct: '1000000000' }).change).toBe(1e9)
  })
  it('rejects out-of-range, inexact, non-decimal and non-finite values on each numeric field', () => {
    const bad: Fields[] = [
      { price: '0.00' },
      { price: '-1' },
      { changePct: '-100.000' },
      { changePct: '-100.0001' },
      { changePct: '1000000001' },
      { volume: '-1' },
      { turnover: '-0.01' },
      { marketCap: '-99' },
      { marketCap: '9007199254740992' },
      { marketCap: '9007199254740993' },
      { marketCap: '123456789012345.6789' },
      { marketCap: '999999999999999999' },
      { marketCap: '1234567890123456789' },
    ]
    for (const field of ['price', 'volume', 'turnover', 'marketCap', 'changePct']) {
      for (const raw of [
        '1e3',
        '1,000',
        '.5',
        '0.',
        '01',
        '0x10',
        'NaN',
        'Infinity',
        '+2',
        '1 2',
        '12.00000000000000001',
        '0.' + '0'.repeat(24) + '1',
      ]) {
        bad.push({ [field]: raw })
      }
    }
    for (const fields of bad) expect(() => parse([row(fields)])).toThrow(QuoteFileError)
  })
})
