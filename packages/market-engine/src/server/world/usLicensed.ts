import type { RealRow, WorldBook, WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { eastPages, eastQuotes, eastMissing } from './eastmoney'
import { plain, tradeTime } from './usQuotes'
import {
  ascHistory,
  numberOf,
  positive,
  record,
  worldJson,
  worldText,
  parseDay,
  safeLabel,
} from './usTransport'
import type { WorldOptions } from './types'

// Only activate with the respective, explicit data-rights setting. No cookies,
// sign-in emulation, header spoofing, redirects, mirrors or challenge retries.
const nyClock = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  timeZone: 'America/New_York',
  hourCycle: 'h23',
})
function easternTimestamp(raw: string, now: number) {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})[ T]?(\d{2}):?(\d{2}):?(\d{2})$/.exec(raw)
  if (!m || !parseDay(m.slice(1, 4).join('-'), now)) return
  const base = Date.parse(m.slice(1, 4).join('-') + 'T' + m.slice(4).join(':') + 'Z')
  if (!Number.isFinite(base) || Number(m[4]) >= 24) return
  const t = base + 5 * 3600_000
  const diff = (Number(nyClock.format(t)) - Number(m[4]) + 24) % 24
  const at = t - diff * 3600000
  if (Number(nyClock.format(at)) !== Number(m[4])) return
  return tradeTime(at, now)
}
export async function tencentUS(items: WorldItem[], o: WorldOptions) {
  if (o.tencent !== true) throw new ProviderError('unconfigured')
  const targets = items.filter((item) => plain(item) && /^[A-Z0-9]{1,10}$/.test(item.symbol))
  const rows: RealRow[] = []
  for (let i = 0; i < targets.length; i += 50) {
    const batch = targets.slice(i, i + 50)
    const ids = new Map(batch.map((item) => [item.symbol, item.id]))
    const url = new URL(
      'https://qt.gtimg.cn/q=' + batch.map((item) => 'us' + item.symbol).join(','),
    )
    const text = await worldText(o, url, { pace: 1250, maxBytes: 256 * 1024, encoding: 'gb18030' })
    for (const line of text.split(';')) {
      const m = /^v_us([A-Z0-9]+)="([^"]+)"$/.exec(line.trim())
      if (!m) continue
      const fields = m[2].split('~')
      const id = ids.get(m[1])
      if (!id || fields.length < 33 || fields[2].split('.')[0] !== m[1]) continue
      const timestamp = easternTimestamp(fields[30], o.now)
      const price = positive(fields[3])
      const change = numberOf(fields[32])
      if (!timestamp || !price) continue
      rows.push({
        id,
        price,
        timestamp,
        mode: 'delayed',
        source: '腾讯财经 · 延迟（按美东时间解析）',
        change: change !== undefined && change > -100 ? change : undefined,
      })
      ids.delete(m[1])
    }
  }
  return rows
}

