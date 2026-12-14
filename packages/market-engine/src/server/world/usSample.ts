import { parquetMetadata, parquetReadObjects } from 'hyparquet'
import type { RealRow, WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { usCloseTime as closingTime } from './usSession'
import { plain } from './usQuotes'
import { ascHistory, parseDay, record, worldBytes, worldJson } from './usTransport'
import type { WorldOptions } from './types'

const HOUR = 3600_000,
  DAY = 24 * HOUR
const iso = (day: number) => new Date(day).toISOString().slice(0, 10)
const objectOrigin = 'https://e658156947fdd29fed35633bcb898127.r2.cloudflarestorage.com'
type Asset = 'stock' | 'etf'
type Bar = { price: number; volume?: number }
type Data = Map<string, Bar>
type Daily = { date: number; values: Data }
type Sample = { latest: Daily; previous?: Daily; at: number }
const cache = new WeakMap<typeof fetch, Partial<Record<Asset, Sample>>>()

export function sampleDays(now: number) {
  const days: number[] = []
  const today = Math.floor(now / DAY) * DAY
  for (let i = 0; i < 7 && days.length < 3; i++) {
    const day = today - i * DAY,
      end = closingTime(day)
    if (end && end <= now) days.push(day)
  }
  return days
}

export function sampleRedirect(asset: Asset, day: string, location: string) {
  const target = new URL(location)
  if (
    target.origin !== objectOrigin ||
    target.username ||
    target.password ||
    target.hash ||
    target.pathname !==
      '/backtest-data/by_date/' + asset + '_daily/' + day.slice(0, 4) + '/' + day + '.parquet' ||
    target.searchParams.get('X-Amz-Algorithm') !== 'AWS4-HMAC-SHA256' ||
    !/^[a-f0-9]{64}$/i.test(target.searchParams.get('X-Amz-Signature') ?? '')
  )
    throw new ProviderError('offline')
  return target
}
function bar(row: Record<string, unknown>): Bar | undefined {
  const { open, high, low, close, volume } = row
  if (
    typeof close !== 'number' ||
    !(close > 0 && close < 1e9) ||
    typeof low !== 'number' ||
    typeof high !== 'number' ||
    typeof open !== 'number' ||
    !(low > 0 && high < 1e9 && low <= close && close <= high && low <= open && open <= high) ||
    typeof volume !== 'number' ||
    !(volume > 0 && volume <= Number.MAX_SAFE_INTEGER)
  )
    return
  return { price: close, volume: Number.isSafeInteger(volume) ? volume : undefined }
}
export function sampleRows(rows: unknown[], asset: Asset, date: number): Data {
  const values: Data = new Map(),
    seen = new Set<string>()
  for (const row of rows) {
    if (
      !record(row) ||
      !(row.date instanceof Date) ||
      row.date.getTime() !== date ||
      row.asset_type !== (asset === 'stock' ? 'Stock' : 'ETF')
    )
      throw new ProviderError('offline')
    const symbol = row.symbol
    if (typeof symbol !== 'string' || !/^[A-Z0-9]{1,10}(?:\.[A-Z])?$/.test(symbol)) continue
    if (seen.has(symbol)) {
      values.delete(symbol)
      continue
    }
    seen.add(symbol)
    const value = bar(row)
    if (value) values.set(symbol, value)
  }
  if (!values.size) throw new ProviderError('offline')
  return values
}
async function fileFor(asset: Asset, date: number, o: WorldOptions): Promise<Daily> {
  const day = iso(date)
  const url = new URL(
    'https://marketparquet.com/api/data/download/' + asset + '_daily/' + day + '.parquet',
  )
  const file = await worldBytes(o, url, {
    pace: 1050,
    maxBytes: 2 * 1024 * 1024,
    redirectTo: (loc) => sampleRedirect(asset, day, loc),
  })
  o.signal?.throwIfAborted()
  try {
    const meta = parquetMetadata(file)
    const fields = ['date', 'symbol', 'asset_type', 'open', 'high', 'low', 'close', 'volume']
    if (
      meta.num_rows < 1n ||
      meta.num_rows > 50000n ||
      meta.row_groups.length > 16 ||
      meta.schema.length !== fields.length + 1 ||
      meta.row_groups.reduce((sum, g) => sum + g.num_rows, 0n) !== meta.num_rows ||
      meta.row_groups.reduce((sum, g) => sum + g.total_byte_size, 0n) > 16_777_216n
    )
      throw new ProviderError('offline')
    for (const group of meta.row_groups) {
      if (
        group.num_rows <= 0n ||
        group.total_byte_size <= 0n ||
        group.columns.length !== fields.length
      )
        throw new ProviderError('offline')
      for (const [index, c] of group.columns.entries()) {
        const m = c.meta_data
        if (
          c.file_path ||
          !m ||
          m.path_in_schema.join('.') !== fields[index] ||
          m.codec !== 'SNAPPY' ||
          m.num_values !== group.num_rows ||
          m.total_uncompressed_size <= 0n ||
          m.total_uncompressed_size > 2_097_152n
        )
          throw new ProviderError('offline')
      }
    }
    const rows = await parquetReadObjects({ file, metadata: meta, columns: fields })
    if (BigInt(rows.length) !== meta.num_rows) throw new ProviderError('offline')
    return { date, values: sampleRows(rows, asset, date) }
  } catch {
    throw new ProviderError('offline')
  }
}
async function load(asset: Asset, days: number[], o: WorldOptions): Promise<Sample> {
  const saved = cache.get(o.request) ?? {}
  const prior = saved[asset]
  const idx = prior && days.indexOf(prior.latest.date)
  const age = prior ? o.now - prior.at : -1
  if (prior && age >= 0 && ((idx === 0 && age < 30 * 60_000) || (idx === 1 && age < 5 * 60_000)))
    return prior
  let i = 0
  let latest: Daily
  try {
    latest = await fileFor(asset, days[0], o)
  } catch (e) {
    o.signal?.throwIfAborted()
    // Only a published-date miss may fall back one session. Never retry a
    // rate or permission error by changing hosts, dates or credentials.
    if (!(e instanceof ProviderError) || e.code !== 'unsupported' || !days[1]) throw e
    latest = await fileFor(asset, days[++i], o)
  }
  let previous: Daily | undefined
  if (days[i + 1]) {
    if (prior && age >= 0 && prior.latest.date === days[i + 1]) previous = prior.latest
    else
      try {
        previous = await fileFor(asset, days[i + 1], o)
      } catch {
        o.signal?.throwIfAborted()
      }
  }
  const entry = { latest, previous, at: o.now }
  cache.set(o.request, { ...cache.get(o.request), [asset]: entry })
  return entry
}
export async function sampleQuotes(items: WorldItem[], o: WorldOptions) {
  if (!o.parquetSample) throw new ProviderError('unconfigured')
  const days = sampleDays(o.now)
  if (!days.length) throw new ProviderError('unsupported')
  const rows: RealRow[] = [],
    notes = [
      'MarketParquet 个人试用样本，仅本地查阅。收盘价按拆股复权，不含分红。时间按美东交易日收盘标注。',
      '涨跌幅仅比较相邻交易日的同类样本。缺少有效成交或品种不匹配时不显示价格。',
    ]
  let partial = false
  for (const asset of ['stock', 'etf'] as const) {
    const group = items.filter((i) => i.kind === asset && plain(i))
    if (!group.length) continue
    const label = asset === 'stock' ? '股票' : 'ETF'
    o.signal?.throwIfAborted()
    try {
      const { latest, previous } = await load(asset, days, o)
      const timestamp = new Date(closingTime(latest.date)!).toISOString()
      const before = rows.length
      for (const item of group) {
        const value = latest.values.get(item.symbol)
        if (!value) continue
        const base = previous?.values.get(item.symbol)?.price
        const delta = base ? (value.price / base - 1) * 100 : undefined
        rows.push({
          id: item.id,
          mode: 'delayed',
          source: 'MarketParquet · 拆股复权收盘样本',
          timestamp,
          ...value,
          change: delta !== undefined && Number.isFinite(delta) && delta > -100 ? delta : undefined,
        })
      }
      const lag = latest.date !== days[0]
      if (lag || !previous || rows.length === before) partial = true
      notes.push(
        label +
          '样本截至 ' +
          iso(latest.date) +
          '，匹配 ' +
          (rows.length - before) +
          ' 项。' +
          (lag ? '最新交易日文件暂缺。' : '') +
          (!previous ? '前一交易日样本暂缺。' : ''),
      )
    } catch (e) {
      o.signal?.throwIfAborted()
      partial = true
      notes.push(label + '样本暂不可用。')
      if (e instanceof ProviderError && (e.code === 'throttled' || e.code === 'unconfigured')) break
    }
  }
  if (!rows.length) throw new ProviderError('offline')
  return { rows, notes, partial }
}

// The public preview has distinct quotas for dated (one per 30s) and latest
// 100 bars (30 per minute) queries. Use one request per user-selected symbol.
let nextRange = 0
export async function marketHistory(item: WorldItem, o: WorldOptions) {
  if (!o.marketHistory) throw new ProviderError('unconfigured')
  if (!plain(item)) throw new ProviderError('unsupported')
  const url = new URL(
    'https://getmarkethistory.com/api/v1/bars/stocks/us/' + item.symbol + '/1d?format=json',
  )
  let range = false
  const data = await worldJson(o, url, {
    pace: 2100,
    maxBytes: 512 * 1024,
    onDispatch: () => {
      const now = Date.now()
      if (now >= nextRange) {
        nextRange = now + 31_000
        range = true
        url.searchParams.set('start', iso(o.now - 365 * DAY))
        url.searchParams.set('end', iso(o.now))
      }
    },
  })
  if (
    !record(data) ||
    !Array.isArray(data.bars) ||
    data.count !== data.bars.length ||
    data.next_cursor !== null ||
    data.bars.length > (range ? 366 : 100)
  )
    throw new ProviderError('offline')
  const values = new Map<number, number>()
  const today = Math.floor(o.now / DAY) * DAY
  let symbolId: number | undefined
  for (const raw of data.bars) {
    if (
      !record(raw) ||
      raw.symbol !== item.symbol ||
      typeof raw.symbol_id !== 'number' ||
      !Number.isSafeInteger(raw.symbol_id) ||
      raw.symbol_id <= 0 ||
      (symbolId && symbolId !== raw.symbol_id)
    )
      throw new ProviderError('offline')
    symbolId = raw.symbol_id
    if (
      raw.is_gap !== false ||
      raw.gap_fill_method !== 0 ||
      typeof raw.timestamp !== 'string' ||
      !/^\d{4}-\d\d-\d\dT0[45]:00:00Z$/.test(raw.timestamp)
    )
      continue
    const time = parseDay(raw.timestamp.slice(0, 10), o.now)
    const value = bar(raw)
    if (!time || !value || time * 1000 < today - 365 * DAY) continue
    if (time * 1000 === today && (closingTime(today) ?? Infinity) > o.now) continue
    if (values.has(time)) throw new ProviderError('offline')
    values.set(time, value.price)
  }
  return {
    points: ascHistory(values),
    daily: true,
    source: 'GetMarketHistory · 未复权日线（' + (range ? '近一年' : '最近 100 根以内') + '）',
  }
}
