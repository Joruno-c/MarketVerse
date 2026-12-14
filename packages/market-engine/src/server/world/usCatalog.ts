import type { WorldBook, WorldItem } from '@marketverse/shared'
import { quotes } from '../../demo'
import { ProviderError } from '../../provider'
import type { WorldOptions } from './types'
import { worldText, safeLabel } from './usTransport'
import { reviewedTrust } from './usBusinessEvidence'

const venues = new Map<string, [string, string]>([
  ['Q', ['NASDAQ', '纳斯达克']],
  ['N', ['NYSE', '纽约证券交易所']],
  ['A', ['NYSEAMERICAN', '纽交所美国板']],
  ['P', ['ARCA', '纽交所 Arca']],
  ['Z', ['BATS', '芝加哥期权交易所 BZX']],
  ['V', ['IEX', '投资者交易所']],
  ['F', ['TXSE', '得克萨斯证券交易所']],
  ['M', ['NYSETEXAS', '纽交所得克萨斯']],
])
const tiers = new Map([
  ['Q', '纳斯达克全球精选'],
  ['G', '纳斯达克全球市场'],
  ['S', '纳斯达克资本市场'],
])
const labels = new Map(quotes.filter((q) => q.market === 'US').map((q) => [q.id, q]))
const nyClock = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  timeZone: 'America/New_York',
  hourCycle: 'h23',
})
const nyDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const directoryHead =
  'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|'
const statusHead = directoryHead + 'Financial Status|CQS Symbol|NASDAQ Symbol|NextShares'
function financialFlag(value: string): value is NonNullable<WorldItem['nasdaqStatus']>['code'] {
  // N means normal, blank is common outside Nasdaq. Neither is a warning.
  return /^[DEQGHJK]$/.test(value)
}

function creation(line: string) {
  const match = /^File Creation Time:\s*(\d{2})(\d{2})(\d{4})(\d{2}):(\d{2})\s*\|/.exec(line)
  if (!match) return
  const [, month, date, year, hh, mm] = match
  const local = Date.parse(year + '-' + month + '-' + date + 'T' + hh + ':' + mm + ':00Z')
  if (!Number.isFinite(local) || new Date(local).getUTCDate() !== Number(date)) return
  const candidate = local + 5 * 3600000
  const dt = (Number(nyClock.format(candidate)) - Number(hh) + 24) % 24
  return candidate - dt * 3600000
}

