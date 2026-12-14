import { supportsReferenceBars } from '@marketverse/shared'
import { Zip, ZipDeflate, strToU8, zipSync } from 'fflate'
import { describe, expect, it, vi } from 'vitest'
import { shenzhenBondBook } from './shenzhenBonds'

vi.mock('node:timers/promises', async (original) => ({
  ...(await original<typeof import('node:timers/promises')>()),
  setTimeout: async () => {},
}))

const now = Date.parse('2026-12-13T12:00:00Z')
const day = '2026-12-11'
const dateUrl =
  'https://bond.szse.cn/api/report/ShowReport?SHOWTYPE=xlsx&CATALOGID=xqjyxxhz_snapshot&txtKsrq='
const header =
  '成交日期,证券代码,证券简称,加权平均价,累计成交笔数,累计成交金额（万元）,前收,开盘,最高,最低,今收,涨跌幅（%）,逐笔'.split(
    ',',
  )
const sample = [
  day,
  '102123',
  '测试国债',
  '101.1234',
  '35',
  '6,513.1516',
  '100.0000',
  '100.0200',
  '103.0000',
  '99.0000',
  '102.0000',
  '2.00',
  '查看',
]
const changed = (patch: Record<number, string>) => sample.map((v, i) => patch[i] ?? v)
const inactive = changed({
  1: '563123',
  3: '0.0000',
  4: '0',
  5: '0.0000',
  7: '100.0000',
  8: '100.0000',
  9: '100.0000',
  10: '100.0000',
  11: '0.00',
})
const sheet = 'xl/worksheets/sheet1.xml'

function xml(...rows: string[][]) {
  const content = [header, ...rows].map((values, i) => {
    const cells = values.map(
      (v, k) =>
        '<c r="' +
        String.fromCharCode(65 + k) +
        (i + 1) +
        '" s="' +
        (i ? 2 : 1) +
        '" t="inlineStr"><is><t>' +
        v +
        '</t></is></c>',
    )
    return '<row r="' + (i + 1) + '">\n' + cells.join('') + '</row>\n'
  })
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1"/><sheetViews><sheetView workbookViewId="0" tabSelected="true"/></sheetViews><sheetFormatPr defaultRowHeight="15.0" baseColWidth="10"/><sheetData>\n' +
    content.join('') +
    '</sheetData><pageMargins bottom="0.75" footer="0.3" header="0.3" left="0.7" right="0.7" top="0.75"/></worksheet>'
  )
}

