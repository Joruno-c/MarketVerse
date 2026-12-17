import { Dexie } from 'dexie'
import { z } from 'zod'
import type { FxRates, Quote } from '@marketverse/shared'
import {
  auditLedger,
  portfolioAssets,
  demoSplitQuotes,
  summarize,
  type Portfolio,
  type Transaction,
} from '@marketverse/portfolio-engine'
import { checkSnapshots } from './snapshots'
export { makeSnapshotReader, snapshotSummary } from './snapshots'
export { MAX_SNAPSHOTS } from './schema'
import {
  backupSchema,
  hasDividendSource,
  MAX_TRANSACTIONS,
  portfolioSchema,
  transactionSchema,
} from './schema'

export { appearanceSchema } from './schema'
export * from './anchors'

const db = new Dexie('MarketVerse')
db.version(1).stores({ portfolios: 'id' })
// New optional snapshots are embedded. Keep old IDs and transactions byte-for-byte.
db.version(2).stores({ portfolios: 'id' })
// v3 only extends the journal with an audited split row. Existing rows remain unchanged.
db.version(3).stores({ portfolios: 'id' })
// v4 permits an explicit dividend source. Never infer one for legacy rows.
db.version(4).stores({ portfolios: 'id' })
// v5 adds optional identity-only descriptors for holdings outside the built-in catalogue.
db.version(5).stores({ portfolios: 'id' })
const portfolios = db.table<Portfolio, string>('portfolios')
const cityId = z.uuid()

// Validate both imported and persisted records before exposing them to the UI.
// The accounting engine checks chronological balances, oversells and FX rules.
function checkLedger(p: Portfolio, quotes: Quote[], rates: FxRates, previous?: Portfolio) {
  const ids = new Set(portfolioAssets(p, quotes).map((q) => q.id))
  if (p.instruments?.some((i) => quotes.some((q) => q.id === i.id)))
    throw new Error('资产档案不能覆盖内置代码。')
  if (Object.keys(p.layout).some((key) => key !== 'cash' && !ids.has(key))) {
    throw new Error('城市布局包含未知资产。')
  }
  if (p.instruments?.length) {
    if (p.transactions.some((tx) => tx.split?.mode === 'demo'))
      throw new Error('全市场持仓不支持模拟拆股。请选择独立城市。')
    auditLedger(p, quotes)
  } else summarize(p, demoSplitQuotes(p, quotes), rates)
  checkSnapshots(p, quotes, previous)
  return p
}

function validate(value: unknown): Portfolio {
  const result = portfolioSchema.safeParse(value)
  if (result.success) return result.data
  const [key, row] = result.error.issues[0].path
  switch (key) {
    case 'name':
      throw new Error('请填写 1 至 32 个字符的城市名称。')
    case 'instruments':
      throw new Error('全市场资产档案无效、重复或超出地块上限。')
    case 'thresholds':
      throw new Error('请按递增顺序填写 7 个正数门槛，最高 1 万亿美元。')
    case 'layout':
      throw new Error('每个地块只能放一栋建筑，坐标应为 −12 至 12 之间的整数。')
    case 'snapshots':
      throw new Error('城市快照参数无效或已达到 256 张上限。')
    case 'transactions':
      if (typeof row === 'number') {
        throw new Error(
          '请检查第 ' +
            (row + 1) +
            ' 条交易。金额和数量最多 14 位整数、12 位小数，不能使用科学记数法。',
        )
      }
      throw new Error('每座城市最多保存 10000 条交易，交易编号不能重复。')
    default:
      throw new Error('城市数据格式无效。')
  }
}

export async function loadPortfolios(quotes: Quote[], rates: FxRates): Promise<Portfolio[]> {
  const stored = await portfolios.toArray()
  return stored
    .map((row) => checkLedger(validate(row), quotes, rates))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
}

/** Read a single selected city without opening the versioned Dexie connection.
 * A missing database must stay missing, and an older one must not be upgraded. */
export async function readExistingPortfolio(id: string, quotes: Quote[], rates: FxRates) {
  if (!cityId.safeParse(id).success) return
  const stored = await new Promise<unknown>((resolve, reject) => {
    const request = indexedDB.open(db.name)
    request.onupgradeneeded = () => {
      request.transaction!.abort()
      resolve(undefined)
    }
    request.onerror = (event) => {
      event.preventDefault()
      reject(request.error)
    }
    request.onsuccess = () => {
      const connection = request.result
      try {
        const tx = connection.transaction('portfolios', 'readonly')
        const row = tx.objectStore('portfolios').get(id)
        tx.oncomplete = () => resolve(row.result)
        tx.onabort = () => reject(tx.error)
      } catch (error) {
        reject(error)
      } finally {
        connection.close()
      }
    }
  })
  if (stored === undefined) return
  const city = validate(stored)
  if (city.id !== id) throw new Error('所选城市与本地记录不符。')
  return checkLedger(city, quotes, rates)
}