function classify(name: string, etf: boolean): [WorldItem['kind'], string] {
  if (/\b(?:ETNs?|exchange[- ]traded notes?)\b/i.test(name)) return ['security', '交易所交易票据']
  if (etf) return ['etf', '交易所交易基金']
  if (/\b(?:warrants?|wts?)\b/i.test(name) && !/\bunits?\b/i.test(name))
    return ['security', '认股权证']
  if (/\b(?:preferred|preference|pfd)\b/i.test(name)) return ['security', '优先股及存托份额']
  if (/\brights?\b/i.test(name) && !/\bunits?\b/i.test(name)) return ['security', '认购权']
  if (/\b(?:bonds?|debentures?|notes? due|senior notes?|subordinated notes?)\b/i.test(name))
    return ['security', '债务证券']
  if (/\b(?:American Deposita?ry|American Depository|ADRs?|ADSs?)\b/i.test(name))
    return ['stock', '美国存托凭证']
  if (/\b(?:REIT|real estate investment trust)\b/i.test(name)) return ['stock', '房地产投资信托']
  if (/\b(?:limited partnership|common units?|partnership interests?)\b/i.test(name))
    return ['security', '合伙份额']
  if (/\bunits?\b/i.test(name)) return ['security', '组合单位']
  if (/\b(?:fund|municipal income trust|income trust|closed-end)\b/i.test(name))
    return ['security', '基金或信托证券']
  if (/\b(?:common|ordinary|shares?|stock|Class [A-Z]|corp\.?|inc\.?)\b/i.test(name))
    return ['stock', '股票']
  return ['security', '其他挂牌证券']
}
function etfTheme(name: string) {
  const tests: [RegExp, string][] = [
    [/semiconductor|chipmakers?|microchips?/i, '半导体'],
    [/real estate|\bREIT/i, '房地产'],
    [/health|pharma|biotech|genomic|medic/i, '医疗健康'],
    [/technolog|software|cloud|cyber|artificial intelligence/i, '信息技术'],
    [/s&p 500|total stock|total market|nasdaq[- ]?100|russell \d+/i, '宽基指数'],
    [/treasur|bond|fixed income|municipal|fixed rate|credit|debt|\bCLO\b/i, '固定收益'],
    [/gold|silver|metals?|commodity|commodities|agriculture/i, '商品资源'],
    [/energy|oil|gas|solar/i, '能源'],
    [/financ|banks?|insurance/i, '金融'],
    [/bitcoin|crypto|ether/i, '数字资产'],
    [/dividend|equity income|income|yield/i, '收益策略'],
    [
      /\bleveraged?\b|\b[234]x\b|\bultra(?:short|pro)?\b|\bshort\b(?! term)|inverse|\bbear\b|\bbull\b/i,
      '杠杆或反向策略',
    ],
    [/option|collared|covered call|\bbuffer\b|defined outcome|premium income/i, '期权策略'],
    [/emerging markets?|\bEM\b/i, '新兴市场'],
    [/small[- ]?cap|micro[- ]?cap/i, '中小盘'],
    [/mid[- ]?cap/i, '中盘'],
    [/large[- ]?cap/i, '大盘'],
    [/momentum|volatility|quality|factor/i, '因子策略'],
    [/growth/i, '成长风格'],
    [/value/i, '价值风格'],
    [/defense|aerospace|industrial|railroad|infrastructure/i, '工业与基建'],
    [/consumer|retail/i, '消费主题'],
    [/utilit(y|ies)/i, '公用事业'],
    [/sustainable|ESG|climate/i, '可持续投资'],
    [
      /\b(?:foreign|international|asia|latin america|europe|africa|canada|india|china|japan|korea|taiwan)\b/i,
      '地区市场',
    ],
    [/\b(?:stock|stocks|equity|equities)\b/i, '权益'],
  ]
  return tests.find(([p]) => p.test(name))?.[1]
}
// Preserve the original stock ID for existing ledgers. Require an explicit
// instrument description. "Trust", "Series" or a symbol suffix alone cannot
// distinguish these from REITs, banks or a class of ordinary shares.
function nonCommon(symbol: string, name: string): WorldItem['usNonCommon'] {
  if (
    /\b(?:inc\.?|corporation|corp\.?)(?: -)? deposit[ao]ry shares(?:, each representing a 1\/[\d,]+(?:th)? ownership interest in a share of .*)?$/i.test(
      name,
    )
  )
    return 'preferred'
  const series = /\b(?:inc\.?|corporation|corp\.?) \d+(?:\.\d+)?% series ([a-z])$/i.exec(name)
  if (
    series &&
    /^[A-Z]{1,5}\$[A-Z]$/.test(symbol) &&
    symbol.endsWith('$' + series[1].toUpperCase())
  )
    return 'preferred'
  if (
    (/\bsynthetic fixed-income securities\b/i.test(name) &&
      /\b(?:STRATS|structured repackaged asset-backed trust securities certificates)\b/i.test(
        name,
      )) ||
    (/\d%/.test(name) &&
      /\b(?:corp backed tr certs|corporate backed trust securities \(CorTS\))/i.test(name))
  )
    return 'structured'
  if (
    /\b(?:term trust|gold trust|municipal(?: (?:income )?opportunities| opportunity)? trust) (?:common )?shares of beneficial interest$/i.test(
      name,
    ) ||
    /\bmunicipal(?: (?:income )?opportunities| opportunity)? trust common stock$/i.test(name)
  )
    return 'trust'
}
const nonCommonCategories = {
  preferred: '优先股及存托份额',
  structured: '结构化证券',
  trust: '基金或信托证券',
}
function parseItem(line: string, statusDate?: string): WorldItem | undefined {
  const parts = line.split('|').map((v) => v.trim())
  const [, symbol, raw, code, tier, etf, , test, status] = parts
  const name = safeLabel(raw, 400)
  if (
    parts.length !== 12 ||
    !name ||
    test !== 'N' ||
    !['Y', 'N'].includes(etf) ||
    !/^[A-Z0-9][A-Z0-9.$-]{0,30}$/.test(symbol) ||
    !/^[A-Z]$/.test(code)
  )
    return
  const [exchange, market] = venues.get(code) ?? ['USTAPE' + code, '挂牌市场 ' + code]
  const board = code === 'Q' ? (tiers.get(tier) ?? market) : market
  const [kind, category] = classify(name, etf === 'Y')
  const id = [exchange, kind, symbol.replaceAll('$', '_'), 'USD'].join(':')
  const usNonCommon =
    category === '股票'
      ? (nonCommon(symbol, name) ?? (reviewedTrust(symbol, id, name) ? 'trust' : undefined))
      : undefined
  const sector =
    kind === 'etf'
      ? '指数基金'
      : kind === 'security'
        ? '其他证券'
        : (labels.get(id)?.sector ?? (category === '房地产投资信托' ? '房地产' : '未分类'))
  return {
    id,
    ref: symbol,
    symbol,
    name,
    exchange,
    market: 'US',
    kind,
    currency: 'USD',
    board,
    category: usNonCommon ? nonCommonCategories[usNonCommon] : category,
    ...(usNonCommon && { usNonCommon }),
    ...(statusDate &&
      code === 'Q' &&
      financialFlag(status) && {
        nasdaqStatus: { code: status, asOf: statusDate },
      }),
    sector,
    alias: labels.get(id)?.name,
    industry: kind === 'etf' ? etfTheme(name) : undefined,
  }
}
export function parseUSDirectory(text: string, now: number): WorldBook {
  const lines = text.trim().split(/\r?\n/)
  const header = lines.shift()
  if (!header?.startsWith(directoryHead)) throw new ProviderError('offline')
  const timestamp = creation(lines.pop() ?? '')
  if (!timestamp || timestamp > now + 60_000 || now - timestamp > 14 * 86400_000)
    throw new ProviderError('offline')
  const map = new Map<string, WorldItem>()
  const statusDate = header === statusHead ? nyDay.format(timestamp) : undefined
  let skipped = 0
  for (const line of lines) {
    if (!line.trim() || line.split('|', 8)[7]?.trim() === 'Y') continue
    const item = parseItem(line, statusDate)
    if (!item || map.has(item.id)) {
      if (item) delete map.get(item.id)!.nasdaqStatus
      skipped++
      continue
    }
    map.set(item.id, item)
  }
  if (!map.size) throw new ProviderError('offline')
  const notes = [
    'Nasdaq Trader 挂牌目录，限本地个人非商用，不含场外市场和测试品种。',
    '证券品种及基金主题由交易所标志和名称归类，未核实行业显示未分类。',
  ]
  if (skipped) notes.push(skipped + ' 行为空、无效或重复，已跳过。')
  return {
    market: 'US',
    items: [...map.values()],
    source: 'Nasdaq Trader',
    asOf: new Date(timestamp).toISOString(),
    notes,
    partial: skipped > 0,
  }
}

export async function usDirectory(o: WorldOptions) {
  const text = await worldText(
    o,
    new URL('https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt'),
    { pace: 1050, maxBytes: 5 * 1024 * 1024 },
  )
  return parseUSDirectory(text, o.now)
}
