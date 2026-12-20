import { setTimeout as delay } from 'node:timers/promises'
import { fundNameTheme } from './fundTheme'
import type { WorldItem, RealRow } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { reitTheme } from './reitThemes'
import { marketSession, MINUTE } from '../../session'
import { worldJson, record, safeLabel } from './usTransport'
import type { WorldOptions } from './types'
import type { MainlandPrevious } from './mainlandPrevious'
import type { ShanghaiXd } from './mainlandXd'
export type Venue = 'sh' | 'sz' | 'bj'
const exchanges = { sh: 'SSE', sz: 'SZSE', bj: 'BSE' }
export const mainlandFeed = 'https://yunhq.sse.com.cn:32042/v1/'
const directory = 'https://www.cninfo.com.cn/new/data/szse_stock.json'
const units = { sh: /^(60|68)/, sz: /^(00|30)/, bj: /^92/ }

export function mainlandAsset(
  venue: Venue,
  code: string,
  name: string,
  fund = false,
): WorldItem | undefined {
  if (!/^\d{6}$/.test(code) || !name?.trim() || name.length > 80 || /[\p{Cc}\p{Cf}]/u.test(name))
    return
  if (!fund && !units[venue].test(code)) return
  if (fund && (venue === 'bj' || !(venue === 'sh' ? /^5/ : /^1[568]/).test(code))) return
  const exchange = exchanges[venue]
  const suffix = venue.toUpperCase()
  const symbol = code + '.' + suffix
  const category = fund
    ? /^(508|18)/.test(code)
      ? 'REIT'
      : /^(?:5[123568]|15[89])/.test(code)
        ? 'ETF'
        : /^(501|502|16)/.test(code)
          ? 'LOF'
          : '场内基金'
    : '股票'
  const board = fund
    ? '场内基金'
    : venue === 'bj'
      ? '北交所'
      : code.startsWith('68')
        ? '科创板'
        : code.startsWith('30')
          ? '创业板'
          : venue === 'sh'
            ? '沪市主板'
            : '深市主板'
  const kind = category === '股票' ? 'stock' : category === 'ETF' ? 'etf' : 'security'
  return {
    id: [exchange, kind, symbol, 'CNY'].join(':'),
    name: name.trim(),
    kind,
    market: 'CN',
    currency: 'CNY',
    symbol,
    category,
    exchange,
    board,
    sector: fund
      ? category === 'REIT'
        ? '房地产'
        : category === 'ETF'
          ? '指数基金'
          : '场内基金'
      : '待分类',
    ref: (venue === 'sh' ? '1.' : '0.') + code,
  }
}

function time(day: unknown, clock: unknown, now: number) {
  const date = String(day).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3')
  const tick = String(clock)
    .padStart(6, '0')
    .replace(/^(\d\d)(\d\d)(\d\d)$/, '$1:$2:$3')
  const stamp = Date.parse(date + 'T' + tick + '+08:00')
  if (
    !Number.isFinite(stamp) ||
    stamp > now + 60000 ||
    stamp < now - 40 * 86400000 ||
    new Date(stamp + 28800000).toISOString().slice(0, 19) !== date + 'T' + tick
  )
    throw new ProviderError('offline')
  return new Date(stamp).toISOString()
}
function valid(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER
}
interface Bulk {
  date?: number
  time?: number
  total?: number
  begin?: number
  end?: number
  list?: unknown[][]
}
const fundClasses = new Map([
  ['14', '本市场股票 ETF'],
  ['15', '跨市场股票 ETF'],
  ['16', '跨境 ETF'],
  ['17', '本市场实物债券 ETF'],
  ['18', '现金债券 ETF'],
  ['19', '黄金 ETF'],
  ['20', '货币 ETF'],
  ['22', '商品期货 ETF'],
])

/** This feed also lists subscription-only products. They have no exchange
 * trade price. Keep the existing identity and never interpret a NAV as a trade. */
