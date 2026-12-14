import { expect, it } from 'vitest'
import { anonymize, design, examples, maskedLevels, postcard, readPostcard } from './skyline'

it('隐藏规模和隐藏分布独立生效，不改动预览来源', () => {
  const raw = Object.freeze([1, 2, 4, 5])
  expect(maskedLevels(raw, false, false)).toEqual(raw)
  expect(maskedLevels(raw, true, false)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 5, 5, 5, 5])
  expect(maskedLevels(raw, false, true)).toEqual([3, 3, 3, 3])
  expect(maskedLevels(raw, true, true)).toEqual(Array(16).fill(3))
  expect(maskedLevels(Array(100).fill(1), true, true)).toEqual(maskedLevels(raw, true, true))
})

it('生成前丢弃现金、标识与坐标，重排或按比例改变楼高不会改变外观', () => {
  const holdings = [1, 2, 5, 9, 20].map((height, i) => ({
    height,
    kind: 'stock' as const,
    id: 'private',
    symbol: 'NVDA',
    x: i * 10,
    price: 124.456,
  }))
  const post = anonymize([...holdings, { height: 80000, kind: 'cash' }])!
  expect(post).toEqual(anonymize(holdings.reverse().map((t) => ({ ...t, height: t.height * 50 }))))
  expect(post.levels).toHaveLength(9)
  expect(Object.keys(post).sort()).toEqual(['day', 'levels', 'theme', 'title', 'version'])
  const scene = design(post)
  expect(new Set(scene.map((t) => [t.x, t.z].join('/'))).size).toEqual(9)
  expect(design(readPostcard(postcard(post))!)).toEqual(scene)
  expect(JSON.stringify(scene)).not.toMatch(/NVDA|private|124\.456/)
})
it('不分享纯现金、无效的楼高或非预设副本，超大城市只取一百栋示意楼', () => {
  expect(
    anonymize([
      { kind: 'cash', height: 42 },
      { kind: 'stock', height: NaN },
      { kind: 'stock', height: 0 },
    ]),
  ).toBeUndefined()
  const post = anonymize(Array.from({ length: 625 }, (_, i) => ({ kind: 'stock', height: i + 1 })))!
  expect(post.levels).toHaveLength(100)
  for (const scene of [...examples, post]) expect(readPostcard(postcard(scene))).toEqual(scene)
  for (const invalid of ['0-0-0-1521', '1-2-0-1111?symbol=NVDA', '7-0-0-33333', '0-0-0-9999'])
    expect(readPostcard(invalid)).toBeUndefined()
})
