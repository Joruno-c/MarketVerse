import type { Context, Destination } from './dottieGuide'
import type { Quote } from '@marketverse/shared'
import { dailyGuide, guideChart } from './guideChart'
import { worldHistoryNotice } from './ChartData'
import { phoneBuild } from './phone/runtime'

export const guideKey = 'marketverse:first-steps:1'
export type Progress = 0 | 1 | 2 | 'closed'

export function initialStep(): Progress {
  try {
    const raw = localStorage.getItem(guideKey)
    if (raw === 'closed') return 'closed'
    return raw === '1' ? 1 : raw === '2' ? 2 : 0
  } catch {
    return 0
  }
}

export function rememberStep(next: Progress) {
  // The next page number is the only local record. Never save a ticker or a question.
  try {
    localStorage.setItem(guideKey, String(next))
  } catch {
    // A sandboxed webview can still run the guide for this visit.
  }
}

// One explicit demo listing per market. Only use the same in-memory rows
// that drive this street. Never resolve a live or missing listing by symbol.
const practiceIds = [
  ['US', 'NASDAQ:stock:NVDA:USD'],
  ['HK', 'HKEX:stock:0700.HK:HKD'],
  ['CN', 'SSE:stock:600519.SH:CNY'],
  ['CRYPTO', 'DEMO:crypto:BTC:USD'],
] as const
export function practiceRows(context: Context, rows: readonly Quote[]): Quote[] {
  if (context.real || context.empire || context.frozen || context.error) return []
  const found: Quote[] = []
  for (const [market, id] of practiceIds) {
    const same = rows.filter((q) => q.id === id)
    if (same.length !== 1) return []
    const [q] = same
    if (
      q.mode !== 'demo' ||
      q.source !== 'MarketVerse Demo' ||
      q.worldQuote ||
      q.market !== market ||
      [q.exchange, q.kind, q.symbol, q.currency].join(':') !== id ||
      !Number.isFinite(q.price) ||
      q.price <= 0
    )
      return []
    found.push(q)
  }
  return found
}

type Stop = Readonly<{
  title: string
  heading: string
  text: string
  action: string
  target: Destination
}>

export function steps({ q, market, real, frozen, empire, error }: Context): Stop[] {
  const stock = !empire && !frozen && !!q && !error
  const marketName = { US: '美股', CN: 'A 股', HK: '港股', CRYPTO: '加密资产' }[market]
  const symbol = stock ? q.symbol : '所选资产'
  const method = guideChart(q, real)
  const day = method !== 'session'
  const phoneStocks = phoneBuild && real && market !== 'CRYPTO'
  return [
    {
      title: '找行情',
      heading: '先找到你关心的那栋楼',
      text: phoneStocks
        ? '在「手机选股」用代码或名称搜索。点「查报价」，核对交易日期和币种后，点股票代码回到它的楼。每分钟最多查询两次。'
        : '你正在看' +
          marketName +
          '。打开行情表，按代码或名称找一项，点那一行就能看到它的位置。' +
          (real
            ? '先核对报价的来源、时间和延迟标记。'
            : '这是离线模拟，切到「真实行情」才会联网。'),
      action: phoneStocks ? '打开手机选股' : '打开行情表',
      target: 'table',
    },
    stock && method === 'reference'
      ? {
          title: '读图表',
          heading: symbol + ' 当前只有参考价',
          text: (worldHistoryNotice(q) ?? '') + ' 请从行情表改选一只带有同源历史的证券。',
          action: '回到行情表',
          target: 'table',
        }
      : stock && (method === 'daily' || method === 'public')
        ? {
            title: '读图表',
            heading: '看看 ' + symbol + ' 的日线',
            text: dailyGuide(q),
            action: '查看日线',
            target: 'chart',
          }
        : stock
          ? {
              title: '读图表',
              heading: '看看 ' + symbol + (day ? ' 的一根 K 线' : ' 的分时走势'),
              text: day
                ? (real ? '有日线权限时先加载日线。' : '') +
                  '在图上移动光标或轻触一个交易日，看开盘、最高、最低和收盘。想持续关注，可以回到个股详情点星标。'
                : '顺着时间轴核对相邻观测。没有足够的同日样本时先等候更新，空白处不能当成价格不变。',
              action: day ? '查看专业 K 线' : '打开分时',
              target: day ? 'chart' : 'intraday',
            }
          : {
              title: '读图表',
              heading: '先选一项有报价的资产',
              text: '回到市场选择可用报价，再点「专业 K 线」。如有缺价，先看行情状态和来源。你随时可以回到这一步。',
              action:
                real && !empire ? (phoneStocks ? '打开手机选股' : '查看行情状态') : '回到市场',
              target: real && !empire ? (phoneStocks ? 'table' : 'status') : 'desk',
            },
    {
      title: '认建筑',
      heading: '把数字和楼的轮廓对起来',
      text: stock
        ? '走近 ' +
          symbol +
          (phoneBuild
            ? '，点行情卡的「建筑」，看设计来历和楼高基准。单指转动、双指缩放，点相机栏的复位键恢复全城。'
            : '，其他楼会变为半透明。在「建筑」里看设计来历和楼高基准。用拖拽或方向键换一个角度，点「恢复全城」退出聚焦。')
        : '在「市值 500」按公司查找三地地标。这里用固定日期的排名展示比例，实时价格请回到行情页查看。',
      action: stock ? '聚焦这栋楼' : '打开市值 500',
      target: stock ? 'building' : 'landmarks',
    },
  ]
}
