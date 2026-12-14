import type { WorldBook, WorldItem, RealRow, WorldBar } from '@marketverse/shared'
import type { WorldOptions, WorldProvider } from './types'
import { ProviderError } from '../../provider'
import {
  ascHistory,
  numberOf,
  parseDay,
  positive,
  record,
  safeLabel,
  unsigned,
  worldJson,
} from './usTransport'
import { cryptoSector } from './cryptoSectors'
import { CryptoNameIndex } from './cryptoNameTopics'
import { readCryptoSupply } from './cryptoSupply'
import { readCryptoMoves } from './cryptoMoves'

const SOURCE = 'CoinLore · 全球多交易所聚合'
const DAY = 86_400_000
const PAGE = 100
const transport = { pace: 1050, maxBytes: 512 * 1024 }
const coinId = /^[1-9]\d{0,14}$/
type PageState = {
  items: Map<string, WorldItem>
  names: CryptoNameIndex
  started: number
  expected?: number
  offset: number
  oldest?: string
  newest?: string
  invalid: number
  moved: boolean
}
// Only interrupted page runs live here. Completed books are owned by the gateway.
const pending = new WeakMap<typeof fetch, PageState>()
function endpoint(path: string, params: Record<string, string>) {
  const url = new URL('https://api.coinlore.net/api/v2/' + path + '/')
  url.search = new URLSearchParams(params).toString()
  return url
}
function assetKey(ref: string) {
  return 'COINLORE:crypto:C' + ref + ':USD'
}
function stamp(raw: unknown, now: number) {
  if (typeof raw !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(raw)) return
  const at = Date.parse(raw)
  if (
    !Number.isFinite(at) ||
    at > now + 60_000 ||
    at < now - DAY ||
    new Date(at).toISOString().slice(0, 10) !== raw.slice(0, 10)
  )
    return
  return new Date(at).toISOString()
}
function coin(row: unknown, time?: string, names?: CryptoNameIndex): WorldItem | undefined {
  if (!record(row)) return
  const ref = safeLabel(row.id, 15),
    symbol = safeLabel(row.symbol, 80),
    name = safeLabel(row.name, 240)
  if (!ref || !coinId.test(ref) || !symbol || !name) return
  const slug = safeLabel(row.nameid, 150) ?? ''
  const item: WorldItem = {
    id: assetKey(ref),
    ref,
    symbol,
    name,
    exchange: 'COINLORE',
    market: 'CRYPTO',
    currency: 'USD',
    kind: 'crypto',
    category: '加密资产',
    board: '全球聚合',
    ...cryptoSector({ ref, symbol, name, slug }, row.sector_ids),
  }
  if (names && time) {
    const supply = readCryptoSupply(row, time)
    if (supply) item.cryptoSupply = supply
  }
  const price = positive(row.price_usd)
  if (price && time) {
    if (names) {
      const moves = readCryptoMoves(row, time)
      if (moves) item.cryptoMoves = moves
    }
    const change = numberOf(row.percent_change_24h)
    item.quote = {
      id: item.id,
      price,
      timestamp: time,
      source: SOURCE,
      mode: 'delayed',
      change: change !== undefined && change > -100 ? change : undefined,
      marketCap: positive(row.market_cap_usd),
      turnover24h: unsigned(row.volume_24h_usd),
    }
  } else item.note = time ? '缺少有效美元报价' : '供应商同步时间无效或已超过一天'
  names?.observe(item, slug, row.sector_ids, time)
  return item
}
function bookView(s: PageState, stopped?: string, finished = false): WorldBook {
  const partial = !finished || s.moved || s.invalid > 0 || s.items.size !== s.expected
  const referenced = partial ? 0 : s.names.apply(s.items)
  const items = [...s.items.values()]
  const notes = [
    'CoinLore 多交易所美元聚合，按供应商同步时间显示。24 小时量为美元成交额。',
    '优先依据 CoinLore 标签或特定项目身份归类。标有「名称主题」的 ' +
      items.filter((item) => item.industry?.startsWith('名称主题 · ')).length +
      ' 项仅供检索，不代表实际用途或资产担保。',
  ]
  if (referenced)
    notes.push('另有 ' + referenced + ' 个项目使用公开资料补充行业标签，详情列出具体来源。')
  if (!partial) {
    const topicCount = items.filter((item) => item.cryptoTopics?.length).length
    if (topicCount)
      notes.push(
        topicCount +
          ' 个项目可按资料特征检索。不同来源的标签可以重叠，日期见详情，不改变原有行业。',
      )
  }
  const platformCount = items.filter((item) => item.cryptoPlatforms).length
  if (platformCount)
    notes.push(
      platformCount +
        ' 个项目可按第三方平台标签检索。平台资料可能含跨链版本，不能用来确认主链、合约或转账网络。',
    )
  if (!finished) notes.push(stopped ?? '正在按市值分页加载，已读 ' + s.offset + ' 条。')
  if (finished && partial)
    notes.push('采集期间排名或目录发生变化，已按供应商编号去重，可能存在遗漏。')
  if (s.invalid) notes.push(s.invalid + ' 条缺少有效身份，已跳过。')
  if (s.oldest && s.newest && s.oldest !== s.newest)
    notes.push('各页同步时间不同，请查看单项时间。')
  return {
    market: 'CRYPTO',
    items,
    source: SOURCE,
    asOf: s.oldest ?? new Date(s.started).toISOString(),
    expected: s.expected,
    partial,
    notes,
  }
}
async function book(o: WorldOptions): Promise<WorldBook> {
  const started = Date.now()
  const checkpoint = pending.get(o.request)
  const state: PageState =
    checkpoint && o.now >= checkpoint.started && o.now - checkpoint.started < 15 * 60_000
      ? checkpoint
      : {
          items: new Map(),
          names: new CryptoNameIndex(),
          started: o.now,
          offset: 0,
          invalid: 0,
          moved: false,
        }
  pending.set(o.request, state)
  o.signal?.throwIfAborted()
  if (state.items.size) o.publish?.(bookView(state))
  for (;;) {
    o.signal?.throwIfAborted()
    let page: unknown
    try {
      page = await worldJson(
        o,
        endpoint('screener', { start: String(state.offset), limit: String(PAGE) }),
        transport,
      )
      o.signal?.throwIfAborted()
      if (!record(page) || !record(page.meta) || !Array.isArray(page.data))
        throw new ProviderError('offline')
      const { start, total, next_start: next } = page.meta
      const data = page.data
      if (
        start !== state.offset ||
        typeof total !== 'number' ||
        !Number.isSafeInteger(total) ||
        total < 1 ||
        total > 1_000_000 ||
        !data.length ||
        data.length > PAGE ||
        (next !== null &&
          (typeof next !== 'number' ||
            !Number.isSafeInteger(next) ||
            next !== state.offset + data.length ||
            next >= total)) ||
        (next === null && state.offset + data.length !== total)
      )
        throw new ProviderError('offline')
      const time = stamp(page.meta.synced_at, o.now + (Date.now() - started))
      if (time) {
        if (!state.oldest || state.oldest > time) state.oldest = time
        if (!state.newest || state.newest < time) state.newest = time
      }
      if (state.expected !== undefined && state.expected !== total) state.moved = true
      state.expected = total
      for (const raw of data) {
        const item = coin(raw, time, state.names)
        if (!item) {
          state.invalid++
          continue
        }
        const previous = state.items.get(item.id)
        if (previous) {
          state.moved = true
          // Keep the existing quote ordering. Duplicate IDs cannot establish
          // an unambiguous supply, even if they came from different pages.
          const chosen =
            (previous.quote?.timestamp ?? '') >= (item.quote?.timestamp ?? '') ? previous : item
          const clean = { ...chosen }
          delete clean.cryptoSupply
          delete clean.cryptoMoves
          state.items.set(item.id, clean)
          continue
        }
        state.items.set(item.id, item)
      }
      if (next === null) {
        pending.delete(o.request)
        if (!state.items.size) throw new ProviderError('offline')
        return bookView(state, undefined, true)
      }
      state.offset = next
    } catch (e) {
      o.signal?.throwIfAborted()
      if (!state.items.size) throw e
      const retry = e instanceof ProviderError && e.code === 'throttled'
      return bookView(
        state,
        retry
          ? '供应商限流，已保留当前进度。请稍后刷新。'
          : '分页暂时中断，已保留当前进度。可稍后刷新。',
      )
    }
    if (state.offset <= 200 || state.offset % 500 === 0) o.publish?.(bookView(state))
  }
}

