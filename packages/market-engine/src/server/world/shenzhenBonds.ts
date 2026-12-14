import { setImmediate as yieldTurn } from 'node:timers/promises'
import { crc32, inflateRawSync } from 'node:zlib'
import type { RealRow, WorldBook, WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { marketSession } from '../../session'
import { chinaCloseDay } from './asiaTushare'
import { dojoLoader } from './dojo'
import type { WorldOptions } from './types'
import { record, safeLabel, worldBytes } from './usTransport'

// One official, completed-day cash-bond summary. This report does not state
// whether the security is still listed. Never attach it to the stock ledger.
const source = '深交所 · 现券日汇总'
const endpoint = 'https://bond.szse.cn/api/report/ShowReport'
const mib = 1024 * 1024
const maxWire = 3 * mib
const maxRows = 35000
const offline = () => new ProviderError('offline')

function reportDay(now: number) {
  // SZSE Bond Trading Rules 3.1.5 and 6.5. The official close excludes
  // transactions after 15:30, but the daily summary includes other trading
  // methods. Wait for the 20:00 boundary, retaining the shared CN calendar.
  if (!Number.isSafeInteger(now) || marketSession('CN', now) === 'Unknown')
    throw new ProviderError('unsupported')
  const key = chinaCloseDay(now - 4 * 3600000)
  if (!key) throw new ProviderError('unsupported')
  return key.slice(0, 4) + '-' + key.slice(4, 6) + '-' + key.slice(6)
}

// Only this provider's small, single-sheet OOXML package. Nothing is written
// to disk, resolved as a URL, interpreted as a formula or passed to Excel.
const sheet = 'xl/worksheets/sheet1.xml'
const mandatory = [
  '[Content_Types].xml',
  '_rels/.rels',
  'xl/workbook.xml',
  'xl/_rels/workbook.xml.rels',
  sheet,
]
const allowed = new Set([
  ...mandatory,
  'docProps/app.xml',
  'docProps/core.xml',
  'xl/sharedStrings.xml',
  'xl/styles.xml',
])
type Part = { name: string; packed: Buffer; plain: number; method: number; crc: number }

function parts(zip: Buffer) {
  // Reject ZIP64, archives spanning disks, comments, extra fields, duplicate
  // names, unsupported flags and trailing/overlapping payloads.
  if (zip.length < 22 || zip.length > maxWire) throw offline()
  const u16 = (offset: number) => zip.readUInt16LE(offset)
  const u32 = (offset: number) => zip.readUInt32LE(offset)
  const end = zip.length - 22,
    entries = u16(end + 10),
    directory = u32(end + 16)
  if (
    u32(end) !== 0x06054b50 ||
    u32(end + 4) !== 0 ||
    entries < mandatory.length ||
    entries > allowed.size ||
    u16(end + 8) !== entries ||
    u16(end + 20) !== 0 ||
    directory + u32(end + 12) !== end
  )
    throw offline()
  let start = 0,
    at = directory
  const entriesByName = new Map<string, Part>()
  for (let i = 0; i < entries; i++) {
    if (at + 46 > end || u32(at) !== 0x02014b50) throw offline()
    const flags = u16(at + 8),
      method = u16(at + 10),
      crc = u32(at + 16),
      size = u32(at + 20),
      plain = u32(at + 24),
      length = u16(at + 28)
    if (
      (flags & ~0x808) !== 0 ||
      (method !== 0 && method !== 8) ||
      !size ||
      !plain ||
      (method === 0 && size !== plain) ||
      length > 64 ||
      at + 46 + length > end ||
      u32(at + 30) !== 0 ||
      u16(at + 34) !== 0 ||
      u32(at + 42) !== start
    )
      throw offline()
    const name = zip.toString('latin1', at + 46, at + 46 + length)
    if (
      !allowed.has(name) ||
      entriesByName.has(name) ||
      plain > (name === sheet ? 24 * mib : 65536)
    )
      throw offline()
    const payload = start + 30 + length
    const tail = payload + size
    const descriptor = (flags & 8) !== 0
    if (
      tail + (descriptor ? 16 : 0) > directory ||
      u32(start) !== 0x04034b50 ||
      u16(start + 6) !== flags ||
      u16(start + 8) !== method ||
      u16(start + 26) !== length ||
      u16(start + 28) !== 0 ||
      zip.toString('latin1', start + 30, payload) !== name
    )
      throw offline()
    if (
      descriptor &&
      (u32(tail) !== 0x08074b50 ||
        u32(start + 14) !== 0 ||
        u32(start + 18) !== 0 ||
        u32(start + 22) !== 0)
    )
      throw offline()
    const fields = descriptor ? tail + 4 : start + 14
    if (u32(fields) !== crc || u32(fields + 4) !== size || u32(fields + 8) !== plain)
      throw offline()
    entriesByName.set(name, { name, method, packed: zip.subarray(payload, tail), plain, crc })
    start = tail + (descriptor ? 16 : 0)
    at += 46 + length
  }
  if (start !== directory || at !== end || !mandatory.every((name) => entriesByName.has(name)))
    throw offline()
  return entriesByName
}

function extract(part: Part) {
  let data = part.packed
  if (part.method === 8) {
    // Node enforces the actual output ceiling even when a ZIP entry lies
    // about its size. Verify consumed input too, including trailing data.
    const result: unknown = inflateRawSync(part.packed, { maxOutputLength: part.plain, info: true })
    if (
      !record(result) ||
      !Buffer.isBuffer(result.buffer) ||
      !record(result.engine) ||
      result.engine.bytesWritten !== part.packed.length
    )
      throw offline()
    data = result.buffer
  }
  if (data.length !== part.plain || crc32(data) !== part.crc) throw offline()
  return data
}
const decode = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes)

