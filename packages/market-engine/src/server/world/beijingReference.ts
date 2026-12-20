import {
  supportsReferenceBars,
  type RealRow,
  type WorldBar,
  type WorldHistory,
  type WorldItem,
} from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { dojoQuotes } from './dojo'
import { requiredXdDates, recheckShanghaiXd } from './mainlandXd'
import { mainlandAsset, type Venue } from './mainland'
import { sameCompany } from './asiaIndustry'
import { chinaCloseDay } from './asiaTushare'
import { csvRows } from './usFinanceTaxonomy'
import { parseDay, safeLabel, worldText } from './usTransport'
import type { WorldOptions } from './types'

// Only the two unauthenticated market-wide CSV resources documented at
// https://money-tree.eyunzhu.com/ are used. No symbols or credentials are sent.
const root = 'https://money-tree.eyunzhu.com'
const objectOrigin = 'https://money-tree-data.eyunzhu.com'
const profilePath = '/stocks/stocks_list.csv'
const profileHeader =
  'symbol,code,exchange,name,area,industry,fullname,enname,cnspell,market,exchange_code,curr_type,list_status,list_date,delist_date,is_hs,act_name,act_ent_type,source,observed_date'
const priceHeader = 'symbol,trade_date,open,high,low,close,pre_close,change,pct_chg,vol,amount'
const bad = () => new ProviderError('offline')
const stamp = (key: string) => key.slice(0, 4) + '-' + key.slice(4, 6) + '-' + key.slice(6)

type Listing = {
  symbol: string
  name: string
  observed: string
  company?: string
  listed: string
  firstDay: boolean
  industry?: string
}
type Price = Pick<RealRow, 'price' | 'change' | 'absoluteChange' | 'volume' | 'turnover'>
type Daily = { quote: Price; bar?: WorldBar }
type Current = {
  profiles: Map<string, Listing>
  prices: Map<string, Daily>
  retired: Map<string, string>
}
// A late master may prove one older session. Keep it out of both current-day
// lookups, including the independent Shanghai XD history path.
type Archive = {
  archiveDay: string
  profiles: Map<string, Listing>
  prices?: Promise<Map<string, Daily>>
}
type Snapshot = Current | Archive
type Entry = { day: string; at: number; ttl: number; result: Promise<Snapshot> }
const cache = new WeakMap<typeof fetch, Entry>()

// Follow only the provider's HTTPS signed CSV URL for the requested path.
// A query string is never forwarded to another provider or returned to the UI.
function download(o: WorldOptions, path: string, maxBytes: number) {
  return worldText(o, new URL(path, root), {
    pace: 1200,
    maxBytes,
    pauseOnForbidden: true,
    retryFloorMs: 15 * 60000,
    redirectTo(location) {
      const u = new URL(location)
      if (
        u.origin !== objectOrigin ||
        u.username ||
        u.password ||
        u.hash ||
        u.pathname !== path ||
        u.searchParams.size !== 2 ||
        !/^[0-9a-f]{32}$/i.test(u.searchParams.get('sign') ?? '') ||
        !/^\d{10}$/.test(u.searchParams.get('t') ?? '')
      )
        throw bad()
      return u
    },
  })
}

function readRows<T>(
  text: string,
  header: string,
  read: (row: string[]) => T | undefined,
  inspect?: (row: string[], complete: boolean) => void,
) {
  const rows = csvRows(text)
  const cols = header.split(',')
  const keys = rows.next().value as string[] | undefined
  if (!keys || keys.length !== cols.length || !cols.every((c, i) => keys[i] === c)) throw bad()
  const data = new Map<string, T>()
  const seen = new Set<string>()
  let count = 0
  for (const row of rows) {
    if (++count > 12000) throw bad()
    inspect?.(row, row.length === cols.length)
    // Do not map pre-migration 43/83/87 codes by suffix or by similar names.
    if (!/^(?:92\d{4}\.BJ|(?:60|68)\d{4}\.SH|(?:00|30)\d{4}\.SZ)$/.test(row[0])) continue
    const code = row[0].slice(0, 6)
    if (seen.has(code)) {
      data.delete(code)
      continue
    }
    seen.add(code)
    if (row.length !== cols.length) continue
    const record = read(row)
    if (record) data.set(code, record)
  }
  if (!data.size) throw bad()
  return data
}

