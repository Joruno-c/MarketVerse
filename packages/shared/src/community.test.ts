import { expect, it } from 'vitest'
import { displayCounts, parseCityPost, parsePublicCity } from './community'

const sample = { version: 1, title: 15, theme: 3, day: true, levels: [1, 1, 2, 5] }
it('外观只接受约定字段、固定楼数与有序整数档，解析时重建快照', () => {
  const post = parseCityPost(sample)
  expect(post).toEqual(sample)
  expect(post?.levels).not.toBe(sample.levels)
  for (const count of displayCounts)
    expect(parseCityPost({ ...sample, levels: Array(count).fill(3) })).toBeDefined()
  for (const patch of [
    { version: 2 },
    { title: 16 },
    { title: '3' },
    { theme: -1 },
    { theme: 1.5 },
    { day: 1 },
    { value: 0 },
    { levels: [1, 1, 2, 6] },
    { levels: [2, 1, 1, 1] },
    { levels: [1, 2, 3] },
    { levels: [0, 1, 2, 3] },
    { levels: Array(4) },
    { levels: [1, 1, 1, '2'] },
  ]) {
    expect(parseCityPost({ ...sample, ...patch })).toBeUndefined()
  }
})
it('拒绝非法公历日期、夹带凭证、非公开字段与无效编号', () => {
  const city = { id: 'e'.repeat(32), date: '2024-02-29', post: sample }
  expect(parsePublicCity(city)).toEqual(city)
  for (const patch of [
    { date: '2023-02-29' },
    { date: '2024-01-32' },
    { id: 'xx' },
    { token: 'unexpected' },
    { post: { ...sample, holdings: [] } },
  ]) {
    expect(parsePublicCity({ ...city, ...patch })).toBeUndefined()
  }
})
