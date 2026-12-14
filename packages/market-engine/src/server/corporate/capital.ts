import type { CapitalSnapshot, Instrument } from '@marketverse/shared'
import { equityJson } from '../equitiesHttp'
import {
  code,
  count,
  day,
  eodReference,
  eodTicker,
  object,
  read,
  type CorporateOptions,
} from './base'

const ny = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: '2-digit',
  hourCycle: 'h23',
})

function localTimestamp(raw: string, q: Instrument) {
  const formatted =
    q.market === 'CN'
      ? raw.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3 $4:$5:$6')
      : raw.replaceAll('/', '-')
  if (!/^\d{4}-\d\d-\d\d [012]\d:[0-5]\d:[0-5]\d$/.test(formatted) || !day(formatted.slice(0, 10)))
    return NaN
  const t = Date.parse(formatted.replace(' ', 'T') + 'Z')
  if (q.market !== 'US') return t - 8 * 3600000
  // Pick the New York UTC offset in effect for the exchange session.
  const noon = Date.parse(formatted.slice(0, 10) + 'T17:00Z')
  return t + (17 - Number(ny.format(noon))) * 3600000
}

type Raw = {
  source: CapitalSnapshot['source']
  time: number
  total: unknown
  float: unknown
  rawVolume: unknown
  percentage: unknown
  scale: 1 | 100
  denominator: 'total' | 'float'
}

function snapshot(q: Instrument, o: CorporateOptions, row: Raw): CapitalSnapshot | undefined {
  const { source, time, scale, denominator } = row
  const total = count(row.total),
    float = q.kind === 'stock' ? count(row.float) : undefined
  if (
    !total ||
    (float && float > total) ||
    !Number.isSafeInteger(time) ||
    time < o.now - 14 * 86400000 ||
    time > o.now + 60000
  )
    return
  const timestamp = new Date(time).toISOString()
  const result: CapitalSnapshot = {
    source,
    date: timestamp.slice(0, 10),
    asOf: 'quote',
    unit: q.kind === 'etf' ? '份' : '股',
    total,
    float,
  }
  const qty =
    row.rawVolume === 0 || row.rawVolume === '0' || row.rawVolume === '0.0'
      ? 0
      : count(row.rawVolume)
  if (qty === undefined || !Number.isSafeInteger(qty * scale)) return result
  const shares = denominator === 'total' ? total : float
  const volume = qty * scale
  const raw = row.percentage
  const pct =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && /^\d+(\.\d+)?$/.test(raw)
        ? Number(raw)
        : undefined
  if (!shares) return result
  // Refuse ambiguous quantities, including hundreds-vs-units and alternate classes.
  if (pct === undefined) {
    if (q.kind !== 'etf' || q.market !== 'US' || source.provider !== '腾讯证券') return result
  } else if (!Number.isFinite(pct) || pct < 0 || Math.abs((100 * volume) / shares - pct) > 0.005001)
    return result
  result.activity = { timestamp, volume, scale, denominator, percentage: pct }
  return result
}

export function eastId(q: Instrument) {
  const id = code(q).replace('.', '_')
  if (q.market === 'CN') return (q.symbol.endsWith('.SH') ? '1.' : '0.') + id
  if (q.market === 'HK') return '116.' + id
  if (q.ref && ['105', '106', '107'].some((k) => q.ref === k + '.' + id)) return q.ref
  const market = q.exchange.toUpperCase()
  if (market.includes('NASDAQ')) return '105.' + id
  if (/ARCA|AMEX|NYSE AMERICAN|NYSEAMERICAN|BATS|CBOE/.test(market)) return '107.' + id
  if (market === 'NYSE') return '106.' + id
}

