import type { Market } from '@marketverse/shared'
import { marketClock, type MarketClock } from '@marketverse/market-engine'

const label: Record<Market, readonly [string, string]> = {
  US: ['美股', '纽约'],
  HK: ['港股', '香港'],
  CN: ['A 股', '北京'],
  CRYPTO: ['加密', 'UTC'],
}

const time = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')

// Keep the market's own date. In New York the day can differ from the
// user's local day. China Standard Time here is just a second reading.
function inBeijing(at: number, date: string) {
  const wall = new Date(at + 8 * 3600000).toISOString()
  return '北京 ' + (date === wall.slice(0, 10) ? '' : wall.slice(5, 10) + ' ') + wall.slice(11, 16)
}

function phaseText(market: Market, v: MarketClock) {
  const phase = v.phase
  if (market === 'CRYPTO') return '全天交易'
  if (phase === 'Auction')
    return v.minute < 570 ? (market === 'HK' ? '开市前时段' : '开盘竞价') : '收盘竞价'
  if (phase === 'Open') return market === 'US' ? '常规时段' : '连续交易'
  if (phase === 'Random') return '随机收市'
  if (phase === 'Break') return '午间休市'
  if (phase === 'Interval') return '盘前间隔'
  if (phase === 'Closed') return '全天休市'
  if (phase === 'Before') return market === 'US' ? '常规盘前' : '尚未开市'
  if (phase === 'After') return market === 'US' ? '常规盘后' : '已收市'
  return '日历待核'
}

function nextText(market: Market, v: MarketClock, at: number) {
  if (market === 'CRYPTO') return '全年无固定休市，交易平台可能维护'
  const { phase, next, until } = v
  if (phase === 'Unknown') return '未收录该年度的完整交易日历'
  if (phase === 'Random') return '实际收市时刻以交易所公告为准'
  if (phase === 'Open' && until !== undefined) {
    const then = time(until)
    if (market === 'US')
      return '常规盘至 ' + then + ' · ' + inBeijing(at + (until - v.minute) * 60000, v.date)
    if (next?.date === v.date) return then + ' 午休 · ' + time(next.minute) + ' 复市'
    if (market === 'HK') return then + ' 转收市竞价时段'
    return then + ' 转收盘集合竞价'
  }
  if (phase === 'Auction' && v.minute >= 570 && until !== undefined) {
    return market === 'HK'
      ? time(until) + '–' + time(until + 2) + ' 随机收市'
      : time(until) + ' 收市'
  }
  if (!next) return '下一段连续交易时间待核'
  const day = next.date === v.date ? '' : next.date.slice(5) + ' '
  return (
    (phase === 'Break' ? '复市 ' : market === 'US' ? '下次常规开盘 ' : '下次连续交易 ') +
    day +
    time(next.minute) +
    (market === 'US' ? ' · ' + inBeijing(next.at, next.date) : '')
  )
}

export function tradingClock(market: Market, at: number) {
  const [name, place] = label[market]
  const v = marketClock(market, at)
  if (!v)
    return {
      market,
      name,
      place,
      date: '',
      time: '—',
      tag: '时钟待核',
      tone: 'unknown',
      detail: '检查设备时间与时区',
      half: false,
    }
  return {
    market,
    name,
    place,
    date: v.date,
    time: time(v.minute),
    tag: phaseText(market, v),
    tone:
      v.phase === 'Open'
        ? 'open'
        : v.phase === 'Auction' ||
            v.phase === 'Random' ||
            v.phase === 'Break' ||
            v.phase === 'Interval'
          ? 'pause'
          : v.phase === 'Unknown'
            ? 'unknown'
            : 'closed',
    detail: nextText(market, v, at),
    half: v.kind === 'short',
  }
}
