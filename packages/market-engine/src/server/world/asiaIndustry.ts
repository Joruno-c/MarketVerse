import { strFromU8, unzipSync } from 'fflate'
import type { WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { safeLabel, worldBytes, worldText, PublicTransferInterrupted } from './usTransport'
import { hkFileUrls } from './hkFileUrls'
import type { WorldOptions } from './types'
import {
  financeStatusColumn,
  csvRows,
  financeSectors,
  financeIndustry,
  financeTheme,
} from './usFinanceTaxonomy'
import { HkIssuerIndex } from './hkIdentity'
import { HkFundDirectory } from './hkFundIdentity'
import { protectHkProduct } from './hkDaily'
import { protectHkCounter } from './hkReports'

const cniBase = 'https://www.cnindex.com.cn/zh_information/data_resource/fljg/'
export async function hkDirectoryText(o: WorldOptions, fund: boolean) {
  const file = hkFileUrls[fund ? 'etf' : 'stock']
  const settings = { maxBytes: 8 * 1024 * 1024, pace: 1200, completeFile: true }
  try {
    return await worldText(o, new URL(file.primary), settings)
  } catch (e) {
    o.signal?.throwIfAborted()
    if (!(e instanceof PublicTransferInterrupted)) throw e
    return worldText(o, new URL(file.alternate), {
      ...settings,
      headers: { Accept: 'application/vnd.github.raw+json' },
      pauseOnForbidden: true,
    })
  }
}
const cniGroups = new Map<string, [string, string]>([
  ['C01', ['能源', '能源']],
  ['C02', ['原材料', '原材料']],
  ['C03', ['工业', '工业']],
  ['C04', ['可选消费', '可选消费']],
  ['C05', ['主要消费', '必选消费']],
  ['C06', ['医药卫生', '医疗健康']],
  ['C07', ['金融', '金融']],
  ['C08', ['信息技术', '信息技术']],
  ['C09', ['电信业务', '通信服务']],
  ['C10', ['公用事业', '公用事业']],
  ['C11', ['房地产', '房地产']],
])
type Tag = { sector: string; industry: string }
type ListingTag = Tag & { name: string }
type Report = { date: string; tags: Map<string, ListingTag> }
type Companies = { at: number; value: Map<string, WorldItem>; occupied: Set<string> }
type SourceCache = { cni?: { at: number; value: Report }; hk?: Companies; funds?: Companies }
const memory = new WeakMap<typeof fetch, SourceCache>()
const fresh = (now: number, then: number) => now >= then && now - then < 6 * 3600_000

/** Do not guess URLs or use a vendor's index-constituent products. Select only
 * the public standalone company classification workbook linked for that month. */
export function cniFile(html: string, now: number) {
  const links = [
    ...html.matchAll(
      /dataInfoRequestUrl\('(\.\/\d{6}\/P\d{15,32}\.xlsx)'\)"\s*>.{0,300}?<span>\s*国证行业上市公司分类结果[（(](\d{4})-(\d{1,2})[)）]\s*<\/span>/gs,
    ),
  ]
  const candidates = links.flatMap(([, rel, y, m]) => {
    const month = Number(m)
    const start = Date.UTC(Number(y), month - 1, 1)
    if (month < 1 || month > 12 || start > now || now - start > 550 * 86400_000) return []
    return [{ date: y + '-' + String(month).padStart(2, '0'), url: new URL(rel, cniBase) }]
  })
  candidates.sort((a, b) => b.date.localeCompare(a.date))
  if (!candidates.length) throw new ProviderError('offline')
  return candidates[0]
}
function cleanName(name: string) {
  return name
    .normalize('NFKC')
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/^(?:XD|XR|DR|\*?ST)(?=[\u3400-\u9fff])/, '')
    .replace(/(?:-[RWBSUP]{1,4})+$/, '')
}
export function sameCompany(left: string, right: string) {
  const a = cleanName(left),
    b = cleanName(right)
  return a.length > 0 && a === b
}
function unique<T>(map: Map<string, T>, keys: Set<string>, key: string, value: T) {
  if (keys.has(key)) {
    map.delete(key)
    return
  }
  keys.add(key)
  map.set(key, value)
}
export function readCni(bytes: Uint8Array) {
  const sheet = 'xl/worksheets/sheet1.xml',
    shared = 'xl/sharedStrings.xml'
  const names = new Set<string>()
  if (bytes.byteLength > 2_097_152) throw new ProviderError('offline')
  const files = unzipSync(bytes, {
    filter(entry) {
      if (entry.name !== sheet && entry.name !== shared) return false
      if (names.has(entry.name) || entry.originalSize > 12 * 1024 * 1024)
        throw new ProviderError('offline')
      names.add(entry.name)
      return true
    },
  })
  if (!files[sheet] || !files[shared]) throw new ProviderError('offline')
  const strings = Array.from(strFromU8(files[shared]).matchAll(/<si>(.*?)<\/si>/gs), (m) =>
    m[1]
      .match(/^<t(?: xml:space="preserve")?>([^<>]*)<\/t>$/)?.[1]
      ?.replaceAll('&amp;', '&')
      .trim(),
  )
  const tags = new Map<string, ListingTag>(),
    seen = new Set<string>()
  const rows = strFromU8(files[sheet]).matchAll(/<row\b[^>]*>(.*?)<\/row>/gs)
  let first = true
  for (const [, line] of rows) {
    const cols: Record<string, string> = {}
    for (const [, col, id] of line.matchAll(
      /<c r="([B-K])\d+"[^>]*\bt="s"[^>]*><v>(\d+)<\/v><\/c>/g,
    )) {
      const value = strings[Number(id)]
      if (value) cols[col] = value
    }
    if (first) {
      if (
        cols.B !== '证券代码' ||
        cols.C !== '证券简称' ||
        cols.D !== '一级行业编码' ||
        cols.K !== '四级行业名称'
      )
        throw new ProviderError('offline')
      first = false
      continue
    }
    const { B: code, C: name, D: group, E: label, H: sub, I: industry, J: leaf, K: detail } = cols
    const sector = cniGroups.get(group)
    if (
      !sector ||
      sector[0] !== label ||
      !/^\d{5,6}$/.test(code) ||
      !safeLabel(name, 90) ||
      !/^C\d{6}$/.test(sub) ||
      !sub.startsWith(group) ||
      !/^C\d{8}$/.test(leaf) ||
      !leaf.startsWith(sub) ||
      !safeLabel(industry, 50) ||
      !safeLabel(detail, 50)
    )
      continue
    unique(tags, seen, code, {
      name,
      sector: sector[1],
      industry: industry === detail ? detail : industry + ' · ' + detail,
    })
  }
  if (!tags.size) throw new ProviderError('offline')
  return tags
}
export async function cniReport(o: WorldOptions): Promise<Report> {
  const cached = memory.get(o.request)?.cni
  if (cached && fresh(o.now, cached.at)) return cached.value
  const text = await worldText(o, new URL(cniBase), {
    maxBytes: 512 * 1024,
    pace: 1000,
    retryPublicFile: true,
  })
  const { date, url } = cniFile(text, o.now)
  const raw = await worldBytes(o, url, {
    maxBytes: 2 * 1024 * 1024,
    pace: 1000,
    retryPublicFile: true,
  })
  const tags = readCni(new Uint8Array(raw))
  if (tags.size < 1000) throw new ProviderError('offline')
  const value = { date, tags }
  memory.set(o.request, { ...memory.get(o.request), cni: { at: o.now, value } })
  return value
}

