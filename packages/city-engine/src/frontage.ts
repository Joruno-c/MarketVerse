import { buildingDesign } from './industry'
import { buildingDistrict } from './architectureProfile'
import { pitch, type Tower } from './layout'
import type { Prop } from './landmark'
import { sunX, sunZ } from './sunlight'

// Keep a service strip between the lobby, tree wells and the walking lane.
// The two positive faces are free of the second row of trees. Door traffic
// remains between -0.57 and 0.57 along each of these walls.
export const fixtureBudget = 15
export const frontageLightBudget = 3
export function frontage(t: Tower, day: boolean): Prop[] {
  const parts: Prop[] = []
  const base = buildingDesign(t)
  const street = buildingDistrict(t)
  const design =
    street === '半导体'
      ? '半导体'
      : street === '消费' && base !== '农业'
        ? '消费'
        : street === '新能源'
          ? '新能源'
          : base
  const slate = day ? 0x43566d : 0x243855
  const silver = day ? 0xd2e3e3 : 0x879cba
  const ink = day ? 0x17416a : 0x0b213b
  const cool = day ? 0x5cc5c0 : 0x85ecff
  const gold = day ? 0xe1a535 : 0xffdb82
  const ivory = day ? 0xf3f3dc : 0xffe8c2
  const x = pitch * t.x,
    z = pitch * t.z
  function piece(
    u: number,
    y: number,
    w: number,
    h: number,
    d: number,
    color: number,
    lateral = false,
    depth = 1.48,
  ) {
    const a = 0.923 + u
    parts.push([
      x + (lateral ? depth : a),
      y + h * 0.5,
      z + (lateral ? a : depth),
      lateral ? d : w,
      h,
      lateral ? w : d,
      color,
    ])
  }
  switch (design) {
    case '可转债':
    case '资产支持证券':
    case '政府及政策性债':
    case '公司及企业债': {
      // A pair of backlit notices in a free-standing brass display case.
      const trim =
        design === '可转债'
          ? cool
          : design === '政府及政策性债'
            ? ivory
            : design === '资产支持证券'
              ? silver
              : gold
      piece(0, 0, 0.487, 0.043, 0.152, slate)
      piece(0, 0.099, 0.413, 0.197, 0.081, ink)
      for (const side of [-1, 1]) {
        piece(side * 0.209, 0.043, 0.028, 0.272, 0.128, gold)
        piece(side * 0.096, 0.12, 0.168, 0.154, 0.023, ivory, false, 1.525)
        piece(side * 0.096, 0.219, 0.126, 0.029, 0.012, slate, false, 1.54)
      }
      piece(0, 0.292, 0.491, 0.041, 0.175, trim)
      piece(0, 0.333, 0.381, 0.023, 0.118, ink)
      piece(0, 0.356, 0.22, 0.012, 0.054, trim)
      break
    }
    case '金融':
    case '商业银行':
    case '信贷服务':
    case '保险':
    case '证券交易':
    case '现金':
    case '结算中心':
    case '指数基金':
      // Cash machines bracket a public clock with brass hour markers.
      piece(0, 0, 0.551, 0.014, 0.188, silver)
      for (const side of [-1, 1]) {
        piece(0.16 * side, 0, 0.136, 0.194, 0.132, slate)
        piece(0.16 * side, 0.096, 0.11, 0.077, 0.014, cool, false, 1.551)
        piece(0.16 * side, 0.193, 0.144, 0.027, 0.14, gold)
      }
      piece(0, 0, 0.056, 0.26, 0.062, slate)
      piece(0, 0.213, 0.176, 0.163, 0.091, gold)
      piece(0, 0.23, 0.144, 0.13, 0.104, ink)
      piece(0.013, 0.29, 0.052, 0.014, 0.116, ivory)
      piece(-0.009, 0.29, 0.012, 0.055, 0.116, ivory)
      break
    case '医疗健康':
    case '医疗器械':
    case '医药研发':
    case '医药流通':
    case '制剂生产':
    case '生物制品':
    case '生物科技':
      // Street-side care point with a cross visible from above.
      piece(0, 0, 0.42, 0.214, 0.14, silver)
      piece(0, 0.042, 0.42, 0.119, 0.149, ink)
      piece(0, 0.214, 0.46, 0.064, 0.18, 0x238386)
      piece(0, 0.278, 0.167, 0.01, 0.048, ivory)
      piece(0, 0.279, 0.046, 0.013, 0.143, ivory)
      for (const side of [-1, 1]) piece(0.172 * side, 0.042, 0.04, 0.119, 0.15, cool)
      piece(0, 0.115, 0.15, 0.036, 0.021, ivory, false, 1.558)
      piece(0, 0.076, 0.035, 0.113, 0.022, ivory, false, 1.558)
      for (const side of [-1, 1])
        piece(side * 0.261, 0, 0.081, 0.089, 0.126, day ? 0x588e66 : 0x317d67)
      break
    case '半导体':
    case '电子仪器': {
      // A low demo pedestal with three insulated sample boards, a
      // shallow glass frame and backlit contacts below the screens.
      const display = design === '半导体' ? cool : gold
      piece(0, 0, 0.486, 0.06, 0.162, slate)
      piece(0, 0.06, 0.419, 0.067, 0.123, ink)
      piece(0, 0.127, 0.517, 0.034, 0.175, display)
      for (const slot of [-1, 0, 1]) {
        const height = slot === 0 ? 0.174 : 0.124
        const u = slot * 0.153
        piece(u, 0.161, 0.13, height, 0.065, 0x196a77)
        piece(u, 0.202, 0.084, height - 0.064, 0.073, ink)
        piece(u, 0.162, 0.115, 0.027, 0.082, display)
      }
      break
    }
    case '汽车':
    case '汽车零部件':
    case '电力供应':
    case '环境服务':
    case '电池':
    case '电气设备':
    case '风电':
    case '水电':
    case '新能源':
    case '公用事业':
      // Paired electric chargers under a glazed solar shade.
      for (const side of [-1, 1]) {
        piece(0.159 * side, 0, 0.074, 0.282, 0.081, silver)
        piece(0.159 * side, 0.125, 0.104, 0.117, 0.136, 0x40a784)
        piece(0.159 * side, 0.159, 0.065, 0.056, 0.021, cool, false, 1.55)
      }
      piece(0, 0.28, 0.481, 0.027, 0.18, cool)
      for (const j of [-1, 0, 1]) piece(0.146 * j, 0.307, 0.137, 0.014, 0.15, 0x28517c)
      break
    case '餐饮':
    case '商业街区':
    case '连锁零售':
    case '食品加工':
    case '必选消费':
    case '可选消费':
    case '酒店':
    case '服饰':
    case '消费':
    case '灌装':
    case '酿造':
    case '农业':
    case '文娱':
      // Striped awning, glazed service counter, warm lamps.
      piece(0, 0, 0.432, 0.107, 0.145, 0x894831)
      piece(0, 0.106, 0.44, 0.024, 0.158, ivory)
      for (const s of [-1, 1]) {
        piece(0.187 * s, 0.13, 0.021, 0.14, 0.06, slate)
        piece(0.124 * s, 0.204, 0.06, 0.044, 0.07, gold)
      }
      piece(0, 0.165, 0.218, 0.082, 0.017, day ? 0x28628c : 0xf9b65c, false, 1.531)
      for (let j = -2; j <= 2; j++)
        piece(
          j * 0.1,
          0.263,
          0.101,
          0.067,
          0.181,
          j % 2 ? ivory : design === '农业' ? 0x529b5d : 0xdb5643,
        )
      break
    case '工业':
    case '建筑工程':
    case '通用机械':
    case '物流枢纽':
    case '工程机械':
    case '轨道交通':
    case '高速公路':
    case '航空枢纽':
    case '航运':
    case '能源':
    case '油气田':
    case '原材料':
    case '采矿':
    case '钢铁':
    case '化工':
      // Ventilated parcel lockers and a hazard-striped transfer bay.
      piece(0, 0, 0.493, 0.041, 0.153, slate)
      for (const s of [-1, 1]) {
        const h = s < 0 ? 0.153 : 0.222
        piece(0.118 * s, 0.04, 0.226, h, 0.14, s < 0 ? 0xd9773f : 0x27789c)
        piece(0.118 * s, h + 0.039, 0.227, 0.033, 0.148, s < 0 ? gold : cool)
        piece(0.118 * s, 0.083, 0.008, 0.104, 0.145, ink)
      }
      break
    case '地产开发':
    case '地产信托':
      // A tiny scale model on a lit exhibition table, under the tree line.
      piece(0, 0, 0.483, 0.081, 0.143, slate)
      piece(0, 0.081, 0.516, 0.026, 0.169, ivory)
      piece(0, 0.107, 0.482, 0.018, 0.153, 0x418164)
      for (const side of [-1, 1]) piece(side * 0.206, 0.125, 0.05, 0.062, 0.107, 0x519666)
      for (const i of [-1, 0, 1]) {
        const height = i === 0 ? 0.215 : i < 0 ? 0.157 : 0.091
        piece(i * 0.127, 0.125, 0.097, height, 0.106, silver)
        piece(i * 0.127, 0.125 + height, 0.104, 0.019, 0.115, i === 0 ? gold : cool)
      }
      break
    case '教育':
    case '房地产':
    case '租赁住宅':
      piece(0, 0, 0.506, 0.106, 0.14, slate)
      piece(0, 0.103, 0.51, 0.031, 0.147, ivory)
      for (const s of [-1, 0, 1]) {
        piece(0.161 * s, 0.134, 0.148, 0.098, 0.132, day ? 0x4b9659 : 0x28775b)
        piece(0.161 * s, 0.23, 0.106, 0.057, 0.104, s === 0 ? gold : 0x7baf63)
      }
      break
    default: {
      if (t.kind === 'crypto') {
        // Three staggered fibre terminals emit light even on the day shift.
        piece(0, 0, 0.507, 0.059, 0.169, slate)
        for (const i of [-1, 0, 1]) {
          const h = i ? 0.149 : 0.246
          piece(i * 0.178, 0.059, 0.035, h, 0.052, silver)
          piece(i * 0.178, h + 0.033, 0.108, 0.102, 0.121, 0x9569ff)
          piece(i * 0.178, h + 0.054, 0.066, 0.057, 0.135, cool)
        }
        piece(0, 0.124, 0.391, 0.028, 0.061, 0xbb8dff)
        break
      }
      const tint = 0x328bbe
      piece(0, 0, 0.462, 0.045, 0.157, slate)
      piece(0, 0.045, 0.099, 0.14, 0.089, silver)
      piece(0, 0.152, 0.455, 0.164, 0.137, ink)
      piece(0, 0.314, 0.47, 0.027, 0.146, cool)
      for (const i of [-1, 0, 1]) {
        piece(i * 0.142, 0.164, 0.124, 0.122, 0.145, tint)
        piece(i * 0.142, 0.191, 0.084, i === 0 ? 0.081 : 0.031, 0.149, i < 0 ? gold : cool)
      }
    }
  }
  // Long bench parallel to the second pavement.
  piece(0, 0, 0.46, 0.058, 0.128, slate, true)
  piece(0, 0.058, 0.481, 0.029, 0.135, day ? 0xbb8b5e : 0xd8a169, true)
  piece(0, 0.085, 0.48, 0.074, 0.029, day ? 0x9a6044 : 0x905c42, true, 1.428)
  return parts
}

