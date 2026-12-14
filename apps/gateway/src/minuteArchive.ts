import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import {
  comparableStarts,
  marketSession,
  minuteSeries,
  sameSeries,
} from '@marketverse/market-engine'
import type { MinutePoint, MinuteSeries, RealRow } from '@marketverse/shared'

const hour = 3600_000
const slotCount = 24 * 45
const pointSchema = z.object({
  start: z.number().int().positive().multipleOf(60_000),
  volume: z.number().nonnegative().max(1e25),
  revision: z.number().int().nonnegative().optional(),
})
const fileSchema = z.object({
  version: z.literal(1),
  partition: z.string().regex(/^[0-9a-f]{64}$/),
  epochHour: z.number().int().nonnegative(),
  rows: z.array(z.tuple([z.string().max(256), z.array(pointSchema).max(60)])).max(48),
})
type Page = Map<string, Map<number, MinutePoint>>
function seriesKey(s: MinuteSeries) {
  return JSON.stringify([s.id, s.market, s.source, s.unit, s.coverage, s.basis])
}
/** Server-only rotating cache of public observations. Never pass portfolio data
 * to this class. A new provider credential starts an independent series. */
export class MinuteArchive {
  private readonly pages = new Map<number, Page>()
  private readonly conflicts = new Map<string, { start: number; revision: number }>()
  private readonly partition: string
  private queue = Promise.resolve()
  private warned = false
  constructor(
    private readonly market: 'US' | 'CRYPTO',
    credential = '',
    private readonly root = join('.cache', 'marketverse-minutes-v1'),
  ) {
    this.partition = createHash('sha256')
      .update('MV1:' + market + ':' + credential)
      .digest('hex')
  }
  private file(id: number) {
    return join(this.root, this.market + '-' + (id % slotCount) + '.json')
  }
  private async read(id: number): Promise<Page> {
    const result: Page = new Map()
    const path = this.file(id)
    try {
      const stat = await lstat(path)
      if (!stat.isFile() || stat.size > 512 * 1024) return result
      const value = fileSchema.safeParse(JSON.parse(await readFile(path, 'utf8')))
      if (!value.success || value.data.epochHour !== id || value.data.partition !== this.partition)
        return result
      for (const [series, points] of value.data.rows) {
        const byStart = new Map<number, MinutePoint>()
        if (result.has(series)) return new Map()
        for (const p of points) {
          if (Math.floor(p.start / hour) !== id || byStart.has(p.start)) return new Map()
          byStart.set(p.start, p)
        }
        result.set(series, byStart)
      }
    } catch {
      /* A missing or malformed cache is never a source of volume. */
    }
    return result
  }
  private async save(id: number, page: Page) {
    const path = this.file(id)
    const temp = path + '.' + randomUUID() + '.tmp'
    let created = false
    try {
      const data = fileSchema.parse({
        version: 1,
        partition: this.partition,
        epochHour: id,
        rows: [...page].map(([key, points]) => [key, [...points.values()]]),
      })
      await mkdir(this.root, { recursive: true })
      if (!(await lstat(this.root)).isDirectory()) throw new Error()
      await writeFile(temp, JSON.stringify(data), { flag: 'wx', mode: 0o600 })
      created = true
      await rename(temp, path)
    } catch {
      if (created) await unlink(temp).catch(() => {})
      if (!this.warned) console.warn('分钟样本缓存不可写，报价仍可使用。')
      this.warned = true
    }
  }
  private async collect(rows: RealRow[], now: number) {
    const start = Math.floor(now / 60_000) * 60_000 - 60_000
    if (marketSession(this.market, start) !== 'Open') return rows
    // Keep the first session of a new calendar even when it has no prior days.
    const prior = comparableStarts(this.market, start)
    for (const [key, p] of this.conflicts) if (p.start !== start) this.conflicts.delete(key)
    const needed = new Set([start, ...prior].map((t) => Math.floor(t / hour)))
    for (const id of this.pages.keys()) if (!needed.has(id)) this.pages.delete(id)
    await Promise.all(
      [...needed].map(async (id) => {
        if (!this.pages.has(id)) this.pages.set(id, await this.read(id))
      }),
    )
    const id = Math.floor(start / hour)
    const live = this.pages.get(id)!
    let changed = false
    const updated = rows.map((row) => {
      if (row.invalidMinute === start && row.mode === 'live') {
        // A late malformed correction supersedes any provisional observation.
        const key = seriesKey(minuteSeries({ ...row, market: this.market }))
        if (live.get(key)?.delete(start)) changed = true
        return row
      }
      const series = row.minutes
      if (
        !series ||
        series.current.start !== start ||
        row.mode !== 'live' ||
        !sameSeries(series, minuteSeries({ ...row, market: this.market }))
      )
        return row
      const current = pointSchema.safeParse(series.current)
      if (!current.success) return row
      const key = seriesKey(series)
      const points = live.get(key) ?? new Map<number, MinutePoint>()
      const previous = points.get(start)
      const revision = current.data.revision ?? 0
      if (
        previous &&
        revision === (previous.revision ?? 0) &&
        current.data.volume !== previous.volume
      ) {
        this.conflicts.set(key, { start, revision })
        points.delete(start)
        changed = true
      }
      const conflict = this.conflicts.get(key)
      if (conflict) {
        if (revision <= conflict.revision)
          return { ...row, minutes: undefined, invalidMinute: start }
        this.conflicts.delete(key)
      }
      if (!previous || revision > (previous.revision ?? 0)) {
        points.set(start, current.data)
        live.set(key, points)
        changed = true
      }
      const history = prior.flatMap(
        (t) =>
          this.pages
            .get(Math.floor(t / hour))
            ?.get(key)
            ?.get(t) ?? [],
      )
      return { ...row, minutes: { ...series, current: points.get(start)!, history } }
    })
    if (changed) await this.save(id, live)
    return updated
  }
  /** Coalesce disk access across tabs, preserving the order of candle revisions. */
  attach(rows: RealRow[], now = Date.now()) {
    if (!rows.some((r) => r.minutes || r.invalidMinute !== undefined)) return Promise.resolve(rows)
    const result = this.queue.then(() => this.collect(rows, now))
    this.queue = result.then(
      () => {},
      () => {},
    )
    return result.catch(() => rows)
  }
}
