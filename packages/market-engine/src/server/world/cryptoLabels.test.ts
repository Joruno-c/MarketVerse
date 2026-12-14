import { describe, it, expect, vi } from 'vitest'
import type { WorldBook } from '@marketverse/shared'
import { cryptoProvider } from './crypto'
import { referenceEntries } from './cryptoReferenceData'
import { platformDates, platformEntries } from './cryptoPlatformData'
import { CryptoReferenceIndex } from './cryptoLabels'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const synced = '2026-12-14T00:00:00Z'
const raw = (index: number) => {
  const [id, symbol, name, nameid] = referenceEntries[index]
  return {
    id,
    symbol,
    name,
    nameid,
    sector_ids: [] as string[],
    price_usd: '15.51',
    volume_24h_usd: '2333',
  }
}
async function run(rows: unknown[], partial = false) {
  const seen: WorldBook[] = []
  const request = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input))
    expect(url.origin).toBe('https://api.coinlore.net')
    expect(url.pathname).toBe('/api/v2/screener/')
    const start = Number(url.searchParams.get('start'))
    const data = rows.slice(start, start + 100)
    const total = rows.length
    if (partial && start > 0) return Response.json({}, { status: 503 })
    return Response.json({
      data,
      meta: {
        start,
        total,
        next_start: start + 100 >= total ? null : start + 100,
        synced_at: synced,
      },
    })
  })
  const book = await cryptoProvider.book({
    request,
    now: Date.parse(synced),
    publish: (b) => seen.push(b),
  })
  return { book, seen, request }
}
describe('加密项目公开资料标签', () => {
  it('requires a complete directory and original identity, keeping earlier references and all prices intact', async () => {
    const { book, seen, request } = await run(referenceEntries.map((_, i) => raw(i)))
    expect(request).toHaveBeenCalledTimes(2)
    expect(seen.length).toBeGreaterThan(0)
    expect(seen[0].items.some((i) => i.cryptoLabel)).toBe(false)
    expect(book.items).toHaveLength(140)
    expect(new Set(referenceEntries.map((i) => i[0])).size).toBe(140)
    expect(referenceEntries.filter((r) => r[5] === 'SI')).toHaveLength(25)
    expect(referenceEntries.filter((r) => r[5] === 'Tribulnation')).toHaveLength(8)
    for (const [i, row] of book.items.entries()) {
      const [ref, symbol, name, , sector, source, sourceId, tag] = referenceEntries[i]
      expect(row).toMatchObject({
        ref,
        symbol,
        name,
        sector,
        industry: '资料标签 · ' + tag,
        cryptoLabel: { source, sourceId, tag },
        quote: { price: 15.51, turnover24h: 2333 },
      })
      if (i < 100) expect(row.quote).toBe(seen[0].items[i].quote)
    }
  })
  it('SI 资料未发布或原时间不可核对时，不提前套用行业', async () => {
    const listed = referenceEntries
      .map((r, i) => (r[5] === 'SI' ? raw(i) : undefined))
      .filter((r) => r !== undefined)
    const { book } = await run(listed)
    for (const [i, entry] of book.items.entries()) {
      const item = {
        ...entry,
        cryptoLabel: undefined,
        cryptoTopics: undefined,
        industry: undefined,
        sector: '其他加密资产',
      }
      const slug = listed[i].nameid
      for (const time of [undefined, '2026-11-10T23:59:59.999Z', '2026-11-11T00:00:00.000Z']) {
        const index = new CryptoReferenceIndex()
        const items = new Map([[item.id, item]])
        index.observe(item, slug, [], time)
        const released = time === '2026-11-11T00:00:00.000Z'
        expect(index.apply(items)).toBe(released ? 1 : 0)
        expect(items.get(item.id)?.cryptoLabel).toEqual(released ? entry.cryptoLabel : undefined)
      }
    }
  })
  it('项目核验不能传给同名金融代币、迁移项目或未经复核的同类协议', async () => {
    const acu = raw(referenceEntries.findIndex((r) => r[0] === '183033'))
    const other = { ...acu, id: '70663', name: 'MESSIER', symbol: 'M87', nameid: 'messier' }
    const { book } = await run([acu, other])
    expect(book.items[0].cryptoLabel?.tag).toBe('si-compute')
    expect(book.items[1].cryptoTopics?.find((g) => g.source === 'SI')?.labels).toEqual([
      'si-infrastructure',
    ])
    expect(book.items[1].cryptoLabel).toBeUndefined()
    for (const sample of [
      [{ ...acu, nameid: 'acurast-v2' }],
      [{ ...acu, sector_ids: ['defi'] }],
      [acu, { ...other, symbol: 'A.C.U', name: 'Acu stock', sector_ids: ['tokenized-stock'] }],
    ]) {
      expect((await run(sample)).book.items[0].cryptoLabel).toBeUndefined()
    }
  })
  it('rejects interrupted, duplicated, malformed and changing pages', async () => {
    const rows = referenceEntries.map((_, i) => raw(i))
    for (const sample of [
      (await run(rows, true)).book,
      (await run([...rows, rows[0]])).book,
      (await run([...rows, {}])).book,
    ]) {
      expect(sample.partial).toBe(true)
      expect(sample.items.some((i) => i.cryptoLabel)).toBe(false)
    }
  })
  it('uses all four fields and respects upstream and unknown tags', async () => {
    for (const change of [
      { id: '99999999' },
      { symbol: 'Kntq' },
      { name: 'Kinetiq!' },
      { nameid: 'kinetiq-v2' },
      { sector_ids: ['premine'] },
      { sector_ids: ['ai-agents'] },
      { sector_ids: null },
    ]) {
      const { book } = await run([{ ...raw(0), ...change }])
      expect(book.items[0].cryptoLabel).toBeUndefined()
    }
  })
  it('treats symbol punctuation and namesakes anywhere in the directory as vetoes, never synonyms', async () => {
    for (const change of [{ symbol: '$KNTQ' }, { name: 'KiNeTiQ' }, { nameid: 'kin-e-tiq' }]) {
      const { book } = await run([raw(0), { ...raw(1), ...change, sector_ids: ['ai-agents'] }])
      expect(book.items[0].cryptoLabel).toBeUndefined()
      expect(book.items[1].sector).toBe('智能计算')
    }
  })
})

