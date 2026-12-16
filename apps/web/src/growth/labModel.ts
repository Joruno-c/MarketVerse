import { z } from 'zod'
import { quotes, activityFor, activityScale } from '@marketverse/market-engine'
import { positionHeight, positionValue, applySplit } from '@marketverse/portfolio-engine'
import {
  baseSize,
  FinishClock,
  seedOf,
  target,
  type Tower,
  type Gain,
} from '@marketverse/city-engine'
import type { MarketStatus, ConnectionStatus } from '@marketverse/shared'

export const presets = [
  { label: '放量上涨', price: 116, volume: 4.6 },
  { label: '缩量上涨', price: 116, volume: 0.25 },
  { label: '放量下跌', price: 84, volume: 4.6 },
  { label: '缩量下跌', price: 84, volume: 0.25 },
]
const scope = quotes.filter((q) => q.market === 'US')
const codes = ['NVDA', 'JPM', 'TSLA', 'XOM']
const names = [
  ...codes.map((c) => scope.find((q) => q.symbol === c)!),
  ...scope.filter((q) => !codes.includes(q.symbol)),
]
const origin = '2026-12-11T00:00:00.000Z'
const localMinute = (minute: number) => Date.parse(origin) + (minute + 300) * 60000
export const displayTime = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map((x) => String(x).padStart(2, '0')).join(':')
const plot = (i: number) => {
  const ring = Math.floor(Math.sqrt(i) / 2)
  const side = 2 * ring + 2
  const index = i - 4 * ring ** 2
  if (index < side) return { x: ring - index, z: ring }
  if (index < 2 * side - 1) return { x: -ring - 1, z: ring - (index - side + 1) }
  if (index < 3 * side - 2) return { x: -ring - 1 + (index - 2 * side + 2), z: -ring - 1 }
  return { x: ring, z: -ring - 1 + (index - 3 * side + 3) }
}
const limits = z
  .object({
    price: z.number().min(1).max(500),
    base: z.number().min(10).max(300),
    rvol: z.number().min(0).max(10),
    quantity: z.number().min(0).max(20000),
    fx: z.number().min(0.01).max(5),
    gain: z.union([z.literal(1), z.literal(2)]),
    split: z.boolean(),
    peak: z.number().positive().max(1000),
  })
  .strict()
export type Inputs = z.infer<typeof limits>
const persisted = z.object({ version: z.literal(1), plots: z.array(limits).length(4) }).strict()
const key = 'marketverse.growth.lab.1'
export function readLab() {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return { plots: undefined }
    return persisted.parse(JSON.parse(raw))
  } catch {
    return { plots: undefined, error: '演示记录无法读取，已保留原始文件。' }
  }
}
export function saveLab(rows: Inputs[]) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify(
        persisted.parse({
          version: 1,
          plots: rows.slice(0, 4).map((r) => ({
            price: r.price,
            base: r.base,
            rvol: r.rvol,
            quantity: r.quantity,
            fx: r.fx,
            gain: r.gain,
            split: r.split,
            peak: r.peak,
          })),
        }),
      ),
    )
    return true
  } catch {
    return false
  }
}
export type Sim = {
  marketStatus: MarketStatus
  connection: ConnectionStatus
  minute: number
  missing: 'ok' | 'price' | 'volume' | 'samples'
}
export const initialSim: Sim = {
  marketStatus: 'Open',
  connection: 'Connected',
  minute: 600,
  missing: 'ok',
}
export function isFrozen(sim: Sim) {
  return sim.marketStatus !== 'Open' || sim.connection !== 'Connected'
}
export function starting(i: number): Inputs {
  const p = presets[i % 4]
  return {
    base: 100,
    price: p.price,
    rvol: p.volume,
    fx: 1,
    quantity: 100,
    gain: 2,
    split: false,
    peak: Math.max(100, p.price),
  }
}
export function adjust(value: Inputs, change: Partial<Inputs>) {
  const next = { ...value, ...change }
  const spot = next.price * (next.split ? 2 : 1)
  next.peak = next.base === value.base ? Math.max(value.peak, spot) : Math.max(next.base, spot)
  return limits.parse(next)
}
export function priceForMultiple(value: Inputs, percent: number) {
  const price = Number(((value.base * percent) / 100 / (value.split ? 2 : 1)).toFixed(4))
  return price >= 1 && price <= 500 ? price : undefined
}
export function splitDemo(value: Inputs) {
  const id = 'demo-20261211'
  const updated = applySplit(
    {
      price: String(value.price),
      quantity: String(value.quantity),
      applied: value.split ? [id] : [],
    },
    { id, factor: '2' },
  )
  return adjust(value, {
    price: Number(updated.price),
    quantity: Number(updated.quantity),
    split: true,
  })
}
export function labPoint(
  i: number,
  value: Inputs,
  sim: Sim,
  holding: boolean,
  gain: Gain = value.gain,
  longTerm = false,
) {
  const item = names[i % names.length]
  const asset =
    i < names.length
      ? item
      : { ...item, id: 'SIM:stock:M' + i + ':USD', symbol: 'M' + i, name: '模拟企业 ' + i }
  const at = localMinute(sim.minute)
  const comparable = value.price * (value.split ? 2 : 1)
  const change = 100 * (comparable / 100 - 1)
  const q = { ...asset, price: value.price, change, timestamp: new Date(at).toISOString() }
  const info = activityFor(q, {
    now: at,
    rvol: sim.missing === 'volume' ? null : value.rvol,
    samples: sim.missing === 'samples' ? 3 : 20,
    missingPrice: sim.missing === 'price',
    connection: sim.connection,
    marketStatus: sim.marketStatus,
  })
  const baseHeight = baseSize('US', i < 4 ? 600e9 : item.marketCap)
  const goal = target(comparable, value.base, baseHeight, gain, longTerm && !holding)!
  const amount = positionValue(String(value.quantity), String(value.price), String(value.fx))
  const height = holding ? positionHeight(amount) : goal.height
  const peak = target(value.peak, value.base, baseHeight, gain, longTerm && !holding)!.height
  const busy = info.activity ?? activityScale(value.rvol)!
  const tower: Tower = {
    ...plot(i < 4 ? (i + 2) % 4 : i),
    id: asset.id,
    name: q.name,
    symbol: q.symbol,
    market: 'US',
    sector: q.sector,
    industry: q.industry,
    kind: q.kind,
    width: 2.32,
    height,
    seed: seedOf(asset.id),
    change,
    busy,
    activity: value.rvol,
    luxury: goal.luxury,
    growthLabel: holding
      ? Math.round(amount).toLocaleString('en-US') + ' 单位'
      : (goal.growthReturn >= 0 ? '+' : '') + (goal.growthReturn * 100).toFixed(1) + '%',
  }
  return { q, info, goal, amount, baseHeight, peak, busy, tower }
}
export type Sample = ReturnType<typeof labPoint>
export class LabFinishes {
  timers = new Map<string, FinishClock>()
  update(p: Sample, now: number, frozen: boolean) {
    const id = p.tower.id
    if (!this.timers.has(id)) this.timers.set(id, new FinishClock(p.goal.luxury))
    return this.timers.get(id)!.observe(p.goal.luxury, now, frozen)
  }
}