function checkRelationships(name: string, xml: string, files: Map<string, Part>) {
  const workbook = name === 'xl/_rels/workbook.xml.rels'
  const required = workbook ? sheet : 'xl/workbook.xml'
  const targets = new Set<string>()
  let count = 0
  // Resolve only the simple package paths used by this report. URL-like
  // targets, encoded paths or links to unlisted parts are not supported.
  for (const match of xml.matchAll(/\bTarget="([^"<>& ]{1,80})"/g)) {
    const raw = match[1]
    const path = raw.startsWith('/') ? raw.slice(1) : (workbook ? 'xl/' : '') + raw
    if (!files.has(path) || targets.has(path)) throw offline()
    targets.add(path)
    count++
  }
  if (!targets.has(required) || count !== xml.match(/\bTarget\b/g)?.length) throw offline()
}

function worksheet(zip: Buffer) {
  const files = parts(zip)
  // Verify CRCs on all metadata and reject active content. The only supported
  // strings are inline. A real shared string table needs a separate decoder.
  for (const part of files.values()) {
    if (part.name === sheet) continue
    const xml = decode(extract(part))
    if (
      /<!|<(?:\w+:)?(?:externalLink|oleObject|hyperlink)\b|\bTargetMode\b|vbaProject|macroEnabled|<si\b/i.test(
        xml,
      )
    )
      throw offline()
    if (
      part.name === 'xl/workbook.xml' &&
      (xml.match(/<sheet\b/g)?.length !== 1 || /<definedName\b/.test(xml))
    )
      throw offline()
    if (part.name.endsWith('.rels')) checkRelationships(part.name, xml, files)
    if (
      part.name === '[Content_Types].xml' &&
      (!xml.includes('spreadsheetml.sheet.main+xml') ||
        !xml.includes('spreadsheetml.worksheet+xml'))
    )
      throw offline()
  }
  return extract(files.get(sheet)!)
}

// Recognise only the fixed SZSE export, by coordinates rather than by
// position of non-empty cells. Reject hidden cell shifts and formula caches.
const header = [
  '成交日期',
  '证券代码',
  '证券简称',
  '加权平均价',
  '累计成交笔数',
  '累计成交金额（万元）',
  '前收',
  '开盘',
  '最高',
  '最低',
  '今收',
  '涨跌幅（%）',
  '逐笔',
]
const cell =
  /<c r="([A-M])([1-9]\d{0,4})"(?: s="\d{1,3}")? t="inlineStr"><is><t>([^<>&\p{Cc}]{0,90})<\/t><\/is><\/c>\s*/uy
const rowOpen = /<row r="([1-9]\d{0,4})">\s*/y
function cells(text: string, index: number) {
  rowOpen.lastIndex = 0
  if (rowOpen.exec(text)?.[1] !== String(index)) throw offline()
  cell.lastIndex = rowOpen.lastIndex
  const values: string[] = []
  for (let i = 0; i < header.length; i++) {
    const match = cell.exec(text)
    if (!match || match[1].charCodeAt(0) !== 65 + i || match[2] !== String(index)) throw offline()
    values.push(match[3])
  }
  if (cell.lastIndex !== text.length) throw offline()
  return values
}

