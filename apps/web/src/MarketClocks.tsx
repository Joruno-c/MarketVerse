import { memo, useSyncExternalStore } from 'react'
import type { Market } from '@marketverse/shared'
import { Clock3 } from 'lucide-react'
import { tradingClock } from './tradingClock'
import './marketClock.css'

const markets: Market[] = ['US', 'HK', 'CN', 'CRYPTO']
const minute = () => Math.floor(Date.now() / 60000) * 60000

// Timer belongs only to the open view. Refresh from the device clock on
// resume, including when a phone suspends timers across a trading boundary.
function subscribe(notify: () => void) {
  let timer: number | undefined
  const schedule = () => {
    window.clearTimeout(timer)
    if (document.hidden) return
    notify()
    timer = window.setTimeout(schedule, 60000 - (Date.now() % 60000) + 15)
  }
  document.addEventListener('visibilitychange', schedule)
  window.addEventListener('pageshow', schedule)
  window.addEventListener('focus', schedule)
  schedule()
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', schedule)
    window.removeEventListener('pageshow', schedule)
    window.removeEventListener('focus', schedule)
  }
}

function Status({ info }: { info: ReturnType<typeof tradingClock> }) {
  return (
    <span className="mc-status" data-tone={info.tone}>
      {info.half && (info.market === 'US' ? '早收 · ' : '半日 · ')}
      {info.tag}
    </span>
  )
}

export const ClockBadge = memo(function ClockBadge({ market }: { market: Market }) {
  const now = useSyncExternalStore(subscribe, minute)
  const info = tradingClock(market, now)
  return (
    <span className="mc-badge" data-testid="stock-hours" title={info.detail}>
      <span>
        {info.place} {info.time}
      </span>
      <Status info={info} />
    </span>
  )
})

export default memo(function MarketClocks({ market }: { market: Market }) {
  const now = useSyncExternalStore(subscribe, minute)
  return (
    <div className="mc" data-testid="market-clock" role="group" aria-label="各市场计划交易时段">
      <div className="mc-title">
        <Clock3 aria-hidden size={15} /> 市场时钟 <span>交易地时间</span>
      </div>
      <div className="mc-grid">
        {[market, ...markets.filter((m) => m !== market)].map((m) => {
          const info = tradingClock(m, now)
          return (
            <div key={m} className="mc-cell" data-testid={'clock-' + m}>
              <div className="mc-head">
                <span>{info.name}</span>
                <Status info={info} />
              </div>
              <div className="mc-time">
                <time dateTime={info.date ? info.date + 'T' + info.time : undefined}>
                  {info.time}
                </time>
                <span>
                  {info.place} {info.date}
                </span>
              </div>
              <div className="mc-detail">{info.detail}</div>
            </div>
          )
        })}
      </div>
      <div className="mc-note">
        按设备时钟和交易日历推算。股票按普通股时段显示，美股仅列常规盘。临时停市、个股停牌和行情延迟请另外核对。
      </div>
    </div>
  )
})
