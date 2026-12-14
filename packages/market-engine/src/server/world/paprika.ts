import type { WorldBook, WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { readCryptoMoves, percentMove } from './cryptoMoves'
import { paprikaTopics } from './paprikaTopics'
import { positive, record, safeLabel, unsigned, worldJson } from './usTransport'
import type { WorldOptions } from './types'

// Only the three provider-wide resources are queried, in the explicitly
// selected personal directory. No account, API key, asset or watch list.
const origin = 'https://api.coinpaprika.com/v1/'
const credit = 'Powered by CoinPaprika'
const invalid = () => new ProviderError('offline')
type Data = Record<string, unknown>
const projectId = (ref: unknown): ref is string =>
  typeof ref === 'string' &&
  ref.length <= 100 &&
  /^[\p{L}\p{N}_.-]{1,100}$/u.test(ref) &&
  /[\p{L}\p{N}]/u.test(ref)
function unique(value: unknown, limit: number) {
  if (!Array.isArray(value) || !value.length || value.length > limit) throw invalid()
  const out = new Map<string, Data>(),
    seen = new Set<string>()
  for (const row of value) {
    if (!record(row) || !projectId(row.id)) continue
    if (seen.has(row.id)) out.delete(row.id)
    else out.set(row.id, row)
    seen.add(row.id)
  }
  if (!out.size) throw invalid()
  return out
}
function date(value: unknown, now: number) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) return
  const at = Date.parse(value)
  if (
    !Number.isFinite(at) ||
    at > now + 60000 ||
    at < now - 86400000 ||
    new Date(at).toISOString() !== value.slice(0, -1) + '.000Z'
  )
    return
  return new Date(at).toISOString()
}
function market(item: WorldItem, row: Data, identity: Data, now: number) {
  const stamp = date(row.last_updated, now)
  if (
    !stamp ||
    row.id !== item.ref ||
    row.symbol !== identity.symbol ||
    row.name !== identity.name ||
    !record(row.quotes) ||
    !record(row.quotes.USD)
  )
    return
  const usd = row.quotes.USD
  const price = positive(usd.price)
  if (!price) return
  item.quote = {
    id: item.id,
    price,
    timestamp: stamp,
    mode: 'delayed',
    source: credit,
    change: percentMove(usd.percent_change_24h),
    marketCap: positive(usd.market_cap),
    turnover24h: unsigned(usd.volume_24h),
  }
  const moves = readCryptoMoves(usd, stamp)
  if (moves) item.cryptoMoves = moves
}

function tagMap(raw: unknown, items: Map<string, WorldItem>) {
  const map = new Map<string, Set<string>>()
  for (const [tag, row] of unique(raw, 2000)) {
    if (
      !/^[a-z0-9][a-z0-9-]{0,70}$/.test(tag) ||
      !Array.isArray(row.coins) ||
      row.coins.length > 150000
    )
      continue
    // Counts can include older inactive entries. Only link exact member IDs.
    for (const ref of row.coins) {
      if (typeof ref !== 'string' || !items.has(ref)) continue
      let group = map.get(ref)
      if (!group) {
        group = new Set()
        map.set(ref, group)
      }
      group.add(tag)
    }
  }
  if (!map.size) throw invalid()
  return map
}

export async function paprikaBook(o: WorldOptions): Promise<WorldBook> {
  const started = Date.now(),
    now = () => o.now + Date.now() - started
  const load = (path: string, mb: number) =>
    worldJson(o, new URL(origin + path), {
      pace: 1250,
      maxBytes: mb * 1024 * 1024,
      pauseOnForbidden: true,
      retryFloorMs: 15 * 60000,
    })
  const master = await load('coins', 16)
  const items = new Map<string, WorldItem>()
  const order = new Map<string, number>()
  const identities = unique(master, 150000)
  for (const [ref, row] of identities) {
    const symbol = safeLabel(row.symbol, 80),
      name = safeLabel(row.name, 240)
    if (row.is_active !== true || !symbol || !name || (row.type !== 'coin' && row.type !== 'token'))
      continue
    const rank = positive(row.rank)
    order.set(ref, rank && Number.isSafeInteger(rank) ? rank : Infinity)
    items.set(ref, {
      id: 'PAPRIKA:crypto:' + ref + ':USD',
      ref,
      symbol,
      name,
      market: 'CRYPTO',
      exchange: 'PAPRIKA',
      kind: 'crypto',
      currency: 'USD',
      category: row.type === 'coin' ? '币种 · coin' : '代币 · token',
      board: 'CoinPaprika',
      sector: '其他加密资产',
    })
  }
  if (!items.size || !Array.isArray(master)) throw invalid()
  const skipped = master.filter((x) => record(x) && x.is_active === true).length - items.size
  let partial = !!skipped
  const notes = [
    'Powered by CoinPaprika · 仅供本机个人查阅。按供应商标为活跃的项目列示，不代表可交易。与其他市场有重复，数量不可相加。',
  ]
  if (skipped) notes.push(skipped + ' 条活跃记录因编号、名称或品种冲突未收录。')
  let stop = false
  try {
    const tickers = unique(await load('tickers', 8), 30000)
    const checked = now()
    for (const [ref, row] of tickers) {
      const item = items.get(ref)
      if (item) market(item, row, identities.get(ref)!, checked)
    }
    const priced = [...items.values()].filter((i) => i.quote).length
    notes.push(
      '免费接口最多返回 2,000 项。核实 ' +
        priced.toLocaleString('en-US') +
        ' 项美元延迟报价，单项按来源更新时间显示，超过一天不展示。其余仅列项目资料。',
    )
    if (!priced) partial = true
  } catch (e) {
    o.signal?.throwIfAborted()
    partial = true
    stop = e instanceof ProviderError && (e.code === 'throttled' || e.code === 'unconfigured')
    notes.push('报价接口暂不可用，已保留项目目录。')
  }
  if (!stop) {
    try {
      const tags = tagMap(await load('tags?additional_fields=coins', 4), items)
      const day = new Date(now()).toISOString().slice(0, 10)
      for (const [ref, labels] of tags) {
        const item = items.get(ref)!
        const group = paprikaTopics(labels)
        if (!group) continue
        if (group.sector) {
          item.sector = group.sector
          item.industry = group.industry
        }
        item.cryptoTopics = [
          { source: 'CoinPaprika', sourceId: ref, date: day, labels: group.labels },
        ]
      }
      notes.push(
        '按本来源的标签整理主行业，重叠主题可通过「项目特征」查阅。标签日期是本次读取的 UTC 日期，不保证项目状态、合约或担保。',
      )
    } catch {
      o.signal?.throwIfAborted()
      partial = true
      notes.push('分类接口暂不可用，项目仍按独立编号展示。')
    }
  } else notes.push('来源暂不接受请求，暂停读取分类。')
  o.signal?.throwIfAborted()
  return {
    market: 'CRYPTO',
    source: credit,
    asOf: new Date(o.now).toISOString(),
    partial,
    notes,
    items: [...items.values()].sort((a, b) => order.get(a.ref!)! - order.get(b.ref!)!),
  }
}
