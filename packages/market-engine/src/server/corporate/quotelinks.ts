import type { CapitalSnapshot, Instrument } from '@marketverse/shared'
import { count, day, object, read, type CorporateOptions } from './base'

const profile = (symbol: string) => 'https://api.quotelinks.com/v1/company/' + symbol
export function issuerCapital(
  raw: unknown,
  symbol: string,
  now: number,
): CapitalSnapshot | undefined {
  if (
    !object(raw) ||
    !count(raw.cik) ||
    raw.symbol !== symbol ||
    !Array.isArray(raw.tickers) ||
    !raw.tickers.some((t) => object(t) && t.symbol === symbol) ||
    !object(raw.shares_outstanding)
  )
    return
  const total = count(raw.shares_outstanding.value)
  const date = day(raw.shares_outstanding.date)
  if (!date || Date.parse(date) > now || !total) return
  return {
    total,
    date,
    unit: '股',
    asOf: 'filing',
    source: { provider: 'Quotelinks · SEC', href: profile(symbol) },
  }
}

// The unauthenticated profile API is limited to two requests/second per IP.
// Reserve slots across both gateway instances. No crawling, retries or shared data service.
let next = 0
let pause = 0
export async function quotelinksCapital(q: Instrument, o: CorporateOptions) {
  if (q.market !== 'US' || q.kind !== 'stock') return
  const ts = Date.now()
  if (ts < pause || next - ts > 1200) return
  const start = Math.max(ts, next)
  next = start + 560
  if (start > ts) await new Promise((resolve) => setTimeout(resolve, start - ts))
  if (Date.now() < pause) return
  const request: typeof fetch = async (url, init) => {
    const res = await o.request(url, init)
    if (res.status === 429) {
      const retry = res.headers.get('retry-after')
      const ms =
        retry && /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry ?? '')
      pause = Math.max(pause, Date.now() + 60000, Number.isFinite(ms) ? ms : 0)
    }
    return res
  }
  const symbol = q.symbol.replace('.', '-')
  const data: unknown = JSON.parse(await read({ ...o, request }, profile(symbol), 64000))
  return issuerCapital(data, symbol, o.now)
}