function allowed(item: WorldItem): item is WorldItem & { ref: string } {
  return (
    item.market === 'CRYPTO' &&
    item.exchange === 'COINLORE' &&
    item.kind === 'crypto' &&
    item.currency === 'USD' &&
    typeof item.ref === 'string' &&
    coinId.test(item.ref) &&
    item.id === assetKey(item.ref)
  )
}
async function quotes(items: WorldItem[], o: WorldOptions): Promise<RealRow[]> {
  const targets = [...new Map(items.filter(allowed).map((item) => [item.ref, item])).values()]
  const result: RealRow[] = []
  for (let i = 0; i < targets.length; i += PAGE) {
    const group = targets.slice(i, i + PAGE)
    const url = endpoint('ticker', { id: group.map((r) => r.ref).join(',') })
    const payload = await worldJson(o, url, transport)
    if (
      !record(payload) ||
      !record(payload.meta) ||
      !Array.isArray(payload.data) ||
      payload.data.length > group.length
    )
      throw new ProviderError('offline')
    const time = stamp(payload.meta.synced_at, o.now)
    const pending = new Map(group.map((item) => [item.id, item]))
    for (const row of payload.data) {
      const current = coin(row, time)
      if (!current?.quote || current.symbol !== pending.get(current.id)?.symbol) continue
      pending.delete(current.id)
      result.push(current.quote)
    }
  }
  return result
}