function listing(row: string[], day: string) {
  const [
    symbol,
    code,
    exchange,
    rawName,
    ,
    rawIndustry,
    company,
    ,
    ,
    board,
    venue,
    currency,
    status,
    listed,
    delisted,
    ,
    ,
    ,
    source,
    observed,
  ] = row
  const name = safeLabel(rawName, 80)
  const sh =
    exchange === 'SH' &&
    venue === 'SSE' &&
    board === (code.startsWith('68') ? '科创板' : '主板') &&
    symbol === code + '.SH'
  const sz =
    exchange === 'SZ' &&
    venue === 'SZSE' &&
    board === (code.startsWith('30') ? '创业板' : '主板') &&
    symbol === code + '.SZ'
  const bj = exchange === 'BJ' && venue === 'BSE' && board === '北交所' && symbol === code + '.BJ'
  if (
    (!sh && !bj && !sz) ||
    currency !== 'CNY' ||
    !name ||
    /退$|^退市/.test(name) ||
    status !== 'L' ||
    delisted ||
    source !== 'money_tree' ||
    observed !== day ||
    !/^\d{8}$/.test(listed) ||
    !parseDay(stamp(listed), Date.parse(stamp(day)))
  )
    return
  const industry = safeLabel(rawIndustry, 50)
  return {
    symbol,
    name,
    observed,
    listed,
    firstDay: listed === day,
    company: safeLabel(company, 120),
    industry:
      industry &&
      /^[\p{Script=Han}a-zA-Z0-9()（）· -]+$/u.test(industry) &&
      !/^[- ]+$|^北交所$|^其他$|^未知$|^未分类$/.test(industry)
        ? industry
        : undefined,
  }
}

// A short trading name alone is ambiguous. These exact identities are
// cross-checked against listing notices and exchange rows in WORLD_ASIA.md.
const reviewedNames = new Map<
  string,
  [full: string, short: string, company: string, listed: string]
>([
  ['920097.BJ', ['泓毅股份', 'N泓毅', '安徽泓毅汽车技术股份有限公司', '20261218']],
  ['689009.SH', ['九号公司', '九号公司-WD', '九号有限公司', '20201029']],
  ['603508.SH', ['思维列控', 'XD思维列', '河南思维自动化设备股份有限公司', '20151224']],
  ['001248.SZ', ['华润新能源', '华润新能', '华润新能源控股有限公司', '20260702']],
  ['300295.SZ', ['*ST三六五', '*ST三六', '江苏三六五网络股份有限公司', '20120315']],
  ['301660.SZ', ['粤芯半导体', '粤芯半导-U', '粤芯半导体技术股份有限公司', '20261013']],
])

function sameListing(row: Listing, name: string) {
  if (sameCompany(row.name, name)) return true
  const reviewed = reviewedNames.get(row.symbol)
  if (reviewed && row.name === reviewed[1])
    return (
      name === reviewed[0] &&
      row.company === reviewed[2] &&
      row.listed === reviewed[3] &&
      (!row.name.startsWith('N') || row.firstDay)
    )
  // Exchange status markers can shorten a trading name. Accept a short
  // fragment only when the complete catalog name appears in the legal name.
  const marked = /^(XD|XR|DR|N)([\p{Script=Han}]{2,})$/u.exec(row.name)
  if (
    !marked ||
    (marked[1] === 'N' && !row.firstDay) ||
    !/^[\p{Script=Han}]{4,}$/u.test(name) ||
    !name.startsWith(marked[2])
  )
    return false
  return Boolean(
    row.company &&
    /^[\p{Script=Han}（）()]+股份有限公司$/u.test(row.company) &&
    row.company.includes(name),
  )
}

function decimal(raw: string) {
  if (!/^-?\d{1,10}(?:\.\d{1,8})?$/.test(raw)) return NaN
  return Number(raw)
}

// vol is in lots, including fractional lots. Shift its decimal point as text
// so that a valid integer share count cannot be lost to floating-point error.
function shares(raw: string) {
  if (!/^\d{1,10}(?:\.\d{1,2}0*)?$/.test(raw)) return
  const [whole, fraction = ''] = raw.split('.')
  const n = Number(whole + fraction.padEnd(2, '0').slice(0, 2))
  return Number.isSafeInteger(n) && n > 0 ? n : undefined
}

