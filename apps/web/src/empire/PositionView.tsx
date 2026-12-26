import { quoteDate } from '../world/quoteDate'
import { useEffect, useMemo, useRef } from 'react'
import { Coins, GitFork } from 'lucide-react'
import type { FxRates } from '@marketverse/shared'
import {
  positionChange,
  type Portfolio,
  type Holding,
  type Summary,
  type PositionPoint,
} from '@marketverse/portfolio-engine'
import { useMarkets } from '../growth/store'
import { ActivityReadout, Quality } from '../growth/Metrics'
import { InsightCard } from '../insights/Panel'
import { matchingView } from '../insights/matching'
import type { Offer } from '../corporate/data'
import { designCity, dollars, plain } from './model'
import { sign } from '../state'

type Trace = { last: PositionPoint; change?: ReturnType<typeof positionChange>; split?: boolean }
interface Frame {
  key: string
  size: number
  traces: Map<string, Trace>
  towers: ReturnType<typeof designCity>
}

/** Only advance traces after a successful value calculation in the same
 * portfolio and feed. A stress projection must never become a comparison point. */
export function usePositionFrame(
  p: Portfolio,
  real: boolean,
  rates: FxRates,
  summary: Summary | undefined,
  byProfit: boolean,
) {
  const previous = useRef<Frame | undefined>(undefined)
  const frame = useMemo(() => {
    const key = (real ? 'market' : 'demo') + p.id
    const base = previous.current?.key === key ? previous.current : undefined
    if (!summary) return base
    const traces = new Map<string, Trace>()
    const splits = new Set(
      p.transactions
        .slice(base?.size ?? 0)
        .filter((tx) => tx.split)
        .map((tx) => tx.assetId),
    )
    for (const h of summary.holdings) {
      const q = h.quote
      const last = { quantity: h.quantity, price: q.price, fxToBase: rates[q.currency] }
      const trace = base?.traces.get(q.id)
      if (!base) traces.set(q.id, { last })
      else if (splits.has(q.id)) traces.set(q.id, { last, split: true })
      else if (
        trace &&
        trace.last.quantity === h.quantity &&
        trace.last.price === q.price &&
        trace.last.fxToBase === last.fxToBase
      )
        traces.set(q.id, trace)
      else {
        try {
          traces.set(q.id, {
            last,
            change: positionChange(trace?.last ?? { ...last, quantity: '0' }, last),
          })
        } catch {
          // A large intermediate value need not invalidate a sound end valuation.
          traces.set(q.id, { last })
        }
      }
    }
    return { key, size: p.transactions.length, traces, towers: designCity(p, summary, byProfit) }
  }, [p, real, rates, summary, byProfit])
  useEffect(() => {
    previous.current = frame
  }, [frame])
  return frame
}

export function PositionView({
  h,
  rate,
  trace,
  projected,
  onSplit,
  onCompare,
  onDividend,
  stress,
}: {
  h: Holding
  rate: number
  trace?: Trace
  projected?: Holding
  onSplit: () => void
  onCompare?: () => void
  onDividend: (notice?: Offer) => void
  stress: boolean
}) {
  const { quote: q, quantity, avgPrice, unrealized, fx } = h
  const stored = useMarkets().get(q.id)
  const view = matchingView(q, stored)
  const change = trace?.change
  return (
    <div className="held-info" data-testid={'held-' + q.symbol}>
      {q.exchange === 'COINLORE' && <div>CoinLore 编号 {q.id.split(':')[2].slice(1)}</div>}
      <div>
        {quantity} 份 · 均价 {avgPrice} {q.currency}
      </div>
      <div>
        现价 {plain(q.price)} {q.currency} · 浮动损益{' '}
        <b className={sign(unrealized + fx)}>{dollars(unrealized + fx)}</b>
      </div>
      {['stock', 'etf'].includes(q.kind) && !stress && (
        <div className="asset-actions">
          <button
            type="button"
            className="split-entry"
            data-testid={'dividend-' + q.symbol}
            onClick={() => onDividend()}
          >
            <Coins size={14} /> 记录股息
          </button>
          <button
            type="button"
            data-testid={'split-' + q.symbol}
            className="split-entry"
            onClick={onSplit}
          >
            <GitFork size={13} />
            {q.mode === 'demo' ? '模拟拆股' : '登记拆股'}
          </button>
        </div>
      )}
      <InsightCard q={q} onReceive={stress ? undefined : onDividend} />
      <div className="holding-formula">
        <b>楼高依据 · 持仓价值</b>
        <span>
          {quantity} × {plain(q.price)} × {plain(rate)} = {dollars(h.value)}
        </span>
        <small>数量 × 单价 × 兑美元汇率</small>
        {trace?.split ? (
          <div>拆股已登记，总账面成本不变。</div>
        ) : change ? (
          <div data-testid="position-causes">
            <strong>最近市值变化 {dollars(change.total)}</strong>
            {(['quantity', 'price', 'fx'] as const).map((k, i) => (
              <div className="holding-cause" key={k}>
                <span>{['持仓数量', '报价变化', '汇率变化'][i]}</span>
                <b className={sign(change[k])}>{dollars(change[k])}</b>
              </div>
            ))}
            <small>当页依次替换数量、报价、汇率，含持仓增减。</small>
          </div>
        ) : (
          <small>当页出现变化后，依次替换数量、报价、汇率。</small>
        )}
        {stress && projected && <div>压力测试楼高按 {dollars(projected.value)} 预览</div>}
      </div>
      {!stress && onCompare && (
        <button
          type="button"
          data-testid="compare-position"
          className="split-entry"
          onClick={onCompare}
        >
          对照这栋楼的两张快照
        </button>
      )}
      {view ? (
        <>
          <div>
            {view.frozen
              ? view.frozen
              : '相对成长基准 ' + (view.growthReturn * 100).toFixed(2) + '%'}{' '}
            {view.hasTrustedAnchor && '· 装饰 ' + (view.grade + 1) + ' 档'}
          </div>
          <ActivityReadout info={view.info} />
          <details className="holding-quality">
            <summary>查看行情来源与数据质量</summary>
            <Quality info={view.info} />
          </details>
        </>
      ) : q.mode === 'demo' && q.source === '本地拆股演示' ? (
        <div>本城已按模拟拆股调整单价，暂不显示原始模拟行情的指标。街景使用中性背景。</div>
      ) : stored?.quote.source === q.source ? (
        <div>当前报价与指标记录不一致，暂不显示成长、装饰与分钟相对量。街景使用中性背景。</div>
      ) : (
        <div>成长、装饰与分钟相对量 · 该来源暂不提供此指标。街景使用中性背景。</div>
      )}
      <div>
        {q.source} ·{' '}
        {quoteDate(q) ??
          new Date(q.timestamp).toLocaleString('zh-CN', { hour12: false }) + '（本地）'}
      </div>
    </div>
  )
}
