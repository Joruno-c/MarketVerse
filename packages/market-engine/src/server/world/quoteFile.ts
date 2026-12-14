import {
  matchesInstrument,
  hkTemporaryCounter,
  hkRestrictedCounter,
  restrictedUSCounter,
  type Market,
  type WorldItem,
  type WorldBook,
  type RealRow,
} from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { investable } from '../../instruments'

export const quoteColumns =
  'market,assetId,symbol,name,board,category,sector,industry,isin,price,changePct,volume,turnover,marketCap,timestamp,source'
const max = 150000
export class QuoteFileError extends ProviderError {
  constructor(public readonly help: string) {
    super('unsupported', 5000)
  }
}
function fields(src: string, line: number) {
  const out: string[] = []
  let i = 0
  const error = () =>
    new QuoteFileError('本机行情第 ' + line + ' 行的 CSV 格式错误，请核对模板与引号。')
  if (src.length > 4096) throw error()
  while (i <= src.length) {
    let str = ''
    if (src[i] === '"') {
      i++
      while (true) {
        if (i >= src.length) throw error()
        if (src[i] === '"') {
          if (src[i + 1] !== '"') {
            i++
            break
          }
          i++
        }
        str += src[i++]
      }
      if (i < src.length && src[i] !== ',') throw error()
    } else {
      let end = src.indexOf(',', i)
      if (end < 0) end = src.length
      str = src.slice(i, end)
      if (str.includes('"')) throw error()
      i = end
    }
    if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(str)) throw error()
    out.push(str.trim())
    if (out.length > 16) throw error()
    ++i
  }
  if (out.length !== 16) throw error()
  return out
}

// Compare the source decimal with the shortest decimal that JSON can round-trip.
// Small crypto quotes may use up to 24 fractional digits and serialize with e-.
function exactDecimal(raw: string, n: number) {
  if (Math.abs(n) > Number.MAX_SAFE_INTEGER) return false
  const trimmed = raw.includes('.') ? raw.replace(/0+$/, '').replace(/\.$/, '') : raw
  const [mantissa, exponent] = String(n).split('e-')
  const plain = exponent
    ? (n < 0 ? '-' : '') + '0.' + '0'.repeat(Number(exponent) - 1) + mantissa.replace(/[.-]/g, '')
    : mantissa
  return plain === (trimmed === '-0' ? '0' : trimmed)
}

