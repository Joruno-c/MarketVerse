import { companyStructure } from './companyStructure'
import { buildingDesign } from './industry'
import type { Tower } from './layout'

// Six construction stages share the original portfolio thresholds and market
// finish clock. Daily change and RVOL never choose a stage.
export const phases = ['初创期', '发展期', '扩张期', '成熟期', '地标期', '帝国期'] as const
const holdingStages = [0, 1, 2, 3, 3, 4, 4, 5] as const
export function growthProgress(t: Tower & { constructionStep?: number }) {
  if (t.kind === 'cash') return 0
  if (t.constructionStep !== undefined) return t.constructionStep
  if (t.level !== undefined)
    return holdingStages[Math.max(0, Math.min(7, Math.floor(t.level) - 1))] ?? 0
  const grade = t.grade ?? 0
  if (grade < 4) return Math.max(0, grade)
  return 4 + Math.max(0, Math.min(1, ((t.luxury ?? 0) - 0.84) / 0.08))
}

const detail: Record<string, readonly [string, string, string]> = {
  NVDA: ['超级计算中心', '钛灰金属鳍片、线路玻璃、陶瓷算芯', '半导体'],
  AAPL: ['环形研发中心', '银色铝板、曲面玻璃、庭院绿植', '科技'],
  MSFT: ['云计算总部', '玻璃幕墙、挑檐、空中花园', '科技'],
  GOOGL: ['多中心科技园', '光伏屋面、彩色玻璃、银色骨架', '科技'],
  GOOG: ['玻璃采光园', '光伏屋面、彩色玻璃、银色骨架', '科技'],
  TSLA: ['超级制造工厂', '光伏屋顶、金属桁架、清水混凝土', '新能源'],
  AMZN: ['智能物流总部', '网壳玻璃、银色构架、物流通道', '消费'],
  TSM: ['晶圆制造中心', '晶圆盘、硅蓝玻璃、银白层板', '半导体'],
  ASML: ['精密光刻研究塔', '金属镜筒、镀膜玻璃、精密设备台', '半导体'],
  '0700.HK': ['滨海双子总部', '异色玻璃、铜框连廊、铝合金竖肋', '科技'],
  '9988.HK': ['数字商业园区', '橙色釉面铝板、玻璃、绿化平台', '消费'],
  BABA: ['数字商业园区', '橙色釉面铝板、玻璃、绿化平台', '消费'],
  '600519.SH': ['东方酒坊', '瓷白墙面、黛瓦重檐、朱红印章', '消费'],
  '1211.HK': ['新能源工业园', '电池模组、金属弧顶、铜质母排', '新能源'],
  '002594.SZ': ['新能源工业园', '电池模组、金属弧顶、铜质母排', '新能源'],
}
const districts: readonly [RegExp, string, string][] = [
  [/半导体|晶圆|芯片|光刻/, '半导体', '精密金属、蓝色玻璃、工业管线'],
  [/金融|银行|证券|基金|保险|信贷|债|结算/, '金融', '石材、黄铜、玻璃'],
  [/住宅|地产|租赁/, '房地产', '阳台、玻璃、绿化平台'],
  [/医药|医疗|生物|制剂/, '医药', '浅色面板、洁净玻璃、绿化带'],
  [/风电|充电|电池|新能源|电气|汽车/, '新能源', '金属、光伏板、玻璃'],
  [/消费|餐饮|商业|酿造|零售|酒店|食品|服饰/, '消费', '金属挑檐、玻璃橱窗、灯箱'],
]

function streetName(t: Tower, override?: string, match?: string) {
  return override ?? (t.kind === 'crypto' ? '加密资产' : (match ?? (t.sector || '综合')))
}

function districtMatch(t: Tower, design: string) {
  const label = [design, t.industry, t.sector].join(' ')
  return districts.find(([pattern]) => pattern.test(label))
}

// The street and the architecture tab must use the same listing guard.
// A synthetic or anonymised ticker never selects branded street furniture.
export function streetDetails(t: Tower) {
  const featured =
    Object.hasOwn(detail, t.symbol) && companyStructure(t)?.bespoke ? detail[t.symbol] : undefined
  const design = buildingDesign(t)
  const match = districtMatch(t, design)
  return { featured, design, match, district: streetName(t, featured?.[2], match?.[1]) }
}

export function buildingDistrict(t: Tower) {
  return streetDetails(t).district
}
