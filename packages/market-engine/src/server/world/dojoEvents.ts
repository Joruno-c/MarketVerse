import {
  calendarListing,
  type DividendCalendar,
  type DividendReminder,
  type WorldItem,
} from '@marketverse/shared'
import { parquetMetadataAsync, parquetRead } from 'hyparquet'
import { ProviderError } from '../../provider'
import { marketSession } from '../../session'
import { sameCompany } from './asiaIndustry'
import { hasMainlandNameProof, recheckShanghaiXd, requiredXdDates } from './mainlandXd'
import { verifiedArchivedHkIndication } from './hkArchive'
import { hkCloseProof, hkCloseSource } from './hkReconciled'
import { hkSourceConflict, recheckHkStock } from './hkIdentity'
import { dojoDates, dojoEventFile, dojoLoader, dojoQuotes, type DojoRow } from './dojo'
import { compareNames, referenceVenue } from './referenceListings'
import type { WorldOptions } from './types'
import { sameListedName, validIsin } from './usFinance'

type Region = 'CN' | 'HK' | 'US'
const DAY = 86400000
const HOUR = 3600000
const MB = 1024 * 1024
const unsupported = () => new ProviderError('unsupported')
const malformed = () => new ProviderError('offline')
const stamp = (time: number) => new Date(time).toISOString().slice(0, 10)
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const asiaDay = (time: number) => stamp(time + 8 * HOUR)
const usTicker = /^[A-Z]{1,6}(?:\.[A-Z])?$/
function firstDay(today: string) {
  const date = new Date(today)
  date.setUTCFullYear(date.getUTCFullYear() - 2)
  return stamp(date.getTime())
}
function validDate(value: string) {
  return (
    /^20\d\d-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    stamp(Date.parse(value)) === value
  )
}