// Scan only one row at a time. Do not build a workbook DOM or a second
// decoded copy of the entire sheet. Reject unexpected wrappers / columns.
function* rows(data: Buffer) {
  const prefix = Buffer.from('<sheetData>'),
    tail = Buffer.from('</row>')
  const begin = data.indexOf(prefix)
  if (begin < 0 || begin > 2048) throw offline()
  const intro = decode(data.subarray(0, begin))
  if (
    !/^(?:<\?xml version="1\.0" encoding="UTF-8"\?>\s*)?<worksheet xmlns="http:\/\/schemas\.openxmlformats\.org\/spreadsheetml\/2006\/main">\s*(?:<dimension ref="A1"\/>\s*)?(?:<sheetViews><sheetView workbookViewId="0" tabSelected="true"\/><\/sheetViews>\s*)?(?:<sheetFormatPr defaultRowHeight="15\.0" baseColWidth="10"\/>\s*)?$/.test(
      intro,
    )
  )
    throw offline()
  let pos = begin + prefix.length,
    n = 0
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  for (;;) {
    while (pos < data.length && (data[pos] === 10 || data[pos] === 13 || data[pos] === 32)) pos++
    if (data[pos] === 60 && data[pos + 1] === 47) break
    const end = data.indexOf(tail, pos)
    if (end < 0 || end - pos > 4096 || ++n > maxRows + 1) throw offline()
    const row = cells(decoder.decode(data.subarray(pos, end)), n)
    if (n === 1) {
      if (!row.every((value, i) => value === header[i])) throw offline()
    } else yield row
    pos = end + tail.length
  }
  if (
    n < 2 ||
    data.length - pos > 1024 ||
    !/^<\/sheetData>\s*(?:<pageMargins(?: [a-z]{1,10}="\d{1,3}(?:\.\d{1,5})?"){6}\/>\s*)?<\/worksheet>\s*$/.test(
      decode(data.subarray(pos)),
    )
  )
    throw offline()
}

// SZSE security code ranges, March 2026, pp. 2–5.
// https://www.szse.cn/www/marketServices/technicalservice/doc/P020260306733846760075.pdf
// Several ranges split at the fourth digit. Keep 123/127/128 listed-company
// convertibles in the existing mainland map. Exclude subscriptions, repos,
// cross-border instruments, transfers and anything without a known type.
const government = '政府及政策性债'
const company = '公司及企业债'
const abs = '资产支持证券'
const classes: readonly [RegExp, string, string][] = [
  [/^10[0-3]/, government, '附息式国债'],
  [/^(?:10[4-79]|19|5[6-9])/, government, '地方政府债券'],
  [/^(?:108[0-5]|110)/, government, '贴现式国债'],
  [/^108[6-9]/, government, '政策性金融债'],
  [/^(?:1119|130)/, government, '政府支持债券'],
  [/^111[0-8]/, company, '企业债券'],
  [/^(?:112|14[89])/, company, '公司债券'],
  [/^52[4-9]/, company, '公开发行公司债券'],
  [/^(?:114|118[0-8]|13[34]|52[0-3])/, company, '非公开发行公司债券'],
  [/^1150/, company, '可分离交易的可转换公司债券'],
  [/^(?:115[1-5]|1189)/, company, '证券公司次级债券'],
  [/^(?:115[6-9]|117[0-4])/, company, '非公开发行可交换公司债券'],
  [/^117[5-9]/, company, '证券公司短期债'],
  [/^120/, company, '可交换公司债券'],
  [/^121[0-4]/, company, '创新创业可转换债券'],
  [/^(?:116|119[0-2]|13[5-9]|14[346]|5[01])/, abs, '企业资产支持证券'],
  [/^1193/, abs, '信贷资产支持证券'],
  [/^(?:1194|121[5-9])/, abs, '不动产资产支持证券'],
]

