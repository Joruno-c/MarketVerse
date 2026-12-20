import {
  canCheckSnapshot,
  type MarketCheck,
  type RealRow,
  type WorldItem,
} from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { expectedStockSession } from './ashare'
import { worldText } from './usTransport'
import type { WorldOptions } from './types'

// An explicit action in the local table enables this independent, delayed feed.
// Match the quote to the trading venue as well as the listing and ISO currency.
const suffix = new Map([
  ['NASDAQ', 'OQ'],
  ['NYSE', 'N'],
  ['NYSEAMERICAN', 'AM'],
])
type Session = NonNullable<ReturnType<typeof expectedStockSession>>
const symbol = (i: WorldItem) => (i.market === 'US' ? 'us' + i.symbol : 'hk' + i.ref)
const number = (v: string) => (/^-?\d{1,16}(?:\.\d{1,9})?$/.test(v) ? Number(v) : NaN)

// Percentage changes can use more precision than the displayed USD price.
// Intersect the price, prior and net-change rounding intervals; never compute
// a new percentage or return it as a live change.
function compatibleReturn(last: string, prior: string, movement: string, pct: number) {
  const halfTick = (text: string) => 0.5 * 10 ** -Math.max(2, text.split('.')[1]?.length ?? 0)
  const p = number(prior),
    c = number(last),
    d = number(movement)
  const a = halfTick(prior),
    b = halfTick(last),
    z = halfTick(movement)
  if (p <= a || pct <= -100 || (Math.sign(pct) !== Math.sign(d) && d !== 0 && pct !== 0))
    return false
  const minDelta = Math.max(d - z, c - b - (p + a)),
    maxDelta = Math.min(d + z, c + b - (p - a))
  if (minDelta > maxDelta + 1e-10) return false
  const low = (100 * minDelta) / (p + (minDelta < 0 ? -a : a)),
    high = (100 * maxDelta) / (p + (maxDelta < 0 ? a : -a))
  return pct >= low - 0.005001 && pct <= high + 0.005001
}
const nameKey = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
// A ticker can be reassigned. The provider uses abbreviated display names.
// Reject a different issuer stem even when the code and venue both match.
function agreesWithIssuer(i: WorldItem, short: string, english: string) {
  const company = nameKey(i.name),
    label = nameKey(english)
  if (!company || !label || !/[a-z]/.test(label)) return false
  if (i.market === 'HK') {
    if (i.alias && i.alias === short) return true
    return (
      label.length >= 5 &&
      (company.startsWith(label) ||
        label.startsWith(company) ||
        (company.length >= 8 && label.startsWith(company.slice(0, 8))))
    )
  }
  const stem = label.slice(0, 8)
  return stem.length >= 3 && company.startsWith(stem)
}