function daily(row: string[], day: string) {
  if (row[1] !== day) return
  const [open, high, low, price, previous, change, percent] = row.slice(2, 9).map(decimal)
  const volume = shares(row[9])
  if (
    !volume ||
    !(low > 0 && low <= open && open <= high && low <= price && price <= high && high < 1e9)
  )
    return
  const result: Price = { price }
  if (row[10]) {
    // The published amount is in thousands of CNY, excluding after-hours trades.
    const amount = decimal(row[10]) * 1000
    const average = amount / volume
    if (!(amount > 0 && average >= low - 0.005 && average <= high + 0.005)) return
    result.volume = volume
    result.turnover = amount
  }
  // pre_close is the ex-rights reference, not necessarily yesterday's raw close.
  if (
    previous > 0 &&
    percent > -100 &&
    Math.abs(price - previous - change) < 1e-6 &&
    Math.abs((change / previous) * 100 - percent) <= 0.000051
  ) {
    result.change = percent
    result.absoluteChange = change
  }
  const bar = result.volume
    ? { time: Date.parse(stamp(day)) / 1000, open, high, low, close: price, volume }
    : undefined
  return { quote: result, bar }
}

async function load(o: WorldOptions, day: string): Promise<Snapshot> {
  const names = await download(o, profilePath, 3 * 1024 * 1024)
  const prior = chinaCloseDay(Date.parse(stamp(day)))
  const retired = new Map<string, string>(),
    seen = new Set<string>()
  let priorOnly = true
  const profiles = readRows(
    names,
    profileHeader,
    (r) => listing(r, prior && r[0].endsWith('.BJ') && r[19] === prior ? prior : day),
    (r, complete) => {
      // The master also contains historical delistings. Only an unambiguous
      // batch of active listings may identify a late release.
      const delisted =
        r[12] === 'D' &&
        prior &&
        /^\d{8}$/.test(r[14]) &&
        parseDay(stamp(r[14]), Date.parse(stamp(prior)))
      if (!complete || r[18] !== 'money_tree' || (!delisted && (r[12] !== 'L' || r[19] !== prior)))
        priorOnly = false
      // CNInfo also lists former issuers. A missing price or absent master
      // alone never establishes a delisting. Reject any duplicate master.
      const symbol = r[0]
      if (!/^(?:(?:60|68)\d{4}\.SH|(?:00|30)\d{4}\.SZ)$/.test(symbol)) return
      if (seen.has(symbol)) {
        retired.delete(symbol)
        return
      }
      seen.add(symbol)
      if (
        complete &&
        delisted &&
        r[18] === 'money_tree' &&
        r[11] === 'CNY' &&
        r[1] + '.' + r[2] === symbol &&
        r[10] === (r[2] === 'SH' ? 'SSE' : 'SZSE') &&
        /^\d{8}$/.test(r[13]) &&
        parseDay(stamp(r[13]), Date.parse(stamp(r[14]))) &&
        /^\d{8}$/.test(r[19]) &&
        r[19] >= r[14] &&
        parseDay(stamp(r[19]), Date.parse(stamp(day))) &&
        safeLabel(r[3], 80) === r[3]
      )
        retired.set(symbol, r[3].replace(/\(退\)$/, ''))
    },
  )
  if (prior && priorOnly) return { archiveDay: prior, profiles }
  for (const [code, profile] of profiles) if (profile.observed !== day) profiles.delete(code)
  if (!profiles.size) throw bad()
  o.signal?.throwIfAborted()
  const closes = await download(o, '/daily_kline/date/' + day + '.csv', 1024 * 1024)
  const prices = readRows(closes, priceHeader, (r) => daily(r, day))
  return { profiles, prices, retired }
}

function snapshot(o: WorldOptions, day: string) {
  const hit = cache.get(o.request)
  if (hit && hit.day === day && o.now >= hit.at && o.now - hit.at < hit.ttl) return hit.result
  // Coalesce concurrent reads and cache only normalized provider errors.
  const result = load(o, day)
    .then((batch) => {
      if ('archiveDay' in batch) entry.ttl = 15 * 60000
      return batch
    })
    .catch((e: unknown) => {
      entry.ttl = 15 * 60000
      if (o.signal?.aborted && cache.get(o.request) === entry) cache.delete(o.request)
      o.signal?.throwIfAborted()
      if (e instanceof ProviderError) throw e
      throw bad()
    })
  const entry: Entry = { day, at: o.now, ttl: 6 * 3600000, result }
  cache.set(o.request, entry)
  return result
}