const eastMarkets = new Map([
  ['NASDAQ', '105'],
  ['NYSE', '106'],
  ['NYSEAMERICAN', '107'],
])
function eastID(item: WorldItem) {
  const venue = eastMarkets.get(item.exchange)
  if (!venue || !plain(item) || item.symbol.includes('.')) return
  return venue + '.' + item.symbol
}
function easternQuote(
  item: WorldItem,
  row: Record<string, unknown>,
  now: number,
): RealRow | undefined {
  const price = positive(row.f2)
  const seconds = positive(row.f124)
  const timestamp =
    seconds && Number.isSafeInteger(seconds) ? tradeTime(seconds * 1000, now) : undefined
  if (!price || !timestamp) return
  const change = numberOf(row.f3)
  return {
    id: item.id,
    price,
    mode: 'delayed',
    source: '东方财富 · 美股快照',
    timestamp,
    change: change !== undefined && change > -100 ? change : undefined,
  }
}
function index(items: WorldItem[]) {
  const lookup = new Map<string, WorldItem>()
  for (const item of items) {
    const id = eastID(item)
    if (id) lookup.set(id, item)
  }
  return lookup
}
function combine(
  lookup: Map<string, WorldItem>,
  rows: Record<string, unknown>[],
  now: number,
  reported?: Set<string>,
) {
  const result = new Map<string, WorldItem>()
  for (const row of rows) {
    if (typeof row.f12 !== 'string' || !['105', '106', '107'].includes(String(row.f13))) continue
    const key = String(row.f13) + '.' + row.f12
    const item = lookup.get(key)
    if (!item) continue
    reported?.add(key)
    const quote = easternQuote(item, row, now)
    const industry = safeLabel(row.f100, 100)
    if (!quote || result.has(item.id)) continue
    result.set(item.id, {
      ...item,
      quote,
      industry: item.industry ?? (industry === '-' ? undefined : industry),
    })
  }
  return result
}
export async function eastUS(items: WorldItem[], o: WorldOptions) {
  if (!o.eastmoney) throw new ProviderError('unconfigured')
  const lookup = index(items),
    ids = [...lookup.keys()]
  const rows: RealRow[] = []
  for (let i = 0; i < ids.length; i += 100) {
    const records = await eastQuotes(ids.slice(i, i + 100), o)
    for (const item of combine(lookup, records, o.now).values())
      if (item.quote) rows.push(item.quote)
  }
  return rows
}
export async function enrichUSEast(original: WorldBook, o: WorldOptions): Promise<WorldBook> {
  if (!o.eastmoney) throw new ProviderError('unconfigured')
  const found = new Map<string, WorldItem>()
  const lookup = index(original.items),
    reported = new Set<string>()
  const began = Date.now()
  const notes = [
    ...original.notes,
    '东方财富 · 按纳斯达克、纽交所和纽交所美国板以及挂牌代码匹配。完整分页后按每批 100 只核对未列出的支持代码。其他交易所、特殊代码或无有效报价的条目保留目录。',
  ]
  const book = (status: string, partial: boolean): WorldBook => ({
    ...original,
    items: original.items.map((item) => found.get(item.id) ?? item),
    partial: partial || original.partial,
    source: original.source + ' + 东方财富',
    notes: [...notes, status],
  })
  try {
    for await (const { rows, page, pages } of eastPages('m:105,m:106,m:107', o)) {
      const matched = combine(lookup, rows, o.now + Date.now() - began, reported)
      for (const [id, item] of matched) found.set(id, item)
      if (page === 1 || page % 10 === 0)
        o.publish?.(
          book(
            '报价正在加载 ' + page + ' / ' + pages + ' 页，已匹配 ' + found.size + ' 项。',
            true,
          ),
        )
    }
    const absent = [...lookup.keys()].filter((key) => !reported.has(key))
    if (absent.length) {
      notes.push(
        '分页未列出 ' +
          absent.length +
          ' 项，最多再请求 ' +
          Math.ceil(absent.length / 100) +
          ' 批。',
      )
      o.publish?.(book('正在核对目录缺项。', true))
      for await (const { rows, batch, batches } of eastMissing(absent, o)) {
        const matched = combine(lookup, rows, o.now + Date.now() - began)
        for (const [id, item] of matched) found.set(id, item)
        if (batch === 1 || batch % 5 === 0)
          o.publish?.(
            book('补查 ' + batch + ' / ' + batches + ' 批，已匹配 ' + found.size + ' 项。', true),
          )
      }
    }
  } catch {
    o.signal?.throwIfAborted()
    return book('行情加载未完成，已匹配 ' + found.size + ' 项。请检查访问权限或稍后重试。', true)
  }
  return book('已匹配 ' + found.size + ' 项报价。', found.size === 0)
}
export async function eastUSHistory(item: WorldItem, o: WorldOptions) {
  if (!o.eastmoney) throw new ProviderError('unconfigured')
  const secid = eastID(item)
  if (!secid) throw new ProviderError('unsupported')
  const url = new URL('https://push2his.eastmoney.com/api/qt/stock/kline/get')
  const date = (t: number) => new Date(t).toISOString().slice(0, 10).replaceAll('-', '')
  url.search = new URLSearchParams({
    secid,
    klt: '101',
    fqt: '0',
    fields1: 'f1,f2,f3',
    fields2: 'f51,f52,f53',
    beg: date(o.now - 365 * 86400_000),
    end: date(o.now),
    lmt: '365',
  }).toString()
  const payload = await worldJson(o, url, { pace: 1500, maxBytes: 512 * 1024 })
  if (
    !record(payload) ||
    payload.rc !== 0 ||
    !record(payload.data) ||
    payload.data.code !== item.symbol ||
    String(payload.data.market) !== secid.split('.')[0] ||
    !Array.isArray(payload.data.klines) ||
    payload.data.klines.length > 365
  )
    throw new ProviderError('offline')
  const values = new Map<number, number>()
  for (const bar of payload.data.klines) {
    if (typeof bar !== 'string') continue
    const fields = bar.split(',')
    const time = parseDay(fields[0], o.now),
      price = positive(fields[2])
    if (!time || !price || time * 1000 < o.now - 366 * 86400_000) continue
    if (values.has(time)) throw new ProviderError('offline')
    values.set(time, price)
  }
  return { daily: true, source: '东方财富 · 美股未复权日线', points: ascHistory(values) }
}
