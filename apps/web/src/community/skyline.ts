import { displayCounts, parseCityPost, type CityPost } from '@marketverse/shared'
import type { Tower } from '@marketverse/city-engine'

export const titles = [
  '星湾',
  '松海',
  '北辰',
  '云港',
  '暮光',
  '极昼',
  '雾岛',
  '山月',
  '栖湖',
  '黎明',
  '金澜',
  '青禾',
  '浮光',
  '长青',
  '潮汐',
  '听风',
]
export const themes = ['滨水都会', '未来科技', '森林花园', '工业新城']
const motifs = [
  ['商业银行', '多元化房地产信托', '电子仪器', '商务服务', '酒店'],
  ['网络与通信设备', '半导体', '生物制品', '软件开发', '电子仪器'],
  ['环境与设施服务', '食品制造', '医药研发', '商业银行', '租赁住宅'],
  ['油气勘探与生产', '电力公用事业', '通用机械', '汽车零配件与设备 · 汽车零配件', '建筑工程'],
]
let staged: CityPost | undefined
export function anonymize(towers: readonly Pick<Tower, 'height' | 'kind'>[]): CityPost | undefined {
  const skyline = towers
    .filter((t) => t.kind !== 'cash' && Number.isFinite(t.height) && t.height > 0)
    .map((t) => t.height)
    .sort((a, b) => a - b)
  if (!skyline.length) return
  const count = displayCounts.find((n) => n >= skyline.length) ?? 100
  // Rank samples at the centres of fixed buckets. No real building identifier,
  // order, industry, city name, cash balance or original coordinate is retained.
  const levels = Array.from({ length: count }, (_, i) => {
    const sample = skyline[Math.floor(((i + 0.5) * skyline.length) / count)]
    return Math.max(1, Math.min(5, Math.round(1 + (4 * sample) / skyline.at(-1)!)))
  })
  return { version: 1, title: 0, theme: 0, day: false, levels }
}
export function maskedLevels(levels: readonly number[], small: boolean, flat: boolean) {
  const size = small ? 16 : levels.length
  return Array.from({ length: size }, (_, i) =>
    flat ? 3 : levels[Math.floor(((i + 0.5) * levels.length) / size)],
  )
}
export function preview(towers: Tower[]) {
  staged = anonymize(towers)
  if (staged) location.hash = 'community/preview'
}
export function draft() {
  return staged
}
export function forget() {
  staged = undefined
}

export function design(post: CityPost): Tower[] {
  const side = Math.sqrt(post.levels.length),
    center = (side - 1) / 2
  const cells = post.levels.map((_, i) => ({
    x: (i % side) - Math.floor(side / 2),
    z: Math.floor(i / side) - Math.floor(side / 2),
    score:
      Math.hypot((i % side) - center, Math.floor(i / side) - center) +
      Math.cos(i * 137 + post.theme * 13) * 0.72,
  }))
  cells.sort((a, b) => b.score - a.score)
  const styles = motifs[post.theme]
  return post.levels.map((level, i) => {
    const { x, z } = cells[i],
      industry = styles[(i * 3 + post.theme) % styles.length]
    return {
      x,
      z,
      id: 'silhouette-' + post.theme + '-' + i,
      kind: 'stock',
      sector: '城市建筑',
      symbol: '',
      name: industry,
      industry,
      market: 'CN',
      height: 1.9 + level * 1.64 + (i % 3) * 0.21,
      width: 2.03 + (i % 4) * 0.13,
      activity: 1.1 + (i % 3) * 0.32,
      change: 0,
      changeMissing: true,
      grade: 3,
      luxury: 0.8,
      busy: 0.5,
    }
  })
}

export const examples: CityPost[] = [
  {
    version: 1,
    title: 3,
    theme: 0,
    day: false,
    levels: [1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 5],
  },
  { version: 1, title: 8, theme: 2, day: true, levels: [1, 1, 2, 2, 2, 3, 3, 4, 5] },
  {
    version: 1,
    title: 10,
    theme: 3,
    day: false,
    levels: [1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 5, 5],
  },
]
export function postcard(post: CityPost) {
  return [post.title, post.theme, Number(post.day), post.levels.join('')].join('-')
}
export function readPostcard(data: string) {
  const m = /^(0|[1-9]|1[0-5])-([0-3])-([01])-([1-5]{4,100})$/.exec(data)
  if (!m) return
  return parseCityPost({
    version: 1,
    title: +m[1],
    theme: +m[2],
    day: m[3] === '1',
    levels: Array.from(m[4], Number),
  })
}
