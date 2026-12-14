import {matchesInstrument} from '@marketverse/shared'
import { z } from 'zod'
import type { CitySnapshot, Portfolio, Transaction } from '@marketverse/portfolio-engine'

export const MAX_TRANSACTIONS = 10_000
const currency = z.enum(['USD', 'HKD', 'CNY'])
const assetId = z
  .string()
  .regex(/^[A-Za-z0-9_.-]{1,32}:(stock|etf|crypto):[A-Za-z0-9_.-]{1,32}:(USD|HKD|CNY)$/)
// 25 × 25 fixed lots. One permanent lot is reserved for cash, even when empty.
const maxAssets = 624
const label = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u)
const instrument = z
  .strictObject({
    id: assetId,
    market: z.enum(['US', 'CN', 'HK', 'CRYPTO']),
    exchange: label(32),
    symbol: label(80),
    kind: z.enum(['stock', 'etf', 'crypto']),
    currency,
    name: label(400),
    sector: label(96),
    category: label(96),
    industry: label(96).optional(),
    board: label(96).optional(),
    isin: z
      .string()
      .regex(/^[A-Z]{2}[A-Z0-9]{10}$/)
      .optional(),
  })
  .refine(matchesInstrument)
const decimal = z.string().regex(/^\d{1,14}(?:\.\d{1,12})?$/)
const positive = decimal.regex(/[1-9]/)
const coordinate = z.int().min(-12).max(12)
const plot = z.strictObject({ x: coordinate, z: coordinate })

// Reject oversized collections before Zod visits individual entries.
function boundedList<T extends z.ZodType>(schema: T, max: number) {
  return z.preprocess(
    (rows) => (Array.isArray(rows) && rows.length <= max ? rows : null),
    z.array(schema),
  )
}

const originalTransaction: z.ZodType<Transaction> = z
  .strictObject({
    id: z.uuid(),
    timestamp: z.iso.datetime({ offset: true }).max(40),
    type: z.enum(['set', 'buy', 'sell', 'deposit', 'withdrawal', 'dividend', 'fee']),
    assetId: assetId.optional(),
    currency,
    quantity: decimal,
    price: positive,
    fee: decimal,
    fxRate: positive,
  })
  .refine((row) => {
    const trade = row.type === 'buy' || row.type === 'sell'
    const position = trade || row.type === 'set'
    if (position !== Boolean(row.assetId)) return false
    if (row.assetId && !row.assetId.endsWith(':' + row.currency)) return false
    if (row.currency === 'USD' && !/^0*1(?:\.0+)?$/.test(row.fxRate)) return false
    if (!trade && /[1-9]/.test(row.fee)) return false
    if (!position) return /^0*1(?:\.0+)?$/.test(row.quantity)
    return !trade || /[1-9]/.test(row.quantity)
  })

const linkedDividend = z
  .strictObject({
    id: z.uuid(),
    timestamp: z.iso.datetime({ offset: true }).max(40),
    type: z.literal('dividend'),
    assetId: assetId.refine((id) => !id.includes(':crypto:')),
    currency,
    quantity: decimal.regex(/^0*1(?:\.0+)?$/),
    price: positive,
    fee: decimal.regex(/^0+(?:\.0+)?$/),
    fxRate: positive,
  })
  .refine((row) => row.currency !== 'USD' || /^0*1(?:\.0+)?$/.test(row.fxRate))
export const transactionSchema: z.ZodType<Transaction> = z.union([
  originalTransaction,
  linkedDividend,
])
export const hasDividendSource = (tx: Transaction) => tx.type === 'dividend' && !!tx.assetId

const layout = z
  .preprocess(
    (value) => {
      if (!value || typeof value !== 'object' || Object.hasOwn(value, '__proto__')) return null
      return Object.keys(value).length <= 625 ? value : null
    },
    z.record(z.union([assetId, z.literal('cash')]), plot),
  )
  .refine((value) => {
    const plots = Object.values(value)
    return new Set(plots.map(({ x, z }) => x + ',' + z)).size === plots.length
  })

const thresholds = boundedList(z.number().positive().max(1e12), 7).refine(
  (levels) => levels.length === 7 && levels.every((n, i) => n > (levels[i - 1] ?? 0)),
)
export const MAX_SNAPSHOTS = 256
const source = z
  .string()
  .trim()
  .min(1)
  .max(96)
  .regex(/^\P{Cc}+$/u)