async function archivePrices(o: WorldOptions, batch: Archive) {
  const day = batch.archiveDay
  o.signal?.throwIfAborted()
  // Lazy and coalesced. Asking for a current chart never fetches this file.
  batch.prices ??= download(o, '/daily_kline/date/' + day + '.csv', 1024 * 1024)
    .then((text) =>
      readRows(
        text,
        priceHeader,
        (r) => daily(r, day),
        (r, complete) => {
          if (!complete || r[1] !== day) throw bad()
        },
      ),
    )
    .catch((e: unknown) => {
      if (o.signal?.aborted) delete batch.prices
      o.signal?.throwIfAborted()
      throw e instanceof ProviderError ? e : bad()
    })
  return batch.prices
}

/** Reuse the mainland files already requested for Beijing when the exchange
 * equity endpoint is unavailable. A row reported by the exchange, including
 * an unpriced suspension, is never a fallback candidate. */
export async function recoverMainland(
  items: Map<string, WorldItem>,
  o: WorldOptions,
  failed: ReadonlySet<Venue>,
  cni?: { date: string; tags: ReadonlyMap<string, { name: string }> },
) {
  const day = chinaCloseDay(o.now)
  if (!day || o.tushareWorld || o.eastmoney || !failed.size) throw new ProviderError('unsupported')
  o.signal?.throwIfAborted()
  const batch = await snapshot(o, day)
  o.signal?.throwIfAborted()
  if ('archiveDay' in batch) throw bad()
  const date = stamp(day)
  const age = cni && Date.parse(date) - Date.parse(cni.date + '-01')
  let added = 0,
    removed = 0,
    count = 0
  for (const [symbol, name] of batch.retired) {
    const code = symbol.slice(0, 6),
      venue = symbol.endsWith('.SH') ? 'sh' : 'sz'
    const item = items.get(code)
    if (
      !failed.has(venue) ||
      batch.prices.has(code) ||
      !item ||
      item.quote ||
      item.note !== '巨潮公司目录 · 交易状态待核实' ||
      item.symbol !== symbol ||
      item.id !== mainlandAsset(venue, code, name)?.id ||
      item.name !== name
    )
      continue
    items.delete(code)
    removed++
  }
  for (const [code, profile] of batch.profiles) {
    const venue = profile.symbol.endsWith('.BJ')
      ? 'bj'
      : profile.symbol.endsWith('.SH')
        ? 'sh'
        : 'sz'
    if (!failed.has(venue) || profile.observed !== day) continue
    const known = items.get(code)
    // A second directory always has to confirm the name. Do not create an
    // asset from a lone daily bar, a historical filing or a stale index.
    const name = known
      ? known.name
      : age !== undefined && age >= 0 && age <= 366 * 86400000
        ? cni?.tags.get(code)?.name
        : undefined
    if (!name || !sameListing(profile, name)) continue
    const expected = mainlandAsset(venue, code, name)
    if (!expected || expected.symbol !== profile.symbol) continue
    if (
      known &&
      (known.id !== expected.id ||
        known.symbol !== expected.symbol ||
        known.exchange !== expected.exchange ||
        known.ref !== expected.ref ||
        known.market !== 'CN' ||
        known.currency !== 'CNY' ||
        known.kind !== 'stock' ||
        known.category !== '股票' ||
        known.isin ||
        known.quote ||
        known.note !== '巨潮公司目录 · 交易状态待核实')
    )
      continue
    const item = known ?? expected
    if (!known) {
      items.set(code, { ...expected, note: '国证分类与 MoneyTree 当日在市目录 · 无可核验的收盘价' })
      added++
    }
    // The Beijing pipeline independently binds share counts and issuers.
    if (venue === 'bj') continue
    const price = batch.prices.get(code)?.quote
    if (!price?.volume || !price.turnover) {
      if (known)
        items.set(code, { ...known, note: '巨潮公司目录 · MoneyTree 同日在市，未核实成交。' })
      continue
    }
    items.set(code, {
      ...item,
      note:
        (known ? '巨潮' : '国证') +
        '与 MoneyTree 核对在市身份，沪深快照不可用，仅列交易日未复权收盘。',
      quote: {
        ...price,
        id: item.id,
        mode: 'delayed',
        source: 'MoneyTree · 交易日参考价',
        timestamp: date + 'T00:00:00.000Z',
      },
    })
    count++
  }
  return { date, count, added, removed }
}

