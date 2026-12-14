import { z } from 'zod'
import type { Quote } from '@marketverse/shared'

const label = z.string().trim().min(1).max(80)
const code = z.string().regex(/^[A-Za-z0-9_.-]{1,32}$/)

// Provider adapters must map their fields, denomination and time zone first.
// Never accept an unusable trade price into the valuation path.
const fields = z.object({
  symbol: code,
  name: label,
  market: z.enum(['US', 'HK', 'CN', 'CRYPTO']),
  exchange: code,
  kind: z.enum(['stock', 'etf', 'crypto']),
  currency: z.enum(['USD', 'HKD', 'CNY']),
  sector: label,
  price: z.number().positive(),
  change: z.number().gt(-100),
  marketCap: z.number().nonnegative(),
  turnover: z.number().nonnegative(),
  rvol: z.number().nonnegative(),
  splitFactor: z.number().positive().optional(),
  volume: z.number().nonnegative(),
  timestamp: z.iso.datetime({ offset: true }),
  source: label,
  mode: z.enum(['demo', 'delayed', 'live']),
})

export function normalizeQuote(input: unknown): Quote {
  const row = fields.parse(input)
  const id = [row.exchange, row.kind, row.symbol, row.currency].join(':')
  return { ...row, id, timestamp: new Date(row.timestamp).toISOString() }
}