function makeSnapshotSchema(limit: number): z.ZodType<CitySnapshot> {
  return z.strictObject({
    at: z.iso.datetime().max(40),
    size: z.int().nonnegative().max(MAX_TRANSACTIONS),
    mode: z.enum(['demo', 'market']),
    total: z.number().nonnegative(),
    marks: boundedList(
      z.strictObject({
        id: assetId,
        price: z.number().positive(),
        change: z.number().gt(-100).optional(),
        rvol: z.number().nonnegative().optional(),
        timestamp: z.iso.datetime({ offset: true }).max(40),
        mode: z.enum(['demo', 'live', 'delayed']),
        source,
      }),
      limit,
    ),
    rates: z.strictObject({
      USD: z.literal(1),
      HKD: z.number().positive().optional(),
      CNY: z.number().positive().optional(),
    }),
    fxDate: z.iso.date().optional(),
    fxSource: source.optional(),
    layout,
    thresholds,
  })
}
export const snapshotSchema = makeSnapshotSchema(192)
const snapshots = boundedList(snapshotSchema, MAX_SNAPSHOTS)
const worldSnapshots = boundedList(makeSnapshotSchema(maxAssets), MAX_SNAPSHOTS)
const legacy = z.strictObject({
  id: z.uuid(),
  name: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^\P{Cc}+$/u),
  transactions: boundedList(originalTransaction, MAX_TRANSACTIONS).refine(
    (rows) => new Set(rows.map((row) => row.id)).size === rows.length,
  ),
  manual: z.boolean(),
  layout,
  thresholds,
})
const splitSchema = z
  .strictObject({
    id: z.uuid(),
    type: z.literal('split'),
    assetId,
    currency,
    timestamp: z.iso.datetime({ offset: true }).max(40),
    price: z.literal('1'),
    quantity: z.literal('1'),
    fee: z.literal('0'),
    fxRate: z.literal('1'),
    split: z.strictObject({
      id: z.string().regex(/^[A-Za-z0-9_.:-]{1,96}$/),
      mode: z.enum(['demo', 'market']),
      factor: z
        .string()
        .regex(/^\d{1,4}(?:\.\d{1,6})?$/)
        .refine((value) => Number(value) > 1 && Number(value) <= 1000),
      quantityAdjusted: z.boolean(),
    }),
  })
  .refine((row) => row.assetId.endsWith(':' + row.currency) && !row.assetId.includes(':crypto:'))

const current = legacy.extend({
  transactions: boundedList(z.union([transactionSchema, splitSchema]), MAX_TRANSACTIONS).refine(
    (rows) => new Set(rows.map((row) => row.id)).size === rows.length,
  ),
  snapshots: snapshots.optional(),
})
const instruments = boundedList(instrument, maxAssets).refine(
  (rows) => rows.length > 0 && new Set(rows.map((r) => r.id)).size === rows.length,
)
function references(p: Portfolio) {
  if (!p.instruments?.length) return !p.snapshots?.some((s) => s.marks.length > 192)
  const assets = new Set(p.transactions.map((t) => t.assetId).filter((id) => !!id))
  return (
    p.instruments.every((i) => assets.has(i.id)) &&
    new Set([...assets, ...Object.keys(p.layout), 'cash']).size <= maxAssets + 1
  )
}
export const portfolioSchema: z.ZodType<Portfolio> = current
  .extend({ instruments: instruments.optional(), snapshots: worldSnapshots.optional() })
  .refine(references)

export const backupSchema = z.discriminatedUnion('version', [
  z.strictObject({ version: z.literal(1), portfolio: legacy }),
  z.strictObject({ version: z.literal(2), portfolio: legacy.extend({ snapshots }) }),
  z.strictObject({
    version: z.literal(3),
    portfolio: current
      .extend({ snapshots })
      .refine(
        (p) =>
          p.transactions.some((tx) => tx.type === 'split') &&
          !p.transactions.some(hasDividendSource),
      ),
  }),
  z.strictObject({
    version: z.literal(4),
    portfolio: current.extend({ snapshots }).refine((p) => p.transactions.some(hasDividendSource)),
  }),
  z.strictObject({
    version: z.literal(5),
    portfolio: current.extend({ snapshots: worldSnapshots, instruments }).refine(references),
  }),
])

// Reserved for an appearance-only export. Never reuse the private backup as
// a sharing format. No code currently sends or publishes this representation.
export const appearanceSchema = z.strictObject({
  version: z.literal(1),
  buildings: boundedList(
    z.strictObject({
      style: z.enum(['tower', 'campus', 'bank', 'digital']),
      plot,
      normalizedHeight: z.number().min(0).max(1),
    }),
    625,
  ),
})
