import { beforeAll, expect, it } from 'vitest'
import { companyDesign, prepareStudyModels } from '@marketverse/city-engine'
import { building } from '../../../../packages/city-engine/src/architecture'
import { capDimensions, seedOf } from '../../../../packages/city-engine/src/layout'
import { miniatureModel } from '../../../../packages/city-engine/src/liteFacades'
import { miniatureBounds, MiniatureCache } from '../../../../packages/city-engine/src/liteMiniature'
import { addresses, focusWall, siteScheme } from '../../../../packages/city-engine/src/studyAddress'
import { studyMaterial } from '../../../../packages/city-engine/src/studyFinish'
import {
  rankDirectory,
  landmarkFor,
  rankLanding,
  searchedLandmark,
  referenceLandmark,
  rankNeighborhood,
} from './landmarkRank'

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
it('回到街区用筛选后的实际顺序，保留每个市场的公司或挂牌口径', () => {
  for (const market of ['US', 'CN', 'HK']) {
    const rows = all.filter((s) => s.market === market)
    for (const group of [rows.slice(0, 500), rows.filter((s) => s.companyRank).slice(0, 500)]) {
      for (const filtered of [group, group.filter((_, i) => i % 3 === 0)]) {
        for (const size of [0, 25, 50, 100, 500]) {
          for (const index of [0, 1, 24, 25, 49, 50, filtered.length - 1]) {
            const current = filtered[index]
            const choice = rankNeighborhood(filtered, current.id, size)!
            expect(choice.size).toBe(size || 25)
            expect(choice.page).toBe(Math.floor(index / choice.size))
            expect(choice.nearby).toHaveLength(4)
            expect(choice.nearby).not.toContain(current)
            expect(choice.nearby.every((q) => filtered.includes(q))).toBe(true)
            expect(choice.nearby).toContain(filtered[index ? index - 1 : 1])
          }
        }
      }
    }
  }
  const { id } = all[0]
  expect(rankNeighborhood(all.slice(0, 2), id, 0)?.nearby).toEqual([all[1]])
  expect(rankNeighborhood([all[0]], id, 25)).toBeUndefined()
  expect(rankNeighborhood(all.slice(1), id, 25)).toBeUndefined()
})

// Loading the separate site geometry chunk is common setup. Keep that
// first import out of the timed checks on both ranking modes.
beforeAll(prepareStudyModels)

it('三个市场各 500 栋的全部缩略画布都能进有上限的街区缓存，外墙、屋顶和偏心翼楼不出框', () => {
  for (const market of ['US', 'HK', 'CN'] as const) {
    const companies = all.filter(
      (r) => r.market === market && r.companyRank && r.companyRank <= 500,
    )
    const cache = new MiniatureCache<number>()
    cache.district(true)
    let oldPixels = 0
    for (const t of companies) {
      const tower = {
        ...t,
        sector: t.theme,
        industry: t.theme,
        ...capDimensions(market, t.cap),
        x: 0,
        z: 0,
        seed: seedOf(t.id),
        activity: 0,
        busy: 0,
        change: 0,
        changeMissing: true,
        kind: 'stock' as const,
        siteStudy: !companyDesign({ ...t, sector: t.theme, industry: t.theme })?.site || undefined,
      }
      const size = Math.max(1, Math.min(12, Math.round((2 * tower.height) / tower.width)))
      const parts = building(miniatureModel(tower, t.id, size), false, false, true)
      const { radius, side } = miniatureBounds(parts, size)
      expect(radius, t.symbol).toBeGreaterThan(0)
      expect(side % 2).toBe(0)
      let max = 0
      for (const {
        pos: [x, y, z, w, h, depth],
        profile,
        yaw,
      } of parts) {
        const [bx, bz, tx, tz] = profile ?? [1, 1, 1, 1]
        const c = Math.cos(yaw),
          s = Math.sin(yaw)
        for (const [u, v, j] of [
          [bx, bz, y - h / 2],
          [tx, tz, y + h / 2],
        ]) {
          for (const dx of [(-u * w) / 2, (u * w) / 2])
            for (const dz of [(-v * depth) / 2, (v * depth) / 2]) {
              const r = Math.hypot(x + c * dx + s * dz, z + c * dz - s * dx)
              max = Math.max(max, r + Math.max(-j, 0, j - size))
              if (r > radius + 1e-9) throw Error(t.symbol + ' 楼角超出保护半径')
            }
        }
      }
      expect(max * 16 + 1.999, t.symbol).toBeLessThanOrEqual(side / 2)
      oldPixels += 56 * (56 + 16 * size)
      cache.set(t.id, size, side * (side + 16 * size))
    }
    expect(cache.size).toBe(500)
    expect(cache.pixels).toBeLessThan(oldPixels * 0.68)
    expect(cache.pixels * 4).toBeLessThan(12 * 1024 * 1024)
  }
})
it.each([
  [20, 62],
  [50, 152],
  [100, 302],
  [200, 603],
  [300, 904],
  [400, 1205],
  [500, 1507],
] as const)('三地两种排名的前 %i 名，%i 个挂牌各自保留专属表面和独立轮廓', (limit, count) => {
  const models = new Map<string, string>()
  const seen = new Set<string>()
  for (const market of ['US', 'CN', 'HK'] as const) {
    const group = all.filter((entry) => entry.market === market)
    for (const top of [
      group.filter((entry) => entry.rank <= limit),
      group.filter((entry) => entry.companyRank && entry.companyRank <= limit),
    ]) {
      expect(top).toHaveLength(limit)
      for (const entry of top) {
        if (seen.has(entry.id)) continue
        seen.add(entry.id)
        const q = { ...entry, sector: entry.theme, industry: entry.theme }
        const siteStudy = !companyDesign(q)?.site
        const tower = {
          ...q,
          siteStudy,
          kind: 'stock' as const,
          x: 0,
          z: 0,
          height: 4.6,
          width: 2.7,
          activity: 0,
          change: 0,
          changeMissing: true,
          grade: 0,
          luxury: 0,
        }
        expect(companyDesign(tower)?.site, entry.symbol).toBeTruthy()
        const parts = building(tower, false, false, false)
        const details = parts
          .map((p) => studyMaterial(tower, p))
          .filter((m) => m && !['garden', 'deck', 'pool'].includes(m))
        expect(details.length, entry.symbol).toBeGreaterThan(0)
        // Ignore colour, symbol and name when looking for repeated forms.
        const shape = JSON.stringify(
          parts
            .filter((p) => p.mount === 'body')
            .map((p) => [p.pos, p.profile, p.yaw, p.ring, p.round]),
        )
        expect(shape, entry.symbol).not.toBe('[]')
        expect(models.get(shape), entry.symbol).toBeUndefined()
        models.set(shape, entry.symbol)
      }
    }
  }
  expect(seen.size).toEqual(count)
})

