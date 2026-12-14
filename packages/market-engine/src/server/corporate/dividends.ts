import type {
  CorporateData,
  Currency,
  DividendNotice,
  DisclosureSource,
  Instrument,
} from '@marketverse/shared'
import { equityJson } from '../equitiesHttp'
import { eastId } from './capital'
import { code, day, eodReference, eodTicker, object, read, type CorporateOptions } from './base'

export interface Distributions {
  source: DisclosureSource
  rows: DividendNotice[]
  ambiguous?: boolean
  preview?: CorporateData['dividendPreview']
}

const newYork = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
function exchangeDate(q: Instrument, now: number) {
  return q.market === 'US'
    ? newYork.format(now)
    : new Date(now + 8 * 3600000).toISOString().slice(0, 10)
}

function preview(raw: Record<string, unknown>, asOf: string, localDay: string) {
  const p = raw.next_dividend
  if (!object(p)) return
  const exDate = day(p.ex_date),
    payDate = day(p.pay_date)
  // Do not infer a future amount from the last distribution. The API sometimes
  // carries the previous amount forward, particularly for variable-rate ETFs.
  if (
    !exDate ||
    exDate !== raw.next_ex_date ||
    exDate <= asOf ||
    exDate <= localDay ||
    (p.pay_date != null && !payDate) ||
    (payDate && payDate < exDate) ||
    (raw.next_pay_date != null && raw.next_pay_date !== payDate)
  )
    return
  return { exDate, payDate }
}

/** Free per-IP limits are shared between all views and both local source modes. */
const quota = { day: '', calls: 0, recent: [] as number[], pause: 0 }
export async function smarterDividends(q: Instrument, o: CorporateOptions) {
  const today = new Date(o.now).toISOString().slice(0, 10)
  if (today !== quota.day) {
    quota.day = today
    quota.calls = 0
  }
  quota.recent = quota.recent.filter((t) => t <= o.now && o.now - t < 60000)
  if (quota.calls >= 500 || quota.recent.length >= 60 || quota.pause > o.now) return
  quota.recent.push(o.now)
  quota.calls++
  const symbol = q.symbol.replace('.', '-')
  const url = 'https://smarterdividends.com/api/v1/stocks/' + symbol
  const raw: unknown = JSON.parse(
    await read(
      {
        ...o,
        request: async (input, opts) => {
          const res = await o.request(input, opts)
          if (res.status === 429) {
            const wait = Number(res.headers.get('retry-after'))
            quota.pause = o.now + 1000 * (Number.isFinite(wait) && wait > 60 ? wait : 60)
          }
          return res
        },
      },
      url,
    ),
  )
  if (
    !object(raw) ||
    raw.symbol !== symbol ||
    raw.type !== q.kind ||
    !object(raw.dividend) ||
    !object(raw.attribution) ||
    raw.attribution.source !== 'SmarterDividends' ||
    raw.attribution.source_url !== 'https://smarterdividends.com'
  )
    return
  const asOf = day(raw.as_of)
  if (!asOf || asOf > today) return
  const source = {
    provider: 'SmarterDividends',
    href: 'https://smarterdividends.com/stocks/' + symbol,
    asOf,
  }
  // Historical rows and the tentative date-only calendar have separate types.
  const localDay = exchangeDate(q, o.now)
  const row = raw.dividend.last_payment
  const rows: DividendNotice[] = []
  if (object(row)) {
    const exDate = day(row.ex_date),
      payDate = day(row.pay_date),
      perUnit = cash(row.amount)
    if (exDate && payDate && perUnit && exDate <= asOf && exDate <= localDay)
      rows.push({ exDate, payDate, perUnit })
  }
  return { ...distribution(source, rows), preview: preview(raw.dividend, asOf, localDay) }
}

// Decimal shift in strings. Avoid introducing binary rounding into advertised unit amounts.
function cash(raw: unknown, ten = false) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return
  const s = String(raw)
  if (!/^\d{1,10}(?:\.\d{1,12})?$/.test(s) || !/[1-9]/.test(s)) return
  const [units, decimal = ''] = s.split('.')
  const integer = ten ? units.slice(0, -1) : units
  const fraction = ((ten ? units.slice(-1) : '') + decimal).replace(/0+$/, '')
  return (integer.replace(/^0+/, '') || '0') + (fraction ? '.' + fraction : '')
}

function distribution(source: DisclosureSource, items: DividendNotice[]): Distributions {
  const byDay = new Map<string, DividendNotice | null>()
  for (const item of items) {
    const { exDate, announced, payDate, recordDate } = item
    if (
      (announced && (announced > exDate || (recordDate && announced > recordDate))) ||
      (payDate && (payDate < exDate || (recordDate && payDate < recordDate)))
    )
      continue
    const previous = byDay.get(exDate)
    if (previous === undefined) byDay.set(exDate, item)
    // Do not collapse regular + special cash into one event or silently choose either.
    else if (JSON.stringify(item) !== JSON.stringify(previous)) byDay.set(exDate, null)
  }
  const rows = [...byDay.values()]
    .filter((d): d is DividendNotice => !!d)
    .sort((a, b) => b.exDate.localeCompare(a.exDate))
  return { source, rows: rows.slice(0, 20), ambiguous: byDay.size > rows.length }
}

