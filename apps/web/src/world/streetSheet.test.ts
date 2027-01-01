import { beforeAll, expect, it } from 'vitest'
import { prepareStudyModels } from '@marketverse/city-engine'
import { building } from '../../../../packages/city-engine/src/architecture'
import { streetArchitecture } from '../../../../packages/city-engine/src/companyStructure'
import { capDimensions, seedOf } from '../../../../packages/city-engine/src/layout'
import { lotLayer } from '../../../../packages/city-engine/src/lotLayer'
import { streetBrush } from '../../../../packages/city-engine/src/lotFinish'
import { paintSurface, unfolded } from '../../../../packages/city-engine/src/streetSheet'
import { rankDirectory } from './landmarkRank'

beforeAll(prepareStudyModels)

it(
  '三地前 500 的每个入选挂牌在两种渲染器中都能着色，按深度倒序时仍对应原立面',
  { timeout: 20000 },
  () => {
    const featured = rankDirectory().filter(
      (t) => t.rank <= 500 || (t.companyRank && t.companyRank <= 500),
    )
    expect(featured).toHaveLength(1507)
    const lots = streetArchitecture(
      featured.map((t) => ({
        ...t,
        kind: 'stock' as const,
        sector: t.theme,
        industry: t.theme,
        seed: seedOf(t.id),
        x: 0,
        z: 0,
        activity: 1,
        change: 0,
        width: capDimensions(t.market, t.cap).width,
        height: 6,
      })),
      true,
    )
    let brush = 0,
      stack = 0
    const mark = () => {
      brush++
    }
    const empty = () => {}
    const ctx = {
      globalAlpha: 1,
      save() {
        stack++
      },
      restore() {
        stack--
      },
      translate: empty,
      rect: empty,
      clip: empty,
      beginPath: empty,
      closePath: empty,
      lineTo: empty,
      moveTo: empty,
      stroke: mark,
      fill: mark,
    } as unknown as CanvasRenderingContext2D
    for (const [i, t] of lots.entries()) {
      const before = brush
      const day = !!(i % 2)
      const pieces = building(t, true, !day, false)
      expect(pieces.length, t.symbol).toBeLessThanOrEqual(lotLayer.pieces)
      const count = paintSurface(ctx, t, day, !day)
      expect(count, t.symbol).toBeGreaterThan(0)
      expect(brush, t.symbol).toBeGreaterThan(before)
      const after = brush
      const apply = streetBrush(ctx, t, day, !day)
      for (const p of pieces.slice().reverse()) {
        for (const side of [0, 1, 2] as const) apply(p, unfolded(p, side, 120), pieces)
      }
      expect(brush, t.symbol).toBeGreaterThan(after)
      expect(stack).toBe(0)
    }
  },
)
