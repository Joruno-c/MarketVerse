import { companyDesign } from './companyDesign'
import { modelTitle } from './companyStructure'
import { growthProgress, phases, streetDetails } from './streetProfile'
import type { Tower } from './layout'
export { growthProgress, buildingDistrict } from './streetProfile'

export function architectureProfile(t: Tower) {
  const company = companyDesign(t)
  const { featured, design, match, district } = streetDetails(t)
  const index = Math.floor(growthProgress(t) + 1e-7)
  return {
    title: modelTitle(t),
    site: company?.site,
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
