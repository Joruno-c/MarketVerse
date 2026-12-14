import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { RealRow } from '@marketverse/shared'
import {
  activityFor,
  comparableStarts,
  materialize,
  minuteSeries,
  quotes,
} from '@marketverse/market-engine'
import { MinuteArchive } from './minuteArchive'

const current = Date.parse('2026-12-11T14:59:00Z')
const now = current + 62000
const prior = comparableStarts('US', current)
const id = quotes.find((q) => q.market === 'US' && q.symbol === 'NVDA')!.id
function row(start: number, volume: number, revision = 1, splitFactor?: number) {
  const quote: RealRow = {
    id,
    price: 110,
    source: 'Finnhub',
    mode: 'live',
    timestamp: new Date(start + 42000).toISOString(),
    splitFactor,
  }
  quote.minutes = {
    ...minuteSeries({ ...quote, market: 'US' }),
    current: { start, volume, revision },
    history: [],
  }
  return quote
}
describe('仅在网关本机存储公开分钟样本', () => {
  let dir: string
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'marketverse-minutes-'))
  })
  afterEach(async () => {
    await rm(dir, { force: true, recursive: true })
  })
  it('冷启动保留历史并选取相同交易分钟，经过快照合并仍可复算', async () => {
    const key = 'test-provider-scope-1'
    const store = new MinuteArchive('US', key, dir)
    for (const start of prior.slice(0, 5)) {
      await store.attach([row(start, 200)], start + 62000)
      await store.attach([row(start, 100, 2)], start + 65000)
      await store.attach([row(start, 300, 1)], start + 67000)
      await store.attach([row(start + 60000, 1000)], start + 122000)
    }
    const rows = await new MinuteArchive('US', key, dir).attach([row(current, 180)], now)
    expect(rows[0].minutes?.history).toHaveLength(5)
    const info = activityFor(materialize('US', rows)[0], { now })
    expect(info).toMatchObject({
      priceQuality: 'Fresh',
      volumeQuality: 'Fresh',
      samples: 5,
      mean: 100,
      rvol: 1.8,
    })
    for (const file of await readdir(dir)) {
      const text = await readFile(join(dir, file), 'utf8')
      expect(text).not.toContain(key)
      expect(text).not.toContain('price')
    }
  })
  it('切换供应商授权、拆分基准或市场时不继承旧口径', async () => {
    const start = prior[0]
    const store = new MinuteArchive('US', 'test-1', dir)
    await store.attach([row(start, 200)], start + 62000)
    const [split] = await store.attach([row(current, 100, 1, 2)], now)
    expect(split.minutes?.history).toEqual([])
    const [other] = await new MinuteArchive('US', 'test-2', dir).attach([row(current, 120)], now)
    expect(other.minutes?.history).toEqual([])
    const [same] = await store.attach([row(current, 130)], now)
    expect(same.minutes?.history).toHaveLength(1)
    const [wrong] = await new MinuteArchive('CRYPTO', '', dir).attach([row(current, 120)], now)
    expect(wrong.minutes?.history).toEqual([])
  })
  it('错误修订撤销之前的快照，重启也不能继续使用', async () => {
    const store = new MinuteArchive('US', '', dir)
    const t = prior[0]
    await store.attach([row(t, 123)], t + 63000)
    await store.attach([{ ...row(t, 100), minutes: undefined, invalidMinute: t }], t + 66000)
    const [updated] = await new MinuteArchive('US', '', dir).attach([row(current, 0)], now)
    expect(updated.minutes?.history).toEqual([])
  })
  it('同版冲突须等到更高版本才可恢复', async () => {
    const store = new MinuteArchive('US', '', dir)
    await store.attach([row(current, 100)], now)
    const [conflict] = await store.attach([row(current, 200)], now)
    expect(conflict.invalidMinute).toBe(current)
    const [repeat] = await store.attach([row(current, 100)], now)
    expect(repeat.minutes).toBeUndefined()
    const [fixed] = await store.attach([row(current, 50, 2)], now)
    expect(fixed.minutes?.current.volume).toBe(50)
  })
  it('日历首个交易日可以为后续交易日提供样本', async () => {
    const store = new MinuteArchive('US', '', dir)
    const first = Date.parse('2026-01-02T14:59:00Z')
    const second = Date.parse('2026-01-05T14:59:00Z')
    await store.attach([row(first, 100)], first + 62000)
    const [fresh] = await store.attach([row(second, 100)], second + 62000)
    expect(fresh.minutes?.history).toHaveLength(1)
  })
  it('跳过损坏缓存、错误或过时样本，缺量时不写盘', async () => {
    const store = new MinuteArchive('US', '', dir)
    const blank = row(current, 0)
    delete blank.minutes
    await store.attach([blank, row(current, -1), row(current - 60000, 100)], now)
    expect(await readdir(dir)).toEqual([])
    await store.attach([row(prior[0], 0)], prior[0] + 62000)
    const [name] = await readdir(dir)
    await writeFile(join(dir, name), '{"version":1}')
    const [fresh] = await new MinuteArchive('US', '', dir).attach([row(current, 12)], now)
    expect(fresh.minutes?.history).toEqual([])
  })
  it('多个标签页并发请求仅累计最高版本，零量仍有效', async () => {
    const store = new MinuteArchive('US', '', dir)
    await Promise.all(
      [1, 2, 3, 2, 1].map((rev) =>
        store.attach([row(prior[0], rev === 3 ? 0 : 100, rev)], prior[0] + 62000),
      ),
    )
    const [fresh] = await new MinuteArchive('US', '', dir).attach([row(current, 12)], now)
    expect(fresh.minutes?.history).toEqual([{ start: prior[0], volume: 0, revision: 3 }])
  })
})