export function readHkCompanies(text: string, fund = false, occupied?: Set<string>) {
  const lines = csvRows(text)
  const header = lines.next().value ?? []
  const cc = fund ? 2 : 3,
    id = fund ? 9 : 16,
    last = financeStatusColumn(header, fund)
  if (
    header[0] !== 'symbol' ||
    header[1] !== 'name' ||
    header[cc] !== 'currency' ||
    (!fund && (header[4] !== 'sector' || header[6] !== 'industry')) ||
    header[7] !== 'exchange' ||
    header[8] !== 'mic' ||
    header[id] !== 'isin' ||
    last < 0
  )
    throw new ProviderError('offline')
  const items = new Map<string, WorldItem>(),
    seen = new Set<string>()
  const issuers = !fund && header[14] === 'website' ? new HkIssuerIndex() : undefined
  const products =
    fund && header.slice(3, 7).join(',') === 'summary,category_group,category,family'
      ? new HkFundDirectory()
      : undefined
  for (const cols of lines) {
    issuers?.add(cols[0], cols[1], cols[1], undefined, cols[14], cols[id])
    products?.add(cols)
    const symbol = cols[0],
      isin = cols[id],
      currency = cols[cc]
    // A delisting, duplicate, malformed row or other currency counter is still
    // evidence of a used code. It cannot be filled as a new listing later.
    const raw = /^(\d{1,5})(?:\.HK)?$/i.exec(symbol?.trim())
    if (raw) occupied?.add(raw[1].padStart(5, '0'))
    const name = safeLabel(cols[1], 240)
    if (
      cols.length !== header.length ||
      cols[last] !== 'False' ||
      cols[7] !== 'HKG' ||
      cols[8] !== 'XHKG' ||
      !name ||
      !/^\d{4,5}\.HK$/.test(symbol) ||
      !Number(symbol.slice(0, -3)) ||
      (currency !== 'HKD' && currency !== 'CNY' && currency !== 'USD')
    )
      continue
    const code = symbol.slice(0, -3).padStart(5, '0')
    const reit = !fund && /\b(?:REIT|real estate investment trust)\b/i.test(name)
    const kind = fund ? 'etf' : reit ? 'security' : 'stock'
    const key = ['HKEX', kind, symbol, currency].join(':')
    const sector = fund ? '指数基金' : reit ? '房地产' : (financeSectors.get(cols[4]) ?? '待分类')
    const industry = fund
      ? financeTheme(cols[4], cols[5])
      : (financeIndustry(cols[6]) ?? safeLabel(cols[6], 96))
    const item: WorldItem = {
      id: key,
      ref: code,
      symbol,
      name,
      exchange: 'HKEX',
      market: 'HK',
      kind,
      currency,
      category: fund ? 'ETF' : reit ? 'REIT' : '股票',
      sector,
      industry,
      isin: /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin) ? isin : undefined,
    }
    unique(items, seen, code, protectHkCounter(protectHkProduct(item)))
  }
  if (!items.size) throw new ProviderError('offline')
  issuers?.bind(items)
  products?.bind(items)
  return items
}
export async function hkCompanies(o: WorldOptions, fund = false, reserved?: Set<string>) {
  const key = fund ? 'funds' : 'hk'
  let cached = memory.get(o.request)?.[key]
  if (!cached || !fresh(o.now, cached.at)) {
    const raw = await hkDirectoryText(o, fund)
    const occupied = new Set<string>()
    const value = readHkCompanies(raw, fund, occupied)
    if (value.size < (fund ? 50 : 500)) throw new ProviderError('offline')
    cached = { at: o.now, value, occupied }
    memory.set(o.request, { ...memory.get(o.request), [key]: cached })
  }
  if (reserved) for (const code of cached.occupied) reserved.add(code)
  return cached.value
}
export function applyIndustries(
  items: Map<string, WorldItem>,
  report?: Report,
  hk?: Map<string, WorldItem>,
) {
  let cniCount = 0,
    hkCount = 0
  for (const [code, item] of items) {
    if (item.kind !== 'stock' && item.category !== 'REIT') continue
    const row = report?.tags.get(code)
    const local = row && sameCompany(item.alias ?? item.name, row.name) ? row : undefined
    const matched = hk && item.market === 'HK' && item.isin ? hk.get(code) : undefined
    const tag =
      local ??
      (matched?.currency === item.currency &&
      matched.isin === item.isin &&
      matched.symbol === item.symbol &&
      matched.industry
        ? matched
        : undefined)
    if (!tag) continue
    if (local) cniCount++
    else hkCount++
    // Existing project groups (e.g. new energy) remain stable across sources.
    const sector = /待分类|未分类/.test(item.sector) ? tag.sector : item.sector
    items.set(code, { ...item, sector, industry: tag.industry })
  }
  return { cniCount, hkCount }
}
