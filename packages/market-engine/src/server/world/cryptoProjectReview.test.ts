import { describe, expect, it } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { CryptoReferenceIndex } from './cryptoLabels'
import { projectReviews, reviewDay, type ProjectReview } from './cryptoProjectReview'
import { cryptoSector } from './cryptoSectors'
import { referenceEntries } from './cryptoReferenceData'

const day = reviewDay + 'T09:42:00.000Z'
function subject([ref, symbol, name, slug]: ProjectReview): WorldItem {
  const id = 'COINLORE:crypto:C' + ref + ':USD'
  return {
    id,
    ref,
    symbol,
    name,
    kind: 'crypto',
    currency: 'USD',
    market: 'CRYPTO',
    exchange: 'COINLORE',
    board: '全球聚合',
    category: '加密资产',
    ...cryptoSector({ ref, symbol, name, slug }, []),
    quote: { id, source: 'CoinLore', timestamp: day, mode: 'delayed', price: 13.5 },
  }
}
const entry = projectReviews.find((row) => row[1] === 'EUL')!
function read(
  item: WorldItem,
  slug = entry[3],
  at = day,
  tags: unknown = [],
  conflict?: [WorldItem, string],
) {
  const index = new CryptoReferenceIndex()
  const items = new Map([[item.id, item]])
  index.observe(item, slug, tags, at)
  if (conflict) index.observe(...conflict, [], at)
  index.apply(items)
  return items.get(item.id)!
}
describe('全球聚合目录按项目身份核对细分行业', () => {
  it('分类独立，项目编号不重复，不覆盖既有归类，价格、资料及先前快照保持原样', () => {
    const refs = new Set(referenceEntries.map((row) => row[0]))
    const all = new Map<string, WorldItem>()
    const index = new CryptoReferenceIndex()
    for (const row of projectReviews) {
      expect(refs.has(row[0])).toBe(false)
      refs.add(row[0])
      const item = subject(row)
      expect(item.sector).toBe('其他加密资产')
      all.set(item.id, Object.freeze(item))
      index.observe(item, row[3], [], day)
    }
    const before = new Map(all)
    index.apply(all)
    for (const row of projectReviews) {
      const item = subject(row)
      const value = all.get(item.id)!
      expect(value.sector, row[1]).toBe(row[4])
      expect(value.industry).toBe('项目归类 · ' + row[5])
      expect(value.quote).toBe(before.get(item.id)!.quote)
      expect(value.cryptoLabel).toBeUndefined()
      expect(value.id).toBe(item.id)
    }
  })
  it('必须核对完整身份、有效时间和原有来源，其他交易所不沿用代码', () => {
    const asset = subject(entry)
    for (const changed of [
      { name: 'Euler v2' },
      { symbol: 'eul' },
      { ref: '100' },
      { id: 'COINLORE:crypto:C2:USD' },
      { exchange: 'KRAKEN' },
      { currency: 'HKD' as const },
      { kind: 'stock' as const },
      { industry: '名称主题 · 借贷' },
      { sector: '已有行业' },
    ]) {
      const item = { ...asset, ...changed }
      expect(read(item)).toBe(item)
    }
    expect(read(asset, 'euler')).toBe(asset)
    for (const at of ['', 'invalid', '2026-12-13T23:59:59.999Z', '2026-12-14T00:00:00-12:00']) {
      expect(read(asset, entry[3], at)).toBe(asset)
    }
    for (const tags of [null, {}, 'layer-1', [null]])
      expect(read(asset, entry[3], day, tags)).toBe(asset)
    const tagged = read(asset, entry[3], day, ['layer-1'])
    expect(tagged.sector).toBe(asset.sector)
    expect(tagged.industry).toBeUndefined()
    expect(tagged.cryptoTopics).toEqual([
      { source: 'CoinLore', sourceId: 'C' + entry[0], date: reviewDay, labels: ['layer-1'] },
    ])
    expect(read({ ...asset, quote: undefined }).sector).toBe(entry[4])
  })
  it('阻止同码、规范化重名和不同网址标识碰撞', () => {
    const asset = subject(entry)
    const other = {
      ...asset,
      ref: '777',
      id: 'COINLORE:crypto:C777:USD',
      symbol: 'DF',
      name: 'Other Coin',
      sector: '游戏世界',
    }
    for (const [item, slug] of [
      [asset, 'another-coin'],
      [{ ...other, symbol: 'e.u.l' }, 'other-coin'],
      [{ ...other, name: 'Éuler' }, 'other-coin'],
      [other, 'euler-finance'],
      [{ ...other, name: 'EUler Finance' }, 'other-coin'],
    ] as [WorldItem, string][]) {
      expect(read(asset, entry[3], day, [], [item, slug])).toBe(asset)
    }
  })
})
