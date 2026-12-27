import { companyPlan, companyDesign, modelTitle } from './companyDesign'
import { buildingDesign } from './industry'
import type { Tower } from './layout'

// Six construction stages share the original portfolio thresholds and market
// finish clock. Daily change and RVOL never choose a stage.
const phases = ['初创期', '发展期', '扩张期', '成熟期', '地标期', '帝国期'] as const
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

export function buildingDistrict(t: Tower) {
  // Use the same verified listing guard as the studio. In particular a
  // synthetic or anonymised ticker cannot select branded street furniture.
  const brief =
    Object.hasOwn(detail, t.symbol) && companyPlan(t)?.bespoke ? detail[t.symbol] : undefined
  return streetName(t, brief?.[2], districtMatch(t, buildingDesign(t))?.[1])
}

export function architectureProfile(t: Tower) {
  const company = companyPlan(t)
  const design = buildingDesign(t)
  const featured =
    company?.bespoke && Object.hasOwn(detail, t.symbol) ? detail[t.symbol] : undefined
  const match = districtMatch(t, design)
  const district = streetName(t, featured?.[2], match?.[1])
  const index = Math.floor(growthProgress(t) + 1e-7)
  return {
    title: modelTitle(t),
    site: companyDesign(t)?.site,
    type: featured?.[0] ?? design,
    materials:
      featured?.[1] ??
      (t.kind === 'crypto'
        ? '金属、玻璃、几何灯阵'
        : (match?.[2] ?? '玻璃幕墙、金属边框、石材基座')),
    inspiration: company?.inspiration ?? '按资产类别和行业选取建筑轮廓，地块位置随资产编号固定。',
    district: district + '街区',
    level: index + 1,
    stage: phases[index],
    basis:
      t.kind === 'cash'
        ? '现金地块保留金库外观。'
        : t.level !== undefined
          ? '按个人持仓价值的八档等级映射，第四、五档为成熟期，第六、七档为地标期，第八档为帝国期。'
          : t.grade === undefined
            ? '没有成长档位，按初创期展示。'
            : '沿用五档装修进度。最高档的装修分达到 92% 时，进入帝国期。',
  }
}
