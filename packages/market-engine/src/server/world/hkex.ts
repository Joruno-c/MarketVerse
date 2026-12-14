import { strFromU8, unzipSync } from 'fflate'
import { Converter } from 'opencc-js/t2cn'
import { hkTemporaryCounter, type WorldItem, type RealRow } from '@marketverse/shared'
import { protectHkCounter } from './hkReports'
import { ProviderError } from '../../provider'
import { marketSession } from '../../session'
import type { WorldOptions } from './types'

const HKEX = 'https://www.hkex.com.hk'
let converter: ReturnType<typeof Converter> | undefined
export function hkAlias(name: string) {
  converter ??= Converter({ from: 'hk', to: 'cn' })
  return converter(name).normalize('NFKC').trim()
}
const listPath = '/chi/services/trading/securities/securitieslists/ListOfSecurities_c.xlsx'
const dailyPath = '/eng/stat/smstat/dayquot/'
const fxCodes = ['CNY', 'HKD', 'USD', 'JPY', 'AUD', 'SGD', 'GBP', 'EUR'] as const
const categoryMap: Record<string, string> = {
  '股本證券(主板)': '股票',
  '股本證券(創業板)': '股票',
  投資公司: '投资公司',
  非上市可交易證券: '非上市可交易证券',
  預託證券: '存托证券',
  房地產投資信託基金: 'REIT',
  交易所買賣基金: 'ETF',
  槓桿及反向產品: '杠杆及反向产品',
  衍生權證: '衍生权证',
  '股本權證(主板)': '股本权证',
  '股本權證(創業板)': '股本权证',
  牛熊證: '牛熊证',
  債券: '债券',
}
function currency(raw: string) {
  return fxCodes.find((code) => code === (raw === 'RMB' ? 'CNY' : raw))
}
export function hkCode(num: string) {
  return String(Number(num)).padStart(4, '0') + '.HK'
}
function decode(s: string) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .trim()
}
export function parseHkList(bytes: Uint8Array, now?: number) {
  if (bytes.length > 8_000_000) throw new ProviderError('offline')
  // Read only the public list's inline cells. No extraction to disk, loading
  // external relationships, or executing embedded formulas or scripts.
  const sheet = 'xl/worksheets/sheet1.xml'
  let taken = false
  const data = unzipSync(bytes, {
    filter(f) {
      if (taken || f.name !== sheet || f.originalSize > 42_000_000) return false
      taken = true
      return true
    },
  })[sheet]
  if (!data) throw new ProviderError('offline')
  const xml = strFromU8(data)
  if (!xml.includes('股份代號') || !xml.includes('交易貨幣')) throw new ProviderError('offline')
  if (now !== undefined) {
    const match = xml.slice(0, 6000).match(/截\s*至\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/)
    if (!match) throw new ProviderError('offline')
    const day = Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1]))
    const today = Math.floor((now + 8 * hour) / dayMs) * dayMs
    if (
      new Date(day).getUTCDate() !== Number(match[1]) ||
      Number(match[2]) < 1 ||
      Number(match[2]) > 12 ||
      day > today ||
      today - day > 14 * dayMs
    )
      throw new ProviderError('offline')
  }
  const items = new Map<string, WorldItem>()
  for (const [line] of xml.matchAll(/<x:row\b.*?<\/x:row>/gs)) {
    const record: Record<string, string> = {}
    for (const [, key, raw] of line.matchAll(/<x:c r="([ABCDFQ])\d+"[^>]*><x:v>([^<]*)<\/x:v>/g))
      record[key] = decode(raw)
    const { A: code, B: name, C: group, D: subtype, F: isin, Q: cash } = record
    const ccy = currency(cash)
    if (
      !ccy ||
      !/^\d{5}$/.test(code) ||
      code === '00000' ||
      !name ||
      name.length > 120 ||
      /[\p{Cc}\p{Cf}]/u.test(name) ||
      !group
    )
      continue
    const category = categoryMap[subtype || group] ?? '其他证券'
    const kind =
      group === '股本' && category !== '非上市可交易证券'
        ? 'stock'
        : category === 'ETF'
          ? 'etf'
          : 'security'
    const symbol = hkCode(code)
    const board = (subtype || group).includes('創業板')
      ? '创业板'
      : category === '非上市可交易证券'
        ? '交易专用'
        : '主板'
    const id = ['HKEX', kind, symbol, ccy].join(':')
    const sector =
      kind === 'stock'
        ? '待分类'
        : category === 'REIT'
          ? '房地产'
          : kind === 'etf'
            ? '指数基金'
            : category
    if (items.has(code)) throw new ProviderError('offline')
    const item: WorldItem = {
      id,
      symbol,
      name,
      alias: hkAlias(name),
      currency: ccy,
      category,
      kind,
      board,
      ref: code,
      sector,
      market: 'HK',
      exchange: 'HKEX',
      isin: /^[A-Z]{2}[A-Z0-9]{10}$/.test(isin) ? isin : undefined,
    }
    items.set(code, protectHkCounter(item))
  }
  if (!items.size) throw new ProviderError('offline')
  return items
}
async function boundedBody(res: Response, max: number, cutoff?: string) {
  if (!res.ok || !res.body) throw new ProviderError('offline')
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = []
  let size = 0,
    previous = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.length
      if (size > max) throw new ProviderError('offline')
      chunks.push(value)
      if (cutoff) {
        const search = previous + Buffer.from(value).toString('latin1')
        if (search.includes(cutoff)) break
        previous = search.slice(-cutoff.length)
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return Buffer.concat(chunks)
}
export async function hkList(o: WorldOptions) {
  if (o.hkLocal) return parseHkList(o.hkLocal.listing, o.now)
  if (!o.hkex) throw new ProviderError('unconfigured')
  const res = await o.request(HKEX + listPath, { signal: o.signal, redirect: 'error' })
  const records = parseHkList(await boundedBody(res, 8_000_000), o.now)
  if (records.size < 1000) throw new ProviderError('offline')
  return records
}

const dayMs = 86_400_000,
  hour = 3_600_000
// Only request the most recent published trading day. HKEX is a closing
// report. The timestamp identifies the session, not the last matched trade.
export function hkCloseDay(now: number) {
  const day = Math.floor((now + 8 * hour) / dayMs) * dayMs
  if (marketSession('HK', day + 2 * hour) === 'Unknown') return
  for (let i = 0; i < 16; i++) {
    const at = day - i * dayMs
    if (marketSession('HK', at + 2 * hour) !== 'Open') continue
    const end = at + (marketSession('HK', at + 6 * hour) === 'Open' ? 8 : 4) * hour
    if (now >= end + hour) return new Date(at).toISOString().slice(0, 10)
  }
}
const startMark = 'name = "quotations"'
const endMark = 'name = "sales_all"'
function number(s: string) {
  const clean = s.replaceAll(',', '')
  if (!/^\d{1,15}(?:\.\d{1,10})?$/.test(clean)) return
  const n = Number(clean)
  if (Number.isFinite(n) && n <= Number.MAX_SAFE_INTEGER) return n
}
export function hkClosing(
  text: string,
  date: string,
  listing: ReadonlyMap<string, WorldItem>,
  suspended?: Set<string>,
) {
  const at = Date.parse(date + 'T00:00:00Z')
  if (
    !Number.isFinite(at) ||
    marketSession('HK', at + 2 * hour) !== 'Open' ||
    new Date(at).toISOString().slice(0, 10) !== date
  )
    throw new ProviderError('offline')
  const header = text.slice(0, 4000).match(/DATE:\s+(\d{1,2} [A-Z]{3} \d{4})/)
  if (!header || Date.parse(header[1] + ' 00:00:00 GMT') !== at) throw new ProviderError('offline')
  const lo = text.indexOf(startMark),
    hi = text.indexOf(endMark, lo + 1)
  if (lo < 0 || hi < 0) throw new ProviderError('offline')
  const lines = text.slice(lo, hi).split(/\r?\n/)
  const timestamp = new Date(
    at + (marketSession('HK', at + 6 * hour) === 'Open' ? 8 : 4) * hour,
  ).toISOString()
  const quotes: RealRow[] = []
  const seen = new Set<string>()
  for (let i = 0; i < lines.length - 1; i++) {
    const stopped = lines[i].match(
      /^\s*[*#]?\s*(\d{1,5})\s+.+?\s+([A-Z]{3})\s+TRADING SUSPENDED\s*$/,
    )
    if (stopped) {
      const code = stopped[1].padStart(5, '0')
      const info = listing.get(code)
      if (info && !hkTemporaryCounter(info.symbol) && currency(stopped[2]) === info.currency)
        suspended?.add(code)
      continue
    }
    const row = lines[i].match(
      /^\s*([*#]?)\s*(\d{1,5})\s+.+?\s+([A-Z]{3})\s+(\S+)\s+\S+\s+\S+\s+(\S+)\s*$/,
    )
    if (!row) continue
    const info = listing.get(row[2].padStart(5, '0'))
    if (!info || hkTemporaryCounter(info.symbol) || info.currency !== currency(row[3])) continue
    const close = lines[i + 1].match(/^\s{20,}(\S+)\s+\S+\s+\S+\s+\S+\s*$/)
    if (!close) continue
    const price = number(close[1]),
      prev = number(row[4]),
      volume = number(row[5])
    if (!price || price >= 1e9) continue
    if (seen.has(info.id)) throw new ProviderError('offline')
    seen.add(info.id)
    quotes.push({
      id: info.id,
      price,
      timestamp,
      source: '港交所 · 每日报价表',
      mode: 'delayed',
      absoluteChange: prev ? price - prev : undefined,
      change: prev ? 100 * (price / prev - 1) : undefined,
      volume: Number.isSafeInteger(volume) ? volume : undefined,
      marketStatus: row[1] === '#' ? 'Halted' : undefined,
    })
    i++
  }
  if (!quotes.length) throw new ProviderError('offline')
  return quotes
}
export async function hkFile(
  date: string,
  gem: boolean,
  listing: ReadonlyMap<string, WorldItem>,
  o: WorldOptions,
  suspended?: Set<string>,
) {
  if (!o.hkex || o.hkLocal) throw new ProviderError('unconfigured')
  if (date !== hkCloseDay(o.now)) throw new ProviderError('unsupported')
  const value = date.slice(2).replaceAll('-', '')
  const file = gem ? 'gem/e_G' + value + '.htm' : 'd' + value + 'e.htm'
  const res = await o.request(HKEX + dailyPath + file, { signal: o.signal, redirect: 'error' })
  const text = (await boundedBody(res, 9_000_000, endMark)).toString('latin1')
  return hkClosing(text, date, listing, suspended)
}
export function localClose(
  bytes: Uint8Array,
  gem: boolean,
  listing: ReadonlyMap<string, WorldItem>,
  now: number,
  suspended?: Set<string>,
) {
  if (bytes.length > 12_000_000 || bytes.length < 80) throw new ProviderError('offline')
  const text = Buffer.from(bytes).toString('latin1')
  const match = text.slice(0, 4000).match(/DATE:\s+(\d{1,2} [A-Z]{3} \d{4})/)
  if (!match) throw new ProviderError('offline')
  const at = Date.parse(match[1] + ' 00:00:00 GMT')
  const last = hkCloseDay(now)
  if (!last || !Number.isFinite(at) || at > Date.parse(last) || now - at > 14 * dayMs)
    throw new ProviderError('offline')
  const date = new Date(at).toISOString().slice(0, 10)
  const board = new Map([...listing].filter(([, item]) => (item.board === '创业板') === gem))
  const quotes = hkClosing(text, date, board, suspended)
  return { date, quotes }
}