function decimal(text: string) {
  // F is in ten-thousands of CNY, often with thousands separators.
  if (!/^(?:0|[1-9]\d{0,11}|[1-9]\d{0,2}(?:,\d{3}){1,3})(?:\.\d{1,4})?$/.test(text)) return NaN
  return Number(text.replaceAll(',', ''))
}
function closingPrice(row: string[], id: string, timestamp: string): RealRow | undefined {
  const avg = decimal(row[3]),
    trades = decimal(row[4]),
    amount = decimal(row[5])
  const previous = decimal(row[6]),
    open = decimal(row[7]),
    high = decimal(row[8]),
    low = decimal(row[9]),
    price = decimal(row[10])
  // SZSE reports the reference price as the close when no trade occurs.
  // E counts trades, not bonds. Never infer a volume or VWAP from E and F.
  if (!(
    Number.isSafeInteger(trades) &&
    trades > 0 &&
    !row[4].includes('.') &&
    amount > 0 &&
    low > 0 &&
    high < 1e9 &&
    open >= low &&
    open <= high &&
    price >= low &&
    price <= high &&
    avg >= low - 0.0001 &&
    avg <= high + 0.0001 &&
    avg > 0
  ))
    return
  const quote: RealRow = { id, source, timestamp, price, mode: 'delayed' }
  const pct = row[11].startsWith('-') ? -decimal(row[11].slice(1)) : decimal(row[11])
  if (
    previous > 0 &&
    previous < 1e9 &&
    pct > -100 &&
    pct <= 1e9 &&
    Math.abs((price / previous - 1) * 100 - pct) <= 0.00501
  ) {
    quote.absoluteChange = (Math.round(price * 10000) - Math.round(previous * 10000)) / 10000
    quote.change = pct
  }
  return quote
}
function entry(row: string[], timestamp: string): WorldItem | undefined {
  const code = row[1],
    name = safeLabel(row[2], 48)
  if (
    !name ||
    !/^[\p{Script=Han}A-Za-z0-9][\p{Script=Han}A-Za-z0-9 ()（）·-]*$/u.test(name) ||
    !/[\p{Script=Han}A-Za-z]/u.test(name) ||
    /美元|港币|港元|欧元|USD|HKD|EUR/i.test(name) ||
    /^1016[5-9]\d$/.test(code)
  )
    return
  const product = classes.find(([match]) => match.test(code))
  if (!product) return
  const [, category, industry] = product
  const symbol = code + '.SZ',
    id = 'SZSE:security:' + symbol + ':CNY'
  const item: WorldItem = {
    market: 'CN',
    exchange: 'SZSE',
    kind: 'security',
    currency: 'CNY',
    id,
    symbol,
    name,
    board: '深市现券',
    category,
    sector: category,
    industry,
  }
  const quote = closingPrice(row, id, timestamp)
  if (quote) {
    item.quote = quote
    item.szDaily = {
      trades: decimal(row[4]),
      amountWan: row[5],
      weighted: decimal(row[3]),
      open: decimal(row[7]),
      high: decimal(row[8]),
      low: decimal(row[9]),
      previous: quote.change === undefined ? undefined : decimal(row[6]),
    }
  } else
    item.note =
      decimal(row[4]) === 0 ? '当日无成交，未采用前收。' : '当日成交数据不完整或量价未通过校验。'
  return item
}

async function parse(bytes: ArrayBuffer, day: string, signal?: AbortSignal): Promise<WorldBook> {
  const asOf = day + 'T00:00:00.000Z'
  const items = new Map<string, WorldItem>(),
    seen = new Set<string>()
  let total = 0
  signal?.throwIfAborted()
  for (const row of rows(worksheet(Buffer.from(bytes)))) {
    if (++total % 512 === 0) await yieldTurn(undefined, { signal })
    if (row[0] !== day || row[12] !== '查看') throw offline()
    const code = row[1]
    if (!/^\d{6}$/.test(code)) continue
    if (seen.has(code)) {
      items.delete(code)
      continue
    }
    seen.add(code)
    const item = entry(row, asOf)
    if (item) items.set(code, item)
  }
  if (!items.size) throw offline()
  const counts = new Map<string, number>()
  let priced = 0
  for (const item of items.values()) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1)
    if (item.quote) priced++
  }
  const rejected = total - items.size
  const notes = [
    day + ' 深交所现券单日汇总，不含上市公司可转债。仅供只读查询，未核实当前上市或挂牌状态。',
    '按每百元面额人民币显示表列今收。交易日不代表成交时刻，净价与全价口径视品种而异。',
    [...counts].map(([k, n]) => k + ' ' + n + ' 项').join('，') + '。',
    priced + ' 项有收盘价，' + (items.size - priced) + ' 项仅列目录。零成交不采用前收。',
  ]
  if (rejected) notes.push('跳过 ' + rejected + ' 条重复、身份不明或不支持的记录。')
  return {
    market: 'CN',
    source,
    asOf,
    items: [...items.values()],
    notes,
    expected: total,
    partial: rejected > 0,
    referenceBars: false,
    refreshSymbols: [],
  }
}

const read = dojoLoader(
  async (o) => {
    const day = reportDay(o.now)
    const url = new URL(endpoint)
    url.search = new URLSearchParams({
      SHOWTYPE: 'xlsx',
      CATALOGID: 'xqjyxxhz_snapshot',
      txtKsrq: day,
      txtJsrq: day,
    }).toString()
    const bytes = await worldBytes(o, url, {
      maxBytes: maxWire,
      pace: 1200,
      pauseOnForbidden: true,
      retryFloorMs: 15 * 60000,
    })
    return parse(bytes, day, o.signal)
  },
  6 * 3600000,
  reportDay,
)

export async function shenzhenBondBook(o: WorldOptions): Promise<WorldBook> {
  const book = await read(o)
  return {
    ...book,
    notes: [...book.notes],
    items: book.items.map((item) =>
      item.quote ? { ...item, quote: { ...item.quote } } : { ...item },
    ),
    refreshSymbols: [],
  }
}
