import { filingListing, type FilingCapitalReport, type WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { dojoLoader } from './dojo'
import { filingQuarter, filingTables } from './filingCapitalSource'
import type { WorldOptions } from './types'
import { sameListedName } from './usFinance'
import { safeLabel } from './usTransport'

type Filing = Omit<FilingCapitalReport, 'id' | 'issued' | 'outstanding'>
type Row = Record<string, unknown>
type Pair = {
  filing: Filing
  source: Row
  issued?: number
  outstanding?: number
  conflict?: boolean
}
type Index = ReadonlyMap<string, Omit<FilingCapitalReport, 'id'>>
const day = 86400000
const ticker = /^[A-Z]{1,6}$/
const cik = /^[1-9]\d{0,9}$/
const excluded =
  /\b(?:class|series)\s+[a-z0-9]+\b|\b(?:ADR|ADS|REIT|ETF|ETN|unit|fund|note|warrant|right)s?\b|\b(?:preferred|preference|deposit[ao]ry|partnership)\b/i

function validDay(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^20\d\d-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  )
}
function eligible(r: Row, quarter: string, built: number): Filing | undefined {
  const issuer = safeLabel(r.company_name, 180)
  const { filed_date: filed, period_end: end, cik: id, adsh: accession, form } = r
  if (
    !issuer ||
    issuer !== r.company_name ||
    /[<>:]/.test(issuer) ||
    excluded.test(issuer) ||
    typeof id !== 'string' ||
    !cik.test(id) ||
    typeof accession !== 'string' ||
    !/^\d{10}-\d{2}-\d{6}$/.test(accession) ||
    (form !== '10-Q' && form !== '10-K') ||
    r.amended_later !== false ||
    typeof r.fiscal_year !== 'string' ||
    !/^20\d\d$/.test(r.fiscal_year) ||
    typeof r.fiscal_period !== 'string' ||
    !(form === '10-Q' ? /^Q[123]$/ : /^FY$/).test(r.fiscal_period) ||
    !validDay(filed) ||
    !validDay(end) ||
    end > filed ||
    r.source_quarter !== quarter ||
    !(r.accepted_utc instanceof Date) ||
    !Number.isFinite(r.accepted_utc.getTime())
  )
    return
  const accepted = r.accepted_utc.getTime()
  const date = Date.parse(filed),
    period = Date.parse(end)
  // SEC rounds the period end to the nearest month end. Do not claim a day
  // or use the annual-report filing date as the date of a share count.
  if (
    new Date(period + day).getUTCDate() !== 1 ||
    Math.abs(Number(r.fiscal_year) - Number(end.slice(0, 4))) > 1 ||
    date - period > (form === '10-Q' ? 100 : 160) * day ||
    filed.slice(0, 4) + 'q' + Math.ceil(Number(filed.slice(5, 7)) / 3) !== quarter ||
    accepted > built ||
    date > built ||
    accepted < date - 7 * day ||
    accepted > date + 2 * day ||
    accession.slice(11, 13) !== filed.slice(2, 4)
  )
    return
  return { issuer, form, periodMonth: end.slice(0, 7), filed, cik: id, accession, quarter }
}

function uniqueFiling(filings: Row[], quarter: string, built: number) {
  const company = new Map<string, string>(),
    symbol = new Map<string, string>()
  const accessions = new Map<string, string>(),
    candidates = new Map<string, Pair>()
  const blocked = new Set<string>(),
    reported = new Set<string>()
  // Collapse neither share classes nor ticker changes. A second mapping in
  // either direction invalidates the issuer, even in an older partition.
  for (const r of filings) {
    const { ticker: code, cik: id, adsh: acc } = r
    if (typeof id !== 'string' || !cik.test(id)) continue
    if (typeof acc === 'string') {
      const existing = accessions.get(acc)
      if (existing) {
        blocked.add(existing)
        blocked.add(id)
      }
      accessions.set(acc, id)
    }
    if (typeof code !== 'string' || !code) continue
    const old = company.get(code)
    if (old && old !== id) {
      blocked.add(old)
      blocked.add(id)
    }
    const other = symbol.get(id)
    if (other && other !== code) blocked.add(id)
    company.set(code, id)
    symbol.set(id, code)
    if (
      !ticker.test(code) ||
      r.source_quarter !== quarter ||
      typeof r.form !== 'string' ||
      !/^10-(?:K|Q)(?:\/A)?$/.test(r.form)
    )
      continue
    const filing = eligible(r, quarter, built)
    // If another filing for this issuer competes in the same partition, or
    // its report has been amended, do not substitute an older matching pair.
    if (reported.has(id) || !filing) blocked.add(id)
    else candidates.set(filing.accession, { filing, source: r })
    reported.add(id)
  }
  for (const [id, pair] of candidates) if (blocked.has(pair.filing.cik)) candidates.delete(id)
  return candidates
}