export function parseQuoteFile(bytes: Uint8Array, market: Market, now: number): WorldBook {
  if (bytes.byteLength > 64_000_000) throw new QuoteFileError('本机行情文件大小不得超过 64 MB。')
  if (!Number.isFinite(now)) throw new QuoteFileError('无法验证当前时间。')
  let input: string
  try {
    input = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new QuoteFileError('本机行情文件必须使用 UTF-8 编码。')
  }
  let end = input.length
  while (end > 0 && input[end - 1] === '\n') {
    end--
    if (end > 0 && input[end - 1] === '\r') end--
  }
  const lines = input.slice(0, end).split(/\r?\n/, max + 2)
  if (lines.length > max + 1 || lines[0] !== quoteColumns)
    throw new QuoteFileError('请按模板填写表头，最多支持 150,000 项。')
  const items: WorldItem[] = [],
    seen = new Set<string>()
  let newest = -Infinity,
    oldest = Infinity
  for (let i = 1; i < lines.length; i++) {
    const [
      m,
      id,
      symbol,
      name,
      board,
      category,
      sector,
      industry,
      isin,
      price,
      changePct,
      volume,
      turnover,
      cap,
      time,
      origin,
    ] = fields(lines[i], i + 1)
    const bad = (column: string) =>
      new QuoteFileError('本机行情第 ' + (i + 1) + ' 行的' + column + '无效，整批未应用。')
    if (!['CN', 'HK', 'US', 'CRYPTO'].includes(m)) throw bad('市场')
    if (seen.has(id)) throw bad('重复资产编号')
    seen.add(id)
    if (
      !/^[A-Z0-9]{1,32}:(stock|etf|crypto|security):[A-Za-z0-9_.-]{1,32}:(USD|HKD|CNY|EUR|GBP|AUD|JPY|SGD)$/.test(
        id,
      )
    )
      throw bad('资产编号')
    const [exchange, kind, code, currency] = id.split(':')
    const source = '本机文件 · ' + origin
    if (
      !name ||
      name.length > 400 ||
      !symbol ||
      symbol.length > 80 ||
      !category ||
      !sector ||
      !origin ||
      [board, category, sector, industry, source].some((t) => t.length > 96) ||
      [name, symbol, board, category, sector, industry, origin].some((t) =>
        /^[=+@-]|[<>]|:\/\//.test(t),
      )
    )
      throw bad('名称、类别或数据来源')
    if (isin && !/^[A-Z]{2}[A-Z0-9]{10}$/.test(isin)) throw bad('ISIN')
    const item: WorldItem = {
      id,
      exchange,
      market: m as Market,
      kind: kind as WorldItem['kind'],
      currency: currency as WorldItem['currency'],
      symbol,
      name,
      category,
      sector,
      board: board || undefined,
      industry: industry || undefined,
      isin: isin || undefined,
    }
    if (kind === 'security') {
      if (
        code !== symbol.replaceAll('$', '_') ||
        !(
          (m === 'HK' && exchange === 'HKEX' && /^(?:\d{4}|[1-9]\d{4})\.HK$/.test(code)) ||
          (m === 'US' &&
            currency === 'USD' &&
            /^[A-Z0-9][A-Z0-9.$-]{0,30}$/.test(symbol) &&
            /^(NASDAQ|NYSE|NYSEAMERICAN|ARCA|BATS|IEX|TXSE|NYSETEXAS|USTAPE[A-Z])$/.test(exchange))
        )
      )
        throw bad('证券类型')
    } else if (hkRestrictedCounter(item) || restrictedUSCounter(item)) {
      // Retain a user's historical file as a read-only row. Do not silently
      // reassign a reused exchange code to a saved holding.
      if (
        (kind !== 'stock' && kind !== 'etf') ||
        !['USD', 'HKD', 'CNY'].includes(currency) ||
        !matchesInstrument({ ...item, kind, currency: currency as 'HKD' | 'USD' | 'CNY' })
      )
        throw bad('市场、币种或交易所代码')
    } else if (!investable(item) || !matchesInstrument(item)) throw bad('市场、币种或交易所代码')
    if (hkRestrictedCounter(item)) {
      item.kind = 'security'
      item.category = hkTemporaryCounter(symbol) ? '临时柜台' : '只读证券'
    }
    function value(raw: string, field: string, low = 0) {
      if (!raw) return
      const v = Number(raw)
      if (!/^-?(?:0|[1-9]\d{0,17})(?:\.\d{1,24})?$/.test(raw) || !Number.isFinite(v) || v < low)
        throw bad(field)
      if (!exactDecimal(raw, v)) throw bad(field + '精度或范围')
      return v === 0 ? 0 : v
    }
    const amount = value(price, '价格')
    const stamp = Date.parse(time)
    if (
      !amount ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(time) ||
      !Number.isFinite(stamp) ||
      stamp > now + 60000 ||
      new Date(stamp).toISOString() !== (time.includes('.') ? time : time.slice(0, -1) + '.000Z')
    )
      throw bad('报价或 UTC 时间')
    const mark: RealRow = {
      id,
      price: amount,
      source,
      mode: 'delayed',
      timestamp: new Date(stamp).toISOString(),
      change: value(changePct, '涨跌幅', -100),
      volume: value(volume, '成交量'),
      marketCap: value(cap, '市值'),
      [m === 'CRYPTO' ? 'turnover24h' : 'turnover']: value(turnover, '成交额'),
    }
    if (mark.change !== undefined && (mark.change <= -100 || mark.change > 1e9)) throw bad('涨跌幅')
    if (m !== market) continue
    newest = Math.max(stamp, newest)
    oldest = Math.min(stamp, oldest)
    if (restrictedUSCounter(item)) {
      // Validate the entire input, but a new title on an old ticker cannot
      // establish which unit the supplied price and shares describe.
      delete item.isin
      item.note = '新名称与旧代码并列，仅保留文件中的目录信息，不采用该行报价。'
      items.push(item)
      continue
    }
    item.quote = mark
    if (now - stamp > (m === 'CRYPTO' ? 1 : 14) * 86400000)
      item.note = '历史文件，仅供查看，不纳入当前组合估值。'
    items.push(item)
  }
  if (!items.length) throw new QuoteFileError('本机 CSV 未包含此市场的有效记录。')
  return {
    market,
    items,
    source: '本机 CSV · 自备行情',
    asOf: new Date(newest).toISOString(),
    notes: [
      '仅显示文件内品种。来源和报价由文件提供，未在线核验。每分钟检查一次文件。',
      'UTC 报价范围 ' +
        new Date(oldest).toISOString() +
        ' — ' +
        new Date(newest).toISOString() +
        '。',
    ],
  }
}