function read(i: WorldItem, f: string[], hours: Session, now: number): RealRow | undefined {
  const us = i.market === 'US'
  if (
    us
      ? f.length !== 73 ||
        f[0] !== '200' ||
        f[2] !== i.symbol + '.' + suffix.get(i.exchange) ||
        f[35] !== 'USD' ||
        f[56] !== 'GP'
      : f.length !== 78 ||
        f[0] !== '100' ||
        f[2] !== i.ref ||
        f[75] !== 'HKD' ||
        f[63] !== 'GP' ||
        f[76] !== '1'
  )
    return

  const day = new Date(hours.day).toISOString().slice(0, 10)
  if (
    !canCheckSnapshot(i, day) ||
    !f[1]?.trim() ||
    !f[46]?.trim() ||
    !agreesWithIssuer(i, f[1], f[46])
  )
    return
  const at = f[30]
  if (
    !at.startsWith((us ? day : day.replaceAll('-', '/')) + ' ') ||
    !/^\d{4}[-/]\d\d[-/]\d\d [01]\d:[0-5]\d:[0-5]\d$/.test(at)
  )
    return
  const [h, m, s] = at.slice(11).split(':').map(Number)
  // Both markets open at 09:30 local. The calendar already applies DST,
  // short sessions and holidays. Do not invent a UTC instant for a daily bar.
  const time = hours.open + ((h * 60 + m - 570) * 60 + s) * 1000
  if (time < hours.open || time > now || time > hours.close + (us ? 900_000 : 0)) return

  const [price, previous, open, volume, delta, pct, high, low, shares, amount] = [
    3, 4, 5, 6, 31, 32, 33, 34, 36, 37,
  ].map((n) => number(f[n]))
  if (
    ![price, previous, open, high, low].every((v) => v > 0 && v < 1e9) ||
    Math.min(open, price) < low ||
    Math.max(open, price) > high ||
    !Number.isSafeInteger(volume) ||
    volume <= 0 ||
    shares !== volume ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount / volume < low * 0.995 ||
    amount / volume > high * 1.005 ||
    !Number.isFinite(delta) ||
    !Number.isFinite(pct) ||
    Math.abs(price - previous - delta) > 0.00051 ||
    !compatibleReturn(f[3], f[4], f[31], pct)
  )
    return

  // Preserve earlier conflicts between different reference-close conventions.
  // A valid independent price is not sufficient to infer a comparable return.
  const hint = i.hkIndication
  if (hint?.date === day && Math.abs(price - hint.price) > 0.00001) return
  return {
    id: i.id,
    mode: 'delayed',
    price,
    timestamp: new Date(time).toISOString(),
    source: us ? '腾讯财经 · 美股延迟快照' : '腾讯财经 · 港股延迟快照',
    volume,
  }
}

export function parseSnapshots(items: WorldItem[], text: string, now: number) {
  if (!items.length || items.length > 50) return []
  const market = items[0].market
  if (market !== 'US' && market !== 'HK') return []
  const hours = expectedStockSession(market, now)
  if (!hours) return []
  const names = new Map(items.map((i) => [symbol(i), i]))
  if (names.size !== items.length || items.some((i) => i.market !== market)) return []
  const matches = new Map<string, RealRow | undefined>()
  for (const line of text.split(/\r?\n/)) {
    const pair = /^v_((?:us[A-Z][A-Z0-9]{0,8}|hk\d{5}))="([^"\r\n]{1,2048})";$/.exec(line.trim())
    if (!pair) continue
    const item = names.get(pair[1])
    if (!item) continue
    // Duplicate lines, even with different timestamps, invalidate that symbol.
    matches.set(
      item.id,
      matches.has(item.id) ? undefined : read(item, pair[2].split('~'), hours, now),
    )
  }
  return [...matches.values()].filter((r): r is RealRow => !!r)
}

export async function checkSnapshots(
  market: MarketCheck['market'],
  cursor: number,
  items: WorldItem[],
  options: WorldOptions,
): Promise<MarketCheck> {
  if (options.tencent !== true) throw new ProviderError('unconfigured')
  const hours = expectedStockSession(market, options.now)
  if (!hours) throw new ProviderError('unsupported')
  const day = new Date(hours.day).toISOString().slice(0, 10)
  const eligible = items.filter((i) => i.market === market && canCheckSnapshot(i, day))
  const result: MarketCheck = {
    market,
    cursor,
    day,
    rows: [],
    eligible: eligible.length,
    attempted: 0,
    partial: false,
  }
  const start = Date.now()
  for (let at = 0; at < Math.min(eligible.length, 300); at += 50) {
    const chunk = eligible.slice(at, at + 50)
    const url = new URL('https://qt.gtimg.cn/q=' + chunk.map(symbol).join(','))
    try {
      const text = await worldText(options, url, {
        pace: 1500,
        maxBytes: 256 * 1024,
        encoding: 'gb18030',
        pauseOnForbidden: true,
      })
      const now = options.now + Date.now() - start
      if (expectedStockSession(market, now)?.day !== hours.day) throw new ProviderError('offline')
      if (!/^v_(?:us|hk|pv_none)/m.test(text)) throw new ProviderError('offline')
      result.rows.push(...parseSnapshots(chunk, text, now))
      result.attempted += chunk.length
    } catch (e) {
      options.signal?.throwIfAborted()
      if (!result.attempted) throw e
      break
    }
  }
  result.partial = result.attempted < result.eligible
  return result
}