export async function attachBeijingReferences(
  items: Map<string, WorldItem>,
  o: WorldOptions,
  sector: (industry: string) => string,
  datedListings?: Map<string, string>,
) {
  o.signal?.throwIfAborted()
  if (o.tushareWorld || o.eastmoney) throw new ProviderError('unsupported')
  // A caller may refresh an existing book. Never leave an older observation
  // attached if the calendar, the listing or the new file can no longer prove it.
  for (const [code, item] of items) {
    if (item.exchange !== 'BSE' || !item.bjArchive) continue
    const clean = { ...item }
    delete clean.bjArchive
    items.set(code, clean)
  }
  const day = chinaCloseDay(o.now)
  if (!day) throw new ProviderError('unsupported')
  const date = stamp(day)
  const pending = [...items].filter(
    ([code, i]) =>
      i.exchange === 'BSE' &&
      i.market === 'CN' &&
      i.kind === 'stock' &&
      !i.quote &&
      i.currency === 'CNY' &&
      /^92\d{4}$/.test(code) &&
      i.symbol === code + '.BJ' &&
      i.id === 'BSE:stock:' + code + '.BJ:CNY',
  )
  let classified = 0,
    count = 0
  if (!pending.length) return { count, date, classified, unmatched: 0 }
  const batch = await snapshot(o, day)
  const archiveDate = 'archiveDay' in batch ? stamp(batch.archiveDay) : undefined
  const prices = 'archiveDay' in batch ? await archivePrices(o, batch) : batch.prices
  let archived = 0
  o.signal?.throwIfAborted()
  for (const [code, item] of pending) {
    const profile = batch.profiles.get(code)
    if (!profile || !sameListing(profile, item.name) || items.get(code) !== item || item.quote)
      continue
    const price = prices.get(code)?.quote
    const patched = { ...item }
    if (archiveDate) {
      if (
        !price?.volume ||
        !price.turnover ||
        item.ref !== '0.' + code ||
        item.board !== '北交所' ||
        item.category !== '股票'
      )
        continue
      patched.bjArchive = {
        date: archiveDate,
        close: price.price,
        volume: price.volume,
        turnover: price.turnover,
      }
      archived++
    } else if (price) {
      patched.quote = {
        ...price,
        id: item.id,
        mode: 'delayed',
        source: 'MoneyTree · 交易日参考价',
        timestamp: date + 'T00:00:00.000Z',
      }
      delete patched.note
      datedListings?.set(code, profile.listed)
      count++
    } else patched.note = 'MoneyTree 当日在市目录 · 无可核验的收盘价'
    if (!item.industry && profile.industry) {
      patched.industry = profile.industry
      if (!item.sector || /^(待分类|未分类)$/.test(item.sector))
        patched.sector = sector(profile.industry)
      classified++
    }
    items.set(code, patched)
  }
  return {
    count,
    date,
    classified,
    unmatched: pending.length - count,
    ...(archiveDate && { archiveDate, archived }),
  }
}

const archives = new WeakMap<Current, { until: number; rows: Promise<Map<string, Daily>[]> }>()

// Request the same three whole-market files for every company. Stop on a
// provider error. Never skip a missing day by joining non-adjacent bars.
async function pastSessions(o: WorldOptions, end: string) {
  let date = end
  const result: Map<string, Daily>[] = []
  for (let n = 0; n < 3; n++) {
    o.signal?.throwIfAborted()
    const previous = chinaCloseDay(Date.parse(stamp(date)))
    if (!previous || previous >= date) break
    try {
      const body = await download(o, '/daily_kline/date/' + previous + '.csv', 1024 * 1024)
      result.push(readRows(body, priceHeader, (r) => daily(r, previous)))
    } catch (e) {
      o.signal?.throwIfAborted()
      // Keep already validated recent sessions. Never retry a blocked file to extend a chart.
      if (!result.length) throw e
      break
    }
    date = previous
  }
  return result
}
function recent(s: Current, o: WorldOptions, end: string) {
  const existing = archives.get(s)
  if (existing && existing.until > o.now) return existing.rows
  const rows = pastSessions(o, end).catch((e: unknown) => {
    if (archives.get(s) === entry) {
      if (o.signal?.aborted) archives.delete(s)
      else entry.until = o.now + 15 * 60000
    }
    o.signal?.throwIfAborted()
    throw e instanceof ProviderError ? e : bad()
  })
  const entry = { until: Infinity, rows }
  archives.set(s, entry)
  return rows
}