// A bare symbol is never enough to start the opt-in bulk lookup. Use the
// already matched directory row, then independently check the live master.
// No user-supplied instrument is interpolated in any outgoing request.
async function verifiedListing(i: WorldItem, o: WorldOptions) {
  const shares = i.referenceShares
  const hk = i.market === 'HK'
  const us = i.market === 'US'
  const currency = us ? 'USD' : hk ? 'HKD' : 'CNY'
  if (
    o.eastmoney ||
    (hk && hkSourceConflict(i, o)) ||
    o.parquetSample ||
    o.marketHistory ||
    !Number.isFinite(o.now) ||
    Math.abs(o.now) > 8e15 ||
    !shares ||
    !calendarListing(i, 'public') ||
    !dojoDates(us ? 'US' : hk ? 'HK' : 'CN', o.now).includes(shares.date)
  )
    throw unsupported()
  const sh = i.exchange === 'SSE'
  // Class suffixes are dotted on the US exchange and event table, but
  // hyphenated on the master. Never fall back to the unsuffixed ticker.
  const symbol = us ? i.symbol.replace(/\.([A-Z])$/, '-$1') : i.symbol.replace(/\.SH$/, '.SS')
  if (us) {
    if (!usTicker.test(i.symbol) || i.ref !== i.symbol) throw unsupported()
  } else if (hk) {
    if (i.ref !== symbol.slice(0, -3).padStart(5, '0')) throw unsupported()
  } else if (
    !(sh ? /^6\d{5}\.SS$/ : /^[03]\d{5}\.SZ$/).test(symbol) ||
    i.ref !== (sh ? '1.' : '0.') + symbol.slice(0, 6)
  )
    throw unsupported()
  const master = await dojoQuotes.peek(o)
  const indication = i.hkIndication
  const separate = indication && master?.hkIndications?.get(symbol)
  // Unpriced HK rows have a separate identity record only. Never substitute
  // a regular quote or promote the indicated amount to a market trade.
  if (
    indication &&
    (!hk ||
      !!i.quote ||
      !separate ||
      master?.has(symbol) ||
      indication.source !== 'AlphaDojo' ||
      (indication.basis !== 'noVolume' && indication.basis !== 'outsideRange') ||
      indication.archive !== separate.archive ||
      (indication.archive === true
        ? indication.date !== dojoDates('HK', o.now)[1] ||
          !verifiedArchivedHkIndication(i, separate, o.now)
        : indication.date !== dojoDates('HK', o.now)[0]) ||
      indication.basis !== separate.basis ||
      indication.date !== separate.date ||
      !(indication.price > 0 && indication.price < 1e9) ||
      indication.price !== separate.price)
  )
    throw unsupported()
  const row = indication
    ? separate
    : hk && i.quote?.source === hkCloseSource
      ? hkCloseProof(i, master, o.now)?.row
      : master?.get(symbol)
  if (
    !row ||
    row.symbol !== symbol ||
    row.date !== shares.date ||
    row.kind !== 'stock' ||
    row.currency !== currency ||
    (i.quote && i.quote.id !== i.id) ||
    (i.quote?.source === 'AlphaDojo · 交易日参考价' &&
      (i.quote.price !== row.price || i.quote.timestamp !== row.date + 'T00:00:00.000Z')) ||
    row.totalShares !== shares.count ||
    !row.marketCap ||
    !(Math.abs((shares.count * row.price) / row.marketCap - 1) < 0.002) ||
    !row.listed ||
    !/^(?:19|20)\d\d-\d\d-\d\d$/.test(row.listed) ||
    !Number.isFinite(Date.parse(row.listed)) ||
    stamp(Date.parse(row.listed)) !== row.listed ||
    row.listed > row.date ||
    (i.isin && row.isin && i.isin !== row.isin)
  )
    throw unsupported()
  if (us) {
    const shareClass = /\.([A-Z])$/.exec(i.symbol)?.[1]
    if (
      (symbol !== i.symbol && master?.has(i.symbol)) ||
      referenceVenue(row) !== i.exchange ||
      !row.company ||
      !compareNames(i, row.company) ||
      (shareClass &&
        [i.name, row.company].some((name) => {
          const declared = /\bclass\s+([A-Z])\b/i.exec(name)?.[1]
          return declared && declared.toUpperCase() !== shareClass
        })) ||
      /\b(?:ADR|ADS|ETF|REIT)s?\b|American Deposit[ao]ry|存托凭证|优先股|认股权证/i.test(
        row.company + ' ' + row.name,
      )
    )
      throw unsupported()
  } else if (hk) {
    const extra = recheckHkStock(i, row, dojoDates('HK', o.now)[0])
    if (row.exchange !== 'hk' || row.venue !== 'HKSE' || !(extra ?? hkIdentity(i, row)))
      throw unsupported()
  } else if (
    row.exchange !== (sh ? 'SH' : 'SZ') ||
    row.venue !== (sh ? 'Shanghai' : 'Shenzhen') ||
    !(hasMainlandNameProof(i) ? recheckShanghaiXd(i, row, o.now) : sameCompany(i.name, row.name))
  )
    throw unsupported()
  return { symbol: us ? i.symbol : symbol, listed: row.listed, date: row.date }
}
function hkIdentity(i: WorldItem, row: DojoRow) {
  const norm = (s: string) => s.replace(/\s*-H$/i, '').replace(/\bH Shares?$/i, '')
  return (
    (!!i.isin && i.isin === row.isin && validIsin(i.isin)) ||
    (!!i.alias && sameCompany(i.alias, row.name)) ||
    (!!row.company && sameListedName(norm(i.name), norm(row.company), false))
  )
}

// The live session calendar begins in 2026. Historical ex-dates before then
// also exclude NYSE holidays and the Jan 9 2025 closure (see CORPORATE.md).
const usClosures: Record<string, string[]> = {
  '2024': '0101 0115 0219 0329 0527 0619 0704 0902 1128 1225'.split(' '),
  '2025': '0101 0109 0120 0217 0418 0526 0619 0704 0901 1127 1225'.split(' '),
}
function tradingDate(value: string, market: Region) {
  if (!validDate(value)) return false
  const when = Date.parse(value),
    weekday = new Date(when).getUTCDay()
  // Older years are outside the app's holiday table. Always reject weekends
  // and any known closure; never infer missing dates from a calendar.
  if (weekday === 0 || weekday === 6) return false
  if (market === 'US') {
    const closed = usClosures[value.slice(0, 4)]
    if (closed) return !closed.includes(value.slice(5).replace('-', ''))
    return marketSession('US', when + 15 * HOUR) === 'Open'
  }
  return marketSession(market, when + 2 * HOUR) !== 'Closed'
}

