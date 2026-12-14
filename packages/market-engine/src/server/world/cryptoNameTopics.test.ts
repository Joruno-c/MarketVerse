import { describe, expect, it, vi } from 'vitest'
import type { WorldBook } from '@marketverse/shared'
import { cryptoProvider } from './crypto'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const synced = '2026-12-13T15:00:00Z'
const now = Date.parse(synced)
function asset(id: number, name: string, extra: Record<string, unknown> = {}) {
  return {
    id: String(id),
    name,
    symbol: 'TEST',
    nameid: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    sector_ids: [],
    price_usd: '0.05',
    volume_24h_usd: '350',
    market_cap_usd: '5000',
    percent_change_24h: '-2',
    ...extra,
  }
}
function page(data: unknown[], start = 0, total = start + data.length) {
  const end = start + data.length
  return Response.json({
    data,
    meta: { start, total, next_start: end === total ? null : end, synced_at: synced },
  })
}
async function complete(data: unknown[]) {
  const request = vi.fn<typeof fetch>(async () => page(data))
  const book = await cryptoProvider.book({ request, now })
  expect(request).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining('/v2/screener/'),
    expect.anything(),
  )
  expect(book.partial).toBe(false)
  return book
}
const unknown = '其他加密资产'
describe('完整 CoinLore 目录的补充名称主题', () => {
  it('全表核对完成后才补充，保留原始排序、报价和已发布快照', async () => {
    const first = [asset(711, 'ExampleSwap'), asset(702, 'Other Pay'), asset(704, 'ExampleDAO')]
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page(first, 0, 5))
      .mockResolvedValueOnce(
        page([asset(709, 'SampleAI'), asset(703, 'AnotherNFT', { price_usd: '0' })], 3),
      )
    const early: WorldBook[] = []
    const book = await cryptoProvider.book({ request, now, publish: (p) => early.push(p) })
    expect(request).toHaveBeenCalledTimes(2)
    expect(early).toHaveLength(1)
    expect(early[0].partial).toBe(true)
    expect(early[0].items.map((i) => i.sector)).toEqual([unknown, unknown, unknown])
    expect(book.items.map((i) => [i.ref, i.sector, i.industry])).toEqual([
      ['711', '交易平台', '名称主题 · swap'],
      ['702', '支付网络', '名称主题 · pay'],
      ['704', '社区治理', '名称主题 · dao'],
      ['709', '智能计算', '名称主题 · ai'],
      ['703', '数字收藏', '名称主题 · nft'],
    ])
    for (const [index, item] of early[0].items.entries()) {
      const updated = book.items[index]
      expect(updated).toEqual({ ...item, sector: updated.sector, industry: updated.industry })
      expect(updated.quote).toBe(item.quote)
      expect(updated).not.toHaveProperty('slug')
    }
    expect(book.items[4].quote).toBeUndefined()
    expect(book.notes.join('')).toContain('「名称主题」的 5 项')
  })
  it('不凭代码、词中片段、单一通用词、混合主题、币值暗示或受保护的项目身份推断', async () => {
    const negatives = [
      'Train',
      'Thai',
      'MAIN',
      'AIRian',
      'alphAI',
      'ShibAI Labs',
      'DogeSwap',
      'Fake Exchange',
      'Squid Game',
      'UnrelatedSwapDAO',
      'Mixed AI Gaming',
      'DeFiAI',
      'AI-DePIN',
      'USD Stablecoin',
      'Bright Dollar Pay',
      'StablecoinSwap',
      'Testnet Pay',
      'Unofficial Exchange',
      'Cloud Network',
      'New Network',
      'Random Protocol',
      'Plain Token',
      'Digital Swap',
      'Asset Swap Tracker',
      'Swap',
    ]
    const data = negatives.map((name, i) => asset(76000 + i, name))
    const result = await complete([
      ...data,
      asset(78111, 'ExampleSwap', { nameid: 'another-swap' }),
      asset(78112, 'ZetaSwap', { symbol: 'ZETASWAP' }),
      asset(78113, 'OmegaSwap', { sector_ids: undefined }),
      asset(78114, 'AsterSwap', { sector_ids: null }),
      asset(78115, 'SuperSwap', { sector_ids: ['<bad>'] }),
      asset(78116, 'Example', { symbol: 'PAY' }),
      asset(90, 'CopycatSwap'),
    ])
    expect(result.items.filter((i) => i.sector !== unknown).map((i) => i.name)).toEqual([])
  })
  it('保留来源和项目优先级，不改变旧名称主题，重复名称及 nameid 双向否决', async () => {
    const data = [
      asset(80201, 'DeltaSwap', { sector_ids: ['gaming'] }),
      asset(80202, 'HotelSwap', { sector_ids: ['premine'] }),
      asset(90, 'Bitcoin', { symbol: 'BTC' }),
      asset(80203, 'Zen Finance'),
      asset(80204, 'AlphaSwap'),
      asset(80205, 'AlphaSwap', { nameid: 'alphaswap-new', symbol: 'BETA' }),
      asset(80206, 'Other Coin', { nameid: 'betaswap', sector_ids: ['gaming'] }),
      asset(80207, 'BetaSwap'),
      asset(80208, 'GammaSwap'),
      asset(80209, 'New Gamma', { nameid: 'gammaswap' }),
      asset(80210, 'GAMMASWAP', { nameid: 'third-coin' }),
      asset(80211, 'Solar Exchange'),
      asset(80212, 'Solar-Exchange', { nameid: 'old-solar-exchange' }),
    ]
    const book = await complete(data)
    expect(book.items.map((i) => i.sector)).toEqual([
      '游戏世界',
      unknown,
      '主流资产',
      '金融服务',
      unknown,
      unknown,
      '游戏世界',
      unknown,
      unknown,
      unknown,
      unknown,
      unknown,
      unknown,
    ])
    expect(book.items[1].industry).toBe('premine')
    expect(book.items[2].industry).toBe('项目归类')
    expect(book.items[3].industry).toBe('名称主题 · finance')
  })
  it('从断点继续时沿用全表索引，后页重名不能回填早期条目', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(page([asset(87101, 'UniquePay'), asset(87102, 'LaterSwap')], 0, 3))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(
        page([asset(87103, 'LaterSwap', { symbol: 'DIFFERENT', nameid: 'later-new' })], 2),
      )
    const interrupted = await cryptoProvider.book({ request, now })
    expect(interrupted.partial).toBe(true)
    expect(interrupted.items.map((i) => i.sector)).toEqual([unknown, unknown])
    const resumed = await cryptoProvider.book({ request, now: now + 60000 })
    expect(request).toHaveBeenCalledTimes(3)
    expect(resumed.partial).toBe(false)
    expect(resumed.items.map((i) => i.sector)).toEqual(['支付网络', unknown, unknown])
    expect(interrupted.items[0].sector).toBe(unknown)
  })
  it('扫描失真、总数变化、重复编号或无效身份都不得触发补充分组', async () => {
    for (const [total, last] of [
      [3, asset(88302, 'AnotherPay')],
      [2, asset(88301, 'RepeatedPay')],
      [2, asset(88303, 'BadPay', { id: '../bad' })],
    ] as const) {
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(page([asset(88301, 'OriginalSwap')], 0, total))
        .mockResolvedValueOnce(page([last], 1))
      const result = await cryptoProvider.book({ request, now })
      expect(result.partial).toBe(true)
      expect(result.items.every((i) => i.sector === unknown)).toBe(true)
    }
  })
})
