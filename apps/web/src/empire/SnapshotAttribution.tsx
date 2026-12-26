import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { paintCityPair } from '@marketverse/city-engine'
import type { Portfolio, Transaction } from '@marketverse/portfolio-engine'
import type { Destination, RecordPoint } from './annual'
import { assetLabel, designCity, dollars, names } from './model'
import { stamp } from './Timeline'
import { quoteDate } from '../world/quoteDate'
import { snapshotPair } from './snapshotPair'

type Props = {
  p: Portfolio
  first?: RecordPoint
  last: RecordPoint
  building?: string
  direct?: boolean
  latest?: () => void
  jump: (target: Destination, building?: string) => void
}
type Pair = Extract<ReturnType<typeof snapshotPair>, { ok: true }>
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' 美元'

function Overlay({
  p,
  first,
  last,
  id,
}: {
  p: Portfolio
  first: RecordPoint
  last: RecordPoint
  id: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [start, end] = useMemo(
    () =>
      [first, last].map((row) =>
        designCity(
          { ...p, thresholds: last.thresholds },
          {
            ...row.summary,
            cash: 0,
            holdings: row.summary.holdings.filter((h) => h.quote.id === id),
          },
          false,
          { [id]: { x: 0, z: 0 } },
        ),
      ),
    [p, first, last, id],
  )
  useLayoutEffect(() => {
    if (ref.current) paintCityPair(ref.current, end, start, true)
  }, [start, end])
  return (
    <figure>
      <canvas
        ref={ref}
        role="img"
        aria-label={
          '同一地块上的两次估值，起点虚线，终点实体' +
          (start[0].height === end[0].height ? '，楼高相同' : '')
        }
      />
      <figcaption>虚线为起点，实体为终点。两次都按终点门槛绘制。</figcaption>
    </figure>
  )
}

function Events({ rows, jump }: { rows: Transaction[]; jump: Props['jump'] }) {
  return rows.length ? (
    <div className="snap-evidence">
      {rows.map((t) => (
        <button type="button" key={t.id} onClick={() => jump({ mode: 'book', eventId: t.id })}>
          <span>
            {names[t.type]} {t.split ? '× ' + t.split.factor : t.quantity + ' 份'} ·{' '}
            {stamp(t.timestamp)}
          </span>
          <ArrowUpRight size={15} />
        </button>
      ))}
    </div>
  ) : (
    <p>这段时间没有该持仓的数量变动流水。</p>
  )
}

function Findings({ pair, jump }: { pair: Pair; jump: Props['jump'] }) {
  const { start, end, change, basis, events } = pair
  const points = [start, end]
  return (
    <div className="snap-findings">
      <strong role="status" data-testid="snapshot-total">
        {change.total === 0
          ? '持仓市值不变'
          : '持仓市值' +
            (change.total > 0 ? '增加' : '减少') +
            ' ' +
            Math.abs(change.total) +
            ' 美元'}
      </strong>
      <p>依次替换价格、汇率、数量。共同影响归入后换的一项。加仓也会增高楼体，请另看组合收益率。</p>
      {!!basis.applied.length && (
        <p>
          已核对 {basis.applied.length} 次拆股。按终点口径，起点为 {basis.quantity} 份 ×{' '}
          {basis.price} {start.quote.currency}。
        </p>
      )}
      {(['price', 'fx', 'quantity'] as const).map((key, i) => (
        <details key={key} data-testid={'snapshot-' + key}>
          <summary>
            <span>{['价格', '汇率', '数量'][i]}贡献</span>
            <b>{signed(change[key])}</b>
            <ChevronDown size={14} />
          </summary>
          {key === 'quantity' ? (
            <Events rows={events} jump={jump} />
          ) : (
            <div className="snap-evidence">
              {points.map(({ at, mode, quote: q, price, fxToBase, fxSource, fxDate }, j) => (
                <button type="button" key={at} onClick={() => jump({ mode, at }, q.id)}>
                  <span>
                    {j ? '终点' : '起点'} ·{' '}
                    {key === 'price'
                      ? price +
                        ' ' +
                        q.currency +
                        ' · ' +
                        q.source +
                        ' · ' +
                        (quoteDate(q) ?? stamp(q.timestamp))
                      : fxToBase +
                        ' 美元 / ' +
                        q.currency +
                        ' · ' +
                        fxSource +
                        (fxDate ? ' · ' + fxDate : '')}
                    <small>回放 {stamp(at)}</small>
                  </span>
                  <ArrowUpRight size={15} />
                </button>
              ))}
            </div>
          )}
        </details>
      ))}
    </div>
  )
}

export function SnapshotAttribution({ p, first, last, building, direct, latest, jump }: Props) {
  const [expanded, toggle] = useState(!!direct)
  const [choice, select] = useState(building === 'cash' ? '' : (building ?? ''))
  const assets = useMemo(() => {
    const all = [...last.summary.holdings, ...(first?.summary.holdings ?? [])]
    return new Map(all.map((h) => [h.quote.id, h.quote]))
  }, [first, last])
  const id = choice || assets.keys().next().value || ''
  const pair = useMemo(
    () => (expanded ? snapshotPair(p, first, last, id) : undefined),
    [expanded, p, first, last, id],
  )
  return (
    <section className="snap-card" data-testid="snapshot-attribution">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => toggle(!expanded)}
        className="snap-toggle"
      >
        这栋楼的市值为什么变了
        <ChevronDown size={16} />
      </button>
      {expanded && pair && (
        <>
          <div className="snap-tools">
            <select
              aria-label="对照建筑"
              value={id}
              onChange={(e) => select(e.currentTarget.value)}
            >
              {!assets.has(id) && (
                <option value={id}>{id ? '已选资产在两端都无持仓' : '暂无持仓'}</option>
              )}
              {[...assets.values()].map((q) => (
                <option key={q.id} value={q.id}>
                  {assetLabel(q.id, q.symbol)} · {q.name} · {q.exchange}
                </option>
              ))}
            </select>
            {latest && (
              <button type="button" onClick={latest}>
                最近两张快照
              </button>
            )}
          </div>
          {pair.ok && first ? (
            <div key={id + first.at + last.at} className="snap-result">
              <Overlay p={p} first={first} last={last} id={id} />
              <Findings pair={pair} jump={jump} />
              <div className="snap-points">
                {[pair.start, pair.end].map(
                  ({ at, quantity, price, quote: q, fxToBase, value, fxSource, fxDate }, i) => (
                    <div key={at}>
                      <small>
                        {i ? '终点' : '起点'} · {stamp(at)}
                      </small>
                      <b>{dollars(value)}</b>
                      <span>
                        {quantity} 份 × {price} {q.currency} × {fxToBase} 美元 / {q.currency}
                      </span>
                      <small>
                        {q.source} · {quoteDate(q) ?? stamp(q.timestamp)}
                      </small>
                      <small>
                        {fxSource}
                        {fxDate ? ' · ' + fxDate : ''}
                      </small>
                    </div>
                  ),
                )}
              </div>
            </div>
          ) : (
            !pair.ok && (
              <>
                <p role="status" className="year-caution">
                  {pair.reason}
                </p>
                {!!pair.events.length && <Events rows={pair.events} jump={jump} />}
              </>
            )
          )}
        </>
      )}
    </section>
  )
}