// Keep an explicitly declared special dividend distinct from the regular
// amount. No aggregation across texts, currencies, securities or dates.
const cnCash =
  /^(?<year>20\d\d)(?:年度|中期|一季度|三季度|半年度|(?<special>特别))分配10(?:送(?<bonus>(?:0|[1-9]\d?)(?:\.\d{1,6})?))?(?:转(?<transfer>(?:0|[1-9]\d?)(?:\.\d{1,6})?))?派(?<cash>(?:0|[1-9]\d{0,5})(?:\.\d{1,23})?)元\(含税\)，股权登记日(?<record>20\d\d-\d\d-\d\d)，除权除息日(?<ex>20\d\d-\d\d-\d\d)$/
const hkCash =
  /^(?<year>20\d\d)年(?:度末期|度|中期|(?<special>度?特别股息)|一季|二季|三季|四季)每股派(?<unit>港币|港元|人民币|美元)(?<cash>(?:0|[1-9]\d{0,5})(?:\.\d{1,24})?)元(?:\(相当于港币(?<equivalent>(?:0|[1-9]\d{0,5})(?:\.\d{1,24})?)元\))?(?:(?<scrip>\(可选择以股代息\))|，特别股息每股派\k<unit>(?<extra>(?:0|[1-9]\d{0,5})(?:\.\d{1,24})?)元(?:\(相当于港币(?<convertedExtra>(?:0|[1-9]\d{0,5})(?:\.\d{1,24})?)元\))?)?，除权除息日(?<ex>20\d\d-\d\d-\d\d)，派息日(?<pay>20\d\d-\d\d-\d\d)$/
const usCash =
  /^(?<year>20\d\d)(?:(?:季度|月度|中期|年度)分配|(?<special>特别股息))每1股派(?<cash>(?:0|[1-9]\d{0,5})(?:\.\d{1,24})?)美元股息(?:，特别股息每1股派(?<extra>(?:0|[1-9]\d{0,5})(?:\.\d{1,24})?)美元股息)?，除权除息日(?<ex>20\d\d-\d\d-\d\d)，派息日(?<pay>20\d\d-\d\d-\d\d)$/

// Shift by one place as decimal text, without a binary floating-point round trip.
function grossPerShare(perTen: string) {
  const [whole, fraction = ''] = perTen.split('.')
  const digits = (whole.slice(-1) + fraction).replace(/0+$/, '')
  return (whole.slice(0, -1) || '0') + (digits ? '.' + digits : '')
}
function parseCash(market: Region, line: string, notice: string): DividendReminder | undefined {
  const match = (market === 'US' ? usCash : market === 'HK' ? hkCash : cnCash).exec(line)?.groups
  if (!match || !/[1-9]/.test(match.cash) || !validDate(notice)) return
  const {
    ex: exDate,
    cash,
    bonus,
    transfer,
    equivalent,
    special,
    extra,
    convertedExtra,
    scrip,
  } = match
  if (special && (extra || bonus || transfer)) return
  if (extra && (!/[1-9]/.test(extra) || Boolean(equivalent) !== Boolean(convertedExtra))) return
  if (convertedExtra && !/[1-9]/.test(convertedExtra)) return
  const year = Number(exDate.slice(0, 4)) - Number(match.year)
  if (year < 0 || year > 1 || !tradingDate(exDate, market)) return
  if (market !== 'CN') {
    const payDate = match.pay
    if (
      !validDate(payDate) ||
      payDate < exDate ||
      (market === 'US' && (notice > exDate || payDate === exDate)) ||
      notice > payDate ||
      Date.parse(payDate) - Date.parse(exDate) > 180 * DAY ||
      Date.parse(exDate) - Date.parse(notice) > 180 * DAY
    )
      return
    const currency =
      market === 'US' || match.unit === '美元' ? 'USD' : match.unit === '人民币' ? 'CNY' : 'HKD'
    if (equivalent && (currency === 'HKD' || !/[1-9]/.test(equivalent))) return
    return {
      exDate,
      payDate,
      ...(special && { specialOnly: true as const }),
      reported: {
        amount: cash,
        currency,
        ...(extra && { additionalSpecial: extra }),
        ...(scrip && { scripOptional: true as const }),
        ...(equivalent && { equivalentOmitted: true as const }),
      },
    }
  }
  const recordDate = match.record
  if ((bonus && !/[1-9]/.test(bonus)) || (transfer && !/[1-9]/.test(transfer))) return
  if (
    notice !== recordDate ||
    !tradingDate(recordDate, 'CN') ||
    recordDate >= exDate ||
    Date.parse(exDate) - Date.parse(recordDate) > 14 * DAY
  )
    return
  return {
    exDate,
    recordDate,
    perUnit: grossPerShare(cash),
    ...(special && { specialOnly: true as const }),
    currency: 'CNY',
    ...((bonus || transfer) && {
      sharesPerTen: { ...(bonus && { bonus }), ...(transfer && { transfer }) },
    }),
  }
}

