import type { WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { marketSession } from '../../session'
import { mainlandAsset } from './mainland'
import { hkCloseDay } from './hkex'
import { beijingShareNote } from './beijingShares'
import { parseDay, positive, record, safeLabel, worldJson } from './usTransport'
import type { WorldOptions } from './types'

const listing = ['ts_code', 'symbol', 'name', 'industry', 'exchange', 'list_status', 'list_date']
const daily = ['ts_code', 'trade_date', 'close', 'pre_close', 'change', 'pct_chg']
const hour = 3600_000,
  day = 24 * hour
export function chinaCloseDay(now: number) {
  const today = Math.floor((now + 8 * hour) / day) * day
  if (marketSession('CN', today + 2 * hour) === 'Unknown') return
  for (let i = 0; i < 16; i++) {
    const at = today - i * day
    if (marketSession('CN', at + 2 * hour) === 'Open' && now >= at + 8 * hour)
      return new Date(at).toISOString().slice(0, 10).replaceAll('-', '')
  }
}
async function query(
  o: WorldOptions,
  api: 'stock_basic' | 'daily' | 'hk_daily' | 'daily_basic',
  params: Record<string, string>,
  fields: string[],
  extra: string[] = [],
) {
  if (!o.hk?.trim() || !(api === 'hk_daily' ? o.tushareHKWorld : o.tushareWorld))
    throw new ProviderError('unconfigured')
  if (api === 'daily_basic' && (!o.tushareBJShares || o.eastmoney))
    throw new ProviderError('unconfigured')
  const selected = [...fields, ...extra]
  const body = JSON.stringify({
    api_name: api,
    token: o.hk.trim(),
    params,
    fields: selected.join(','),
  })
  const request: typeof fetch = (url, init) => o.request(url, { ...init, method: 'POST', body })
  const raw = await worldJson({ ...o, request }, new URL('https://api.tushare.pro/'), {
    pace: 1500,
    maxBytes: 2 * 1024 * 1024,
    headers: { 'Content-Type': 'application/json' },
  })
  if (
    !record(raw) ||
    raw.code !== 0 ||
    !record(raw.data) ||
    !Array.isArray(raw.data.fields) ||
    !Array.isArray(raw.data.items) ||
    raw.data.items.length > 6000 ||
    !raw.data.items.length
  )
    throw new ProviderError('offline')
  const keys = raw.data.fields
  if (
    keys.length !== new Set(keys).size ||
    !keys.every((key) => selected.includes(key)) ||
    !fields.every((f) => keys.includes(f))
  )
    throw new ProviderError('offline')
  // An invalid supplemental batch must never discard a valid listing or
  // price from the original two calls. Strip all corroborating columns so
  // that a malformed duplicate cannot accidentally validate another row.
  const malformed = raw.data.items.some((row) => !Array.isArray(row) || row.length !== keys.length)
  if (malformed && api === 'daily_basic') throw new ProviderError('offline')
  return raw.data.items.flatMap((row) =>
    Array.isArray(row) && row.length === keys.length
      ? [
          Object.fromEntries(
            keys.flatMap((key, i) => (malformed && extra.includes(key) ? [] : [[key, row[i]]])),
          ) as Record<string, unknown>,
        ]
      : [],
  )
}
function dateOf(v: unknown, now: number) {
  if (typeof v !== 'string' || !/^\d{8}$/.test(v)) return
  return parseDay(v.slice(0, 4) + '-' + v.slice(4, 6) + '-' + v.slice(6), now)
}

/** Two authorized market-wide calls, plus one separately opted-in share table.
 * No user-supplied symbol or portfolio is forwarded. */
export async function beijingTushare(o: WorldOptions, sector: (text: string) => string) {
  const shares = o.tushareBJShares && !o.eastmoney
  const list = await query(
    o,
    'stock_basic',
    { exchange: 'BSE', list_status: 'L' },
    listing,
    shares ? ['market', 'curr_type', 'delist_date'] : [],
  )
  const items = new Map<string, WorldItem>()
  const seen = new Set<string>()
  const date = chinaCloseDay(o.now)
  const listed = new Map<string, string>()
  for (const row of list) {
    const code = row.symbol,
      name = safeLabel(row.name, 80)
    if (
      row.exchange !== 'BSE' ||
      row.list_status !== 'L' ||
      typeof code !== 'string' ||
      !/^92\d{4}$/.test(code) ||
      row.ts_code !== code + '.BJ' ||
      !name ||
      !dateOf(row.list_date, o.now + 8 * hour)
    )
      continue
    if (seen.has(code)) {
      items.delete(code)
      continue
    }
    seen.add(code)
    const item = mainlandAsset('bj', code, name)
    if (!item) continue
    const industry = safeLabel(row.industry, 60)
    if (industry && !/^[-—]+$/.test(industry)) {
      item.industry = industry
      item.sector = sector(industry)
    }
    item.note = 'Tushare 在市名单 · 暂无当日收盘价'
    items.set(code, item)
    listed.set(code, String(row.list_date))
  }
  if (!items.size) throw new ProviderError('offline')
  let priced = 0,
    limited = false
  let shareNote: string | undefined
  if (date) {
    try {
      const rows = await query(
        o,
        'daily',
        { trade_date: date },
        daily,
        shares ? ['vol', 'amount', 'open', 'high', 'low'] : [],
      )
      const at = dateOf(date, o.now)!
      const timestamp = new Date(at * 1000 + 7 * hour).toISOString()
      const used = new Set<string>()
      limited = rows.length >= 6000
      for (const row of rows) {
        const ref = row.ts_code
        if (typeof ref !== 'string' || !/^92\d{4}\.BJ$/.test(ref) || row.trade_date !== date)
          continue
        const code = ref.slice(0, 6),
          item = items.get(code)
        if (!item || listed.get(code)! > date) continue
        if (used.has(code)) {
          if (item.quote) {
            delete item.quote
            item.note = '同日记录重复，未采用'
            priced--
          }
          continue
        }
        used.add(code)
        const price = positive(row.close),
          base = positive(row.pre_close)
        if (!price || price >= 1e9) continue
        const pct = row.pct_chg,
          change = row.change
        item.quote = {
          id: item.id,
          source: 'Tushare · 北交所未复权收盘',
          mode: 'delayed',
          price,
          timestamp,
          change:
            base && typeof pct === 'number' && Number.isFinite(pct) && pct > -100 ? pct : undefined,
          absoluteChange:
            base && typeof change === 'number' && Number.isFinite(change) ? change : undefined,
        }
        delete item.note
        priced++
      }
      if (shares)
        shareNote = await beijingShareNote(o, date, items, list, rows, () =>
          query(o, 'daily_basic', { trade_date: date }, [
            'ts_code',
            'trade_date',
            'close',
            'total_share',
            'total_mv',
          ]),
        )
    } catch {
      o.signal?.throwIfAborted()
    }
  }
  return { items, date, priced, partial: limited || !priced, shareNote }
}

export async function hongKongTushare(items: Map<string, WorldItem>, o: WorldOptions) {
  if (!o.hk?.trim() || !o.tushareHKWorld) throw new ProviderError('unconfigured')
  const today = Math.floor((o.now + 8 * hour) / day) * day
  const date = hkCloseDay(o.now < today + 10 * hour ? today - 1 : o.now)
  if (!date) throw new ProviderError('unsupported')
  const key = date.replaceAll('-', '')
  const rows = await query(o, 'hk_daily', { trade_date: key }, [...daily, 'vol'])
  if (rows.length > 5000) throw new ProviderError('offline')
  const at = Date.parse(date)
  const timestamp = new Date(
    at + (marketSession('HK', at + 6 * hour) === 'Open' ? 8 : 4) * hour,
  ).toISOString()
  const valid = new Map<string, WorldItem>(),
    seen = new Set<string>()
  for (const row of rows) {
    const ref = row.ts_code
    if (typeof ref !== 'string' || !/^\d{5}\.HK$/.test(ref) || row.trade_date !== key) continue
    const code = ref.slice(0, 5),
      item = items.get(code)
    if (
      !item ||
      item.kind !== 'stock' ||
      item.currency !== 'HKD' ||
      item.market !== 'HK' ||
      item.ref !== code ||
      item.quote
    )
      continue
    if (seen.has(code)) {
      valid.delete(code)
      continue
    }
    seen.add(code)
    const price = positive(row.close),
      base = positive(row.pre_close)
    if (!price || price >= 1e9) continue
    const pct = row.pct_chg,
      change = row.change,
      v = row.vol
    valid.set(code, {
      ...item,
      quote: {
        id: item.id,
        source: 'Tushare · 港股未复权收盘',
        mode: 'delayed',
        price,
        timestamp,
        volume: typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : undefined,
        change:
          base && typeof pct === 'number' && Number.isFinite(pct) && pct > -100 ? pct : undefined,
        absoluteChange:
          base && typeof change === 'number' && Number.isFinite(change) ? change : undefined,
      },
    })
  }
  for (const [code, item] of valid) items.set(code, item)
  return { date, priced: valid.size, partial: rows.length === 5000 || !valid.size }
}