function files(text: string): [string, string][] {
  return [
    [
      '[Content_Types].xml',
      '<Types><Override ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ],
    ['_rels/.rels', '<Relationships><Relationship Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<workbook><sheets><sheet name="汇总" sheetId="1"/></sheets></workbook>'],
    [
      'xl/_rels/workbook.xml.rels',
      '<Relationships><Relationship Target="worksheets/sheet1.xml"/></Relationships>',
    ],
    [sheet, text],
  ]
}

// Streamed archives have bit 3 set and a trailing data descriptor, like the
// exchange export. No real instrument records or credentials are included.
function archive(entries: [string, string][]) {
  const chunks: Uint8Array[] = []
  const zip = new Zip((e, bytes) => {
    if (e) throw e
    chunks.push(bytes)
  })
  for (const [name, text] of entries) {
    const file = new ZipDeflate(name)
    zip.add(file)
    file.push(strToU8(text), true)
  }
  zip.end()
  // fflate omits the descriptor bit from the central header. The exchange
  // sets it and the UTF-8 bit in both headers. Reproduce that layout.
  const bytes = Buffer.concat(chunks)
  let at = bytes.readUInt32LE(bytes.length - 6)
  for (let i = 0; i < entries.length; i++) {
    bytes.writeUInt16LE(0x808, at + 8)
    bytes.writeUInt16LE(0x808, bytes.readUInt32LE(at + 42) + 6)
    at += 46 + bytes.readUInt16LE(at + 28)
  }
  return bytes
}
const book = (...rows: string[][]) => archive(files(xml(...rows)))
const serve = (bytes: Uint8Array) =>
  vi.fn<typeof fetch>(async () => new Response(Uint8Array.from(bytes)))
const load = (bytes: Uint8Array) => shenzhenBondBook({ now, request: serve(bytes) })
const one = async (row: string[]) => (await load(book(row))).items[0]

describe('深交所单日现券汇总', () => {
  it('uses the close only after valid trades and never translates a trade count into volume', async () => {
    const data = await load(book(sample, inactive))
    expect(data).toMatchObject({
      market: 'CN',
      expected: 2,
      partial: false,
      asOf: '2026-12-11T00:00:00.000Z',
      source: '深交所 · 现券日汇总',
      refreshSymbols: [],
      referenceBars: false,
    })
    expect(data.items[0]).toMatchObject({
      id: 'SZSE:security:102123.SZ:CNY',
      kind: 'security',
      name: '测试国债',
      symbol: '102123.SZ',
      exchange: 'SZSE',
      market: 'CN',
      currency: 'CNY',
      category: '政府及政策性债',
      industry: '附息式国债',
      board: '深市现券',
      szDaily: {
        trades: 35,
        amountWan: '6,513.1516',
        weighted: 101.1234,
        open: 100.02,
        low: 99,
        high: 103,
        previous: 100,
      },
      quote: {
        id: 'SZSE:security:102123.SZ:CNY',
        timestamp: data.asOf,
        source: data.source,
        mode: 'delayed',
        price: 102,
        absoluteChange: 2,
        change: 2,
      },
    })
    expect(data.items[1].name).toEqual(data.items[0].name)
    expect(data.items[1].id).not.toEqual(data.items[0].id)
    expect(data.items[1].quote).toBeUndefined()
    expect(data.items[1].szDaily).toBeUndefined()
    expect(data.items[1].note).toContain('无成交')
    expect(data.notes.join('')).toContain('未核实当前上市')
    for (const item of data.items) {
      expect(supportsReferenceBars(item)).toBe(false)
      expect(item.ref).toBeUndefined()
      expect(item.quote?.volume).toBeUndefined()
      expect(item.quote?.turnover).toBeUndefined()
      expect(item.quote?.marketCap).toBeUndefined()
    }
  })
  it('classifies only specific code ranges, without claiming the Shanghai ETFs with the same digits', async () => {
    const examples = [
      ['101649', '附息式国债'],
      ['108599', '贴现式国债'],
      ['108600', '政策性金融债'],
      ['111899', '企业债券'],
      ['111900', '政府支持债券'],
      ['115090', '可分离交易的可转换公司债券'],
      ['115100', '证券公司次级债券'],
      ['115600', '非公开发行可交换公司债券'],
      ['117500', '证券公司短期债'],
      ['118899', '非公开发行公司债券'],
      ['118900', '证券公司次级债券'],
      ['119300', '信贷资产支持证券'],
      ['119400', '不动产资产支持证券'],
      ['120001', '可交换公司债券'],
      ['121499', '创新创业可转换债券'],
      ['121500', '不动产资产支持证券'],
      ['149910', '公司债券'],
      ['510300', '企业资产支持证券'],
      ['523999', '非公开发行公司债券'],
      ['524000', '公开发行公司债券'],
      ['560001', '地方政府债券'],
    ]
    const data = await load(book(...examples.map(([code]) => changed({ 1: code }))))
    expect(data.partial).toBe(false)
    expect(data.items.map((i) => [i.symbol.slice(0, 6), i.industry])).toEqual(examples)
    expect(data.items.find((i) => i.symbol === '510300.SZ')).toMatchObject({
      id: 'SZSE:security:510300.SZ:CNY',
      category: '资产支持证券',
      kind: 'security',
    })
  })
  it('removes all duplicate identities and avoids unsupported, overlapping or ambiguous securities', async () => {
    const badCodes = [
      '101650',
      '101699',
      '113001',
      '119500',
      '123001',
      '124001',
      '127001',
      '128001',
      '131880',
      '132022',
      '140001',
      '145111',
      '159012',
      '189500',
      '200012',
      '399001',
      '5212',
      ' 524001',
      '000001',
    ]
    const rejected = [
      ...badCodes.map((code) => changed({ 1: code })),
      changed({ 1: '114001', 2: '美元债' }),
      changed({ 1: '114002', 2: '文本\u202e反向' }),
      changed({ 1: '114003', 2: '=测试' }),
      changed({ 1: '114004', 2: '1234' }),
      sample,
      changed({ 2: '同码其他名' }),
      sample,
    ]
    const data = await load(book(...rejected, inactive))
    expect(data.items.map((i) => i.symbol)).toEqual(['563123.SZ'])
    expect(data.partial).toBe(true)
    expect(data.expected).toBe(rejected.length + 1)
    await expect(load(book(...rejected))).rejects.toThrow('offline')
  })
  it('requires strictly formatted positive amount and trades plus compatible OHLC and weighted price', async () => {
    const cases: [number, string][] = [
      [3, '0'],
      [3, '103.0002'],
      [4, '0'],
      [4, '1.0'],
      [4, '3e5'],
      [4, '-3'],
      [5, '0'],
      [5, '1,20.4'],
      [5, '1,00,000'],
      [5, '9.31234'],
      [5, ' 67'],
      [5, '1e7'],
      [5, 'Infinity'],
      [5, '0,000.010'],
      [7, '98.99'],
      [8, '101.9'],
      [8, '1,000,000,000'],
      [9, '0'],
      [9, '102'],
      [10, '103.0001'],
      [10, 'NaN'],
    ]
    const rows = cases.map(([index, text], i) => changed({ 1: String(190001 + i), [index]: text }))
    const data = await load(book(...rows))
    expect(data.items).toHaveLength(rows.length)
    expect(data.items.some((i) => i.quote)).toBe(false)
    expect((await one(changed({ 4: '3,001', 5: '6.1234' }))).quote?.price).toBe(102)
  })
  it('omits uncertain changes while retaining the verified close', async () => {
    for (const [idx, text] of [
      [6, '0'],
      [6, ' '],
      [11, '2.02'],
      [11, '-100'],
      [11, '--2'],
      [11, '2%'],
    ] as const) {
      const quote = (await one(changed({ [idx]: text }))).quote
      expect(quote?.price).toBe(102)
      expect(quote?.change).toBeUndefined()
      expect(quote?.absoluteChange).toBeUndefined()
    }
    expect((await one(changed({ 10: '99.9900', 11: '-0.01' }))).quote).toMatchObject({
      change: -0.01,
      absoluteChange: -0.01,
    })
  })
})

describe('交易日、网络和缓存', () => {
  it('sends only a fixed anonymous workbook query, coalesces it, and isolates consumer mutations', async () => {
    const request = serve(book(sample, inactive))
    const options = {
      now,
      request,
      hk: 'private-token',
      eod: 'private-key',
      eastmoney: true,
      full: true,
    }
    const [a, b] = await Promise.all([shenzhenBondBook(options), shenzhenBondBook(options)])
    expect(request).toHaveBeenCalledOnce()
    const [url, init] = request.mock.calls[0]
    expect(url).toEqual(dateUrl + day + '&txtJsrq=' + day)
    expect(init?.redirect).toBe('error')
    expect(init?.headers).toBeUndefined()
    expect(init?.body).toBeUndefined()
    a.items[0].quote!.price = 1
    b.items.pop()
    a.notes.length = 0
    const c = await shenzhenBondBook({ ...options, now: now + 1000 })
    expect(c.items[0].quote?.price).toBe(102)
    expect(c.items).toHaveLength(2)
    expect(c.notes.length).toBeGreaterThan(0)
    expect(request).toHaveBeenCalledOnce()
    await shenzhenBondBook({ ...options, now: now + 6 * 3600000 })
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('switches at 20:00 in Shanghai, respects holidays, and never guesses an unknown year', async () => {
    const request = vi.fn<typeof fetch>(async (input) => {
      const query = new URL(String(input)).searchParams
      const date = query.get('txtKsrq')!
      return new Response(Uint8Array.from(book(changed({ 0: date }))))
    })
    for (const [stamp, expected] of [
      ['2026-12-14T11:59:59.999Z', day],
      ['2026-12-14T12:00:00.000Z', '2026-12-14'],
      ['2026-10-08T11:59:59.000Z', '2026-09-30'],
      ['2026-10-08T12:00:00.000Z', '2026-10-08'],
    ]) {
      const data = await shenzhenBondBook({ now: Date.parse(stamp), request })
      expect(data.asOf).toBe(expected + 'T00:00:00.000Z')
      expect(request.mock.calls.at(-1)?.[0]).toEqual(dateUrl + expected + '&txtJsrq=' + expected)
    }
    for (const stamp of [NaN, Infinity, Date.parse('2100-02-01T12:00Z')]) {
      await expect(shenzhenBondBook({ now: stamp, request })).rejects.toThrow('unsupported')
    }
    expect(request).toHaveBeenCalledTimes(4)
  })
  it('rejects the entire report for any mismatched day, including an invalid code or a zero-trade line', async () => {
    for (const date of [
      '2026-12-10',
      '2026-12-12',
      '2026-12-14',
      '2026-02-29',
      '20261211',
      '',
      '2026-12-11 ',
    ]) {
      await expect(load(book(sample, changed({ 0: date, 1: '', 4: '0' })))).rejects.toThrow(
        'offline',
      )
    }
    const close = Date.parse('2026-12-14T12:00:00Z')
    const request = serve(book(sample))
    await shenzhenBondBook({ request, now: close - 1 })
    await expect(shenzhenBondBook({ request, now: close })).rejects.toThrow('offline')
    await expect(shenzhenBondBook({ request, now: close + 1000 })).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('aborts after the only consumer leaves, and does not retain an aborted read', async () => {
    const controller = new AbortController()
    let stopped = false
    const request = serve(book(sample)).mockImplementationOnce(async (_, init) => {
      controller.abort()
      stopped = !!init?.signal?.aborted
      throw new Error('upstream private details')
    })
    await expect(shenzhenBondBook({ now, request, signal: controller.signal })).rejects.toThrow()
    expect(stopped).toBe(true)
    await expect(shenzhenBondBook({ now, request })).resolves.toMatchObject({ expected: 1 })
    expect(request).toHaveBeenCalledTimes(2)
  })
})

describe('单表 XLSX 格式边界', () => {
  it('accepts an ordinary zip without a descriptor as well as the streamed exchange format', async () => {
    const entries = Object.fromEntries(
      files(xml(sample)).map(([name, data]) => [name, strToU8(data)]),
    )
    for (const level of [0, 6] as const) {
      const data = await load(zipSync(entries, { level }))
      expect(data.items[0].quote?.price).toBe(102)
    }
  })
  it('rejects sheet grammar changes, active content, duplicate cells, moved headers and truncated rows', async () => {
    const text = xml(sample)
    for (const bad of [
      xml(),
      text.replace('成交日期', '起始日期'),
      text.replace('（万元）', '（元）'),
      text.replace('今收', '前收'),
      text.replace('查看', '跳转'),
      text.replace('r="K2"', 'r="J2"'),
      text.replace('r="E2"', 'r="E4"'),
      text.replace('<row r="2">', '<row r="3">'),
      text.replace('r="M2"', 'r="N2"'),
      text.replace('t="inlineStr"', 't="s"'),
      text.replace('102.0000', '<f>1+1</f>102.0000'),
      text.replace('证券代码', '&#x8bc1;券代码'),
      text.replace('<sheetData>', '<!DOCTYPE sheet><sheetData>'),
      text.replace('</sheetData>', '</sheetData><hyperlinks/>'),
      text.replace('测试国债', 'x'.repeat(4097)),
      text.replace('</row>', ''),
      text.replace('</worksheet>', ''),
      text + '<second/>',
    ])
      await expect(load(archive(files(bad)))).rejects.toThrow('offline')
  })
  it('rejects duplicate ZIP members, unfamiliar paths, alternate sheets, shared strings, links and macros', async () => {
    const entries = files(xml(sample))
    for (const added of [
      [sheet, xml(sample)],
      ['../outside', 'x'],
      ['xl/worksheets/sheet2.xml', 'x'],
      ['xl/vbaProject.bin', 'x'],
      ['xl/styles.xml', '<!DOCTYPE test>'],
      ['xl/sharedStrings.xml', '<sst><si><t>data</t></si></sst>'],
      ['docProps/core.xml', '<Relationship TargetMode="External"/>'],
      ['xl/styles.xml', ' '.repeat(65537)],
    ] as [string, string][])
      await expect(load(archive([...entries, added]))).rejects.toThrow('offline')
    for (const offset of [0, 2, 3]) {
      const changed = files(xml(sample))
      changed[offset][1] = '<empty/>'
      await expect(load(archive(changed))).rejects.toThrow('offline')
    }
    for (const target of [
      'https://example.invalid/file',
      '../outside',
      'xl/unknown.xml',
      'file:///other',
    ]) {
      const changed = files(xml(sample))
      changed[1][1] = changed[1][1].replace(
        '</Relationships>',
        '<Relationship Target="' + target + '"/></Relationships>',
      )
      await expect(load(archive(changed))).rejects.toThrow('offline')
    }
    await expect(load(archive(entries.slice(1)))).rejects.toThrow('offline')
  })
  it('enforces real output limits, descriptors, checked boundaries and CRCs on hostile ZIP metadata', async () => {
    const bytes = book(sample),
      directory = bytes.readUInt32LE(bytes.length - 6)
    const last = bytes.lastIndexOf(Buffer.from('PK\x01\x02'))
    const descriptor = directory - 16
    const modify = (fn: (buf: Buffer) => void) => {
      const buf = Buffer.from(bytes)
      fn(buf)
      return buf
    }
    for (const corrupted of [
      Buffer.from('<html>login</html>'),
      bytes.subarray(0, -1),
      Buffer.concat([bytes, Buffer.alloc(1)]),
      modify((b) => b.writeUInt16LE(1, b.length - 18)),
      modify((b) => b.writeUInt32LE(1, b.length - 6)),
      modify((b) => b.writeUInt16LE(9, last + 8)),
      modify((b) => b.writeUInt16LE(99, last + 10)),
      modify((b) => b.writeUInt32LE(0, last + 42)),
      modify((b) => b.writeUInt32LE(25 * 1024 * 1024, last + 24)),
      modify((b) => b.writeUInt32LE(0, descriptor)),
      modify((b) => {
        b.writeUInt32LE(1, last + 24)
        b.writeUInt32LE(1, descriptor + 12)
      }),
      modify((b) => {
        b.writeUInt32LE(1, last + 16)
        b.writeUInt32LE(1, descriptor + 4)
      }),
      modify((b) => {
        b[30] = 0
      }),
      modify((b) => {
        b.writeUInt16LE(0, 6)
      }),
      Buffer.alloc(3 * 1024 * 1024 + 1),
    ])
      await expect(load(corrupted)).rejects.toThrow('offline')
  })
})
