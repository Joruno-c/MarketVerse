import type { WorldItem } from '@marketverse/shared'

type Reason = NonNullable<WorldItem['usGap']>['reason']
export const gapLabels = {
  terms: ['身份或条款待核实', '同名、同代码或相近名称不足以确认具体证券和份额。'],
  noRow: ['当日未找到对应行', '公开快照中未找到该代码的当日记录。'],
  master: ['基础资料未核实', '未能核实挂牌主体或交易所资料。'],
  format: ['暂不支持的代码格式', '该挂牌代码无法可靠转换为快照中的标识。'],
  conflict: ['来源资料冲突', '代码、交易所、证券类别或身份资料存在冲突。'],
  noVolume: ['同日快照零成交', '快照中的成交量与成交额均为零。'],
  openRange: ['开盘价超出当日区间', '快照中的开盘价不在该日最低价与最高价之间。'],
} as const satisfies Record<Reason, readonly [string, string]>
export const gapKeys = Object.keys(gapLabels) as Reason[]
export type GapFilter = `gap:${Reason}`

export function gapFor(item: WorldItem) {
  const gap = item.usGap
  if (
    item.market !== 'US' ||
    item.currency !== 'USD' ||
    item.quote ||
    gap?.source !== 'AlphaDojo' ||
    !Object.hasOwn(gapLabels, gap.reason)
  )
    return
  return gap
}
