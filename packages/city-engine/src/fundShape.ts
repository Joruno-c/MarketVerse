import type { Finish, Volume } from './architecture'
import { listedFundFamily } from './fundLabels'
import type { Tower } from './layout'
import type { ShapeBuilder } from './industryShapes'

// These names come from the exchange product abbreviation. They do not
// describe holdings, yield, benchmark constituents or the issuer's sector.
export const fundFamilies = {
  晶片: ['半导体与芯片', '消费电子', '电子与信息技术'],
  云网: ['人工智能与机器人', '计算机与软件', '通信与卫星', '互联网与数字经济', '金融科技', '科技'],
  医药: ['生物医药与创新药', '医疗与制药'],
  金库: ['银行', '证券与保险', '金融地产', '金融'],
  工坊: [
    '汽车与驾驶',
    '工业制造与机械',
    '国防与航天',
    '交通与物流',
    '基建与建材',
    '有色金属与矿业',
    '化工与材料',
    '能源与油气',
    '商品与期货',
  ],
  光伏: ['新能源车与电池', '光伏与新能源', '电力与公用事业'],
  花园: ['农业与养殖', '绿色与可持续'],
  商厦: ['房地产', '食品饮料', '消费与零售', '游戏与传媒', '旅游与教育'],
  票册: ['利率债与地方债', '可转债', '信用与其他债券'],
  铸币: ['货币', '黄金'],
  门楼: [
    '央企与国企',
    '创业板与科创板',
    '沪深300',
    '中证500与1000',
    '上证指数系列',
    '中证与A股指数',
  ],
  双帆: ['香港市场', '美国市场', '日本市场', '区域发展', '其他海外市场'],
  灯塔: ['价值与成长', '红利与股息', '现金流', '因子与策略'],
} as const
type Family = keyof typeof fundFamilies
const byTheme = new Map<string, Family>()
for (const family of Object.keys(fundFamilies) as Family[]) {
  for (const name of fundFamilies[family]) byTheme.set('名称主题 · ' + name, family)
}

export function fundFamily(t: Tower) {
  if (t.kind === 'etf' && t.market === 'CN' && t.industry) return byTheme.get(t.industry)
  return listedFundFamily(t)
}