export async function beijingHistory(item: WorldItem, o: WorldOptions): Promise<WorldHistory> {
  const q = item.quote,
    end = chinaCloseDay(o.now),
    code = item.symbol.slice(0, 6)
  const unavailable = () => new ProviderError('unsupported')
  o.signal?.throwIfAborted()
  if (
    !end ||
    o.eastmoney ||
    o.tushareWorld ||
    !supportsReferenceBars(item) ||
    q?.source !== 'MoneyTree · 交易日参考价' ||
    !q ||
    q.id !== item.id ||
    q.mode !== 'delayed' ||
    q.timestamp !== stamp(end) + 'T00:00:00.000Z' ||
    !Number.isSafeInteger(q.volume) ||
    !q.turnover
  )
    throw unavailable()
  const current = await snapshot(o, end)
  o.signal?.throwIfAborted()
  if ('archiveDay' in current) throw unavailable()
  const listing = current.profiles.get(code),
    latest = current.prices.get(code)
  if (
    !listing ||
    listing.symbol !== item.symbol ||
    !sameListing(listing, item.name) ||
    !latest?.bar ||
    latest.quote.price !== q.price ||
    latest.quote.turnover !== q.turnover ||
    latest.bar.volume !== q.volume
  )
    throw unavailable()
  return rawSequence(
    current,
    o,
    end,
    code,
    listing,
    latest.bar,
    item.exchange === 'BSE' ? 'MoneyTree · 北交所未复权日线' : 'MoneyTree · 沪深未复权日线',
  )
}

async function rawSequence(
  current: Current,
  o: WorldOptions,
  end: string,
  code: string,
  listing: Listing,
  last: WorldBar,
  source: string,
): Promise<WorldHistory> {
  const bars = [last]
  if (!listing.firstDay) {
    const first = Date.parse(stamp(listing.listed)) / 1000
    const history = await recent(current, o, end)
    o.signal?.throwIfAborted()
    for (const day of history) {
      const bar = day.get(code)?.bar
      if (!bar || bar.time < first) break
      bars.push(bar)
    }
  }
  bars.reverse()
  return {
    daily: true,
    bars,
    points: bars.map(({ time, close }) => ({ time, value: close })),
    source,
  }
}

// A previous XD session can leave only one point in the independently
// adjusted series. Require the original exchange/master proof, then return
// a separate raw chart without splicing prices on either side of the event.
export async function priorXdHistory(item: WorldItem, o: WorldOptions): Promise<WorldHistory> {
  o.signal?.throwIfAborted()
  const unavailable = () => new ProviderError('unsupported')
  const end = chinaCloseDay(o.now)
  const code = item.symbol.slice(0, 6)
  if (
    !end ||
    o.eastmoney ||
    o.tushareWorld ||
    item.exchange !== 'SSE' ||
    !item.alias?.startsWith('XD') ||
    !supportsReferenceBars(item) ||
    requiredXdDates(item, '')?.exDate !== stamp(end)
  )
    throw unavailable()
  const master = await dojoQuotes.peek(o)
  const row = master?.get(code + '.SS')
  if (!row || row.date !== stamp(end) || !row.listed || !recheckShanghaiXd(item, row, o.now))
    throw unavailable()
  const current = await snapshot(o, end)
  o.signal?.throwIfAborted()
  if ('archiveDay' in current) throw unavailable()
  const entry = current.profiles.get(code),
    last = current.prices.get(code)?.bar
  if (
    !entry ||
    !last ||
    !entry.company?.endsWith('股份有限公司') ||
    entry.name !== item.alias ||
    entry.name !== row.name ||
    stamp(entry.listed) !== row.listed ||
    entry.firstDay ||
    Math.abs(last.close - row.price) > 1e-7
  )
    throw unavailable()
  return rawSequence(current, o, end, code, entry, last, 'MoneyTree · 沪市未复权日线')
}
