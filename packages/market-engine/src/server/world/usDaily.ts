import {
  matchesInstrument,
  type RealRow,
  type WorldBar,
  type WorldBook,
  type WorldHistory,
  type WorldItem,
} from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { dojoDates, dojoQuotes, type Snapshot } from './dojo'
import { dojoDailyBars } from './dojoHistory'
import { referenceVenue } from './referenceListings'
import type { WorldOptions } from './types'
import type { USCompanyProfile } from './usFinance'
import { consistentUSBar, usGapScan, type GapIdentity } from './usGapRows'
import type { USIssuerNames } from './usIndustry'
import { newUSHistoryFloor } from './usNewListings'
import { hasAlpaca, personalEod, plain } from './usQuotes'
import type { activeReviewRecords } from './usRegistry'
import { parseDay } from './usTransport'

export const usDailySource = 'AlphaDojo · 美股独立日线收盘'
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
type Sources = {
  records: Awaited<ReturnType<typeof activeReviewRecords>>
  issuers: ReadonlyMap<string, USIssuerNames>
  profiles: ReadonlyMap<string, USCompanyProfile>
}
const proofs = new WeakMap<RealRow, { row: GapIdentity; signature: string }>()

function publicMode(o: WorldOptions) {
  return !(
    o.eastmoney ||
    o.tencent ||
    o.parquetSample ||
    o.marketHistory ||
    o.alpacaScan ||
    hasAlpaca(o) ||
    (o.full && personalEod(o))
  )
}