export async function eodDividends(q: Instrument, o: CorporateOptions, key: string) {
  const ticker = eodTicker(q)
  const raw = await equityJson(
    o.request,
    key,
    { path: 'div/' + ticker },
    { from: new Date(o.now - 5 * 366 * 86400000).toISOString().slice(0, 10) },
  )
  if (!Array.isArray(raw)) return
  const items: DividendNotice[] = []
  const today = exchangeDate(q, o.now)
  for (const row of raw) {
    if (!object(row)) continue
    const { currency } = row,
      exDate = day(row.date),
      perUnit = cash(row.unadjustedValue)
    if (!perUnit || !exDate || (currency !== 'USD' && currency !== 'CNY' && currency !== 'HKD'))
      continue
    const payDate = day(row.paymentDate),
      announced = day(row.declarationDate),
      recordDate = day(row.recordDate)
    if (
      (row.paymentDate && !payDate) ||
      (row.declarationDate && !announced) ||
      (row.recordDate && !recordDate) ||
      (announced && announced > today) ||
      (exDate > today && !announced)
    )
      continue
    items.push({
      currency,
      exDate,
      perUnit,
      announced,
      recordDate,
      payDate,
    })
  }
  return distribution(
    { provider: eodReference(key), href: 'https://eodhd.com/financial-summary/' + ticker },
    items,
  )
}

function dataDate(raw: unknown) {
  if (typeof raw === 'string') return day(raw.replace(/ 00:00:00$/, '').replaceAll('/', '-'))
}
function invalidDate(raw: unknown, parsed: string | undefined) {
  return raw != null && raw !== '' && raw !== '--' && !parsed
}

function eastDates(row: Record<string, unknown>, today: string) {
  const announced = dataDate(row.NOTICE_DATE),
    recordDate = dataDate(row.EQUITY_RECORD_DATE)
  if (
    invalidDate(row.NOTICE_DATE, announced) ||
    (announced && announced > today) ||
    invalidDate(row.EQUITY_RECORD_DATE, recordDate)
  )
    return
  return { announced, recordDate }
}
async function overseas(q: Instrument, o: CorporateOptions) {
  const hk = q.market === 'HK'
  const venue = eastId(q)?.split('.')[0]
  const suffix = hk
    ? 'HK'
    : venue === '105'
      ? 'O'
      : venue === '106'
        ? 'N'
        : venue === '107'
          ? 'A'
          : undefined
  if (!suffix) return
  const id = code(q).replace('.', '_')
  const params = new URLSearchParams({
    reportName: hk ? 'RPT_HKF10_MAIN_DIVBASIC' : 'RPT_USF10_INFO_DIVIDEND',
    columns: 'ALL',
    filter: '(SECURITY_CODE="' + id + '")' + (hk ? '(IS_BFP="0")' : ''),
    pageNumber: '1',
    pageSize: '20',
    source: 'F10',
    client: 'PC',
    sortColumns: 'EX_DIVIDEND_DATE',
    sortTypes: '-1',
  })
  const raw: unknown = JSON.parse(
    await read(o, 'https://datacenter.eastmoney.com/securities/api/data/v1/get?' + params),
  )
  if (
    !object(raw) ||
    raw.success !== true ||
    !object(raw.result) ||
    !Array.isArray(raw.result.data)
  )
    return
  const items: DividendNotice[] = []
  const today = exchangeDate(q, o.now)
  for (const row of raw.result.data) {
    if (
      !object(row) ||
      row.SECUCODE !== id + '.' + suffix ||
      row.SECURITY_CODE !== id ||
      typeof row.PLAN_EXPLAIN !== 'string'
    )
      continue
    const exDate = dataDate(row.EX_DIVIDEND_DATE),
      payDate = dataDate(hk ? row.DIVIDEND_DATE : row.BONUS_PAY_DATE)
    if (!exDate || !payDate) continue
    const dates = eastDates(row, today)
    if (!dates || (exDate > today && !dates.announced)) continue
    if (hk) {
      if (row.IS_BFP !== '0' || q.kind !== 'stock') continue
      const m =
        /^每股派(港币|港元|人民币|美元)([\d.]+)元(\(相当于[^+]+\)|,每股派(港币|港元|人民币|美元)[\d.]+元)*$/.exec(
          row.PLAN_EXPLAIN,
        )
      const perUnit = cash(m?.[2])
      if (!m || !perUnit) continue
      items.push({
        exDate,
        payDate,
        ...dates,
        currency: currencies[m[1]],
        perUnit,
        alternate: !!m[3],
      })
    } else {
      if (row.ASSIGN_TYPE !== 'Cash') continue
      const m = /^每1(股|份|份ADR)派([\d.]+)美元股息$/.exec(row.PLAN_EXPLAIN)
      const perUnit = cash(m?.[2])
      if (!m || !perUnit || (m[1] === '份') !== (q.kind === 'etf')) continue
      items.push({
        exDate,
        payDate,
        ...dates,
        perUnit,
        currency: 'USD',
        adr: m[1] === '份ADR',
      })
    }
  }
  const href =
    'https://emweb.eastmoney.com/' +
    (hk ? 'PC_HKF10/pages/home/' : 'PC_USF10/pages/') +
    'index.html?code=' +
    id +
    '&color=w&type=web'
  return distribution({ provider: '东方财富 · 分红派息', href }, items)
}
export async function eastDividends(q: Instrument, o: CorporateOptions) {
  if (q.market !== 'CN') return overseas(q, o)
  if (q.kind === 'etf') return fundDividends(q, o)
  const params = new URLSearchParams({
    reportName: 'RPT_SHAREBONUS_DET',
    columns: 'ALL',
    filter: '(SECURITY_CODE="' + code(q) + '")',
    pageNumber: '1',
    pageSize: '20',
    sortColumns: 'EX_DIVIDEND_DATE',
    sortTypes: '-1',
  })
  const raw: unknown = JSON.parse(
    await read(o, 'https://datacenter-web.eastmoney.com/api/data/v1/get?' + params),
  )
  if (
    !object(raw) ||
    raw.success !== true ||
    !object(raw.result) ||
    !Array.isArray(raw.result.data)
  )
    return
  const items: DividendNotice[] = []
  const today = exchangeDate(q, o.now)
  for (const row of raw.result.data) {
    if (
      !object(row) ||
      row.SECUCODE !== q.symbol ||
      row.SECURITY_CODE !== code(q) ||
      row.ASSIGN_PROGRESS !== '实施分配'
    )
      continue
    const exDate = dataDate(row.EX_DIVIDEND_DATE),
      perUnit = cash(row.PRETAX_BONUS_RMB, true)
    const dates = eastDates(row, today)
    if (!exDate || !perUnit || !dates) continue
    items.push({
      currency: 'CNY',
      exDate,
      perUnit,
      ...dates,
    })
  }
  return distribution(
    {
      provider: '东方财富 · 实施分配',
      href: 'https://data.eastmoney.com/yjfp/detail/' + code(q) + '.html',
    },
    items,
  )
}

