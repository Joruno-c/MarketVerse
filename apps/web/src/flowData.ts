import type { Currency, Market, Quote } from '@marketverse/shared'

// Display-only data. No account, transaction or quote is changed by an import.
export type Flow = { buy: bigint; sell: bigint }
export type FlowRow = Flow & { symbol: string; sector: string }
export type FlowFile = { example: boolean; dates: Map<string, FlowRow[]> }
export type SectorFlow = Flow & { sector: string; members: FlowRow[] }
export type FlowMetric = 'net' | 'ratio'
export const flowCurrency: Record<Market, Currency> = {
  CN: 'CNY',
  HK: 'HKD',
  US: 'USD',
  CRYPTO: 'USD',
}
const zones: Record<Market, string> = {
  CN: 'Asia/Shanghai',
  HK: 'Asia/Hong_Kong',
  US: 'America/New_York',
  CRYPTO: 'UTC',
}
const codes: Record<Market, RegExp> = {
  CN: /^(?:6\d{5}\.SH|[03]\d{5}\.SZ|[489]\d{5}\.BJ)$/,
  HK: /^(?!0+\.)\d{4,5}\.HK$/,
  US: /^[A-Z][A-Z0-9]{0,9}(?:[.-][A-Z0-9]{1,3})?$/,
  CRYPTO: /^[A-Z0-9]{1,20}$/,
}
export const flowHeader = '日期,市场,币种,代码,行业,主动买入额,主动卖出额'
const sampleHeader = '示例' + flowHeader
const columns = 'date,market,currency,symbol,sector,activeBuy,activeSell'
export const flowFileLimit = 2 * 1024 * 1024

const examples: Record<Market, [string, string][]> = {
  US: [
    ['AAPL', '信息技术'],
    ['NVDA', '信息技术'],
    ['JPM', '金融'],
    ['TSLA', '可选消费'],
  ],
  HK: [
    ['0700.HK', '通信服务'],
    ['0941.HK', '通信服务'],
    ['0005.HK', '金融'],
    ['1211.HK', '汽车'],
  ],
  CN: [
    ['600519.SH', '必选消费'],
    ['000858.SZ', '必选消费'],
    ['300750.SZ', '新能源'],
    ['600900.SH', '公用事业'],
  ],
  CRYPTO: [
    ['BTC', '主流资产'],
    ['ETH', '主流资产'],
    ['LINK', '链上数据'],
    ['LTC', '支付网络'],
  ],
}

/** Only hard-coded public symbols and simulated amounts ever go into a download. */
export function flowTemplate(market: Market, example: boolean) {
  const output = [example ? sampleHeader : flowHeader]
  const buys = [400000, 220000, 310000, 450000]
  const sells = [230000, 280000, 630000, 350000]
  for (const date of example ? ['2024-06-03', '2024-06-04'] : ['']) {
    examples[market].forEach(([symbol, sector], i) => {
      const swap = date === '2024-06-03'
      const buy = swap ? sells[i] : buys[i]
      const sell = swap ? buys[i] : sells[i]
      output.push(
        [date, market, flowCurrency[market], symbol, sector, date && buy, date && sell].join(','),
      )
    })
  }
  return '\ufeff' + output.join('\r\n') + '\r\n'
}

function canonical(symbol: string, market: Market) {
  return market === 'HK' && /^0\d{4}\.HK$/.test(symbol) ? symbol.slice(1) : symbol
}

export function flowQuoteMap(rows: Quote[], market: Market, demo: boolean) {
  const unique = new Map<string, Quote>()
  const seen = new Set<string>()
  for (const q of rows) {
    if (
      q.market !== market ||
      q.currency !== flowCurrency[market] ||
      q.kind !== (market === 'CRYPTO' ? 'crypto' : 'stock') ||
      (q.mode === 'demo') !== demo
    )
      continue
    const id = canonical(q.symbol, market)
    if (seen.has(id)) unique.delete(id)
    else unique.set(id, q)
    seen.add(id)
  }
  return unique
}

/** Fictional buy/sell split of the simulated amount, independent of price direction. */
export function demoFlows(links: Map<string, Quote>): FlowRow[] {
  const entries: FlowRow[] = []
  for (const [symbol, q] of links) {
    const cents = Math.round(q.turnover * 100)
    if (q.mode !== 'demo' || cents < 0 || !Number.isSafeInteger(cents)) continue
    let seed = 2166136261
    for (const c of q.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619)
    const total = BigInt(cents)
    const buy = (total * BigInt(4000 + ((seed >>> 0) % 2001)) + 5000n) / 10000n
    entries.push({ symbol, sector: q.sector, buy, sell: total - buy })
  }
  return entries
}

export class FlowError extends Error {}
function reject(line: number, reason: string): never {
  throw new FlowError('第 ' + line + ' 行' + reason)
}

// Seven bounded fields. No multiline values, spreadsheet expressions or extra columns.
function fields(line: string, n: number) {
  if (line.length > 512) reject(n, '超过 512 个字符')
  const cells = line.split(',')
  if (cells.length !== 7) reject(n, '需要 7 列，请使用英文逗号分隔，金额不要加千分位')
  return cells.map((cell) =>
    cell
      .trim()
      .replace(/^"([^"]*)"$/, '$1')
      .trim(),
  )
}

function cents(value: string, line: number) {
  if (!/^\d{1,15}(?:\.\d{1,2})?$/.test(value))
    reject(line, '金额须为非负数，最多 15 位整数、2 位小数')
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
}

