import { it, expect, vi, beforeEach } from 'vitest'
import { calendarListing } from '@marketverse/shared'
import { asiaBook, asiaHistory } from './asia'
import { mainlandAsset } from './mainland'
import { beijingTushare } from './asiaTushare'
import { attachBeijingReferences } from './beijingReference'
import { dojoQuotes } from './dojo'
import { dojoHistory } from './dojoHistory'

const now = Date.parse('2026-12-13T02:00:00Z')
const date = '2026-12-11'
vi.mock('./mainland', async (original) => {
  const api = await original<typeof import('./mainland')>()
  return {
    ...api,
    cnInfo: async () => [api.mainlandAsset('bj', '920000', '示例机械')],
    shenzhenShanghai: async (venue: 'sh' | 'sz', fund: boolean) => {
      if (fund) return []
      const item = api.mainlandAsset(venue, venue === 'sh' ? '600001' : '300001', '示例科技')!
      return [
        {
          ...item,
          quote: {
            id: item.id,
            source: '上交所 · 沪深快照',
            price: 11,
            mode: 'delayed',
            timestamp: date + 'T07:00:00.000Z',
            volume: 2000,
          },
        },
      ]
    },
    mainlandReits: async () => ({ entries: new Map(), rejected: 0 }),
  }
})
vi.mock('./mainlandBonds', () => ({ mainlandMapBonds: async () => ({ items: [] }) }))
vi.mock('./asiaIndustry', async (original) => ({
  ...(await original<typeof import('./asiaIndustry')>()),
  cniReport: async () => undefined,
}))
vi.mock('./asiaTushare', () => ({
  beijingTushare: vi.fn(async () => ({
    items: new Map([['920000', mainlandAsset('bj', '920000', '示例机械')]]),
    date,
    priced: 0,
  })),
}))
vi.mock('./beijingReference', () => ({ attachBeijingReferences: vi.fn() }))
vi.mock('./dojo', async (original) => ({
  ...(await original<typeof import('./dojo')>()),
  dojoQuotes: vi.fn(async () => {
    const base = {
      name: '示例科技',
      currency: 'CNY',
      kind: 'stock',
      price: 10,
      date,
      totalShares: 1234000,
      marketCap: 12340000,
      listed: '2001-01-01',
    }
    return new Map([
      ['600001.SS', { ...base, symbol: '600001.SS', exchange: 'SH', venue: 'Shanghai' }],
      ['300001.SZ', { ...base, symbol: '300001.SZ', exchange: 'SZ', venue: 'Shenzhen' }],
    ])
  }),
}))
vi.mock('./dojoHistory', () => ({ dojoHistory: vi.fn(async () => ({ source: '本地测试' })) }))
beforeEach(() => vi.clearAllMocks())

it.each([true, false])(
  '北交所授权源成功状态 %s 不影响沪深参考股本、日历和历史',
  async (success) => {
    if (!success) vi.mocked(beijingTushare).mockRejectedValueOnce(new Error('offline'))
    const request = vi.fn<typeof fetch>(async () => {
      throw Error('unexpected network')
    })
    const options = { now, request, tushareWorld: true }
    const result = await asiaBook('CN', options)
    expect(result.referenceBars).toBe(true)
    for (const exchange of ['SSE', 'SZSE']) {
      const item = result.items.find((i) => i.exchange === exchange)!
      expect(item.quote?.price).toBe(11)
      expect(item.referenceShares).toMatchObject({ date, count: 1234000, source: 'AlphaDojo' })
      expect(calendarListing(item, 'public')).toBe(true)
      expect((await asiaHistory(item, options)).source).toBe('本地测试')
    }
    const bj = result.items.find((i) => i.exchange === 'BSE')!
    expect(calendarListing(bj, 'public')).toBe(false)
    await expect(asiaHistory(bj, options)).rejects.toThrow('unconfigured')
    expect(beijingTushare).toHaveBeenCalledOnce()
    expect(attachBeijingReferences).not.toHaveBeenCalled()
    expect(dojoHistory).toHaveBeenCalledTimes(2)
    expect(dojoQuotes).toHaveBeenCalledOnce()
    expect(request).not.toHaveBeenCalled()
  },
)