type Candidate = { line: string; notice: string; reminder: DividendReminder }
type Pending = Map<string, Map<string, Candidate | null>>
type Entry = Pick<Candidate, 'notice' | 'reminder'>
type Table = { checkedAt: string; index: Map<string, Entry[]> }

function ingest(
  pending: Pending,
  symbol: string,
  notice: string,
  line: string,
  since: string,
  today: string,
  horizon: string,
) {
  const market = usTicker.test(symbol) ? 'US' : symbol.endsWith('.HK') ? 'HK' : 'CN'
  const reminder = parseCash(market, line, notice)
  // Identical rows may repeat, including across row groups. A competing
  // description poisons the entire date, even if that description by itself
  // would be rejected (for example a special dividend in a different currency).
  for (const match of line.matchAll(/除权除息日(20\d\d-\d\d-\d\d)/g)) {
    const exDate = match[1]
    if (exDate < since || exDate > horizon) continue
    const dates = pending.get(symbol) ?? new Map<string, Candidate | null>()
    pending.set(symbol, dates)
    const old = dates.get(exDate)
    if (
      !reminder ||
      notice > today ||
      old === null ||
      (old && (old.line !== line || old.notice !== notice))
    )
      dates.set(exDate, null)
    else dates.set(exDate, { line, notice, reminder })
  }
}

type Archive = Awaited<ReturnType<typeof dojoEventFile>>
type Metadata = Awaited<ReturnType<typeof parquetMetadataAsync>>
const columns = ['event_type', 'symbol', 'notice_date', 'level1_content'] as const
type Column = (typeof columns)[number]
type Span = { name: Column; a: number; b: number; first: number; end: number }