export function parseFlowFile(bytes: ArrayBuffer, market: Market, now = new Date()): FlowFile {
  if (bytes.byteLength > flowFileLimit) throw new FlowError('CSV 文件上限为 2 MiB')
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new FlowError('请将 CSV 文件另存为 UTF-8 编码')
  }
  const lines = text.trimEnd().split(/\r\n?|\n/, 20002)
  if (lines.length > 20001) throw new FlowError('每份 CSV 最多 20,000 条记录')
  if (!text.trim()) throw new FlowError('CSV 文件为空')
  const header = fields(lines[0], 1).join(',')
  if (header !== flowHeader && header !== columns && header !== sampleHeader)
    throw new FlowError('表头与模板不一致，请核对列名和顺序')
  const parts = new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: zones[market],
  }).formatToParts(now)
  const today = ['year', 'month', 'day']
    .map((part) => parts.find((p) => p.type === part)!.value)
    .join('-')
  const dates: FlowFile['dates'] = new Map()
  const seen = new Set<string>()
  const sectors = new Set<string>()
  for (let i = 1; i < lines.length; i++) {
    const n = i + 1
    const [day, venue, currency, raw, sector, buy, sell] = fields(lines[i], n)
    if (
      !/^(?:19|20)\d{2}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day ||
      day > today
    )
      reject(n, '日期须为 YYYY-MM-DD，不能晚于该市场今天')
    if (venue !== market || currency !== flowCurrency[market])
      reject(n, '市场与币种须为 ' + market + '、' + flowCurrency[market])
    const code = raw.toUpperCase()
    if (!/^[a-zA-Z0-9.-]+$/.test(raw) || !codes[market].test(code))
      reject(n, '代码格式不符，请参照当前市场的模板')
    const symbol = canonical(code, market)
    if (!/^[\p{L}\p{N}][\p{L}\p{N} &/.·（）()+-]{0,39}$/u.test(sector))
      reject(n, '行业须以文字或数字开头，最长 40 个字符')
    if (seen.has(day + symbol)) reject(n, '同日代码重复，每只标的每天只能有一条记录')
    seen.add(day + symbol)
    sectors.add(sector)
    if (sectors.size > 300) reject(n, '超过 300 个行业，请核对分类')
    const list = dates.get(day) ?? []
    list.push({ symbol, sector, buy: cents(buy, n), sell: cents(sell, n) })
    dates.set(day, list)
    if (dates.size > 366) reject(n, '超过 366 个不同日期')
  }
  if (!dates.size) throw new FlowError('请在表头下填写至少一条记录')
  return { dates, example: header === sampleHeader }
}

export const net = (f: Flow) => f.buy - f.sell
export const gross = (f: Flow) => f.buy + f.sell
const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const abs = (v: bigint) => (v < 0n ? -v : v)

export function rankFlows(rows: FlowRow[], metric: FlowMetric, outFirst: boolean) {
  const groups = new Map<string, SectorFlow>()
  const sum = { buy: 0n, sell: 0n }
  for (const row of rows) {
    const { sector, buy, sell } = row
    const entry: SectorFlow = groups.get(sector) ?? { sector, buy: 0n, sell: 0n, members: [] }
    entry.buy += buy
    entry.sell += sell
    entry.members.push(row)
    groups.set(sector, entry)
    sum.buy += buy
    sum.sell += sell
  }
  function compare(a: Flow, b: Flow) {
    if (metric === 'ratio' && (!gross(a) || !gross(b))) return Number(!gross(a)) - Number(!gross(b))
    const diff = metric === 'net' ? net(a) - net(b) : net(a) * gross(b) - net(b) * gross(a)
    return (diff < 0n ? -1 : diff > 0n ? 1 : 0) * (outFirst ? 1 : -1)
  }
  const sectors = [...groups.values()].sort((a, b) => compare(a, b) || order(a.sector, b.sector))
  for (const s of sectors) s.members.sort((a, b) => compare(a, b) || order(a.symbol, b.symbol))
  return { sum, sectors }
}

export function magnitude(f: Flow, metric: FlowMetric) {
  if (metric === 'net') return Number(abs(net(f)))
  return gross(f) ? Number(abs(net(f))) / Number(gross(f)) : 0
}

// Round only the final display value. Preserve the sign on small non-zero percentages.
function fixed(amount: bigint, divisor: bigint) {
  const value = (abs(amount) + divisor / 2n) / divisor
  return (amount < 0n ? '−' : '') + value / 100n + '.' + String(value % 100n).padStart(2, '0')
}

export function flowAmount(cents: bigint, full = false) {
  if (!full) {
    if (abs(cents) >= 10n ** 14n) return fixed(cents, 10n ** 12n) + ' 万亿'
    if (abs(cents) >= 10n ** 10n) return fixed(cents, 10n ** 8n) + ' 亿'
    if (abs(cents) >= 10n ** 6n) return fixed(cents, 10n ** 4n) + ' 万'
  }
  return fixed(cents, 1n)
}

export function flowValue(f: Flow, metric: FlowMetric) {
  const amount = net(f)
  const prefix = amount > 0n ? '+' : ''
  if (metric === 'net') return prefix + flowAmount(amount)
  if (!gross(f)) return '—'
  if (amount && abs(amount) * 10000n < gross(f)) return amount > 0n ? '<+0.01%' : '>−0.01%'
  return prefix + fixed(amount * 10000n, gross(f)) + '%'
}