/** Bounded public HTML tables. Never eval scripts or return any markup to the client. */
function table(html: string) {
  return html
    .split(/<tr\b/i)
    .slice(1)
    .flatMap((row) => {
      const last = row.indexOf('</tr>')
      if (last === -1 || last > 5000) return []
      return [
        [...row.slice(0, last).matchAll(/<td\b[^>]*>([^<]*)<\/td>/gi)].map((m) => m[1].trim()),
      ]
    })
}
async function fundDividends(q: Instrument, o: CorporateOptions) {
  const href = 'https://fundf10.eastmoney.com/fhsp_' + code(q) + '.html'
  const html = await read(o, href)
  if (
    !html.match(/<title>([^<]*)<\/title>/i)?.[1].includes('(' + code(q) + ')基金分红') ||
    !html.includes('每10份分红')
  )
    return
  const items: DividendNotice[] = []
  for (const fields of table(html)) {
    if (fields.length !== 5) continue
    const exDate = day(fields[2]),
      payDate = day(fields[4]),
      recordDate = day(fields[1]),
      perUnit = cash(/^每10份派现金([\d.]+)元$/.exec(fields[3])?.[1], true)
    if (!exDate || !payDate || !perUnit || invalidDate(fields[1], recordDate)) continue
    items.push({ currency: 'CNY', exDate, perUnit, recordDate, payDate })
  }
  return distribution({ provider: '天天基金 · 分红送配', href }, items)
}

function hkDate(raw: string) {
  return day(raw.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, '$3-$2-$1'))
}
const currencies: Record<string, Currency> = {
  港币: 'HKD',
  港元: 'HKD',
  美元: 'USD',
  人民币: 'CNY',
}
export async function etnetDividends(q: Instrument, o: CorporateOptions) {
  const href = 'https://www.etnet.com.hk/www/sc/stocks/realtime/quote_dividend.php?code=' + code(q)
  const html = await read(o, href, 360000)
  if (
    !html
      .match(/<title>([^<]*)<\/title>/i)?.[1]
      .trim()
      .startsWith(code(q) + ' ') ||
    !html.includes('派送日') ||
    !html.includes('除净日')
  )
    return
  const items: DividendNotice[] = []
  const today = exchangeDate(q, o.now)
  for (const fields of table(html)) {
    if (fields.length !== 7) continue
    const exDate = hkDate(fields[3]),
      announced = hkDate(fields[0]),
      payDate = hkDate(fields[6])
    const m =
      /^([第一二三四次中期末特别额外终年度季度股分红]*息)(港元|美元|人民币)\s*([\d.]+)(\s*或.+)?$/.exec(
        fields[2],
      )
    const perUnit = cash(m?.[3])
    if (!m || !exDate || !payDate || !perUnit) continue
    if (invalidDate(fields[0], announced) || (announced ? announced > today : exDate > today))
      continue
    items.push({
      currency: currencies[m[2]],
      exDate,
      perUnit,
      payDate,
      announced,
      alternate: !!m[4],
    })
  }
  return distribution({ provider: '经济通 · 派息记录', href }, items)
}