async function plan(file: Archive) {
  let footerBytes = 0
  const metadata = await parquetMetadataAsync(
    {
      byteLength: file.byteLength,
      slice: (a, b = file.byteLength) => {
        footerBytes += b - a
        if (footerBytes > MB || a < 4) throw malformed()
        return file.slice(a, b)
      },
    },
    { initialFetchSize: 128 * 1024, geoparquet: false },
  )
  if (metadata.num_rows < 1n || metadata.num_rows > 1500000n || metadata.row_groups.length > 4)
    throw malformed()
  let first = 0,
    wire = 0,
    expanded = 0
  const groups: Span[][] = [],
    ranges: Span[] = []
  for (const group of metadata.row_groups) {
    if (group.num_rows < 1n || group.num_rows > 1048576n) throw malformed()
    const end = first + Number(group.num_rows)
    const spans = columns.map((name) => {
      const selected = group.columns.filter((x) => x.meta_data?.path_in_schema.join('.') === name)
      const meta = selected[0]?.meta_data
      if (
        selected.length !== 1 ||
        !meta ||
        selected[0].file_path ||
        meta.type !== 'BYTE_ARRAY' ||
        meta.codec !== 'SNAPPY' ||
        meta.num_values !== group.num_rows ||
        meta.total_uncompressed_size < 1n ||
        meta.total_uncompressed_size > 128n * 1024n * 1024n
      )
        throw malformed()
      const a = Number(meta.dictionary_page_offset ?? meta.data_page_offset)
      const b = a + Number(meta.total_compressed_size)
      if (
        !Number.isSafeInteger(a) ||
        !Number.isSafeInteger(b) ||
        a < 4 ||
        b <= a ||
        b > file.byteLength ||
        !(Number(meta.data_page_offset) >= a && Number(meta.data_page_offset) < b) ||
        ranges.some((x) => x.a < b && x.b > a)
      )
        throw malformed()
      wire += b - a
      expanded += Number(meta.total_uncompressed_size)
      const span = { name, a, b, first, end }
      ranges.push(span)
      return span
    })
    groups.push(spans)
    first = end
  }
  if (first !== Number(metadata.num_rows) || wire > 48 * MB || expanded > 180 * MB)
    throw malformed()
  return { metadata, groups }
}

async function readSpan(file: Archive, { a, b }: Span) {
  const chunk = 11 * MB
  if (b - a <= chunk) return file.slice(a, b)
  const data = new Uint8Array(b - a)
  for (let i = a; i < b; i += chunk)
    data.set(new Uint8Array(await file.slice(i, Math.min(b, i + chunk))), i - a)
  return data.buffer
}

const decoder = new TextDecoder('utf-8', { fatal: true })
// The sole accepted date token starts with 除 (E9 99 A4). Avoid constructing
// and retaining a million unrelated, potentially very long article strings.
function decodeLine(bytes: Uint8Array) {
  if (bytes.length > 2048) return ''
  for (let n = bytes.indexOf(0xe9); n >= 0; n = bytes.indexOf(0xe9, n + 1)) {
    if (bytes[n + 1] === 0x99 && bytes[n + 2] === 0xa4) return decoder.decode(bytes)
  }
  return ''
}
async function readColumn(
  file: Archive,
  metadata: Metadata,
  span: Span,
  consume: (index: number, value: unknown) => void,
) {
  const bytes = await readSpan(file, span)
  let next = span.first
  await parquetRead({
    metadata,
    file: {
      byteLength: file.byteLength,
      slice: (a, b = file.byteLength) => {
        if (a !== span.a || b !== span.b) throw malformed()
        return bytes
      },
    },
    columns: [span.name],
    rowStart: span.first,
    rowEnd: span.end,
    useOffsetIndex: false,
    parsers: span.name === 'level1_content' ? { stringFromBytes: decodeLine } : undefined,
    onPage: ({ pathInSchema, rowStart, rowEnd, columnData }) => {
      if (
        pathInSchema.join('.') !== span.name ||
        rowStart !== next ||
        rowEnd <= next ||
        rowEnd > span.end ||
        columnData.length !== rowEnd - rowStart
      )
        throw malformed()
      for (let n = 0; n < columnData.length; n++) consume(rowStart + n, columnData[n])
      next = rowEnd
    },
  })
  if (next !== span.end) throw malformed()
}