function fundInfo(item: WorldItem, row: unknown[], venue: 'sh' | 'sz') {
  if (row.length <= 8) return true // older exchange table without product metadata
  if ((row.length !== 14 && row.length !== 16) || row[11] !== 'EU' || typeof row[12] !== 'string')
    return false
  const subtype = row[12]
  const etf = venue === 'sh' ? subtype === 'EBS' : fundClasses.has(subtype)
  if (etf !== (item.kind === 'etf')) return false
  if (item.kind === 'etf') {
    if (venue === 'sz') item.industry = fundClasses.get(subtype)
  } else if (item.kind === 'security') {
    // REITs have a dedicated list and a different product type, not EU.
    if (item.category === 'REIT') return false
    if (subtype === (venue === 'sh' ? 'LOF' : '23')) item.category = 'LOF'
    else if (venue === 'sz' && subtype === '26') {
      item.category = '仅申赎基金'
      item.note = '仅申赎基金，交易所未提供二级市场成交价。'
    } else return false
  }
  const full = safeLabel(row[13], 80)
  if (full && full !== item.name && !/[<>]/.test(full)) item.alias = full
  const topic = fundNameTheme(item)
  if (topic) item.fundTheme = topic
  return true
}

export function listedDay(value: unknown, batch: unknown) {
  if (
    typeof value !== 'number' ||
    typeof batch !== 'number' ||
    !Number.isSafeInteger(value) ||
    value > batch ||
    value < 19900101
  )
    return
  const date = String(value).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3')
  if (Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date)
    return date
}

/** Currency follows the exchange + security class, never a ticker suffix
 * within the issuer's display name. No equity / ETF ledger identity or ref. */
function bShare(row: unknown[], venue: 'sh' | 'sz', date: unknown, stamp: string) {
  const sh = venue === 'sh',
    code = row[0]
  const name = safeLabel(row[1], 80),
    full = safeLabel(row[13], 80)
  const phase = phaseCode(row[15], venue)
  if (
    row.length !== 16 ||
    typeof code !== 'string' ||
    !(sh ? /^900\d{3}$/ : /^20[01]\d{3}$/).test(code) ||
    row[11] !== 'ES' ||
    row[12] !== (sh ? 'BSH' : '4') ||
    !phase ||
    !listedDay(row[14], date) ||
    !name ||
    !full ||
    /[<>]/.test(name + full) ||
    !/B(?:股)?$/i.test(name.normalize('NFKC').replace(/\s+/g, ''))
  )
    return
  const exchange = exchanges[venue],
    currency = sh ? 'USD' : 'HKD',
    symbol = code + (sh ? '.SH' : '.SZ')
  const id = [exchange, 'security', symbol, currency].join(':')
  const item: WorldItem = {
    id,
    name,
    exchange,
    market: 'CN',
    currency,
    symbol,
    kind: 'security',
    category: 'B 股',
    board: sh ? '沪市 B 股' : '深市 B 股',
    sector: 'B 股',
  }
  if (full !== name) item.alias = full
  if (phase === 'active') item.quote = mainlandPrice(row, id, stamp, sh ? 'shB' : 'szB')
  if (!item.quote) item.note = '本批次无可核实的 B 股成交价。'
  return item
}

// The Shanghai feed uses a separate listing bit and a positive trading bit.
// Shenzhen's second flag is inverted (1 = suspended).
export function phaseCode(value: unknown, venue: 'sh' | 'sz', bond = false) {
  if (typeof value !== 'string') return
  if (venue === 'sh') {
    if (!/^[SCTEPUMN][01]1[01 ] {0,4}$/.test(value) || (bond && !/^[SCTEP]/.test(value))) return
    return /^[PSMN]/.test(value) || value[1] === '0' ? 'inactive' : 'active'
  }
  if (!/^[SCTEBHVUAO][01] {0,6}$/.test(value)) return
  return value[1] === '1' || value[0] === 'S' || value[0] === 'H' ? 'inactive' : 'active'
}

// Describe one complete exchange batch. Never infer a halt from last = 0 or
// carry a phase between sessions. A broken phase cannot suppress a quote.
function completeBatch(data: Bulk) {
  if (
    data.begin !== 0 ||
    !data.list?.length ||
    data.total !== data.list.length ||
    data.end !== data.total ||
    !Number.isSafeInteger(data.date) ||
    !Number.isSafeInteger(data.time)
  )
    return
  const seen = new Set<string>()
  for (const row of data.list) {
    if (
      !Array.isArray(row) ||
      row.length !== 16 ||
      typeof row[0] !== 'string' ||
      !/^\d{6}$/.test(row[0]) ||
      seen.has(row[0])
    )
      return
    seen.add(row[0])
  }
  return true
}

