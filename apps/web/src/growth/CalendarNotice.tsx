import { useEffect, useState } from 'react'
import { mainlandCalendar, mainlandCalendarStatus } from '@marketverse/market-engine'

function status() {
  return mainlandCalendarStatus(Date.now())
}

/** The calendar can expire while a local file or a static snapshot stays on screen. */
export function CalendarNotice({ compact = false }: { compact?: boolean }) {
  const [phase, setPhase] = useState(status)
  useEffect(() => {
    const refresh = () => setPhase(status())
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  const expired = phase === 'expired'
  if (compact)
    return phase === 'current' ? null : (
      <small className="calendar-flag">{expired ? '日历待更新' : '日历将到期'}</small>
    )
  return (
    <p data-testid="calendar-coverage">
      <strong>A 股交易日历覆盖至 {mainlandCalendar.through}</strong> · {mainlandCalendar.version}
      <br />
      {expired
        ? '年度日历已到期。未覆盖日期不推断开市，暂停同分钟成交量比较。有明确时点的报价仍会单独核验。'
        : '按北京时间判断交易时段。请在跨年前检查日历更新。'}
      {' 核对休市公告'}
      {Object.entries(mainlandCalendar.notices).map(([name, url]) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          {' · '}
          {name}
        </a>
      ))}
    </p>
  )
}