export async function savePortfolio(
  p: Portfolio,
  quotes: Quote[],
  rates: FxRates,
  previous?: Portfolio,
): Promise<void> {
  const next = checkLedger(validate(p), quotes, rates, previous)
  if (
    next.instruments?.length ||
    next.snapshots?.length ||
    next.transactions.some((tx) => tx.split || hasDividendSource(tx))
  )
    serialize(next)
  const prior = previous === undefined ? undefined : validate(previous)
  if (
    prior?.instruments &&
    JSON.stringify(prior.instruments) !==
      JSON.stringify(next.instruments?.slice(0, prior.instruments.length))
  )
    throw new Error('不能改写已记账资产档案。')
  if (
    prior &&
    JSON.stringify(prior.transactions) !==
      JSON.stringify(next.transactions.slice(0, prior.transactions.length))
  )
    throw new Error('必须保留原始流水。新记录只能追加到本城账本。')
  const expected = prior && JSON.stringify(prior)
  // A layout or name edit also writes the ledger. Compare and write inside a
  // single transaction so a stale tab cannot discard another tab's changes.
  await db.transaction('rw', portfolios, async () => {
    const stored = await portfolios.get(next.id)
    const actual = stored === undefined ? undefined : JSON.stringify(validate(stored))
    if (actual !== expected) {
      throw new Error('城市数据已发生变化，未保存本次修改。请刷新页面后重试。')
    }
    await portfolios.put(next)
  })
}

export const MAX_IMPORT_BYTES = 8 * 1024 * 1024

function cleanFile(input: string) {
  if (
    input.length > MAX_IMPORT_BYTES ||
    new TextEncoder().encode(input).length > MAX_IMPORT_BYTES
  ) {
    throw new Error('文件大小不能超过 8 MB。')
  }
  return input.replace(/^\uFEFF/, '').trim()
}

export function serialize(p: Portfolio): string {
  const city = validate(p)
  const text = JSON.stringify({
    version: city.instruments?.length
      ? 5
      : city.transactions.some(hasDividendSource)
        ? 4
        : city.transactions.some((tx) => tx.split)
          ? 3
          : 2,
    portfolio: { ...city, snapshots: city.snapshots ?? [] },
  })
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES)
    throw new Error('城市备份已超过 8 MB，请先整理快照。')
  return text
}

export function parseBackup(json: string, quotes: Quote[], rates: FxRates): Portfolio {
  const text = cleanFile(json)
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('无法读取 JSON，请选择完整的城市备份文件。')
  }
  const result = backupSchema.safeParse(data)
  if (!result.success) throw new Error('备份版本或内容无效，请选择 MarketVerse v1 至 v5 城市备份。')
  const p: Portfolio = checkLedger(result.data.portfolio, quotes, rates)
  if (!p.snapshots?.length) delete p.snapshots
  // Never let a supplied ID silently replace a local city.
  return { ...p, id: crypto.randomUUID() }
}

const header = 'timestamp,type,assetId,currency,quantity,price,fee,fxRate'

// Fixed unquoted CSV only. The caller appends all rows and passes the full
// ledger to savePortfolio, so financial validation precedes any write.
export function parseCsv(csv: string): Transaction[] {
  const [first, ...rows] = cleanFile(csv).split(/\r?\n/, MAX_TRANSACTIONS + 2)
  if (first !== header) throw new Error('CSV 表头必须为 ' + header)
  if (!rows.length || rows.length > MAX_TRANSACTIONS)
    throw new Error('CSV 需要包含 1 到 10000 条记录。')
  return rows.map((row, i) => {
    const fields = row.split(',', 9)
    const [timestamp, type, assetId, currency, quantity, price, fee, fxRate] = fields
    const result = transactionSchema.safeParse({
      id: crypto.randomUUID(),
      timestamp,
      type,
      assetId: assetId || undefined,
      currency,
      quantity,
      price,
      fee,
      fxRate,
    })
    if (fields.length !== 8 || !result.success)
      throw new Error('CSV 第 ' + (i + 2) + ' 行格式无效。')
    return result.data
  })
}