// Reduce each installation to one soft ground footprint. Include the
// contact point and the top of every shelf, awning and clock, so neither
// a tall sign nor a low bank of lockers has a detached shadow.
export function frontageLights(parts: Prop[], day: boolean): Prop[] {
  const result: Prop[] = []
  // frontage() always appends the seat, plinth and backrest last.
  const bench = parts.length - 3
  if (bench <= 0) return result
  for (const [start, end] of [
    [0, bench],
    [bench, parts.length],
  ]) {
    let left = Infinity,
      right = -Infinity,
      back = Infinity,
      front = -Infinity
    let blue = 0
    for (let i = start; i < end; i++) {
      const [x, y, z, w, h, d, color] = parts[i]
      const top = day ? y + h * 0.5 : 0
      left = Math.min(left, x - w * 0.5)
      right = Math.max(right, x + w * 0.5 + sunX * top)
      back = Math.min(back, z - d * 0.5 - sunZ * top)
      front = Math.max(front, z + d * 0.5)
      // Blue screens cast cool light. Wood and brass get warm spill.
      if (!day) blue = Math.max(blue, (color & 255) - (color >> 16))
    }
    // Vertical scale > 1.25 selects contact shading in the shared night
    // glow shader. The ground plane itself remains horizontal.
    const mid = (left + right) / 2
    result.push([
      mid,
      0.004,
      (front + back) / 2,
      (right - left) * 1.79,
      1.5,
      (front - back) * 1.79,
      0x102339,
    ])
    if (!day && start === 0)
      result.push([mid, 0.006, front + 0.032, 0.795, 1, 0.439, blue > 82 ? 0x34859e : 0xb16b24])
  }
  return result
}
