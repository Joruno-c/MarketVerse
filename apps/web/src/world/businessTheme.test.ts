import { describe, it, expect } from 'vitest'
import {
  calendarListing,
  matchesInstrument,
  supportsReferenceBars,
  type WorldItem,
} from '@marketverse/shared'
import { investable } from '@marketverse/market-engine'
import { evidence, acceptsPrice, quoteCoverage } from './coverage'
import { district } from './district'
import { counts, initial, matches } from './mapModel'
import { stageInstrument, stagedInstrument, clearStagedInstrument } from './assets'

const base: WorldItem = {
  id: 'SSE:etf:510009.SH:CNY',
  market: 'CN',
  exchange: 'SSE',
  kind: 'etf',
  symbol: '510009.SH',
  name: '示例芯片',
  currency: 'CNY',
  category: 'ETF',
  sector: '指数基金',
  industry: '股票型',
  fundTheme: '半导体与芯片',
}
const counter: WorldItem = {
  id: 'HKEX:stock:8551.HK:HKD',
  kind: 'stock',
  market: 'HK',
  exchange: 'HKEX',
  symbol: '8551.HK',
  currency: 'HKD',
  category: '股票',
  name: '临时示例',
  sector: '待分类',
  referenceShares: { source: 'AlphaDojo', date: '2026-12-11', count: 100 },
}
describe('分类依据与只读地块', () => {
  it('即使有价，基金按名称选择建筑，沿用原类别，记账快照保留提示', () => {
    const etf: WorldItem = {
      ...base,
      quote: {
        id: base.id,
        price: 9,
        timestamp: '2026-12-11T00:00:00Z',
        source: '模拟',
        mode: 'delayed',
      },
    }
    const lof: WorldItem = {
      ...base,
      kind: 'security',
      id: 'SSE:security:501111.SH:CNY',
      symbol: '501111.SH',
      category: 'LOF',
    }
    const ts = district([etf, lof], new Map())
    expect(ts.map((t) => [t.kind, t.industry])).toEqual([
      ['etf', '名称主题 · 半导体与芯片'],
      ['etf', '名称主题 · 半导体与芯片'],
    ])
    expect(ts[1].height).toEqual(2.15)
    expect(stageInstrument(etf)).toBe(true)
    expect(stagedInstrument()?.industry).toBe('名称主题 · 半导体与芯片')
    expect(stageInstrument(lof)).toBe(false)
    expect(stagedInstrument()).toBeUndefined()
    clearStagedInstrument()
    expect(etf.industry).toBe('股票型')
    expect(lof.kind).toBe('security')
  })
  it('旧港股代码在备份里有效，但临时柜台不能新建持仓或自动查资料', () => {
    expect(matchesInstrument({ ...counter, kind: 'stock', currency: 'HKD' })).toBe(true)
    expect(investable(counter)).toBe(false)
    expect(stageInstrument(counter)).toBe(false)
    expect(calendarListing(counter, 'public')).toBe(false)
    expect(
      supportsReferenceBars({
        ...counter,
        quote: {
          id: counter.id,
          price: 10,
          mode: 'delayed',
          timestamp: '2026-12-11T00:00:00Z',
          source: 'AlphaDojo · 交易日参考价',
        },
      }),
    ).toBe(false)
  })
  it('缺价地块不会因历史成交增加市价计数或抬高楼体', () => {
    const q: WorldItem = {
      ...counter,
      id: 'HKEX:stock:0023.HK:HKD',
      symbol: '0023.HK',
      hkIndication: {
        date: '2026-12-11',
        price: 70,
        source: 'AlphaDojo',
        basis: 'noVolume',
        priorTrade: { date: '2026-12-10', price: 88, amount: 88000, volume: 1000 },
      },
    }
    expect(quoteCoverage([q])).toMatchObject({ priorTrade: 1, noVolume: 1, withPrice: 0 })
    expect(district([q], new Map())[0].height).toBe(2.15)
    expect(acceptsPrice(q, 'missing')).toBe(true)
    expect(acceptsPrice({ ...q, market: 'CN' }, 'priorTrade')).toBe(false)
    expect(
      acceptsPrice(
        {
          ...q,
          quote: {
            id: q.id,
            mode: 'delayed',
            price: 50,
            source: '模拟',
            timestamp: '2026-12-11T08:00:00Z',
          },
        },
        'priorTrade',
      ),
    ).toBe(false)
  })
  it('用复核后的中文行业筛选、搜索和建楼，原行业和 CIK 仍可检索', () => {
    const q: WorldItem = {
      ...counter,
      id: 'NYSE:stock:MOCK:USD',
      market: 'US',
      exchange: 'NYSE',
      symbol: 'MOCK',
      currency: 'USD',
      industry: 'BUSINESS SERVICES',
      sector: '金融',
      usBusiness: { source: 'profiles', asOf: '2026-12-11', detail: '支付服务', cik: 998811 },
    }
    expect(evidence(q)).toBe('usProfiles')
    expect(counts([q], 'industry')).toEqual([['支付服务', 1]])
    for (const query of ['支付服务', '998811', 'business services'])
      expect(matches([q], { ...initial, query, industry: '支付服务' }, [])).toEqual([q])
    expect(district([q], new Map())[0].industry).toBe('支付服务')
    expect(q.industry).toBe('BUSINESS SERVICES')
  })
})
