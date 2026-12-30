import { expect, it } from 'vitest'
import { companyDesign } from '@marketverse/city-engine'
import { rankDirectory, landmarkFor, rankLanding, searchedLandmark } from './landmarkRank'

const all = rankDirectory()
const symbol = (wanted: string) => all.find((s) => s.symbol === wanted)!

it('按挂牌和按公司两种口径都能进入正确的街区，不把榜外项目冒充前 500', () => {
  expect(all.length).toBe(1590)
  expect(new Set(all.map((s) => s.id)).size).toBe(1590)
  for (const market of ['US', 'HK', 'CN']) {
    const rows = all.filter((s) => s.market === market)
    const companies = rows.filter((s) => s.companyRank).slice(0, 500)
    expect(companies.length).toBe(500)
    for (const row of rows) {
      const actual = landmarkFor(row)
      const rank = companies.indexOf(row)
      if (row.kind !== 'stock' || (rank < 0 && row.rank > 500)) {
        expect(actual).toBeUndefined()
        continue
      }
      expect(actual).toBeDefined()
      const list = actual!.companies ? companies : rows
      expect(actual!.companies).toBe(rank >= 0)
      expect(list[actual!.rank - 1].id).toBe(row.id)
      const start = actual!.page * actual!.size
      expect(list.slice(start, start + actual!.size).includes(row)).toBe(true)
    }
  }
  expect(landmarkFor(symbol('GOOG'))).toMatchObject({ companies: false, rank: 3, page: 0 })
  expect(landmarkFor(symbol('GOOGL'))).toMatchObject({ companies: true })
  expect(landmarkFor(symbol('0087.HK'))).toMatchObject({ companies: false, rank: 227, page: 9 })
  expect(landmarkFor(symbol('1117.HK'))).toMatchObject({ companies: true, rank: 500, page: 19 })
})
it('三地前 275 名按公司、按挂牌都有实景图鉴，柜台身份不因造型而改变', () => {
  for (const market of ['US', 'CN', 'HK'] as const) {
    const rows = all.filter((s) => s.market === market)
    const sourced = new Set<string>()
    for (const entry of rows) {
      const design = companyDesign({
        ...entry,
        sector: entry.theme,
        industry: entry.theme,
        siteStudy: true,
      })
      if (design?.site) sourced.add(entry.id)
      if (entry.kind !== 'stock') expect(landmarkFor(entry)).toBeUndefined()
    }
    expect(sourced.size).toBeGreaterThanOrEqual({ US: 281, CN: 277, HK: 278 }[market])
    for (const group of [
      rows.filter((q) => q.rank <= 275),
      rows.filter((q) => q.companyRank && q.companyRank <= 275),
    ]) {
      expect(group).toHaveLength(275)
      for (const entry of group) expect(sourced.has(entry.id), entry.id).toBe(true)
    }
  }
})

it('不凭名称跳到另一交易所、币种、证券类型或另一市场', () => {
  const q = symbol('0700.HK')
  for (const dif of [
    { market: 'US' as const },
    { id: q.id.replace('HKD', 'USD') },
    { currency: 'USD' as const },
    { exchange: 'NASDAQ' },
    { symbol: '00700.HK' },
    { kind: 'security' as const },
    { kind: 'cash' as const },
  ]) {
    expect(landmarkFor({ ...q, ...dif })).toBeUndefined()
  }
  expect(rankLanding(q.id, 'US')).toBeUndefined()
  expect(rankLanding('__proto__', 'HK')).toBeUndefined()
  expect(rankLanding(undefined, 'HK')).toBeUndefined()
})
it('搜索可用一个唯一的结果，只有明确的短代码才在多条结果中定位', () => {
  const visa = symbol('V'),
    others = [symbol('NVDA'), symbol('AVGO')]
  expect(searchedLandmark(' v ', [...others, visa])).toBe(visa)
  expect(searchedLandmark(' Ｖ ', [visa, ...others])).toBe(visa)
  expect(searchedLandmark('V', others)).toBeUndefined()
  expect(searchedLandmark('V', [visa, visa])).toBeUndefined()
  expect(searchedLandmark('Visa', [visa])).toBe(visa)
  expect(searchedLandmark('', [visa])).toBeUndefined()
  expect(searchedLandmark('V', [])).toBeUndefined()
})
