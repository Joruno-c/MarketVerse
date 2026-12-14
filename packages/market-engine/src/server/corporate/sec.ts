import type { CapitalSnapshot, Instrument } from '@marketverse/shared'
import { count, day, object, read, type CorporateOptions } from './base'

function directory(raw: unknown) {
  if (!object(raw) || !Array.isArray(raw.fields) || !Array.isArray(raw.data)) return
  const symbol = raw.fields.indexOf('ticker'),
    id = raw.fields.indexOf('cik')
  if (symbol < 0 || id < 0) return
  const rows = new Map<string, number>()
  for (const row of raw.data) {
    if (!Array.isArray(row)) continue
    const ticker = row[symbol],
      cik = count(row[id])
    if (!cik || cik >= 1e10 || typeof ticker !== 'string') continue
    rows.set(ticker, rows.has(ticker) ? 0 : cik)
  }
  return rows
}

const tag = 'EntityCommonStockSharesOutstanding'
export function filedCapital(raw: unknown, cik: number, now: number): CapitalSnapshot | undefined {
  if (
    !object(raw) ||
    Number(raw.cik) !== cik ||
    raw.taxonomy !== 'dei' ||
    raw.tag !== tag ||
    !object(raw.units) ||
    !Array.isArray(raw.units.shares)
  )
    return
  const facts = new Map<string, number>()
  for (const row of raw.units.shares) {
    if (!object(row)) continue
    const date = day(row.end),
      filed = day(row.filed),
      qty = count(row.val)
    if (!date || !filed || !qty || date > filed || Date.parse(filed) > now) continue
    facts.set(date, facts.has(date) && facts.get(date) !== qty ? 0 : qty)
  }
  const date = [...facts.keys()].sort().at(-1)
  const total = date && facts.get(date)
  if (!date || !total) return
  return {
    date,
    total,
    asOf: 'filing',
    unit: '股',
    source: { provider: 'SEC · EDGAR', href: concept(cik) },
  }
}
function concept(cik: number) {
  return (
    'https://data.sec.gov/api/xbrl/companyconcept/CIK' +
    String(cik).padStart(10, '0') +
    '/dei/' +
    tag +
    '.json'
  )
}

// One shared catalogue per local service. An explicit contact is required by SEC fair-access policy.
export class Sec {
  private tickers?: { until: number; result: Promise<Map<string, number> | undefined> }
  private next = 0
  private async get(o: CorporateOptions, url: string): Promise<unknown> {
    const time = Date.now()
    if (time < this.next) throw new Error('稍后重试')
    this.next = time + 300
    const response = await read(o, url, 2_500_000, 'utf-8', o.secAgent)
    return JSON.parse(response)
  }
  async capital(q: Instrument, o: CorporateOptions) {
    if (
      q.market !== 'US' ||
      q.kind !== 'stock' ||
      !o.secAgent ||
      !/^[\x20-\x7E]{4,200}$/.test(o.secAgent) ||
      !o.secAgent.includes('@')
    )
      return
    if (!this.tickers || o.now >= this.tickers.until) {
      const result = this.get(o, 'https://www.sec.gov/files/company_tickers_exchange.json').then(
        directory,
      )
      this.tickers = { until: o.now + 86400000, result }
      result.catch(() => {
        if (this.tickers?.result === result) this.tickers.until = o.now + 60000
      })
    }
    const rows = await this.tickers.result
    const cik = rows?.get(q.symbol.replace('.', '-'))
    if (!cik) return
    const wait = this.next - Date.now()
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, Math.min(350, wait)))
    return filedCapital(await this.get(o, concept(cik)), cik, o.now)
  }
}
