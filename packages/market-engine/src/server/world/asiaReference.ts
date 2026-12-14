import type { WorldItem } from '@marketverse/shared'
import type { WorldOptions } from './types'
import { marketSession } from '../../session'
import { ProviderError } from '../../provider'
import { worldText } from './usTransport'
import { hkCloseDay } from './hkex'

const primary = 'ftse-greater-china-etf'
const technology = 'hang-seng-tech-etf'
const backup = ['msci-china-etf', 'hang-seng-high-dividend-yield-etf', 'hang-seng-esg-etf']
const hour = 3600_000
type Table = { date: string; stamp: string; prices: Map<string, number> }

function positive(raw: string) {
  if (!/^(?:\d{1,15}|\d{1,3}(?:,\d{3}){1,4})(?:\.\d{1,8})?$/.test(raw)) return
  const n = Number(raw.replaceAll(',', ''))
  return n > 0 && n <= Number.MAX_SAFE_INTEGER ? n : undefined
}
/** Use only the HKD market price printed in the public daily holdings table.
 * Fund shares and market values validate the row, never supply market volume,
 * issuer capitalisation, dividend information or a derived unit price. */
export function hkReferenceTable(html: string, now: number): Table {
  const start = html.indexOf('id="holdingsList"')
  const before = html.lastIndexOf("data-zrcheck='holdings-daily-asofdate'", start)
  const end = html.indexOf('</table>', start)
  if (before < 0 || start <= before || end <= start || start - before > 40000)
    throw new ProviderError('offline')
  const day = html
    .slice(before, start)
    .match(
      /^data-zrcheck='holdings-daily-asofdate'>As of (\d{1,2} [A-Z][a-z]{2} \d{4})<\/small>/,
    )?.[1]
  const at = Date.parse((day ?? '') + ' 00:00:00 GMT')
  const last = hkCloseDay(now)
  if (
    !last ||
    !day ||
    !Number.isFinite(at) ||
    at > Date.parse(last) ||
    now - at > 8 * 24 * hour ||
    marketSession('HK', at + 2 * hour) !== 'Open' ||
    new Date(at).getUTCDate() !== Number(day.split(' ')[0])
  )
    throw new ProviderError('offline')
  const stamp = new Date(
    at + (marketSession('HK', at + 6 * hour) === 'Open' ? 8 : 4) * hour,
  ).toISOString()
  const body = html.slice(start, end)
  const columns = Array.from(body.matchAll(/<th\b[^>]*>([^<>]*)<\/th>/g), (m) => m[1].trim())
  if (
    columns.length !== 7 ||
    columns[1] !== 'Exchange Ticker' ||
    columns[2] !== 'Exchange' ||
    columns[3] !== 'Market Price (in HKD)' ||
    columns[4] !== 'Number of Shares Held' ||
    columns[5] !== 'Market Value (in HKD)'
  )
    throw new ProviderError('offline')
  const prices = new Map<string, number>(),
    seen = new Set<string>()
  for (const [, line] of body.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)) {
    const fields = Array.from(line.matchAll(/<td\b[^>]*>([^<>]*)<\/td>/g), (m) => m[1].trim())
    if (fields.length !== 7 || fields[2] !== 'Hong Kong') continue
    const match = fields[1].match(/^(\d{1,5}) HK$/)
    if (!match) continue
    const code = match[1].padStart(5, '0')
    if (seen.has(code)) {
      prices.delete(code)
      continue
    }
    seen.add(code)
    const price = positive(fields[3]),
      quantity = positive(fields[4]),
      amount = positive(fields[5])
    if (!price || !quantity || !amount || !Number.isSafeInteger(quantity) || price > 1e7) continue
    const tolerance = Math.min(0.0051 * quantity + 0.01, amount * 0.02)
    if (Math.abs(price * quantity - amount) > tolerance) continue
    prices.set(code, price)
  }
  if (!prices.size) throw new ProviderError('offline')
  return { date: new Date(at).toISOString().slice(0, 10), stamp, prices }
}
export async function loadHkReferences(items: Map<string, WorldItem>, o: WorldOptions) {
  const priced = new Map<string, { stamp: string; price: number }>()
  const conflicts = new Map<string, string>()
  // The broad fund normally covers most HK listings in the backup reports.
  // Only read those after a failed primary and a working secondary request.
  const funds = [primary, technology]
  let primaryMatched = false
  let partial = false
  for (const fund of funds) {
    const url = new URL('https://www.globalxetfs.com.hk/funds/' + fund + '/')
    try {
      const table = hkReferenceTable(
        await worldText(o, url, { pace: 1600, maxBytes: 3 * 1024 * 1024 }),
        o.now,
      )
      for (const [code, price] of table.prices) {
        const item = items.get(code)
        if (
          !item ||
          item.quote ||
          item.market !== 'HK' ||
          item.currency !== 'HKD' ||
          item.exchange !== 'HKEX' ||
          item.kind !== 'stock' ||
          item.ref !== code
        )
          continue
        const old = priced.get(code)
        if ((conflicts.get(code) ?? '') >= table.stamp) continue
        if (!old || old.stamp < table.stamp) priced.set(code, { stamp: table.stamp, price })
        else if (old.stamp === table.stamp && old.price !== price) {
          priced.delete(code)
          conflicts.set(code, table.stamp)
        }
      }
      if (fund === primary) primaryMatched = priced.size > 0
      if (fund === technology && !primaryMatched) funds.push(...backup)
    } catch (e) {
      o.signal?.throwIfAborted()
      partial = true
      if (e instanceof ProviderError && (e.code === 'unconfigured' || e.code === 'throttled')) break
    }
  }
  const dates = new Set<string>()
  for (const [code, { stamp, price }] of priced) {
    const item = items.get(code)!
    dates.add(stamp.slice(0, 10))
    items.set(code, {
      ...item,
      quote: {
        id: item.id,
        price,
        timestamp: stamp,
        mode: 'delayed',
        source: 'Global X · 基金持仓表参考市价',
      },
    })
  }
  return {
    priced: priced.size,
    dates: [...dates].sort(),
    partial: partial || !priced.size,
  }
}