async function readTable(o: WorldOptions): Promise<Table> {
  const deadline = AbortSignal.timeout(60000)
  const signal = o.signal ? AbortSignal.any([o.signal, deadline]) : deadline
  const file = await dojoEventFile({ ...o, signal })
  const { metadata, groups } = await plan(file)
  // Build one inclusive window spanning both time zones. Each reader applies
  // its own venue's civil day, even when Asia populated the cache first.
  const today = asiaDay(o.now),
    since = firstDay(eastern.format(o.now)),
    // The shared 12-hour cache may outlive civil midnight. Apply the
    // exact 30-day range at lookup, never relative to the reader's timezone.
    horizon = stamp(Date.parse(today) + 31 * DAY)
  const pending: Pending = new Map()
  let count = 0
  for (const group of groups) {
    // Physical page boundaries differ by column. Match absolute row indices;
    // retain only the dividend subset until this row group has been consumed.
    const selected = new Map<number, { symbol: string; notice: string }>()
    for (const span of group) {
      signal.throwIfAborted()
      await readColumn(file, metadata, span, (i, value) => {
        if (span.name === 'event_type') {
          if (value === '分红送转') {
            if (++count > 100000) throw malformed()
            selected.set(i, { symbol: '', notice: '' })
          }
          return
        }
        const event = selected.get(i)
        if (!event) return
        if (span.name === 'symbol') {
          if (
            typeof value === 'string' &&
            (usTicker.test(value) ||
              /^(?:6\d{5}\.SS|[03]\d{5}\.SZ|(?:\d{4}|[1-9]\d{4})\.HK)$/.test(value))
          )
            event.symbol = value
          else selected.delete(i)
        } else if (span.name === 'notice_date') {
          if (typeof value === 'string' && value.length === 10) event.notice = value
        } else if (typeof value === 'string' && value) {
          ingest(pending, event.symbol, event.notice, value, since, today, horizon)
        }
      })
      if (!selected.size) break
    }
  }
  signal.throwIfAborted()
  const index = new Map<string, Entry[]>()
  for (const [symbol, dates] of pending) {
    const items: Entry[] = []
    for (const value of dates.values())
      if (value) items.push({ notice: value.notice, reminder: value.reminder })
    if (items.length)
      index.set(
        symbol,
        items.sort((a, b) => b.reminder.exDate.localeCompare(a.reminder.exDate)),
      )
  }
  if (!index.size) throw malformed()
  return { checkedAt: new Date(o.now).toISOString(), index }
}

// This bulk table has no market or per-symbol partitions. Share only compact,
// validated rows across requests. Neither the signed URL nor raw text survives.
const table = dojoLoader(readTable, 12 * HOUR, () => 'dojo_event_remind')
export async function dividendCalendar(
  item: WorldItem,
  o: WorldOptions,
): Promise<DividendCalendar> {
  o.signal?.throwIfAborted()
  const listing = await verifiedListing(item, o)
  const data = await table(o)
  const today = item.market === 'US' ? eastern.format(o.now) : asiaDay(o.now),
    since = firstDay(today),
    until = stamp(Date.parse(today) + 30 * DAY)
  const eligible = (data.index.get(listing.symbol) ?? []).filter(
    ({ notice, reminder: r }) =>
      notice >= listing.listed &&
      notice <= today &&
      (r.recordDate ?? r.exDate) >= listing.listed &&
      r.exDate >= since &&
      r.exDate <= until,
  )
  function copy({ reminder }: Entry) {
    return {
      ...reminder,
      ...(reminder.reported && { reported: { ...reminder.reported } }),
      ...(reminder.sharesPerTen && { sharesPerTen: { ...reminder.sharesPerTen } }),
    }
  }
  const reminders = eligible
    .filter(({ reminder }) => reminder.exDate <= today)
    .slice(0, 20)
    .map(copy)
  const scheduled = eligible
    .filter(({ reminder }) => reminder.exDate > today)
    .reverse()
    .slice(0, 20)
    .map(copy)
  // An unrelated historical event cannot confirm an XD observation.
  // The parsed CN cash record already excludes conflicts and proposals.
  const expected = requiredXdDates(item, today)
  if (
    expected &&
    !reminders.some(
      (r) =>
        r.exDate === expected.exDate &&
        !!expected.recordDate &&
        r.recordDate === expected.recordDate &&
        r.currency === 'CNY' &&
        r.perUnit,
    )
  )
    throw unsupported()
  return {
    id: item.id,
    referenceDate: listing.date,
    checkedAt: data.checkedAt,
    source: {
      provider: 'AlphaDojo · 分红日历',
      href: 'https://huggingface.co/datasets/AlphaDojo/dojo_event_remind',
    },
    reminders,
    ...(scheduled.length && { scheduled }),
  }
}
