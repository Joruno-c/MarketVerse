import { z } from 'zod'
import type { CryptoVenueReport, WorldItem } from '@marketverse/shared'

const label = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u)
const clock = z.iso.datetime()
const n = z.int().nonnegative()
const report = z.strictObject({
  id: z.string(),
  checkedAt: clock,
  quality: z
    .strictObject({
      asOf: clock,
      status: z.enum(['ok', 'warning', 'stale', 'unknown']),
      stale: z.boolean(),
      level: z.enum(['high', 'medium', 'low', 'very_low', 'none']).optional(),
      exchanges: n.optional(),
      pairs: n.optional(),
    })
    .optional(),
  markets: z
    .array(
      z.strictObject({
        name: label,
        quote: label.max(80),
        price: z.number().positive(),
        usd: z.number().positive(),
        volumeUsd: z.number().nonnegative().optional(),
        time: clock,
      }),
    )
    .max(50)
    .optional(),
})
export function readVenueReport(
  raw: unknown,
  item: Pick<WorldItem, 'id' | 'ref' | 'symbol'>,
  now = Date.now(),
): CryptoVenueReport {
  const parsed = report.safeParse(raw)
  const error = () => new Error('无法核对项目编号、时间或交易对，请重新查阅。')
  if (!parsed.success) throw error()
  const { id, quality, markets, checkedAt } = parsed.data
  const checked = Date.parse(checkedAt)
  if (
    !item.ref ||
    !/^[1-9]\d{0,14}$/.test(item.ref) ||
    id !== item.id ||
    id !== 'COINLORE:crypto:C' + item.ref + ':USD' ||
    !Number.isFinite(now) ||
    !Number.isFinite(checked) ||
    checked > now + 60000 ||
    checked < now - 600000 ||
    (!quality && !markets)
  )
    throw error()
  if (quality) {
    const age = checked - Date.parse(quality.asOf)
    if (
      age < -60000 ||
      (!quality.stale && (age > 86400000 || quality.status === 'stale')) ||
      (quality.stale &&
        (quality.level !== undefined ||
          quality.exchanges !== undefined ||
          quality.pairs !== undefined))
    )
      throw error()
  }
  for (const row of markets ?? []) {
    const age = checked - Date.parse(row.time)
    if (
      age < -60000 ||
      age > 86400000 ||
      row.name.trim() !== row.name ||
      row.quote.trim() !== row.quote ||
      row.quote.normalize('NFKC').toUpperCase() === item.symbol.normalize('NFKC').toUpperCase()
    )
      throw error()
  }
  return parsed.data
}