function completeSession(data: Bulk, stamp: string, now: number) {
  const ms = Date.parse(stamp)
  const session = marketSession('CN', ms)
  if (
    ms <= now &&
    now - ms < 5 * MINUTE &&
    (session === 'Open' || session === 'Break') &&
    marketSession('CN', now) === session &&
    completeBatch(data)
  )
    return session
}

const stockTypes = new Map([
  ['60', 'ASH'],
  ['68', 'KSH'],
  ['00', '1'],
  ['30', '3'],
])
function gapNote(
  item: WorldItem,
  row: unknown[],
  venue: 'sh' | 'sz',
  day: unknown,
  asOf?: string,
  closed = false,
) {
  if (
    !asOf ||
    item.quote ||
    row.length !== 16 ||
    !listedDay(row[14], day) ||
    !safeLabel(row[13], 80) ||
    /[<>]/.test(item.name + String(row[13])) ||
    !valid(row[3]) ||
    row[3] <= 0 ||
    row[3] >= 1e9 ||
    (row[2] !== 0 && !(item.kind === 'stock' && row[2] === row[3])) ||
    ![4, 5, 6, 7, 8, 9, 10].every((k) => row[k] === 0)
  )
    return
  // mainlandAsset checks the market + prefix. B shares and fund classes
  // have already passed bShare / fundInfo.
  const sh = venue === 'sh'
  if (item.kind === 'stock') {
    const type = stockTypes.get(item.symbol.slice(0, 2))
    if (!type || row[11] !== 'ES' || row[12] !== type) return
  }
  const phase = row[15]
  const prefix = '北京时间 ' + asOf + '，交易所快照'
  if (closed) {
    if (sh ? phase === 'P010    ' || phase === 'P011    ' : phase === 'E1     ')
      return prefix + '显示停牌标志，当日无成交，昨收不作现价。'
    if (sh ? phase === 'E110    ' || phase === 'E111    ' : phase === 'E0     ')
      return prefix + '收市时成交量和成交额均为零。'
    return
  }
  if (
    sh ? phase === 'P010    ' || phase === 'P011    ' : phase === 'H0     ' || phase === 'T1     '
  )
    return prefix + '显示停牌标志，本批次无成交价。'
  if (phase === (sh ? 'T111    ' : 'T0     '))
    return prefix + '显示连续交易阶段，成交量和成交额均为零。'
}

