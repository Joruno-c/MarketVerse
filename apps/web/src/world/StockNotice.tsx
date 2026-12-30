import { useEffect, useState } from 'react'
import { StockWaitError, stockWaitNotice } from './data'

export type StockMessage = string | { prefix: string; until: number }

export function stockProblem(error: unknown, fallback: string, prefix = ''): StockMessage {
  if (error instanceof StockWaitError) return { prefix, until: error.retryAt }
  return prefix + (error instanceof Error && error.name === 'Error' ? error.message : fallback)
}

export function StockNotice({ text }: { text: StockMessage }) {
  if (typeof text === 'string') return text
  return <Countdown key={text.until} {...text} />
}

// Re-render only the hint, never the thousands of rows behind it.
// A suspended app resumes against the deadline without a backlog of ticks.
function Countdown({ prefix, until }: { prefix: string; until: number }) {
  const [left, setLeft] = useState(() => until - Date.now())
  useEffect(() => {
    let timer: number | undefined
    const refresh = () => {
      window.clearTimeout(timer)
      if (document.hidden) return
      const ms = until - Date.now()
      setLeft(ms)
      if (ms <= 0) return
      const step = ms > 120000 ? 60000 : 1000
      timer = window.setTimeout(refresh, ms % step || step)
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [until])
  return (
    <>
      {prefix}
      {left > 0 ? (
        <span role="timer" aria-live="off">
          {stockWaitNotice(left)}
        </span>
      ) : (
        '建议等待时间已到，可手动重试'
      )}
    </>
  )
}