// Preserve the two index towers and the bridge at both levels of detail.
// X/Z are parcel fractions. The crowns consume part of the existing rise
// so a change of theme cannot add floors or affect the reference price.
export function fundShape(family: Family, b: ShapeBuilder) {
  const {
    volume,
    belt,
    taper,
    flare,
    light,
    rail,
    metal,
    bronze,
    pearl,
    dark,
    leaf,
    surfaces: s,
    simple,
    mirror,
    drift,
  } = b
  const copper = { ...metal, color: bronze }
  const white = { ...metal, color: pearl }
  const bridge = (base: number, d: number, finish: Finish, span = 0.068) =>
    volume(base, base + span, 0.44, d, { ...finish, wing: simple ? undefined : [1, 0, 0] })
  const atrium = { skin: s.atrium }
  // The shared lower gallery always sits under both shafts. Splitting the
  // storeys here also keeps a canvas painter from covering a rear tower.
  const podium = (top: number, finish: Volume) => {
    volume(0, top, 0.95, 0.938, finish)
    return top
  }
  const base =
    family === '金库'
      ? podium(0.139, { ...atrium, cap: s.solid })
      : family === '工坊'
        ? podium(0.208, { skin: 1, cap: s.vent })
        : family === '花园'
          ? podium(0.194, { ...atrium, cap: s.garden })
          : family === '商厦'
            ? podium(0.219, { ...atrium, cap: s.edge })
            : 0
  const side = (sign: number) => {
    const main = sign === mirror
    const x = sign * 0.252
    const z = sign * (family === '双帆' ? 0.159 : family === '铸币' ? 0.104 : 0.047)
    const wing = simple ? undefined : ([1, x, z] as const)
    const at = { x, z, wing }
    const top = (h: number) => (main ? 1 : h + drift)
    switch (family) {
      case '晶片': {
        const h = top(0.752)
        volume(0, simple ? h : h * 0.81, 0.368, 0.619, { ...at, skin: 3 })
        if (simple) break
        // A chip package and its round silicon wafer.
        volume(h * 0.81, h * 0.887, 0.466, 0.688, { ...at, ...copper, profile: flare(0.77, 0.89) })
        volume(h * 0.887, h, main ? 0.368 : 0.447, main ? 0.454 : 0.447, {
          ...at,
          round: !main,
          color: dark,
          skin: s.chip,
        })
        belt(h * 0.867, 0.468, 0.701, { ...at, ...light })
        for (const face of [-1, 1])
          volume(0, h * 0.81, 0.034, 0.057, { ...at, z: z + face * 0.318, ...white })
        break
      }
      case '云网': {
        const h = top(0.863)
        volume(0, h, 0.289, 0.862, { ...at, skin: 3, cap: s.edge })
        if (simple) break
        for (const face of [-1, 1])
          volume(0.023, h - 0.026, 0.045, 0.056, { ...at, z: z + face * 0.433, ...light })
        volume(0.016, h - 0.05, 0.039, 0.189, { ...at, x: x + sign * 0.144, ...metal })
        break
      }
      case '医药': {
        const h = top(0.678),
          neck = h * 0.84
        const round = { ...at, round: true }
        volume(0, simple ? h : neck, 0.434, 0.584, { ...round, skin: 1 })
        if (simple) break
        volume(neck, h * 0.902, 0.434, 0.584, { ...round, ...white, profile: taper(0.77, 0.66) })
        volume(h * 0.902, h, 0.339, 0.385, { ...round, skin: 3, cap: s.clinic })
        belt(h * 0.79, 0.452, 0.609, { ...round, ...light })
        break
      }
      case '金库': {
        const h = top(0.79)
        volume(base, simple ? h : h * 0.855, 0.394, 0.829, { ...at, skin: 2 })
        if (simple) break
        volume(h * 0.855, h * 0.926, 0.454, 0.875, { ...at, ...white, profile: taper(0.84, 0.78) })
        volume(h * 0.926, h, 0.328, 0.412, { ...at, round: true, ...copper, skin: s.vault })
        for (const face of [-1, 1])
          volume(base, h * 0.854, 0.078, 0.054, { ...at, z: z + face * 0.414, ...white })
        break
      }
      case '工坊': {
        const h = top(0.562)
        volume(base, simple ? h : h * 0.85, 0.449, 0.816, { ...at, skin: 1, cap: s.edge })
        if (simple) break
        for (const face of [-1, 1]) {
          volume(h * 0.85, h, 0.391, 0.279, {
            ...at,
            z: z + face * 0.181,
            ...metal,
            profile: taper(0.74, 0.6),
          })
          volume(base, h * 0.789, 0.056, 0.079, { ...at, z: z + face * 0.417, ...copper })
        }
        break
      }
      case '光伏': {
        const h = top(0.835)
        volume(0, simple ? h : h * 0.887, 0.352, 0.665, {
          ...at,
          skin: 1,
          profile: flare(0.74, 0.86),
        })
        if (simple) break
        volume(h * 0.887, h * 0.953, 0.458, 0.844, { ...at, ...rail, profile: flare(0.77, 0.79) })
        volume(h * 0.953, h, 0.47, 0.86, { ...at, color: dark, skin: s.solar })
        belt(h * 0.781, 0.364, 0.681, { ...at, ...light })
        break
      }
      case '花园': {
        const h = top(0.652)
        volume(base, simple ? h : h * 0.57, 0.441, 0.836, { ...at, skin: 1 })
        if (simple) break
        volume(h * 0.57, h * 0.614, 0.461, 0.863, { ...at, color: leaf, skin: s.garden })
        volume(h * 0.614, h * 0.862, 0.361, 0.614, { ...at, skin: 2 })
        volume(h * 0.862, h * 0.902, 0.379, 0.662, { ...at, color: leaf, skin: s.garden })
        volume(h * 0.902, h * 0.96, 0.277, 0.386, { ...at, ...atrium })
        volume(h * 0.96, h, 0.287, 0.397, { ...at, color: leaf, skin: s.garden })
        break
      }
      case '商厦': {
        const h = top(0.628)
        volume(base, simple ? h : h * 0.778, 0.369, 0.69, { ...at, skin: 2 })
        if (simple) break
        volume(h * 0.778, h * 0.855, 0.446, 0.794, { ...at, ...rail, profile: flare(0.83, 0.87) })
        volume(h * 0.855, h, 0.446, 0.794, { ...at, ...atrium })
        belt(h * 0.756, 0.391, 0.73, { ...at, ...light })
        break
      }
      case '票册': {
        const h = top(0.885)
        volume(0, h, 0.322, 0.86, { ...at, skin: 1, cap: s.solid })
        if (simple) break
        for (const face of [-1, 1])
          volume(0, h, 0.053, 0.104, { ...at, z: z + face * 0.374, x: x + sign * 0.161, ...copper })
        for (const q of [0.21, 0.8]) belt(q * h, 0.352, 0.888, { ...at, ...copper })
        break
      }
      case '铸币': {
        const h = top(0.741)
        const round = { ...at, round: true }
        volume(0, simple ? h : h * 0.801, 0.424, 0.46, { ...round, skin: 2 })
        if (simple) break
        volume(h * 0.801, h * 0.874, 0.468, 0.489, {
          ...round,
          ...copper,
          profile: flare(0.85, 0.89),
        })
        volume(h * 0.874, h * 0.938, 0.384, 0.399, { ...round, skin: 3 })
        volume(h * 0.938, h, 0.476, 0.482, { ...round, ...copper, skin: s.coin })
        belt(h * 0.35, 0.463, 0.49, { ...round, ...copper })
        break
      }
      case '门楼': {
        const h = top(0.911)
        volume(0, simple ? h : 0.718, 0.343, 0.8, { ...at, skin: 2 })
        if (simple) break
        for (const face of [-1, 1])
          volume(0.01, 0.718, 0.046, 0.059, {
            ...at,
            x: x + sign * 0.162,
            z: z + face * 0.38,
            ...white,
          })
        volume(0.798, h, 0.313, 0.692, { ...at, skin: 2, cap: s.edge, wing: [2.5, x, z] })
        break
      }
      case '双帆': {
        const h = top(0.769)
        volume(0, h, 0.448, 0.628, { ...at, skin: 1, profile: taper(0.646, 0.377), cap: s.edge })
        if (simple) break
        volume(0, h, 0.078, 0.098, { ...at, x: x + sign * 0.174, ...white })
        break
      }
      case '灯塔': {
        const h = top(0.58)
        volume(0, simple ? h : h * 0.736, 0.368, 0.595, { ...at, round: !main, skin: 3 })
        if (simple) break
        volume(h * 0.736, h * 0.784, 0.464, 0.722, { ...at, round: true, ...copper })
        volume(h * 0.784, h * 0.92, 0.433, 0.684, { ...at, round: true, ...atrium })
        volume(h * 0.92, h, 0.438, 0.688, { ...at, round: true, ...copper, profile: taper(0.477) })
        belt(h * 0.91, 0.467, 0.73, { ...at, round: true, ...light })
        break
      }
    }
  }
  side(-1)
  side(1)
  switch (family) {
    case '晶片':
      bridge(0.389, 0.342, copper, 0.094)
      break
    case '云网':
      bridge(0.296, 0.596, atrium)
      bridge(0.692, 0.596, atrium)
      break
    case '医药':
      bridge(0.276, 0.442, atrium, 0.113)
      break
    case '光伏':
      bridge(0.524, 0.476, atrium, 0.084)
      break
    case '票册':
      bridge(0.23, 0.578, copper, 0.041)
      bridge(0.653, 0.578, copper, 0.041)
      break
    case '铸币':
      bridge(0.418, 0.241, copper, 0.084)
      break
    case '门楼':
      volume(0.718, 0.798, simple ? 0.43 : 0.948, 0.92, {
        ...white,
        cap: s.edge,
        wing: simple ? undefined : [2, 0, 0],
      })
      break
    case '双帆':
      bridge(0.31, 0.429, atrium, 0.067)
      break
    case '灯塔':
      bridge(0.307, 0.348, copper, 0.076)
      break
  }
}