export async function eastCapital(q: Instrument, o: CorporateOptions) {
  const secid = eastId(q)
  if (!secid) return
  const raw: unknown = JSON.parse(
    await read(
      o,
      'https://push2delay.eastmoney.com/api/qt/stock/get?secid=' +
        secid +
        '&fields=f47,f57,f59,f84,f85,f86,f168&fltt=2',
      16384,
    ),
  )
  if (!object(raw) || raw.rc !== 0 || !object(raw.data)) return
  const d = raw.data
  if (d.f57 !== secid.slice(secid.indexOf('.') + 1) || typeof d.f86 !== 'number') return
  return snapshot(q, o, {
    source: {
      provider: '东方财富',
      href:
        'https://quote.eastmoney.com/' +
        (q.market === 'CN' ? q.symbol.slice(-2).toLowerCase() : q.market.toLowerCase() + '/') +
        code(q) +
        '.html',
    },
    time: d.f86 * 1000,
    total: d.f84,
    float: d.f85,
    rawVolume: d.f47,
    percentage: d.f168,
    scale: q.market === 'CN' ? 100 : 1,
    denominator: q.kind === 'etf' ? 'total' : 'float',
  })
}

export async function tencentCapital(q: Instrument, o: CorporateOptions) {
  const prefix =
    q.market === 'US' ? 'us' : q.market === 'HK' ? 'hk' : q.symbol.slice(-2).toLowerCase()
  const symbol = code(q)
  const key = prefix + symbol
  const raw = await read(o, 'https://qt.gtimg.cn/q=' + key, 16384, 'gb18030')
  const fields = raw.trim().split('"')
  if (fields.length !== 3 || fields[0] !== 'v_' + key + '=' || fields[2] !== ';') return
  const f = fields[1].split('~')
  const etf = q.kind === 'etf'
  const source = { provider: '腾讯证券', href: 'https://gu.qq.com/' + key }
  const time = localTimestamp(f[30] ?? '', q)
  if (q.market === 'US') {
    if (
      f[2]?.replace(/\.(OQ|N|AM)$/, '') !== symbol ||
      f[35] !== 'USD' ||
      f[56] !== (etf ? 'GP-ETF' : 'GP')
    )
      return
    return snapshot(q, o, {
      source,
      time,
      total: f[etf ? 71 : 62],
      float: f[63],
      rawVolume: f[6],
      percentage: f[38],
      scale: 1,
      denominator: 'total',
    })
  }
  if (f[2] !== symbol) return
  if (q.market === 'HK') {
    if (f[75] !== 'HKD' || f[63] !== (etf ? 'GP-FUND' : 'GP')) return
    return snapshot(q, o, {
      source,
      time,
      total: f[69],
      float: f[70],
      rawVolume: f[6],
      percentage: f[59],
      scale: 1,
      denominator: etf ? 'total' : 'float',
    })
  }
  if (f[82] !== 'CNY' || !(etf ? f[61] === 'ETF' : /^GP(?:-A(?:-KCB)?)?$/.test(f[61]))) return
  // STAR Market is quoted in individual shares on this feed, not 100-share lots.
  return snapshot(q, o, {
    source,
    time,
    total: f[73],
    float: f[72],
    rawVolume: f[6],
    percentage: f[38],
    scale: f[61] === 'GP-A-KCB' ? 1 : 100,
    denominator: etf ? 'total' : 'float',
  })
}

export async function eodCapital(
  q: Instrument,
  o: CorporateOptions,
  key: string,
): Promise<CapitalSnapshot | undefined> {
  if (q.kind !== 'stock') return
  const ticker = eodTicker(q)
  const raw = await equityJson(
    o.request,
    key,
    { path: 'fundamentals/' + ticker },
    {
      filter:
        'General::Code,General::UpdatedAt,SharesStats::SharesOutstanding,SharesStats::SharesFloat',
    },
  )
  if (!object(raw) || raw['General::Code'] !== ticker.split('.')[0]) return
  const total = count(raw['SharesStats::SharesOutstanding']),
    float = count(raw['SharesStats::SharesFloat'])
  const date = day(raw['General::UpdatedAt'])
  if (!total || !date || Date.parse(date) > o.now + 86400000) return
  return {
    source: { provider: eodReference(key), href: 'https://eodhd.com/financial-summary/' + ticker },
    date,
    asOf: 'updated',
    unit: '股',
    total,
    float: float && float <= total ? float : undefined,
  }
}
