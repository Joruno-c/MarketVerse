import { useState, useEffect } from 'react'
import { observeTicker } from './data'

// This component is keyed by the directory revision and the requested listing.
// A changed search, closed panel or hidden page stops renewing the subscription.
export function StockStream({
  id,
  symbol,
  cursor,
}: {
  id: string
  symbol: string
  cursor: number
}) {
  const [active, setActive] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const stop = () => {
      controller.abort()
      clearTimeout(timer)
    }
    const hidden = () => {
      if (document.hidden) {
        stop()
        setActive(false)
        setMessage('页面已隐藏，跟踪已停止。')
      }
    }
    const poll = async () => {
      try {
        const { open, quote } = await observeTicker(id, cursor, controller.signal)
        if (controller.signal.aborted) return
        if (!open) {
          setMessage('当前非美股常规交易时间，未收到新成交。')
          setActive(false)
          return
        }
        setMessage(
          quote
            ? '最近成交 ' + quote.price + ' USD · ' + quote.timestamp.slice(11, 19) + ' UTC'
            : '已订阅 ' + symbol + '，等待新成交…',
        )
        timer = setTimeout(() => void poll(), 2500)
      } catch (error) {
        if (controller.signal.aborted) return
        setActive(false)
        setMessage(
          error instanceof Error && error.name === 'Error'
            ? error.message
            : '连接中断，已停止跟踪。',
        )
      }
    }
    document.addEventListener('visibilitychange', hidden)
    if (document.hidden) hidden()
    else void poll()
    return () => {
      stop()
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [active, id, cursor, symbol])
  return (
    <div className="stk-stream">
      <button
        type="button"
        className="stk-prior"
        aria-pressed={active}
        onClick={() => {
          setMessage(active ? '已停止跟踪，保留最近成交时间。' : '正在连接 Finnhub…')
          setActive(!active)
        }}
      >
        {active ? '停止跟踪' : '跟踪成交'} · {symbol}
      </button>
      <span role="status">
        {message || '通过个人 Finnhub 连接订阅这只美股。仅更新常规时段的新成交，关闭面板后停止。'}
      </span>
    </div>
  )
}
