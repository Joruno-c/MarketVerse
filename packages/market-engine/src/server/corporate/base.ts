import { restrictedUSCounter, type Instrument } from '@marketverse/shared'
import { z } from 'zod'

export interface CorporateOptions {
  now: number
  request: typeof fetch
  eod?: string
  corporateEod?: boolean
  tencent?: boolean
  eastmoney?: boolean
  etnet?: boolean
  secAgent?: string
}

export const date = z.iso.date()
export function day(raw: unknown) {
  return date.safeParse(raw).data
}

export function validInstrument(q: Instrument) {
  if (!['stock', 'etf'].includes(q.kind) || restrictedUSCounter(q)) return false
  if (q.market === 'US')
    return q.currency === 'USD' && /^[A-Z][A-Z0-9]{0,8}(?:[.-][A-Z])?$/.test(q.symbol)
  if (q.market === 'CN') return q.currency === 'CNY' && /^\d{6}\.(?:SH|SZ|BJ)$/.test(q.symbol)
  return q.market === 'HK' && q.currency === 'HKD' && /^\d{4,5}\.HK$/.test(q.symbol)
}

export function code(q: Instrument) {
  return q.market === 'US' ? q.symbol.replace('-', '.') : q.symbol.split('.')[0].padStart(5, '0')
}
export function eodTicker(q: Instrument) {
  if (q.market === 'US') return q.symbol.replace('.', '-') + '.US'
  if (q.market === 'HK')
    return (
      q.symbol
        .slice(0, -3)
        .padStart(4, '0')
        .replace(/^0(?=\d{4}$)/, '') + '.HK'
    )
  return q.symbol.replace(/\.SH$/, '.SHG').replace(/\.SZ$/, '.SHE')
}
export function eodKey(q: Instrument, o: CorporateOptions) {
  if (o.corporateEod && o.eod && o.eod.toLowerCase() !== 'demo' && !q.symbol.endsWith('.BJ'))
    return o.eod
  if (q.market === 'US' && ['AAPL', 'AMZN', 'TSLA', 'MCD', 'VTI'].includes(q.symbol)) return 'demo'
}
export const eodReference = (key: string) => 'EODHD · ' + (key === 'demo' ? '公开样本' : '授权数据')

/** Only fetch fixed public hosts from validated catalogue symbols. Do not forward errors. */
export async function read(
  o: CorporateOptions,
  url: string,
  bytes = 240_000,
  charset = 'utf-8',
  agent?: string,
) {
  const response = await o.request(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(6500),
    headers: agent ? { 'User-Agent': agent } : undefined,
    credentials: 'omit',
  })
  if (!response.ok || !response.body) {
    await response.body?.cancel()
    throw new Error('数据源暂不可用')
  }
  const d = new TextDecoder(charset, { fatal: true })
  const reader = response.body.getReader()
  let text = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return text + d.decode()
      bytes -= value.byteLength
      if (bytes < 0) throw new Error('响应过大')
      text += d.decode(value, { stream: true })
    }
  } finally {
    await reader.cancel()
  }
}

export function count(x: unknown) {
  const v = typeof x === 'string' && /^\d+(?:\.0+)?$/.test(x) ? Number(x) : x
  if (typeof v === 'number' && Number.isSafeInteger(v) && v > 0) return v
}

export function object(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}