it('逐只核对特写材料与楼体，挂牌、市场或创意造型变动后不会串用细节', () => {
  const seen = new Set<string>()
  for (const entry of all) {
    if (!Object.hasOwn(addresses, entry.id)) continue
    const q = { ...entry, sector: entry.theme, industry: entry.theme }
    const siteStudy = !companyDesign(q)?.site
    const t = {
      ...q,
      siteStudy,
      kind: 'stock' as const,
      x: 0,
      z: 0,
      height: 4.6,
      width: 2.7,
      activity: 0,
      change: 0,
      changeMissing: true,
      grade: 0,
      luxury: 0,
    }
    const plan = siteScheme(t)
    expect(plan, entry.symbol).toBeTruthy()
    if (!plan) continue
    expect(rankLanding(entry.id, entry.market), entry.symbol).toBeDefined()
    if (entry.kind === 'security') expect(landmarkFor(entry), entry.symbol).toBeUndefined()
    expect(siteScheme({ ...t, kind: 'crypto' })).toBeUndefined()
    expect(siteScheme({ ...t, siteStudy: !siteStudy })).toBeUndefined()
    expect(siteScheme({ ...t, id: t.id + '.unlisted' })).toBeUndefined()
    const parts = building(t, false, false, false)
    const paint = parts.filter((p) => studyMaterial(t, p) === 'siteDetail')
    expect(
      paint.some((p) => focusWall(p, plan)),
      entry.id,
    ).toBe(true)
    expect(
      paint.every((p) => !p.panel && p.mount === 'body'),
      entry.id,
    ).toBe(true)
    seen.add(t.id)
  }
  expect(seen.size).toBe(1354)
  expect(seen.size).toEqual(Object.keys(addresses).length)
})

it('三地前 500 名按公司、按挂牌都有实景图鉴，柜台身份不因造型而改变', () => {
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
      expect(design?.site, entry.symbol).toBeTruthy()
      if (design?.site) sourced.add(entry.id)
      if (entry.kind !== 'stock') expect(landmarkFor(entry)).toBeUndefined()
    }
    // The extra listings cover dual share classes and the reserve pool.
    // They can show a local study, but must not widen either 500 ranking.
    expect(rows).toHaveLength(530)
    expect(sourced.size).toBe(rows.length)
    for (const group of [
      rows.filter((q) => q.rank <= 500),
      rows.filter((q) => q.companyRank && q.companyRank <= 500),
    ]) {
      expect(group).toHaveLength(500)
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
it('只读代码保留挂牌和股类，已有同代码股票时不提供替代入口', () => {
  const stocks = new Set(['NYSE:stock:NEM:USD'])
  for (const code of ['AMX', 'BNS', 'CHT', 'EQNR', 'FNV', 'ITUB', 'PBR.A', 'TSM', 'TT']) {
    const target = referenceLandmark('US', code.toLowerCase(), stocks)
    expect(target).toMatchObject({
      id: 'NYSE:security:' + code + ':USD',
      kind: 'security',
      symbol: code,
    })
    expect(landmarkFor(target!)).toBeUndefined()
    expect(referenceLandmark('HK', code, stocks)).toBeUndefined()
    expect(referenceLandmark('CN', code, stocks)).toBeUndefined()
  }
  expect(referenceLandmark('US', ' ＰＢＲ－Ａ ', stocks)?.symbol).toBe('PBR.A')
  for (const code of [
    'nEm',
    'T',
    'PBR',
    'PBR.B',
    'NYSE:TSM',
    'TSM,TT',
    '台积电',
    ' AAPL ',
    '__proto__',
  ])
    expect(referenceLandmark('US', code, stocks)).toBeUndefined()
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