const platformRows = platformEntries.map(([id, symbol, name, nameid]) => ({
  id,
  symbol,
  name,
  nameid,
  sector_ids: [] as string[],
  price_usd: '0.625',
}))
const tether = platformRows.find((q) => q.id === '518')!
const doubleZero = platformRows.find((q) => q.id === '165639')!

describe('加密项目平台资料', () => {
  it('整表完成后按原顺序补充独立标签，绝不额外查询、传出平台地址或改写报价', async () => {
    const { book, seen, request } = await run(platformRows)
    expect(request).toHaveBeenCalledTimes(11)
    expect(book.partial).toBe(false)
    expect(book.items).toHaveLength(1030)
    expect(book.notes.join('')).toContain('1030 个项目可按第三方平台标签检索')
    expect(seen.length).toBeGreaterThan(0)
    for (const partial of seen) expect(partial.items.some((i) => i.cryptoPlatforms)).toBe(false)
    expect(platformDates).toEqual({
      CoinSpectrum: '2026-12-13',
      ARC: '2026-10-22',
      SI: '2026-11-11',
    })
    expect(new Set(platformEntries.map((r) => r[0])).size).toBe(1030)
    expect(new Set(platformEntries.map((r) => r[4] + ':' + r[5])).size).toBe(1030)
    expect(new Set(platformEntries.flatMap((r) => r[6])).size).toBe(88)
    expect(platformEntries.filter((r) => r[4] === 'CoinSpectrum')).toHaveLength(908)
    expect(platformEntries.filter((r) => r[4] === 'ARC')).toHaveLength(67)
    expect(platformEntries.filter((r) => r[4] === 'SI')).toHaveLength(55)
    for (const [i, row] of book.items.entries()) {
      const [ref, symbol, name, , source, sourceId, labels] = platformEntries[i]
      expect(labels.length).toBeGreaterThan(0)
      expect(labels.length).toBeLessThanOrEqual(32)
      expect(new Set(labels).size).toBe(labels.length)
      expect(labels.every((label) => /^[a-z0-9][a-z0-9-]{1,39}$/.test(label))).toBe(true)
      expect(row.ref).toBe(ref)
      expect(row.symbol).toBe(symbol)
      expect(row.name).toBe(name)
      expect(row.cryptoPlatforms).toEqual({ source, sourceId, date: platformDates[source], labels })
      expect(row.cryptoPlatforms?.labels).not.toBe(labels)
      expect(row.quote?.price).toBe(0.625)
      if (i < 100) expect(row.quote).toBe(seen[0].items[i].quote)
    }
  })
  it('资料来源可以不同，已有行业和项目归类优先，缺价不补价', async () => {
    const { book } = await run([tether, { ...doubleZero, price_usd: '0' }])
    expect(book.items[0]).toMatchObject({
      sector: '稳定币',
      industry: '项目归类',
      cryptoPlatforms: { source: 'CoinSpectrum', sourceId: 'tether', labels: ['ethereum'] },
    })
    expect(book.items[0].cryptoLabel).toBeUndefined()
    expect(book.items[1].quote).toBeUndefined()
    expect(book.items[1]).toMatchObject({
      sector: '链上基础设施',
      cryptoLabel: { source: 'Tribulnation', sourceId: 'doublezero', tag: 'DePIN,Infrastructure' },
      cryptoPlatforms: { source: 'CoinSpectrum', sourceId: 'doublezero', labels: ['solana'] },
    })
    const changed = await run([{ ...doubleZero, sector_ids: ['ai-agents'] }])
    expect(changed.book.items[0].sector).toBe('智能计算')
    expect(changed.book.items[0].cryptoLabel).toBeUndefined()
    expect(changed.book.items[0].cryptoPlatforms?.labels).toEqual(['solana'])
    const si = await run([platformRows.find((q) => q.symbol === 'XNY')])
    expect(si.book.items[0].cryptoPlatforms).toEqual({
      source: 'SI',
      sourceId: 'codatta',
      date: '2026-11-11',
      labels: ['binance-smart-chain'],
    })
  })
  it('缺页、重复、无效身份均不补充，完整表按原始项目逐字段核对', async () => {
    for (const { book } of [
      await run(platformRows.slice(0, 101), true),
      await run([tether, tether]),
      await run([tether, {}]),
    ]) {
      expect(book.partial).toBe(true)
      expect(book.items.some((i) => i.cryptoPlatforms)).toBe(false)
    }
    for (const edit of [
      { id: '999999999' },
      { name: 'tether' },
      { symbol: 'Usdt' },
      { nameid: 'Tether' },
      { sector_ids: ['layer-1'] },
      { sector_ids: ['wrapped-token'] },
      { sector_ids: ['bridged'] },
      { sector_ids: [null] },
      { sector_ids: null },
    ]) {
      const { book } = await run([{ ...tether, ...edit }])
      expect(book.items[0].cryptoPlatforms).toBeUndefined()
    }
  })
  it('同名、同网址标识及重复代码出现在最后一页也会否决', async () => {
    const first = [
      tether,
      ...Array.from({ length: 99 }, (_, i) => ({
        ...tether,
        id: String(i + 9000000),
        symbol: 'NONE',
        name: 'Unknown',
        nameid: 'unknown',
      })),
    ]
    for (const edit of [
      { symbol: 'u-sdt' },
      { name: 'ＴＥＴＨＥＲ' },
      { name: 'Té-ther' },
      { nameid: 'te-ther' },
    ]) {
      const { book } = await run([...first, { ...doubleZero, ...edit, sector_ids: ['ai-agents'] }])
      expect(book.partial).toBe(false)
      expect(book.items[0].cryptoPlatforms).toBeUndefined()
    }
  })
  it('拒绝目录被替换或串入其它市场', async () => {
    const { book } = await run([doubleZero])
    const fresh = {
      ...book.items[0],
      industry: undefined,
      sector: '其他加密资产',
      cryptoPlatforms: undefined,
      cryptoLabel: undefined,
    }
    for (const patch of [
      { ref: '9999' },
      { name: 'Unrelated' },
      { symbol: 'A' },
      { exchange: 'OTHER' },
      { id: 'OTHER' },
      { market: 'US' as const },
      { kind: 'stock' as const },
      { currency: 'HKD' as const },
    ]) {
      const index = new CryptoReferenceIndex()
      index.observe(fresh, doubleZero.nameid, [])
      const changed = { ...fresh, ...patch }
      const items = new Map([[fresh.id, changed]])
      expect(index.apply(items)).toBe(0)
      expect(items.get(fresh.id)).toBe(changed)
    }
  })
})
