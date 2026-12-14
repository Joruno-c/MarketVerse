import { z } from 'zod'

const finite = z.number().finite()
const amount = finite.positive()
const date = z.iso.datetime({ offset: true })
const text = z.string().min(1).max(192)
const point = z
  .object({
    time: date,
    price: amount,
    factor: amount,
    cap: amount.nullable(),
    baseHeight: amount.max(16),
    high: amount,
  })
  .strict()
  .refine((p) => p.price * p.factor <= p.high)
export type AnchorPoint = z.infer<typeof point>
const record = z
  .object({
    version: z.literal(1),
    id: text,
    source: text,
    exchange: text,
    currency: z.enum(['USD', 'HKD', 'CNY']),
    market: z.enum(['US', 'HK', 'CN', 'CRYPTO']),
    basis: z.enum(['simulation', 'spot', 'split', 'reviewed']),
    x: finite.int().min(-32).max(32),
    z: finite.int().min(-32).max(32),
    seed: finite.int().min(0).max(4294967295),
    width: amount.min(1).max(2.7),
    scale: z.literal('cap-log-v1'),
    gain: z.union([z.literal(1), z.literal(2)]),
    start: point,
    alternate: point.optional(),
    active: z.enum(['start', 'alternate']),
    last: z
      .object({ time: date, price: amount, factor: amount, change: finite.nullable() })
      .strict(),
    confirmations: z
      .array(z.object({ day: z.iso.date(), ratio: amount, at: date }).strict())
      .max(4096),
  })
  .strict()
  .refine(
    (r) =>
      (r.active === 'start' || !!r.alternate) &&
      Number.isFinite(r.last.price * r.last.factor) &&
      r.last.price * r.last.factor > 0 &&
      new Set(r.confirmations.map((c) => c.day)).size === r.confirmations.length,
  )
export type AnchorRecord = z.infer<typeof record>
export type AnchorScope = Pick<
  AnchorRecord,
  'id' | 'source' | 'exchange' | 'market' | 'currency' | 'basis'
>
export function anchorKey(scope: AnchorScope) {
  return (
    'marketverse.growth.1.' +
    JSON.stringify([
      scope.market,
      scope.id,
      scope.exchange,
      scope.currency,
      scope.source,
      scope.basis,
    ])
  )
}
export interface StoredAnchor {
  record?: AnchorRecord
  raw: string | null
  error?: string
}
export function readAnchor(scope: AnchorScope, storage: Pick<Storage, 'getItem'>): StoredAnchor {
  try {
    const raw = storage.getItem(anchorKey(scope))
    if (raw === null) return { raw }
    const result = record.safeParse(JSON.parse(raw))
    if (result.success && anchorKey(result.data) === anchorKey(scope))
      return { record: result.data, raw }
  } catch {
    /* Inform the caller, never overwrite a corrupt or newer version. */
  }
  return { raw: null, error: '成长记录不可用，已保留原数据。' }
}
export function writeAnchor(
  value: AnchorRecord,
  prior: StoredAnchor,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
): StoredAnchor {
  if (prior.error) return prior
  try {
    const key = anchorKey(value)
    if (storage.getItem(key) !== prior.raw)
      return { ...prior, error: '其他页面已调整成长记录，请刷新后再试。' }
    const raw = JSON.stringify(record.parse(value))
    if (raw !== prior.raw) storage.setItem(key, raw)
    return { record: value, raw }
  } catch {
    return { ...prior, error: '成长记录未能保存，当前调整仅本页可见。' }
  }
}
