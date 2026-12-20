import {
  matchesInstrument,
  type RealRow,
  type WorldBar,
  type WorldBook,
  type WorldHistory,
  type WorldItem,
} from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { dojoDates, dojoQuotes, type DojoRow, type Snapshot } from './dojo'
import { dojoDailyBars } from './dojoHistory'
import { referenceVenue } from './referenceListings'
import type { WorldOptions } from './types'
import { disclosedClass, reviewedDailyListing } from './usDailyEvidence'
import type { USCompanyProfile } from './usFinance'
import { consistentUSBar, usGapScan, type GapIdentity } from './usGapRows'
import type { USIssuerNames } from './usIndustry'
import { newUSHistoryFloor, specialDistributionDate } from './usNewListings'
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
type Identity = GapIdentity | DojoRow
const proofs = new WeakMap<RealRow, { row: Identity; signature: string }>()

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
    .replace(/ & /g, ' and ')
    .replace(/[,.'’]/g, '')
    .replace(/[- ]+/g, ' ')
    .replace(/ corporation(?= plc$|$)/, ' corp')
    .replace(/ company(?= holdings$|$)/, ' co')
    .replace(/ incorporated$/, ' inc')
    .replace(/ limited$/, ' ltd')
}

// Require a full ordinary-share title and independent registrations. A
// translated quote name or truncated short name cannot establish identity.
function eligible(i: WorldItem, row: Identity, sources: Sources, today: string) {
  const owner = sources.records.exchange?.get(i.symbol)
  const issuer = sources.issuers.get(i.id)
  const profile = sources.profiles.get(i.id)
  const shortName = row.shortName
  if (
    !owner ||
    !row.listed ||
    !shortName ||
    !Number.isSafeInteger(owner.cik) ||
    owner.cik <= 0 ||
    owner.cik >= 1e10 ||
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
  if (disclosedClass(i.symbol)) {
    // A pre-reviewed filing may disambiguate a ticker in a multi-class
    // registration. Any change to the signed roster and master fields blocks
    // this path, as do changed ISINs or another market above.
    return (
      (owner.exchange === i.exchange ||
        (i.exchange === 'NYSEAMERICAN' && owner.exchange === 'NYSE')) &&
      reviewedDailyListing(i, row, owner, issuer, profile, today)
    )
  }
  if (i.category === '美国存托凭证') {
    return (
      owner.exchange === i.exchange && reviewedDailyListing(i, row, owner, issuer, profile, today)
    )
  }
  const title =
    /^(.+?)\s+(?:- )?(Class [A-Z] )?(?:Common Stock|Common Shares|Ordinary Shares)(?:, \$0\.001 par value)?$/i.exec(
      i.name.replace(/ \(Holding Company\)\s*(?=Common Stock$)/, ' '),
    )
  const reviewedVenue =
    i.exchange === 'NYSEAMERICAN' &&
    owner?.exchange === 'NYSE' &&
    !owner.multiple &&
    issuer?.listing === i.name &&
    reviewedDailyListing(i, row, owner, issuer, profile, today)
  if (
    !issuer ||
    !title ||
    (owner.exchange !== i.exchange && !reviewedVenue) ||
    issuer.company !== owner.name ||
    (owner.multiple && !!title[2]) ||
    (issuer.listing !== i.name &&
      ((title[2] && i.exchange !== 'NASDAQ') || issuer.listing !== title[1])) ||
    /\b(?:class|series|units?|preferred|deposit\w*|adr|ads|rights?|warrants?|notes?|trust(?!,? Inc\.?$)|fund|spac|acquisition)\b|[?�]/i.test(
      title[1],
    )
  )
    return false
  const company = legal(title[1])
  // Only remove a separate jurisdiction marker from the SEC label. The
  // independent issuer file must still have the full original SEC label.
  const registered = owner.name.replace(/\s*\/(?:DE|NY|TX|CAN|VA|CN)\/?$| \/ Delaware$/i, '')
  const quoteName = legal(row.name)
  if (
    company.length < 3 ||
    legal(registered) !== company ||
    (row.company ? legal(row.company) !== company : owner.multiple || quoteName !== company) ||
    (profile && legal(profile.name) !== company) ||
    (!/\p{Script=Han}/u.test(row.name) && quoteName !== company)
  )
    return false
  return [title[1], row.company ?? row.name, i.name, i.name.replace(/\s+/g, ' ')].some(
    (name) =>
      legal(shortName) === legal(name) ||
      (name.length > 31 && shortName.toLowerCase() === name.slice(0, 31).trim().toLowerCase()),
  )
}

function sameDailyTrade(row: DojoRow, previous: WorldBar, current: WorldBar) {
  // For an intact but previously unlinked snapshot require agreement with
  // the independent close, previous close and both volume measurements.
  if (
    row.previous !== previous.close ||
    !row.amount ||
    !row.volume ||
    !Number.isSafeInteger(row.volume) ||
    row.volume <= 0 ||
    !row.price ||
    row.change === undefined
  )
    return false
  const avg = row.amount / row.volume
  return (
    Math.abs(current.close / row.price - 1) <= 0.005 &&
    Math.abs(current.volume / row.volume - 1) <= 0.05 &&
    row.price >= current.low &&
    row.price <= current.high &&
    avg >= current.low * 0.995 &&
    avg <= current.high * 1.005
  )
}

function checkedBars(item: WorldItem, row: Identity, bars?: WorldBar[], distribution = false) {
  if (!bars || bars.length < 2) return
  // On a reviewed ex-date the preceding bar is only a trading-day check.
  // No change figures or cross-date history are returned in that case.
  const floor = distribution ? undefined : newUSHistoryFloor(item)
  const valid = floor === undefined ? bars : bars.filter((b) => b.time >= floor)
  const last = valid.at(-1)
  // The shared decoder has already checked exact daily timestamps, a unique
  // candle per session, the price range, volume, listing date and adjustments.
  if (valid.length < 2 || !last || last.time * 1000 !== Date.parse(row.date)) return
  const previous = valid[valid.length - 2]
  if (
    'reason' in row
      ? !consistentUSBar(row, previous, last, distribution)
      : !sameDailyTrade(row, previous, last)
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
  const candidates = new Map<WorldItem, Identity>()
  const today = eastern.format(o.now)
  for (const item of book.items) {
    if (
      item.quote ||
      item.note ||
      item.referenceShares ||
      item.usNonCommon ||
      item.nasdaqStatus ||
      item.kind !== 'stock' ||
      (item.category !== '股票' &&
        item.category !== '美国存托凭证' &&
        !(item.category === '房地产投资信托' && disclosedClass(item.symbol) === 'share')) ||
      !plain(item) ||
      !matchesInstrument({ ...item, kind: 'stock', currency: 'USD' }) ||
      item.usGap?.source !== 'AlphaDojo' ||
      item.usGap.date !== scan.date ||
      !['openRange', 'terms', 'master'].includes(item.usGap.reason)
    )
      continue
    const signal = scan.signals.get(item.symbol)
    const snapshot = master.get(item.symbol)
    if (signal && snapshot) continue
    const row = signal ?? snapshot
    if (
      typeof row === 'object' &&
      (!('reason' in row) || row.reason === 'openRange') &&
      row.date === scan.date &&
      row.listed &&
      Date.parse(row.listed) <= registered * 1000 &&
      eligible(item, row, sources, today)
    )
      candidates.set(item, row)
  }
  if (!candidates.size) return book
  o.publish?.({
    ...book,
    partial: true,
    notes: [...book.notes, '正在对照美股挂牌身份和同日独立日线。'],
  })
  let series
  try {
    series = await dojoDailyBars(master, o)
  } catch {
    o.signal?.throwIfAborted()
    return { ...book, notes: [...book.notes, '美股独立日线暂不可用，保留已核实的报价和缺价原因。'] }
  }
  o.signal?.throwIfAborted()
  let count = 0
  const items = book.items.map((item) => {
    const row = candidates.get(item)
    if (!row) return item
    const distribution = specialDistributionDate(item) === row.date
    if (distribution) {
      const owner = sources.records.exchange?.get(item.symbol)
      if (
        !owner ||
        !('reason' in row) ||
        !reviewedDailyListing(
          item,
          row,
          owner,
          sources.issuers.get(item.id),
          sources.profiles.get(item.id),
          today,
        )
      )
        return item
    }
    const bars = checkedBars(item, row, series.get(item.symbol), distribution)
    if (!bars) return item
    const last = bars[bars.length - 1]
    const quote: RealRow = {
      id: item.id,
      source: usDailySource,
      mode: 'delayed',
      timestamp: row.date + 'T00:00:00.000Z',
      price: last.close,
      volume: last.volume,
    }
    let note =
      '纽约市场当日特别除息。仅展示已核对的收盘价和成交量，前收口径不同，暂停涨跌与跨日比较。'
    if (!distribution) {
      const previous = bars[bars.length - 2].close
      const change = (last.close / previous - 1) * 100
      if (!(change > -100 && change <= 1e9)) return item
      quote.absoluteChange = last.close - previous
      quote.change = change
      note =
        ('reason' in row ? '快照开盘越界。' : '已复核证券登记和挂牌全称。') +
        '采用同日独立日线，涨跌按相邻收盘计算，复权口径未明。'
    }
    const depositary = disclosedClass(item.symbol) === 'ads'
    const category = depositary ? '美国存托凭证' : item.category
    if (depositary) note = '按发行人披露核对在美挂牌的存托凭证。' + note
    const next = { ...item, category, quote, note }
    delete next.usGap
    if (!distribution) proofs.set(quote, { row, signature: JSON.stringify(next) })
    count++
    return next
  })
  return {
    ...book,
    items,
    notes: [
      ...book.notes,
      '需复核开盘价或挂牌身份的候选美股 ' +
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
  if (
    !master ||
    (usGapScan(master)?.signals.get(item.symbol) ?? master.get(item.symbol)) !== proof.row
  )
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
