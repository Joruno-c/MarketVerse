import { StockNotice, stockProblem, type StockMessage } from './StockNotice'
import { useEffect, useState } from 'react'
import { ChartNoAxesCombined, RefreshCw } from 'lucide-react'
import { expectedStockSession } from '@marketverse/market-engine/public'
import type { StockSnapshot } from '@marketverse/shared'
import { stockHistoryStatus } from '../ChartData'
import { phoneBuild } from '../phone/runtime'
import { referenceSnapshot, useAtlas } from './data'

type Result = {
  day: string
  price: number
  partial: boolean
  ignored: boolean
  note?: string
  closes: { day: string; price: number }[]
}

function checked(id: string, data: StockSnapshot): Result {
  const current = expectedStockSession('US', Date.now())
  const { quote, day, history } = data
  if (
    !current ||
    quote?.id !== id ||
    quote.mode !== 'delayed' ||
    !Number.isFinite(quote.price) ||
    quote.price <= 0 ||
    day !== new Date(current.day).toISOString().slice(0, 10) ||
    Date.parse(quote.timestamp) !== current.day ||
    quote.source !==
      (current.partial ? 'AShareAPI · 盘中日线（仅日期）' : 'AShareAPI · 交易日日线（仅日期）')
  )
    throw Error('报价、挂牌或交易日不符，已保留缺价。')
  // Only consecutive completed sessions from the daily parser. Never put
  // the provisional price at the end of a close-only line.
  const closes = (history?.priceBars ?? []).slice(-12).map((p) => ({
    day: new Date(p.time * 1000).toISOString().slice(0, 10),
    price: p.close,
  }))
  const last = closes.at(-1)
  if (
    closes.some(
      (r, i) => !Number.isFinite(r.price) || r.price <= 0 || (i && r.day <= closes[i - 1].day),
    ) ||
    (last && (current.partial ? last.day >= day : last.day !== day || last.price !== quote.price))
  )
    throw Error('日线与报价不一致。')
  return {
    price: quote.price,
    day,
    partial: current.partial,
    ignored: !!data.ignoredUnopened,
    note: stockHistoryStatus('US', quote, history.priceBars)?.note,
    closes,
  }
}

const usd = (v: number) =>
  v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 6 })
function CloseLine({ rows }: { rows: Result['closes'] }) {
  const first = rows[0],
    last = rows[rows.length - 1]
  const min = Math.min(...rows.map((r) => r.price)),
    max = Math.max(...rows.map((r) => r.price))
  return (
    <div className="lm-line">
      <svg
        viewBox="0 0 216 44"
        role="img"
        aria-label={rows.map((r) => r.day + ' 收盘 ' + usd(r.price) + ' 美元').join('，')}
      >
        <path d="M4 22H212" stroke="#43617a" strokeDasharray="3 4" />
        <polyline
          stroke="#78d5f9"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="none"
          points={rows
            .map((r, i) =>
              [
                4 + (208 * i) / (rows.length - 1),
                max > min ? 40 - (36 * (r.price - min)) / (max - min) : 22,
              ].join(','),
            )
            .join(' ')}
        />
      </svg>
      <span>
        {first.day.slice(5)} · {usd(first.price)}
      </span>
      <span>
        {last.day.slice(5)} · {usd(last.price)}
      </span>
      <small>最近 {rows.length} 个已收盘交易日 · 美元</small>
    </div>
  )
}

// This view is keyed by exact listing ID. Navigation cancels the pending read
// without writing its result to the market, portfolio or architecture.
export function ReferenceQuote({ id, symbol }: { id: string; symbol: string }) {
  const [reading, setReading] = useState(false)
  const [result, setResult] = useState<Result>()
  const [problem, setProblem] = useState<StockMessage>('')
  const { lookup, status, error } = useAtlas('US', 'public', 0, reading && !phoneBuild)
  const found = lookup.get(id)
  const exists =
    found?.kind === 'security' &&
    found.symbol === symbol &&
    found.currency === 'USD' &&
    found.exchange === 'NYSE'
  const wait = !phoneBuild && !exists && !error && (!status || status.loading)
  useEffect(() => {
    if (!reading) return
    if (wait) {
      const alarm = setTimeout(() => {
        setReading(false)
        setProblem('挂牌目录未能及时打开。请稍后重试。')
      }, 45000)
      return () => clearTimeout(alarm)
    }
    if (!phoneBuild && (error || !exists)) {
      setProblem('当前美股目录未能核对这条挂牌，已保留缺价。')
      setReading(false)
      return
    }
    const task = new AbortController()
    void referenceSnapshot(id, task.signal)
      .then((data) => checked(id, data))
      .then((value) => {
        if (!task.signal.aborted) setResult(value)
      })
      .catch((e: unknown) => {
        if (!task.signal.aborted)
          setProblem(
            e instanceof Error && /限流|秒后/.test(e.message)
              ? stockProblem(e, '公开来源限流，请稍后手动重试')
              : '未能核对挂牌和最新交易日，请稍后重试。',
          )
      })
      .finally(() => {
        if (!task.signal.aborted) setReading(false)
      })
    return () => task.abort()
  }, [reading, wait, error, exists, id])
  return (
    <div data-testid="reference-quote">
      <button
        type="button"
        className="lm-lookup"
        onClick={() => {
          setProblem('')
          setResult(undefined)
          setReading(!reading)
        }}
      >
        {result ? (
          <RefreshCw size={16} aria-hidden />
        ) : (
          <ChartNoAxesCombined size={16} aria-hidden />
        )}
        <span>{reading ? '取消查价' : result ? '重新核对' : '查挂牌参考价'}</span>
        <small>{symbol} · 美元</small>
      </button>
      <div role="status">
        {reading ? (
          <p className="lm-note">{wait ? '正在核对纽约证券交易所挂牌…' : '正在查询公开日线…'}</p>
        ) : problem ? (
          <p className="lm-note lm-ref-error">
            <StockNotice text={problem} />
          </p>
        ) : result ? (
          <div className="lm-ref-result">
            <span>
              {result.day} · {result.partial ? '盘中参考' : '日线收盘'}
            </span>
            <strong>
              {usd(result.price)} <small>美元</small>
            </strong>
            {result.closes.length >= 2 && <CloseLine rows={result.closes} />}
            {result.note && <small>{result.note}</small>}
            <small>AShareAPI · 仅含日期，可能延迟。盘中约 5 分钟更新</small>
            {result.ignored && <small>已跳过开盘前重复的日期。</small>}
            <small>仅供查阅，不计入持仓。</small>
          </div>
        ) : (
          <p className="lm-note lm-readonly">
            榜单仅供查看市值快照。点击读取同一挂牌的公开日线，不计入持仓。
          </p>
        )}
      </div>
    </div>
  )
}