async function history(item: WorldItem, o: WorldOptions) {
  if (!allowed(item)) throw new ProviderError('unsupported')
  const result = await worldJson(
    o,
    endpoint('coin/ohlcv', { coin: item.ref, limit: '365' }),
    transport,
  )
  if (
    !record(result) ||
    !record(result.meta) ||
    result.meta.interval !== '1d' ||
    result.meta.coin_id !== item.ref ||
    !Array.isArray(result.data) ||
    result.data.length > 365
  )
    throw new ProviderError('offline')
  const values = new Map<number, number>()
  const checked = new Map<number, WorldBar>()
  const seen = new Set<number>()
  const today = Math.floor(o.now / DAY) * DAY
  for (const bar of result.data) {
    if (
      !record(bar) ||
      typeof bar.time !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T00:00:00Z$/.test(bar.time)
    )
      continue
    const time = parseDay(bar.time.slice(0, 10), o.now)
    const price = positive(bar.close)
    if (!time || time * 1000 >= today || time * 1000 < today - 365 * DAY) continue
    if (seen.has(time)) throw new ProviderError('offline')
    seen.add(time)
    if (!price) continue
    values.set(time, price)
    const open = positive(bar.open),
      high = positive(bar.high),
      low = positive(bar.low),
      volume = unsigned(bar.volume)
    if (
      !open ||
      !high ||
      !low ||
      high >= 1e9 ||
      high < Math.max(open, price) ||
      low > Math.min(open, price) ||
      volume === undefined ||
      volume > Number.MAX_SAFE_INTEGER
    )
      continue
    // CoinLore volume is the dollar value traded over the UTC day, not token units.
    checked.set(time, { time, open, high, low, close: price, volume })
  }
  const points = ascHistory(values)
  const bars: WorldBar[] = []
  for (let t = (today - DAY) / 1000; checked.has(t); t -= DAY / 1000) bars.push(checked.get(t)!)
  return {
    points,
    ...(bars.length >= 2 ? { bars: bars.reverse() } : {}),
    daily: true,
    source: 'CoinLore · UTC 已完成日线',
  }
}
export const cryptoProvider: WorldProvider = { book, quotes, history }
