import { expect, it } from 'vitest'
import { InstancedMesh, Raycaster, Vector3 } from 'three'
import { addScenery, scenery } from './background'
import { cityBackground } from './buildings'
import { type Piece } from './architecture'
import { pitch } from './layout'
import { sceneryLot } from './scenery'
import { lightField } from './streetLighting'

function site({ pos: [x, , z] }: Piece) {
  return [Math.round(x / pitch), Math.round(z / pitch)]
}

it('六种街坊每栋近景最多六件，远景一件，不含证券身份，邻楼轮廓不同', () => {
  const kinds = new Set<string>(),
    directions = new Set<number>()
  for (let x = -8; x <= 8; x++)
    for (let z = -8; z <= 8; z++) {
      const lot = sceneryLot(x, z, false)
      kinds.add(lot.family.kind)
      directions.add(lot.turn)
      expect(lot.family).not.toBe(sceneryLot(x + 1, z, false).family)
      expect(lot.family).not.toBe(sceneryLot(x, z + 1, false).family)
      if (Math.max(Math.abs(x), Math.abs(z)) <= 3) expect(lot.height).toBeLessThan(2)
      expect(lot.height).toBeLessThan(5.5)
      for (const simple of [false, true]) {
        const parts: Piece[] = []
        addScenery(parts, x, z, lot, simple)
        expect(parts.length).toBeGreaterThan(0)
        expect(parts.length).toBeLessThanOrEqual(simple ? 1 : 6)
        const volumes = parts.map((p) => {
          const [cx, y, cz, w, h, d] = p.pos
          expect(p.id).toBeUndefined()
          expect(p.round).toBe(false)
          expect(p.attr[2]).toBeLessThan(0)
          expect(Math.min(w, h, d)).toBeGreaterThan(0)
          const a = cx - x * pitch,
            b = cz - z * pitch
          expect(
            Math.max(
              Math.abs(a) + (lot.turn % 2 ? d : w) / 2,
              Math.abs(b) + (lot.turn % 2 ? w : d) / 2,
            ),
          ).toBeLessThan(1.39)
          expect(y - h / 2).toBeGreaterThanOrEqual(-1e-6)
          return [a, y, b, lot.turn % 2 ? d : w, h, lot.turn % 2 ? w : d]
        })
        expect(Math.max(...volumes.map((p) => p[1] + p[4] * 0.5))).toBeCloseTo(lot.height)
        for (const [i, p] of volumes.entries())
          for (const q of volumes.slice(0, i)) {
            const separate = [0, 1, 2].some(
              (a) => Math.abs(p[a] - q[a]) >= (p[a + 3] + q[a + 3]) * 0.5 - 1e-7,
            )
            expect(separate).toBe(true)
          }
      }
    }
  expect(kinds.size).toBe(6)
  expect(directions.size).toBe(4)
})

it('地块顺序与画质无关，保留持仓、工地、港股航道和个人中心公园', () => {
  const taken = [
    { x: -2, z: 1 },
    { x: 0, z: 0 },
    { x: 3, z: -4 },
  ]
  const busy = taken.map(({ x, z }) => x + ',' + z)
  const view = scenery(taken, 8, false, true, true)
  const simple = scenery([...taken].reverse(), 8, false, false, true)
  expect(simple.parks).toEqual(view.parks)
  expect(new Set(view.parts.map((p) => site(p).join(',')))).toEqual(
    new Set(simple.parts.map((p) => site(p).join(','))),
  )
  expect(simple.parts.length + simple.parks.length + taken.length).toBe(17 * 16)
  expect(simple.parts.every((p) => site(p)[0] !== 1 && !busy.includes(site(p).join(',')))).toBe(
    true,
  )
  expect(view.parks.every(({ x, z }) => x !== 1 && !busy.includes(x + ',' + z))).toBe(true)
  const personal = scenery(taken, 8, true, true, false)
  expect(personal.parks.filter(({ x, z }) => Math.max(Math.abs(x), Math.abs(z)) <= 2)).toHaveLength(
    23,
  )
  expect(personal.parts.every((p) => site(p).some((v) => Math.abs(v) > 2))).toBe(true)
})

it('实拍三栋低楼场景只有一个背景批次，景物不参与拾取，阴影随真实轮廓高度缩短', () => {
  const plots = [-1, 0, 1].map((x) => ({ x, z: 0 }))
  const { group, parks } = cityBackground(plots, 8, false, false, true)
  expect(group.children).toHaveLength(1)
  const mesh = group.children[0] as InstancedMesh
  expect(mesh.count).toBeLessThan(928)
  const ray = new Raycaster(new Vector3(-pitch, 30, pitch), new Vector3(0, -1, 0))
  expect(ray.intersectObjects(group.children)).toHaveLength(0)
  const { map } = lightField(8, parks, 'CN')
  const profile = map.image.data!
  let count = 0
  for (let x = -3; x <= 3; x++)
    for (let z = -3; z <= 3; z++) {
      const offset = ((z + 8) * 17 + x + 8) * 4
      if (!profile[offset] || plots.some((p) => p.x === x && p.z === z)) continue
      expect(profile[offset + 1]).toBe(Math.round((sceneryLot(x, z, false).height * 255) / 8))
      expect(profile[offset + 2]).toBe(0)
      count++
    }
  expect(count).toBe(37)
  map.dispose()
  mesh.geometry.dispose()
  if (!Array.isArray(mesh.material)) mesh.material.dispose()
})
