import { describe, expect, it, vi } from 'vitest'
import type { WorldBook, WorldItem } from '@marketverse/shared'
import { cryptoProvider } from './crypto'
import { topicDates, topicEntries } from './cryptoTopicData'
import { CryptoReferenceIndex } from './cryptoLabels'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))

const stamp = '2026-12-14T02:35:01.000Z'
const date = stamp.slice(0, 10)
const rows = topicEntries.map(([id, symbol, name, nameid]) => ({
  id,
  symbol,
  name,
  nameid,
  sector_ids: [] as string[],
  price_usd: '2.75',
  percent_change_24h: '-7',
  market_cap_usd: '222',
  volume_24h_usd: '19',
}))
const osmosis = rows.find((r) => r.id === '64669')!
const forta = rows.find((r) => r.id === '147705')!
const sample = (start: number, total: number, data: unknown[], synced_at: string) => {
  const end = start + data.length
  return Response.json({
    data,
    meta: { start, total, next_start: end >= total ? null : end, synced_at },
  })
}
async function load(input: unknown[], synced = stamp, now = Date.parse(stamp)) {
  const early: WorldBook[] = []
  const request = vi.fn<typeof fetch>(async (url) => {
    const uri = new URL(String(url))
    expect(uri.origin + uri.pathname).toBe('https://api.coinlore.net/api/v2/screener/')
    const start = Number(uri.searchParams.get('start'))
    return sample(start, input.length, input.slice(start, start + 100), synced)
  })
  const book = await cryptoProvider.book({ request, now, publish: (b) => early.push(b) })
  return { book, early, request }
}
describe('可交叉检索的加密项目资料特征', () => {
  it('公开目录完整后才提供日期和原词，未增加任何第三方请求', async () => {
    const { book, early, request } = await load(rows)
    expect(book.partial).toBe(false)
    expect(book.items).toHaveLength(646)
    expect(request).toHaveBeenCalledTimes(7)
    expect(early.length).toBeGreaterThan(0)
    expect(early.every((b) => b.items.every((i) => !i.cryptoTopics))).toBe(true)
    expect(book.notes.join('')).toContain('646 个项目可按资料特征检索')
    const sources = new Map<string, number>()
    const seen = new Set<string>()
    expect(topicDates).toEqual({
      ARC: '2026-10-22',
      CoinSpectrum: '2026-12-13',
      SI: '2026-11-11',
      Tribulnation: '2026-12-14',
    })
    expect(new Set(topicEntries.map((r) => r[0])).size).toBe(topicEntries.length)
    for (const [n, item] of book.items.entries()) {
      const [ref, symbol, name, , records] = topicEntries[n]
      expect([item.ref, item.symbol, item.name]).toEqual([ref, symbol, name])
      expect(item.cryptoTopics).toHaveLength(records.length)
      expect(new Set(records.map((r) => r[0])).size).toBe(records.length)
      for (const [index, [source, sourceId, labels]] of records.entries()) {
        const group = item.cryptoTopics![index]
        expect(group).toEqual({ source, sourceId, date: topicDates[source], labels })
        expect(group.labels).not.toBe(labels)
        expect(sourceId).toMatch(source === 'ARC' ? /^AMB:[A-Z0-9]{1,50}$/ : /^[a-z0-9-]{1,60}$/)
        expect(labels.every((t) => /^[A-Za-z0-9][A-Za-z0-9 &-]{0,59}$/.test(t))).toBe(true)
        expect(labels.length).toBeGreaterThan(0)
        expect(labels.length).toBeLessThanOrEqual(16)
        expect(new Set(labels).size).toBe(labels.length)
        expect(seen.has(source + ':' + sourceId)).toBe(false)
        seen.add(source + ':' + sourceId)
        sources.set(source, 1 + (sources.get(source) ?? 0))
      }
      if (n < 100) expect(item.quote).toBe(early[0].items[n].quote)
    }
    expect(Object.fromEntries(sources)).toEqual({
      ARC: 418,
      CoinSpectrum: 113,
      SI: 134,
      Tribulnation: 72,
    })
  })
  it('完整保留同源标签，未报价项目也可按资料查询，已核实的 SI 主分类与其他标签并存', async () => {
    const tags = [
      'gaming',
      'layer-1',
      'artificial-intelligence',
      'web3',
      'depin',
      'ai-agents',
      'generative-ai',
      'wallet',
    ]
    const { book } = await load([
      { ...osmosis, price_usd: '0', sector_ids: [...tags, 'gaming'] },
      forta,
    ])
    const [q, f] = book.items
    expect(q.quote).toBeUndefined()
    expect(q.sector).toBe('游戏世界')
    expect(q.industry).toBe('gaming · layer 1 · artificial intelligence · web3')
    expect(q.cryptoTopics).toEqual([
      { source: 'CoinLore', sourceId: 'C64669', date, labels: tags },
      {
        source: 'ARC',
        sourceId: 'AMB:OSM000000241',
        date: '2026-10-22',
        labels: ['DEX', 'Derivatives', 'Governance', 'Lending', 'Staking'],
      },
    ])
    expect(f.sector).toBe('链上基础设施')
    expect(f.industry).toBe('资料标签 · si-infrastructure')
    expect(f.cryptoLabel).toEqual({ source: 'SI', sourceId: 'forta', tag: 'si-infrastructure' })
    expect(f.cryptoTopics).toEqual([
      { source: 'ARC', sourceId: 'AMB:FOR000000404', date: '2026-10-22', labels: ['Governance'] },
      { source: 'CoinSpectrum', sourceId: 'forta', date: '2026-12-13', labels: ['ai'] },
      { source: 'SI', sourceId: 'forta', date: '2026-11-11', labels: ['si-infrastructure'] },
    ])
    expect(f.quote).toMatchObject({ price: 2.75, change: -7, marketCap: 222, turnover24h: 19 })
  })
  it('同名同码或网址标识冲突仅保留各自原始字段，不按相似文本导入其他来源', async () => {
    for (const change of [{ symbol: 'F-ORT' }, { name: 'ＦＯＲＴＡ' }, { nameid: 'for-ta' }]) {
      const { book } = await load([
        { ...forta, sector_ids: ['gaming'] },
        { ...osmosis, ...change, sector_ids: ['dao'] },
      ])
      expect(book.items.map((q) => q.cryptoTopics)).toEqual([
        [{ source: 'CoinLore', sourceId: 'C147705', date, labels: ['gaming'] }],
        [{ source: 'CoinLore', sourceId: 'C64669', date, labels: ['dao'] }],
      ])
    }
    for (const edit of [
      { id: '99999999' },
      { symbol: 'Fort' },
      { name: 'Forta!' },
      { nameid: 'forta-v2' },
    ]) {
      const { book } = await load([{ ...forta, ...edit }])
      expect(book.items[0].cryptoTopics).toBeUndefined()
    }
  })
  it('剔除缺失、超长、冒充网址、控制字符及异常批次', async () => {
    for (const sector_ids of [
      ['api://fake'],
      ['a', '<b>'],
      ['a\u202eb'],
      ['--'],
      ['a--b'],
      ['a-'],
      [null],
      null,
      {},
      ['a'.repeat(61)],
      Array.from({ length: 17 }, (_, n) => 'id-' + n),
    ]) {
      const { book } = await load([{ ...forta, sector_ids }])
      expect(book.items[0].cryptoTopics).toBeUndefined()
    }
    const valid = Array.from({ length: 16 }, (_, i) => 'tag-' + i)
    expect(
      (await load([{ ...forta, sector_ids: valid }])).book.items[0].cryptoTopics?.[0].labels,
    ).toEqual(valid)
    for (const input of [
      [forta, forta],
      [forta, {}],
    ]) {
      const { book } = await load(input)
      expect(book.partial).toBe(true)
      expect(book.items.some((i) => i.cryptoTopics)).toBe(false)
    }
  })
  it('使用页面日期，来源日期不得晚于批次，旧行情和未来批次都不套用', async () => {
    const demo = { ...forta, sector_ids: ['gaming'] }
    for (const time of ['bad', '2026-12-12T00:00:00Z', '2026-12-15T00:00:00Z']) {
      expect((await load([demo], time)).book.items[0].cryptoTopics).toBeUndefined()
    }
    const when = '2026-11-30T12:00:00.000Z'
    const { book } = await load([demo], when, Date.parse(when))
    expect(book.items[0].cryptoTopics?.map((s) => [s.source, s.date])).toEqual([
      ['CoinLore', '2026-11-30'],
      ['ARC', '2026-10-22'],
      ['SI', '2026-11-11'],
    ])
  })
  it('不把迁移后的相反层级强加给新条目，保留其它无冲突描述', async () => {
    const sol = rows.find((q) => q.id === '48543')!
    const { book } = await load([{ ...sol, sector_ids: ['layer-2'] }])
    expect(book.items[0].cryptoTopics?.map((s) => s.labels)).toEqual([
      ['layer-2'],
      ['Smart Contract'],
    ])
  })
  it('允许中断后恢复，但不改写之前发布过的目录或已替换的项目', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(sample(0, 2, [forta], stamp))
      .mockRejectedValueOnce(new Error('interrupted'))
      .mockResolvedValueOnce(sample(1, 2, [osmosis], stamp))
    const before = await cryptoProvider.book({ request, now: Date.parse(stamp) })
    expect(before.partial).toBe(true)
    const final = await cryptoProvider.book({ request, now: Date.parse(stamp) + 5000 })
    expect(final.items[0].cryptoTopics).toHaveLength(3)
    expect(before.items[0].cryptoTopics).toBeUndefined()
    expect(final.items[0].quote).toBe(before.items[0].quote)
    const initial = before.items[0]
    for (const edit of [
      { market: 'US' as const },
      { kind: 'stock' as const },
      { symbol: 'Other' },
      { name: 'Else' },
      { id: 'changed' },
      { ref: '123' },
      { currency: 'CNY' as const },
      { exchange: 'Other' },
    ]) {
      const idx = new CryptoReferenceIndex()
      idx.observe(initial, forta.nameid, ['gaming'], stamp)
      const changed: WorldItem = { ...initial, ...edit }
      const map = new Map([[initial.id, changed]])
      idx.apply(map)
      expect(map.get(initial.id)).toBe(changed)
      expect(changed.cryptoTopics).toBeUndefined()
    }
  })
})