const sameFields = [
  'cik',
  'ticker',
  'company_name',
  'form',
  'fiscal_year',
  'fiscal_period',
  'filed_date',
  'source_quarter',
]
function addFact(pair: Pair, row: Row) {
  const { source } = pair
  // A single SEC filing also contains comparatives for previous periods.
  if (
    validDay(row.period_end) &&
    typeof source.period_end === 'string' &&
    row.period_end < source.period_end
  )
    return
  const key = row.tag === 'CommonStockSharesIssued' ? 'issued' : 'outstanding'
  if (
    pair[key] !== undefined ||
    row.period_end !== source.period_end ||
    sameFields.some((field) => source[field] !== row[field]) ||
    !(row.accepted_utc instanceof Date) ||
    !(source.accepted_utc instanceof Date) ||
    row.accepted_utc.getTime() !== source.accepted_utc.getTime() ||
    row.taxonomy !== 'us-gaap' ||
    row.uom !== 'shares' ||
    row.duration_quarters !== 0 ||
    typeof row.value !== 'number' ||
    !Number.isSafeInteger(row.value) ||
    row.value <= 0
  ) {
    pair.conflict = true
    return
  }
  pair[key] = row.value
}

async function read(o: WorldOptions): Promise<Index> {
  const deadline = AbortSignal.timeout(65000)
  const signal = o.signal ? AbortSignal.any([o.signal, deadline]) : deadline
  const { quarter, built, filings, facts } = await filingTables({ ...o, signal })
  const candidates = uniqueFiling(filings, quarter, built)
  for (const row of facts) {
    const pair = typeof row.adsh === 'string' && candidates.get(row.adsh)
    if (pair) addFact(pair, row)
  }
  const companies = new Map<string, Omit<FilingCapitalReport, 'id'>>()
  for (const { filing, source, issued, outstanding, conflict } of candidates.values()) {
    if (
      !conflict &&
      issued &&
      outstanding &&
      issued >= outstanding &&
      typeof source.ticker === 'string'
    )
      companies.set(source.ticker, { ...filing, issued, outstanding })
  }
  signal.throwIfAborted()
  return companies
}

const load = dojoLoader(read, 6 * 3600000, filingQuarter)

/** Match one version of the public US directory to one quarterly index.
 * No listing, symbol or portfolio identifier ever enters a provider request. */
export async function filingReports(
  items: readonly WorldItem[],
  options: WorldOptions,
): Promise<FilingCapitalReport[]> {
  options.signal?.throwIfAborted()
  if (!Number.isFinite(options.now) || Math.abs(options.now) > 8e15)
    throw new ProviderError('unsupported')
  // The gateway checks the actual directory mode. A global provider switch
  // for Asian equities does not change the identity of a public US listing.
  if (options.marketHistory || options.parquetSample) return []
  const symbols = new Set<string>(),
    ambiguous = new Set<string>()
  const candidates: WorldItem[] = []
  for (const item of items) {
    if (item.market !== 'US') continue
    if (symbols.has(item.symbol)) ambiguous.add(item.symbol)
    symbols.add(item.symbol)
    if (filingListing(item, 'public') && !excluded.test(item.name)) candidates.push(item)
  }
  if (!candidates.some((item) => !ambiguous.has(item.symbol))) return []
  const index = await load(options)
  const reports: FilingCapitalReport[] = []
  const companies = new Set<string>(),
    accessions = new Set<string>()
  const duplicateCompanies = new Set<string>(),
    duplicateAccessions = new Set<string>()
  for (const item of candidates) {
    if (ambiguous.has(item.symbol)) continue
    const report = index.get(item.symbol)
    if (!report || !sameListedName(item.name, report.issuer)) continue
    if (companies.has(report.cik)) duplicateCompanies.add(report.cik)
    if (accessions.has(report.accession)) duplicateAccessions.add(report.accession)
    companies.add(report.cik)
    accessions.add(report.accession)
    reports.push({ id: item.id, ...report })
  }
  return reports.filter(
    (r) => !duplicateCompanies.has(r.cik) && !duplicateAccessions.has(r.accession),
  )
}

export async function filingCapital(
  item: WorldItem,
  options: WorldOptions,
): Promise<FilingCapitalReport | undefined> {
  return (await filingReports([item], options))[0]
}