function legal(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/^the | \(the\)$/g, '')
    .replace(/[,.'’]/g, '')
    .replace(/[- ]+/g, ' ')
    .replace(/ corporation$/, ' corp')
    .replace(/ company$/, ' co')
    .replace(/ incorporated$/, ' inc')
    .replace(/ limited$/, ' ltd')
}

// Require a full ordinary-share title and independent registrations. A
// translated quote name or truncated short name cannot establish identity.
function eligible(i: WorldItem, row: GapIdentity, sources: Sources) {
  const owner = sources.records.exchange?.get(i.symbol)
  const issuer = sources.issuers.get(i.id)
  const profile = sources.profiles.get(i.id)
  const shortName = row.shortName
  const title =
    /^(.+?)\s+(?:- )?(Class [A-Z] )?(?:Common Stock|Common Shares|Ordinary Shares)$/i.exec(i.name)
  if (
    !owner ||
    !issuer ||
    !title ||
    !row.company ||
    !shortName ||
    owner.exchange !== i.exchange ||
    issuer.company !== owner.name ||
    !Number.isSafeInteger(owner.cik) ||
    owner.cik <= 0 ||
    owner.cik >= 1e10 ||
    (owner.multiple && !!title[2]) ||
    (issuer.listing !== i.name && (title[2] || issuer.listing !== title[1])) ||
    /\b(?:class|series|units?|preferred|deposit\w*|adr|ads|rights?|warrants?|notes?|trust|fund|spac|acquisition)\b|[?�]/i.test(
      title[1],
    ) ||
    row.kind !== 'stock' ||
    row.currency !== 'USD' ||
    referenceVenue(row) !== i.exchange ||
    row.symbol !== i.symbol ||
    // profilesOf has validated this calendar date. A US listing may
    // precede the Unix epoch, unlike a current trading-day timestamp.
    !/^[1-9]\d{3}-\d\d-\d\d$/.test(row.listed) ||
    row.listed > row.date ||
    (row.isin && i.isin && row.isin !== i.isin) ||
    (profile && [row.isin, i.isin].some((id) => id && id !== profile.isin))
  )
    return false
  const company = legal(title[1])
  if (
    company.length < 3 ||
    legal(owner.name) !== company ||
    legal(row.company) !== company ||
    (profile && legal(profile.name) !== company) ||
    (!/\p{Script=Han}/u.test(row.name) && legal(row.name) !== company)
  )
    return false
  return [title[1], row.company, i.name].some(
    (name) =>
      legal(shortName) === legal(name) ||
      (name.length > 31 && shortName.toLowerCase() === name.slice(0, 31).trim().toLowerCase()),
  )
}

function checkedBars(item: WorldItem, row: GapIdentity, bars?: WorldBar[]) {
  if (!bars || bars.length < 2) return
  const floor = newUSHistoryFloor(item)
  const valid = floor === undefined ? bars : bars.filter((b) => b.time >= floor)
  const last = valid.at(-1)
  // The shared decoder has already checked exact daily timestamps, a unique
  // candle per session, the price range, volume, listing date and adjustments.
  if (
    valid.length < 2 ||
    !last ||
    last.time * 1000 !== Date.parse(row.date) ||
    !consistentUSBar(row, last.close, last.volume)
  )
    return
  return valid
}

export async function completeUSDaily(
  book: WorldBook,
  master: Snapshot,
  sources: Sources,
  o: WorldOptions,
): Promise<WorldBook> {
  const scan = usGapScan(master)
  const published = Date.parse(book.asOf)
  const registryDay = sources.records.exchangeDay
  const registered = parseDay(registryDay, o.now)
  if (
    !scan ||
    !registryDay ||
    !registered ||
    book.partial ||
    !book.referenceBars ||
    book.market !== 'US' ||
    !(book.source === 'Nasdaq Trader' || book.source.startsWith('Nasdaq Trader + ')) ||
    !publicMode(o) ||
    !(published <= o.now) ||
    scan.date !== dojoDates('US', o.now)[0] ||
    eastern.format(published) < scan.date ||
    eastern.format(o.now) < registryDay ||
    Math.abs(Date.parse(scan.date) - registered * 1000) > 14 * 86400000
  )
    return book
  const candidates = new Map<WorldItem, GapIdentity>()
  for (const item of book.items) {
    if (
      item.quote ||
      item.note ||
      item.referenceShares ||
      item.usNonCommon ||
      item.nasdaqStatus ||
      item.kind !== 'stock' ||
      item.category !== '股票' ||
      !plain(item) ||
      !matchesInstrument({ ...item, kind: 'stock', currency: 'USD' }) ||
      item.usGap?.source !== 'AlphaDojo' ||
      item.usGap.date !== scan.date ||
      (item.usGap.reason !== 'openRange' && item.usGap.reason !== 'terms') ||
      master.has(item.symbol)
    )
      continue
    const row = scan.signals.get(item.symbol)
    if (
      typeof row === 'object' &&
      row.reason === 'openRange' &&
      row.date === scan.date &&
      Date.parse(row.listed) <= registered * 1000 &&
      eligible(item, row, sources)
    )
      candidates.set(item, row)
  }
  if (!candidates.size) return book
  o.publish?.({
    ...book,
    partial: true,
    notes: [...book.notes, '正在对照同日独立日线，核实开盘价异常的美股。'],
  })
  let series
  try {
    series = await dojoDailyBars(master, o)
  } catch {
    o.signal?.throwIfAborted()
    return { ...book, notes: [...book.notes, '美股独立日线暂不可用，未采用开盘价异常的快照。'] }
  }
  o.signal?.throwIfAborted()
  let count = 0
  const items = book.items.map((item) => {
    const row = candidates.get(item)
    if (!row) return item
    const bars = checkedBars(item, row, series.get(item.symbol))
    if (!bars) return item
    const last = bars[bars.length - 1]
    const previous = bars[bars.length - 2].close
    const change = (last.close / previous - 1) * 100
    if (!(change > -100 && change <= 1e9)) return item
    const quote: RealRow = {
      id: item.id,
      source: usDailySource,
      mode: 'delayed',
      timestamp: row.date + 'T00:00:00.000Z',
      price: last.close,
      volume: last.volume,
      absoluteChange: last.close - previous,
      change,
    }
    const next = {
      ...item,
      quote,
      note: '快照开盘越界。采用同日独立日线，涨跌按相邻收盘计算，复权口径未明。',
    }
    delete next.usGap
    proofs.set(quote, { row, signature: JSON.stringify(next) })
    count++
    return next
  })
  return {
    ...book,
    items,
    notes: [
      ...book.notes,
      '开盘价异常的候选美股 ' +
        candidates.size +
        ' 项，其中 ' +
        count +
        ' 项通过独立日线核验（' +
        scan.date +
        '）。仅用日线的收盘和成交量，复权口径未明。',
    ],
  }
}

export async function usDailyHistory(item: WorldItem, o: WorldOptions): Promise<WorldHistory> {
  o.signal?.throwIfAborted()
  const q = item.quote
  const proof = q && proofs.get(q)
  if (
    !q ||
    !proof ||
    !publicMode(o) ||
    proof.signature !== JSON.stringify(item) ||
    proof.row.date !== dojoDates('US', o.now)[0]
  )
    throw new ProviderError('unsupported')
  const master = await dojoQuotes.peek(o)
  if (!master || usGapScan(master)?.signals.get(item.symbol) !== proof.row)
    throw new ProviderError('unsupported')
  const bars = checkedBars(item, proof.row, (await dojoDailyBars(master, o)).get(item.symbol))
  if (
    !bars ||
    bars.at(-1)?.close !== q.price ||
    bars.at(-1)?.volume !== q.volume ||
    q.absoluteChange !== q.price - bars[bars.length - 2].close
  )
    throw new ProviderError('unsupported')
  return {
    bars,
    points: bars.map(({ time, close }) => ({ time, value: close })),
    source: 'AlphaDojo · 美股独立日线（复权口径未明）',
    daily: true,
  }
}
