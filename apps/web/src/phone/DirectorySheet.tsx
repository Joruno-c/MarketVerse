import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { ProviderError, quoteFor } from '@marketverse/market-engine'
import type { AShareResult } from '@marketverse/market-engine/public'
import { Modal } from '../Controls'
import { phoneCounter, phoneDirectory } from './gateway'
import {
  directoryPage,
  receiptValid,
  type DirectoryReceipt,
  type DirectoryHit,
  type DirectoryView,
  type DirectoryMarket,
} from './publicIndex'
import { Trend } from './QuoteRow'
import './directorySheet.css'

const sources = {
  US: { name: '美股', source: 'Nasdaq Trader', hint: '限本机个人非商用。名称以英文为主。' },
  HK: {
    name: '港股',
    source: 'FinanceDatabase · GitHub',
    hint: '只查港元股票。名称以英文为主，名单可能滞后。',
  },
  CN: { name: 'A 股', source: '巨潮资讯', hint: '包含沪深北三地。实际交易状态以交易所为准。' },
}
const priceFormat = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
})
const localTime = (at: number) =>
  new Date(at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
const size = 12

function reason(error: unknown, reading: boolean) {
  if (error instanceof ProviderError) {
    if (error.code === 'throttled')
      return '公开来源限流，请在 ' + Math.ceil((error.retryAfterMs ?? 60000) / 1000) + ' 秒后重试。'
    if (error.code === 'unsupported') return '请重新读取目录，核对代码与交易所后再试。'
  }
  return reading
    ? '无法核实完整目录。请检查连接或稍后重试，精选目录仍可用。'
    : '未核实有效的交易日、价格或挂牌。请检查网络或稍后重试。'
}

// The quote may be intraday. The parser keeps only a contiguous, verified
// series of completed sessions for OHLC inspection. Never add the headline
// price as a new candle or derive a missing volume from another unit.
function SessionStrip({ result, unit }: { result: AShareResult; unit: string }) {
  const bars = result.history.priceBars ?? result.history.bars
  const [chosen, pick] = useState<number>()
  if (!bars || bars.length < 2) return null
  const i = chosen ?? bars.length - 1,
    now = bars[i]
  const first = Math.min(...bars.map((b) => b.low))
  const last = Math.max(...bars.map((b) => b.high))
  const spread = Math.max(last - first, (first + last) * 0.0005)
  const y = (price: number) => 42 - (72 * (price - (first + last) / 2)) / spread
  const step = 280 / bars.length
  const w = Math.min(11, step * 0.62)
  const date = new Date(now.time * 1000).toISOString().slice(0, 10)
  return (
    <section className="outside-bars" aria-label="已收盘日线">
      <div className="outside-caption">
        <strong>日 K · {bars.length} 个收盘日</strong>
        <span>价格 / {unit}</span>
      </div>
      <svg viewBox="0 0 280 84" aria-hidden="true" preserveAspectRatio="none">
        {[6, 42, 78].map((level) => (
          <line
            key={level}
            x1="0"
            x2="280"
            y1={level}
            y2={level}
            stroke="#2d465d"
            strokeDasharray="2 3"
          />
        ))}
        <rect x={step * i} width={step} height="84" rx={3} fill="#8bc7ff" fillOpacity={0.14} />
        {bars.map((b, j) => {
          const x = (0.5 + j) * step,
            top = y(Math.max(b.open, b.close)),
            bottom = y(Math.min(b.open, b.close))
          const color = b.close > b.open ? '#ff9b85' : b.close < b.open ? '#6addc5' : '#bed1e3'
          return (
            <g key={b.time}>
              <line
                x1={x}
                x2={x}
                y1={y(b.high)}
                y2={y(b.low)}
                stroke={color}
                vectorEffect="non-scaling-stroke"
              />
              <rect
                x={x - w / 2}
                width={w}
                y={top}
                height={Math.max(1, bottom - top)}
                fill={b.close > b.open ? '#142b43' : color}
                stroke={color}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )
        })}
      </svg>
      <div className="outside-step">
        <button type="button" aria-label="前一收盘日" onClick={() => pick(i - 1)} disabled={!i}>
          <ChevronLeft size={17} />
        </button>
        <label>
          <span>{date}</span>
          <input
            type="range"
            aria-label="选取收盘日"
            min={0}
            max={bars.length - 1}
            step={1}
            value={i}
            aria-valuetext={date}
            onChange={(e) => pick(e.currentTarget.valueAsNumber)}
          />
        </label>
        <button
          type="button"
          aria-label="后一收盘日"
          onClick={() => pick(i + 1)}
          disabled={i === bars.length - 1}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      <dl aria-label={date + ' 开高低收'} aria-live="polite">
        {(
          [
            ['开', now.open],
            ['高', now.high],
            ['低', now.low],
            ['收', now.close],
          ] as const
        ).map(([title, v]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{priceFormat.format(v)}</dd>
          </div>
        ))}
      </dl>
      <small>红涨绿跌，按当天开盘与收盘比较。复权口径未列。</small>
    </section>
  )
}

function Receipt({ row, result }: { row: DirectoryHit; result: AShareResult }) {
  const quote = { ...quoteFor({ ...row.item, quote: result.quote }), worldQuote: true as const }
  return (
    <article className="outside-receipt" data-testid="extra-receipt">
      <div className="outside-amount">
        <strong>{priceFormat.format(quote.price)}</strong>
        <span>{row.item.currency}</span>
        <span>参考价</span>
      </div>
      <div className="outside-day">
        <time>{result.day}</time> <span>{quote.source}</span>
      </div>
      <Trend points={result.history.points} quote={quote} />
      <SessionStrip result={result} unit={row.item.currency} />
      <p>按代码查询，请留意更名与代码复用。只供查阅，不计入持仓或行情覆盖率。</p>
    </article>
  )
}

export default function DirectorySheet({
  market,
  initial,
  close,
}: {
  market: DirectoryMarket
  initial: string
  close: () => void
}) {
  const meta = sources[market]
  const [view, setView] = useState<DirectoryView>()
  const [query, search] = useState(initial.slice(0, 80))
  const [page, jump] = useState(0)
  const [pending, setPending] = useState<'directory' | 'quote'>()
  const [error, report] = useState('')
  const [active, select] = useState<DirectoryHit>()
  const [result, show] = useState<DirectoryReceipt>()
  const [expired, stale] = useState(false)
  const holder = useRef<HTMLDivElement>(null)
  const answer = useRef<HTMLDivElement>(null)
  const lastButton = useRef<HTMLButtonElement | null>(null)
  const task = useRef<AbortController | undefined>(undefined)
  const rows = useMemo(() => (view ? directoryPage(view, query) : []), [view, query])
  const pages = Math.ceil(rows.length / size)
  const group = rows.slice(page * size, page * size + size)
  const cancel = useCallback(() => {
    task.current?.abort()
    task.current = undefined
    setPending(undefined)
  }, [])
  useEffect(() => () => task.current?.abort(), [])
  useEffect(() => {
    if (!view) return
    const check = () => {
      const now = Date.now(),
        staleDirectory = now < view.at || now - view.at >= 900000
      stale(staleDirectory)
      if (result && (staleDirectory || !receiptValid(market, result, now))) {
        show(undefined)
        report('这次查询已过期，价格已收起。')
      }
    }
    check()
    const timer = window.setInterval(check, result ? 1000 : 5000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [view, result, market])
  useLayoutEffect(() => {
    if (active) answer.current?.focus({ preventScroll: true })
    else if (lastButton.current) {
      lastButton.current.focus({ preventScroll: true })
      lastButton.current = null
    }
  }, [active])
  useLayoutEffect(() => {
    if (holder.current) holder.current.scrollTop = 0
  }, [page, query, view])
  function goBack() {
    cancel()
    select(undefined)
    show(undefined)
    report('')
  }
  async function run(hit?: DirectoryHit) {
    if (task.current || (hit && !view)) return
    const controller = new AbortController()
    task.current = controller
    const { signal } = controller
    report('')
    show(undefined)
    select(hit)
    setPending(hit ? 'quote' : 'directory')
    try {
      if (hit && view) {
        const packet = await phoneCounter(view, hit.item.id, signal)
        if (!signal.aborted) show(packet)
      } else {
        const next = await phoneDirectory(market, signal)
        if (!signal.aborted) {
          setView(next)
          jump(0)
          stale(false)
        }
      }
    } catch (e) {
      if (!signal.aborted) report(reason(e, !hit))
    } finally {
      if (task.current === controller) {
        task.current = undefined
        setPending(undefined)
      }
    }
  }
  const headline = meta.name + '扩展搜索'
  const stopOrLoad =
    pending === 'directory' ? (
      <button className="outside-stop" type="button" onClick={cancel}>
        取消读取
      </button>
    ) : (
      <button className="outside-load" type="button" onClick={() => void run()}>
        读取{meta.name}目录 <ArrowRight size={16} />
      </button>
    )
  return (
    <Modal title={headline} className="outside-sheet" close={close}>
      <div className="outside-body">
        {!view ? (
          <section className="outside-intro">
            <p className="outside-source">{meta.source}</p>
            <h3>查找精选以外的股票</h3>
            <p>{meta.hint} 仅保存本次会话中的目录。首次读取可能需要一两分钟。</p>
            <ul>
              <li>
                <Search size={16} />
                代码和名称在手机上匹配。
              </li>
              <li>
                <Check size={16} />
                点「查日线」才向 AShareAPI 发送所选代码。
              </li>
              <li>
                <Clock3 size={16} />
                按交易日期显示参考价，不代表实时成交。
              </li>
            </ul>
            <div role="status">{error || (pending ? '正在读取' + meta.name + '目录…' : '')}</div>
            {stopOrLoad}
          </section>
        ) : (
          <>
            <section hidden={!!active} className="outside-list" aria-label="公开股票目录">
              <label className="outside-field">
                <Search size={16} />
                <input
                  type="search"
                  maxLength={80}
                  autoComplete="off"
                  spellCheck={false}
                  value={query}
                  placeholder="输入代码或公司名称"
                  aria-label="搜索扩展目录"
                  onChange={(e) => {
                    search(e.target.value)
                    jump(0)
                  }}
                />
              </label>
              <div className="outside-source">
                <span>{meta.source}</span>
                <span>{localTime(view.at)} 读入</span>
              </div>
              {expired ? (
                <div className="outside-alert" role="status">
                  {error || '目录已过期，请重新读取。'}
                  {stopOrLoad}
                </div>
              ) : (
                <>
                  <div className="outside-count">
                    <span role="status">
                      {query.trim()
                        ? '找到 ' + rows.length + ' 只'
                        : '另有 ' + view.rows.length + ' 只'}
                    </span>
                    <span>日线参考 · 只读</span>
                  </div>
                  <div ref={holder} className="outside-scroll" data-testid="extra-rows">
                    {group.map((hit) => (
                      <div className="outside-row" key={hit.item.id}>
                        <div>
                          <strong>{hit.item.symbol}</strong>
                          <small>{hit.item.exchange}</small>
                          <span>{hit.item.name}</span>
                        </div>
                        <button
                          aria-label={'查日线 ' + hit.item.symbol}
                          onClick={(e) => {
                            lastButton.current = e.currentTarget
                            void run(hit)
                          }}
                        >
                          查日线 <ArrowUpRight size={13} />
                        </button>
                      </div>
                    ))}
                    {!rows.length && (
                      <div className="outside-no">
                        没有找到匹配项。请用代码重试，或返回精选目录查找。目录可能滞后，缺项不代表退市。
                        <button
                          onClick={() => {
                            search('')
                            jump(0)
                          }}
                        >
                          清除搜索
                        </button>
                      </div>
                    )}
                  </div>
                  {pages > 1 && (
                    <div className="outside-pages">
                      <button disabled={!page} onClick={() => jump(page - 1)}>
                        上一页
                      </button>
                      <span>
                        {page + 1} / {pages}
                      </span>
                      <button disabled={page + 1 >= pages} onClick={() => jump(page + 1)}>
                        下一页
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
            {active && (
              <div ref={answer} tabIndex={-1} className="outside-answer">
                <button className="outside-return" onClick={goBack}>
                  <ArrowLeft size={15} />
                  {pending ? '取消并返回' : '返回查询结果'}
                </button>
                <h3>
                  {active.item.symbol} <span>{active.item.exchange}</span>
                </h3>
                <p>{active.item.name}</p>
                <div role="status">{pending ? '正在核对日线…' : error}</div>
                {!pending && !error && result && <Receipt row={active} result={result.result} />}
                {!pending &&
                  (expired ? (
                    <p>目录已过期，请返回后重新读取。</p>
                  ) : (
                    !result && (
                      <button className="outside-stop" onClick={() => void run(active)}>
                        重新查日线
                      </button>
                    )
                  ))}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
