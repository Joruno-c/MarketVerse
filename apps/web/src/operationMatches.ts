import type { Quote } from '@marketverse/shared'
import { topics, type Topic } from './dottieGuide'
import { guideMatches } from './guideIndex'
import { currentQuote, lookupRoute, type Listing } from './guideQuote'
import { groupMatches } from './landmarkGuide'
import { rankLanding } from './world/landmarkRank'

export type Operation = { key: Topic; label: string; listing?: Listing }
export type OperationGroup = { label: string; rows: Operation[] }
const markets = { US: '美股', CN: 'A 股', HK: '港股', CRYPTO: '加密资产' }

// Only a complete name or code can add a security shortcut. An ambiguous
// issuer yields separate groups. Neither the current city nor the focus
// stock should bias the match, even when one listing has no quotes.
export function indexListings(term: string, real: boolean, rows: readonly Quote[]) {
  const query = term.normalize('NFKC').trim().toUpperCase()
  if (!query || query.length > 60) return []
  const match = /^(美股|港股|A\s*股)\s*[:：]?\s*(.+)$/.exec(query)
  const venue =
    match?.[1] === '美股' ? 'US' : match?.[1] === '港股' ? 'HK' : match ? 'CN' : undefined
  const token = match ? match[2].trim() : query
  if (
    !token ||
    (!venue &&
      /^(?:MA|MAC|MACOS|PC|IOS|IPAD|ANDROID|AI|MACD|RSI|BOLL|KDJ|IPO|ETF|DOTTIE|WASD)$/.test(token))
  )
    return []
  const choices = groupMatches(
    token,
    venue,
    rows.filter((q) => (real ? q.mode === 'live' || q.mode === 'delayed' : q.mode === 'demo')),
  )
  return choices.length <= 5 ? choices : []
}

export function operationMatches(
  term: string,
  real: boolean,
  rows: readonly Quote[] | undefined,
): OperationGroup[] {
  const help = guideMatches(term).map(({ label, keys }) => ({
    label,
    rows: keys.map((key) => ({ key, label: topics[key] })),
  }))
  if (!rows) return help
  const groups: OperationGroup[] = []
  for (const listing of indexListings(term, real, rows)) {
    const actions: Operation[] = []
    if (currentQuote(listing, real, rows)) {
      actions.push(
        { key: 'table', label: '查看行情', listing },
        { key: 'chart', label: '查看 K 线', listing },
        { key: 'intraday', label: '查看分时', listing },
        { key: 'watch', label: '设置到价提醒', listing },
      )
    } else if (lookupRoute(listing, real).table) {
      actions.push({ key: 'table', label: '在行情表核对挂牌', listing })
    }
    if (rankLanding(listing.id, listing.market))
      actions.push({ key: 'landmarks', label: '看大楼原型', listing })
    if (actions.length)
      groups.push({
        label: markets[listing.market] + ' · ' + listing.symbol + ' · ' + listing.name,
        rows: actions,
      })
  }
  return [...groups, ...help]
}
