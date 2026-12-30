import type { ActivityInfo, Quote } from '@marketverse/shared'
import type { AnchorRecord } from '@marketverse/storage/anchors'

// A trade can arrive after the closing bell. Validate it independently of
// the animation clock, minute volume and the surrounding street scene.
export function priceIssue(r: AnchorRecord, q: Quote, info: ActivityInfo) {
  if (info.connection !== 'Connected') return '连接中断'
  if (!q.source || r.source !== q.source || info.provider !== q.source) return '报价来源不符'
  if (info.marketStatus === 'Halted') return '已停牌'
  if (info.marketStatus === 'Break') return '午间休市'
  if (info.marketStatus === 'Auction') return '集合竞价'
  if (info.marketStatus === 'Closed' && q.mode === 'demo') return '已休市'
  if (
    info.priceQuality !== 'Fresh' ||
    (q.mode !== 'demo' && Date.parse(q.timestamp) < Date.parse(r.last.time))
  )
    return '报价待更新'
}
