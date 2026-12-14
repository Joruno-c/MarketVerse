import { hkRestrictedCounter } from '@marketverse/shared'
import type { fundFamilies } from './fundShape'
import type { Tower } from './layout'

type Family = keyof typeof fundFamilies
type Labels = Map<string, Family>

function add(to: Labels, family: Family, ...labels: string[]) {
  for (const label of labels) to.set(label, family)
}

// Complete directory categories only. Never split these strings or match
// issuer names, portfolio constituents, a ticker, or a single strategy word.
const shared: Labels = new Map()
add(shared, '双帆', '权益 · 发达市场', '权益 · 新兴市场')
add(shared, '门楼', '权益 · 大盘')
add(
  shared,
  '票册',
  '固定收益 · 公司债',
  '固定收益 · 国债',
  '固定收益 · 投资级债券',
  '固定收益 · 政府债',
)
add(shared, '铸币', '现金管理 · 货币市场')
add(shared, '灯塔', '衍生品 · 交易策略')
add(
  shared,
  '云网',
  '信息技术 · 发达市场',
  '通信服务 · 发达市场',
  '信息技术 · 大盘',
  '信息技术 · 新兴市场',
)
add(shared, '医药', '医疗健康 · 发达市场', '医疗健康 · 新兴市场')
add(shared, '金库', '金融 · 发达市场')
add(shared, '工坊', '原材料 · 发达市场')
add(shared, '商厦', '房地产 · 房地产信托', '可选消费 · 发达市场')

// Hong Kong's category fields have no name-derived theme prefix.
const hk = new Map(shared)
add(hk, '票册', '固定收益')
add(hk, '工坊', '商品资源')
add(hk, '商厦', '可选消费 · 新兴市场')
add(hk, '灯塔', '衍生品 · 发达市场', '权益 · 价值')

// US listings can combine an inferred theme with a directory category.
// A lone theme or an incompatible combination keeps the plain twin towers.
// In particular, "Short Duration" can produce a false leverage prefix on
// bonds, and "Goldman" can produce a false commodity prefix on equities.
const us = new Map(shared)
add(us, '双帆', '地区市场 · 权益 · 发达市场', '地区市场 · 权益 · 新兴市场', '权益 · 前沿市场')
add(
  us,
  '门楼',
  '权益 · 中盘',
  '中小盘 · 权益 · 小盘',
  '中小盘 · 权益 · 微盘',
  '宽基指数 · 权益 · 大盘',
  '宽基指数 · 权益 · 小盘',
)
add(
  us,
  '票册',
  '固定收益 · 市政债',
  '固定收益 · 混合风格',
  '固定收益 · 高收益债',
  '固定收益 · 通胀保值债券',
  '固定收益 · 新兴市场',
  '固定收益 · 债券',
  '收益策略 · 固定收益 · 混合风格',
  '收益策略 · 固定收益 · 高收益债',
  '收益策略 · 固定收益 · 公司债',
  '收益策略 · 固定收益 · 投资级债券',
  '收益策略 · 固定收益 · 通胀保值债券',
  '收益策略 · 固定收益 · 市政债',
)
// A common strategy silhouette conveys neither direction nor leverage.
add(
  us,
  '灯塔',
  '衍生品 · 大盘',
  '期权策略 · 衍生品 · 大盘',
  '期权策略 · 衍生品 · 发达市场',
  '收益策略 · 衍生品 · 大盘',
  '收益策略 · 衍生品 · 交易策略',
  '收益策略 · 衍生品 · 发达市场',
  '杠杆或反向策略 · 衍生品 · 交易策略',
  '杠杆或反向策略 · 衍生品 · 大盘',
  '权益 · 因子策略',
  '成长风格 · 权益 · 成长',
  '价值风格 · 权益 · 价值',
)
for (const prefix of ['收益策略', '大盘', '宽基指数']) {
  for (const style of ['成长', '价值', '因子策略']) add(us, '灯塔', prefix + ' · 权益 · ' + style)
}
add(us, '灯塔', '中小盘 · 权益 · 因子策略', '中盘 · 权益 · 因子策略')
add(
  us,
  '工坊',
  '能源 · 发达市场',
  '工业 · 发达市场',
  '工业与基建 · 工业 · 发达市场',
  '工业与基建 · 工业 · 新兴市场',
  '原材料 · 新兴市场',
  '商品资源 · 原材料 · 发达市场',
  '商品资源 · 综合商品',
)
add(
  us,
  '商厦',
  '房地产 · 发达市场',
  '必选消费 · 发达市场',
  '消费主题 · 可选消费 · 发达市场',
  '消费主题 · 必选消费 · 发达市场',
  '消费主题 · 可选消费 · 新兴市场',
)
add(us, '医药', '医疗健康 · 大盘')
add(us, '花园', '可持续投资 · 权益 · 发达市场')
add(us, '晶片', '半导体 · 信息技术', '半导体 · 信息技术 · 发达市场', '半导体 · 信息技术 · 新兴市场')
add(us, '光伏', '公用事业 · 发达市场')

export function listedFundFamily(t: Tower): Family | undefined {
  if (t.kind !== 'etf' || t.sector !== '指数基金' || !t.industry) return
  if (t.market === 'US') return us.get(t.industry)
  if (t.market === 'HK' && !hkRestrictedCounter(t)) return hk.get(t.industry)
}