export function parseMainland(
  data: Bulk,
  venue: 'sh' | 'sz',
  fund: boolean,
  now: number,
  xd?: ShanghaiXd,
) {
  const timestamp = time(data?.date, data?.time, now)
  if (!Array.isArray(data.list) || data.list.length === 0) throw new ProviderError('offline')
  const session = completeSession(data, timestamp, now)
  const items: WorldItem[] = []
  const extra = new Map<string, WorldItem>(),
    seen = new Set<string>()
  let batch: string | undefined
  if (!fund) {
    try {
      batch = mainlandBatchTime(data, now)
    } catch {
      /* Retain the directory even when this session cannot prove a price. */
    }
  }
  // A dated close can describe a completed batch even over a weekend. Never
  // reuse a lunch-break, pre-open or previous-session phase as today's status.
  const closed = !!batch && Number(data.time) >= 150000 && !!completeBatch(data)
  const localStamp = new Date(Date.parse(timestamp) + 8 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ')
  const observed = session === 'Open' ? localStamp : undefined
  for (const row of data.list) {
    if (!Array.isArray(row)) continue
    const [code, name, price, previous, change, percent, volume] = row
    if (typeof code !== 'string') continue
    if (!fund && (/^(?:900|20[01])/.test(code) || row[12] === 'BSH' || row[12] === '4')) {
      if (!batch) continue
      if (seen.has(code)) extra.delete(code)
      else {
        seen.add(code)
        const other = bShare(row, venue, data.date, batch)
        if (other) {
          if (!other.quote)
            other.note = gapNote(other, row, venue, data.date, observed) ?? other.note
          extra.set(code, other)
        }
      }
      continue
    }
    if (typeof name !== 'string') continue
    const item = mainlandAsset(venue, code, name, fund)
    if (!item) continue
    if (fund && !fundInfo(item, row, venue)) continue
    if (item.category === '仅申赎基金') {
      items.push(item)
      continue
    }
    if (item.kind === 'stock' && valid(price) && price > 0 && !batch) {
      item.note = '交易所批次日期或时段未核实，仅保留股票目录。'
    } else if (valid(price) && price > 0 && (item.kind !== 'stock' || volume !== 0)) {
      const comparable = valid(previous) && previous > 0
      const quote: RealRow = {
        id: item.id,
        source: '上交所 · 沪深快照',
        mode: 'delayed',
        timestamp,
        price,
        volume: valid(volume) && Number.isInteger(volume) && volume >= 0 ? volume : undefined,
        change: comparable && valid(percent) && percent >= -100 ? percent : undefined,
        absoluteChange: comparable && valid(change) ? change : undefined,
      }
      item.quote = quote
      if (xd && session && !fund && xd.candidate(code, name)) {
        const listed = listedDay(row[14], data.date)
        if (listed) xd.observe(item, row, listed, session)
      }
    } else {
      const closingStock = closed && item.kind === 'stock'
      item.note =
        gapNote(item, row, venue, data.date, closingStock ? localStamp : observed, closingStock) ??
        (item.kind === 'stock' && volume === 0 && valid(price) && price > 0
          ? '本批次成交量为零，来源价格不作成交价。'
          : '当前批次没有有效价格')
    }
    items.push(item)
  }
  return [...items, ...extra.values()]
}

export async function shenzhenShanghai(
  venue: 'sh' | 'sz',
  fund: boolean,
  o: WorldOptions,
  previous?: MainlandPrevious,
  xd?: ShanghaiXd,
) {
  const items: WorldItem[] = []
  const bCodes = new Set<string>(),
    repeated = new Set<string>()
  const base = mainlandFeed + venue + '1/list/exchange/' + (fund ? 'fund' : 'equity')
  const began = Date.now()
  let start = 0
  for (;;) {
    const query = new URLSearchParams({
      select: extendedFields,
      begin: String(start),
      end: String(start + 5000),
    })
    const data = (await worldJson(o, new URL(base + '?' + query), {
      maxBytes: 4 * 1024 * 1024,
      pace: 500,
      retryPublicFile: true,
    })) as Bulk
    const { total = 0, begin, end = 0, list } = data
    if (
      !Array.isArray(list) ||
      begin !== start ||
      !Number.isSafeInteger(end) ||
      end <= start ||
      list.length !== end - start ||
      !Number.isSafeInteger(total) ||
      total > 50000 ||
      end > total ||
      end - start > 5000
    )
      throw new ProviderError('offline')
    // A refresh while paging can repeat a symbol, even with different fields.
    // Discard all copies of that B share without disturbing unrelated equities.
    if (!fund && (start > 0 || end !== total)) {
      for (const row of list) {
        const code = Array.isArray(row) ? row[0] : undefined
        if (typeof code !== 'string' || !/^(?:900|20[01])/.test(code)) continue
        if (bCodes.has(code)) repeated.add(code)
        bCodes.add(code)
      }
    }
    const now = await receivedTime(data, o, began)
    items.push(...parseMainland(data, venue, fund, now, o.eastmoney ? undefined : xd))
    // Require one complete equity batch. Do not join separate timestamps,
    // partial pages or supplemental feeds to produce pre-open information.
    if (
      previous &&
      !o.eastmoney &&
      !fund &&
      start === 0 &&
      end === total &&
      typeof data.date === 'number' &&
      Number.isSafeInteger(data.date) &&
      Number.isSafeInteger(data.time)
    )
      previous.observe(venue, data.date, time(data.date, data.time, now), list)
    if (end === total) break
    start = end
  }
  const validItems = repeated.size
    ? items.filter((item) => item.category !== 'B 股' || !repeated.has(item.symbol.slice(0, 6)))
    : items
  if (!validItems.length) throw new ProviderError('offline')
  return validItems
}

const reitFields =
  'code,name,last,prev_close,change,chg_rate,volume,amount,open,high,low,cpxxtype,cpxxsubtype,cpxxextendname'
export const extendedFields = reitFields + ',listdate,tradephase'
const oneDay = 86400000
// Exchange batches carry whole-second clocks. A fast response can arrive
// just before the advertised second. Wait at most one tick, never move the
// timestamp or pass a synthetic future "now" to the parsers.
export async function receivedTime(
  data: unknown,
  o: Pick<WorldOptions, 'now' | 'signal'>,
  began: number,
) {
  o.signal?.throwIfAborted()
  if (
    !record(data) ||
    !Number.isSafeInteger(data.date) ||
    !Number.isSafeInteger(data.time) ||
    !Number.isFinite(o.now)
  )
    throw new ProviderError('offline')
  const elapsed = () => o.now + Math.max(0, Date.now() - began)
  const at = elapsed()
  const stamp = Date.parse(time(data.date, data.time, at))
  const gap = stamp - at
  if (gap <= 0) return at
  if (gap > 1000) throw new ProviderError('offline')
  await delay(Math.ceil(gap), undefined, { signal: o.signal })
  o.signal?.throwIfAborted()
  let now = elapsed()
  // The timer and Date.now() can cross a millisecond boundary at different
  // instants. Retry once within the original one-second wait budget.
  const remaining = stamp - now
  if (remaining > 0 && remaining <= 2 && gap < 1000) {
    await delay(Math.min(1000 - gap, Math.ceil(remaining) + 2), undefined, { signal: o.signal })
    o.signal?.throwIfAborted()
    now = elapsed()
  }
  if (stamp > now) throw new ProviderError('offline')
  return now
}
// The exchange stamps each table as a batch, including after regular trading.
// Allow today's auction onwards and the most recently completed session.
export function mainlandBatchTime(data: { date?: unknown; time?: unknown }, now: number) {
  if (!Number.isFinite(now) || !Number.isSafeInteger(data.date) || !Number.isSafeInteger(data.time))
    throw new ProviderError('offline')
  const timestamp = time(data.date, data.time, now)
  const stamp = Date.parse(timestamp)
  const today = Math.floor((now + 8 * 3600000) / oneDay) * oneDay
  if (stamp > now) throw new ProviderError('offline')
  for (let i = 0; i < 16; i++) {
    const day = today - i * oneDay
    const session = marketSession('CN', day + 2 * 3600000)
    if (session === 'Unknown') break
    if (session !== 'Open') continue
    if (stamp >= day + 75 * 60000 && stamp < day + 16 * 3600000) return timestamp
    if (now >= day + 7 * 3600000) break
  }
  throw new ProviderError('offline')
}
export function mainlandPrice(
  row: unknown[],
  id: string,
  timestamp: string,
  instrument: 'reit' | 'shB' | 'szB' | 'shBond' | 'szBond',
): RealRow | undefined {
  const [, , price, previous, change, percent, volume, amount, open, high, low] = row
  // Shanghai bond volume is in units of 1,000 face; quotes are per 100.
  const scale = instrument === 'shBond' ? 10 : 1
  if (
    !valid(price) ||
    price <= 0 ||
    price >= 1e9 ||
    !valid(low) ||
    low <= 0 ||
    !valid(high) ||
    high >= 1e9 ||
    !valid(open) ||
    open < low ||
    open > high ||
    price < low ||
    price > high ||
    !valid(volume) ||
    volume <= 0 ||
    !Number.isSafeInteger(volume) ||
    !valid(amount) ||
    amount <= 0 ||
    amount / volume / scale < low * 0.995 ||
    amount / volume / scale > high * 1.005
  )
    return
  const tick = instrument === 'szB' ? 100 : 1000
  if (Math.abs(price * tick - Math.round(price * tick)) > 1e-6) return
  const quote: RealRow = {
    id,
    timestamp,
    price,
    source: instrument.endsWith('Bond') ? '上交所 · 债券快照' : '上交所 · 沪深快照',
    mode: 'delayed',
  }
  if (instrument === 'reit') {
    // REIT raw volume and amount are in units and RMB. Other classes have
    // separate conventions, so expose no unsupported volume or turnover.
    quote.volume = volume
    quote.turnover = amount
  }
  if (
    valid(previous) &&
    previous > 0 &&
    previous < 1e9 &&
    valid(change) &&
    valid(percent) &&
    percent > -100 &&
    percent <= 1e9 &&
    Math.abs(price - previous - change) <= 0.00051 &&
    Math.abs((price / previous - 1) * 100 - percent) <= 0.015
  ) {
    quote.change = percent
    quote.absoluteChange = change
  }
  return quote
}

/** A dedicated exchange list for closed-end real estate funds. The ordinary
 * fund list does not cover them. Require venue-specific type tags in addition
 * to the numeric code and never turn them into equities or tradable ETFs. */
export function parseMainlandReits(data: unknown, venue: 'sh' | 'sz', now: number) {
  if (
    !record(data) ||
    !Array.isArray(data.list) ||
    data.begin !== 0 ||
    data.total !== data.end ||
    data.end !== data.list.length ||
    !data.list.length ||
    data.list.length > 5000
  )
    throw new ProviderError('offline')
  const timestamp = mainlandBatchTime(data, now)
  const entries = new Map<string, WorldItem>()
  const seen = new Set<string>()
  for (const row of data.list) {
    if (!Array.isArray(row)) continue
    const code = row[0]
    if (typeof code !== 'string' || !(venue === 'sh' ? /^508\d{3}$/ : /^18\d{4}$/).test(code))
      continue
    if (seen.has(code)) {
      entries.delete(code)
      continue
    }
    seen.add(code)
    const alias = safeLabel(row[1], 30),
      name = safeLabel(row[13], 80)
    if (
      row.length !== 14 ||
      row[11] !== 'CB' ||
      row[12] !== (venue === 'sh' ? 'RET' : '38') ||
      !alias ||
      !name ||
      /[<>]/.test(alias + name) ||
      !/\p{Script=Han}/u.test(name) ||
      !name.endsWith('REIT')
    )
      continue
    const item = mainlandAsset(venue, code, name, true)
    if (!item || item.kind !== 'security' || item.category !== 'REIT') continue
    if (alias !== name) item.alias = alias
    const theme = reitTheme(name)
    if (theme) item.industry = theme
    const quote = mainlandPrice(row, item.id, timestamp, 'reit')
    if (quote) item.quote = quote
    else item.note = '本批次无可核实的成交价和成交量，仅显示公募 REIT 目录。'
    entries.set(code, item)
  }
  if (!entries.size) throw new ProviderError('offline')
  return { entries, rejected: data.list.length - entries.size }
}

export async function mainlandReits(venue: 'sh' | 'sz', o: WorldOptions) {
  const query = new URLSearchParams({ select: reitFields, begin: '0', end: '5000' })
  const url = new URL(mainlandFeed + venue + '1/list/exchange/reits?' + query)
  const began = Date.now()
  const data = await worldJson(o, url, { maxBytes: 512 * 1024, pace: 500, retryPublicFile: true })
  o.signal?.throwIfAborted()
  return parseMainlandReits(data, venue, await receivedTime(data, o, began))
}
/** A fallback code list, not proof that a security still trades. */
export async function cnInfo(o: WorldOptions, include: Venue[] = ['bj']) {
  const data = await worldJson(o, new URL(directory), { maxBytes: 5 * 1024 * 1024, pace: 1000 })
  if (!record(data) || !Array.isArray(data.stockList) || data.stockList.length > 30000)
    throw new ProviderError('offline')
  const { stockList } = data
  const items = new Map<string, WorldItem>(),
    seen = new Set<string>()
  for (const row of stockList) {
    if (
      !row ||
      (row.category !== 'A股' && row.category !== 'CDR') ||
      typeof row.code !== 'string' ||
      typeof row.zwjc !== 'string' ||
      /退$|^退市/.test(row.zwjc.trim())
    )
      continue
    const venue = include.find((k) => units[k].test(row.code))
    if (!venue) continue
    const item = mainlandAsset(venue, row.code, row.zwjc)
    if (!item) continue
    if (seen.has(row.code)) {
      items.delete(row.code)
      continue
    }
    seen.add(row.code)
    items.set(row.code, { ...item, note: '巨潮公司目录 · 交易状态待核实' })
  }
  if (!items.size) throw new ProviderError('offline')
  return [...items.values()]
}
