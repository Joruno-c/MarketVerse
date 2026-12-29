import { quoteDate } from '../world/quoteDate'
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Building2,
  Camera,
  ScanEye,
  History,
  Landmark,
  PanelRight,
  Play,
  Square,
  Coins,
  Trash2,
  X,
} from 'lucide-react'
import { City } from '../explore/View'
import { useStudio, immersive } from '../explore/studio'
import { type CameraAction } from '@marketverse/city-engine'
import { quotes } from '@marketverse/market-engine'
import { portfolioAssets } from '@marketverse/portfolio-engine'
import {
  buildHistory,
  positionValue,
  snapshotMetrics,
  type HistoryStep,
  type Portfolio,
} from '@marketverse/portfolio-engine'
import { makeSnapshotReader } from '@marketverse/storage'
import { BrandMark, Modal } from '../Controls'
import { usePrefs, sign } from '../state'
import { useStreet } from '../useStreet'
import { assetLabel, designCity, planCity, dollars, names, plain } from './model'
import { Timeline, localDay, stamp } from './Timeline'
import { routeAvailable, useDividend } from './dividend'
import './replay.css'

export type Track = 'book' | 'demo' | 'market'
const AnnualReview = lazy(() => import('./AnnualReview'))
type Props = {
  p: Portfolio
  initial: Track
  eventId?: string
  snapshotAt?: string
  building?: string
  full: boolean
  action?: { action: CameraAction }
  close: () => void
  save?: (next: Portfolio) => Promise<void>
}
function title(
  steps: HistoryStep[],
  index: number,
  catalog: ReadonlyMap<string, { symbol: string }>,
) {
  const { tx, count } = steps[index]
  if (!tx) return '城市起点'
  if (!tx.assetId) return names[tx.type] + ' · ' + tx.price + ' ' + tx.currency
  const delta = count - steps[index - 1].count
  const verb = delta > 0 ? '新建' : delta < 0 ? '清仓' : names[tx.type]
  return verb + ' · ' + assetLabel(tx.assetId, catalog.get(tx.assetId)?.symbol ?? tx.assetId)
}
// Older ledgers may have precise final balances but an intermediate amount
// outside the displayable range. Preserve access to the original ledger.
export class Replay extends Component<Props, { issue: string }> {
  state = { issue: '' }
  static getDerivedStateFromError(err: unknown) {
    return { issue: err instanceof Error ? err.message : '请检查城市备份。' }
  }
  render() {
    if (!this.state.issue) return <Playback {...this.props} />
    return (
      <div className="glass empty replay-empty" role="alert">
        <h2>无法回放这座城市</h2>
        <p>{this.state.issue} 原始流水保留在本机。</p>
        <button className="primary" onClick={this.props.close}>
          返回当前城市
        </button>
      </div>
    )
  }
}
function Playback({ p, initial, eventId, snapshotAt, building, full, action, save, close }: Props) {
  const catalog = useMemo(() => new Map(portfolioAssets(p, quotes).map((q) => [q.id, q])), [p])
  const { day, reverse, high, reduced, labels } = usePrefs()
  const journal = useMemo(() => buildHistory(p, quotes), [p])
  const [mode, track] = useState(initial)
  const [year, setYear] = useState(false)
  const [cursor, setCursor] = useState<number | undefined>(() => {
    if (initial !== 'book' && snapshotAt) {
      const index = p.snapshots
        ?.filter((s) => s.mode === initial)
        .findIndex((s) => s.at === snapshotAt)
      return index !== undefined && index >= 0 ? index : undefined
    }
    if (!eventId) return
    const index = journal.steps.findIndex((s) => s.tx?.id === eventId)
    return index > 0 ? index : undefined
  })
  const [playing, play] = useState(false)
  const inside = useStudio(immersive)
  useEffect(() => {
    if (inside) play(false)
  }, [inside])
  const [speed, rate] = useState(1)
  const [inspect, select] = useState(building ?? '')
  const [following, follow] = useState(false)
  const [drawer, open] = useState(false)
  const [confirm, ask] = useState(false)
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(false)
  const book = mode === 'book'
  const all = useMemo(() => p.snapshots ?? [], [p])
  const saved = useMemo(() => all.filter((s) => s.mode === mode), [all, mode])
  const frames = useMemo(
    () =>
      book ? journal.steps.map((s) => ({ at: s.tx?.timestamp ?? '', total: s.total })) : saved,
    [book, journal, saved],
  )
  const last = frames.length - 1
  const index = Math.max(0, Math.min(cursor ?? last, last))
  const shot = saved[index]
  const step = book ? journal.steps[index] : undefined
  const tx = step?.tx
  const reader = useMemo(() => makeSnapshotReader(p, quotes), [p])
  const summary = useMemo(
    () => (shot ? reader(shot) : journal.at(book ? index : 0)),
    [reader, shot, journal, book, index],
  )
  const metrics = useMemo(
    () => (shot ? snapshotMetrics(saved.slice(0, index + 1), p.transactions) : undefined),
    [shot, saved, p, index],
  )
  const plan = useMemo(() => planCity(p), [p])
  const historical = useMemo(
    () =>
      designCity(
        shot ? { ...p, thresholds: shot.thresholds } : p,
        summary,
        false,
        shot?.layout ?? plan,
      ),
    [p, summary, shot, plan],
  )
  const towers = useStreet(historical)
  const focus = inspect || (book ? (tx?.assetId ?? 'cash') : '')
  const holding = summary.holdings.find((h) => h.quote.id === focus)
  const dividend = useDividend(p.id + '/' + tx?.id, towers, book && !playing, reduced)
  const payable = routeAvailable(tx, towers)
  const construction = useMemo(() => {
    if (!book) return { sites: towers.map(({ x, z }) => ({ x, z })) }
    const sites = Object.values(plan)
    const next = journal.steps[1]?.tx
    const firstAsset = journal.steps.find((s) => s.tx?.assetId)?.tx?.assetId
    const candidate =
      tx?.assetId && tx.type !== 'sell' && tx.type !== 'split' && tx.type !== 'dividend'
        ? towers.find((t) => t.id === tx.assetId)
        : undefined
    const active =
      candidate &&
      (tx?.type === 'buy' ||
        journal.steps[index].flow > 0 ||
        journal.steps[index].count > journal.steps[index - 1].count)
        ? candidate
        : undefined
    const starting = firstAsset ? plan[firstAsset] : plan.cash
    const crane = active
      ? { x: active.x, z: active.z, height: active.height }
      : !index && next
        ? { ...starting, height: 0 }
        : undefined
    return { sites, crane }
  }, [book, journal, plan, index, tx, towers])
  const anchor = useMemo(() => {
    if (!following || !book) return
    if (!index) return construction.crane
    return towers.find((t) => t.id === focus) ?? { ...plan[focus], height: 0 }
  }, [following, book, construction, towers, plan, index, focus])
  const seek = useCallback((n?: number) => {
    play(false)
    select('')
    setCursor(n)
  }, [])
  function change(next: Track) {
    seek()
    open(false)
    track(next)
  }
  const toggle = useCallback(() => {
    if (last < 1) return
    if (!playing && index === last) setCursor(0)
    if (!playing) open(false)
    select('')
    play(!playing)
  }, [index, last, playing])
  useEffect(() => {
    if (!playing) return
    if (index >= last) {
      play(false)
      return
    }
    const id = setTimeout(() => {
      if (document.hidden || document.querySelector('dialog[open]')) play(false)
      else setCursor(index + 1)
    }, 1800 / speed)
    return () => clearTimeout(id)
  }, [playing, index, last, speed])
  useEffect(() => {
    const hide = () => {
      if (document.hidden) play(false)
    }
    const key = (e: KeyboardEvent) => {
      if (
        immersive(useStudio.getState()) ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.key === 'Escape' && !full) {
        if (drawer) open(false)
        else close()
        return
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('input,button,select,textarea,[contenteditable]')
      )
        return
      // The focused range handles its own arrow keys. Elsewhere they pan the city.
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('keydown', key)
    }
  }, [toggle, full, close, drawer])
  const pick = useCallback((id: string) => {
    select(id)
    play(false)
    if (window.innerWidth <= 800) open(true)
  }, [])
  async function remove() {
    if (!shot || !save || busy) return
    setBusy(true)
    fail('')
    try {
      await save({ ...p, snapshots: all.filter((s) => s !== shot) })
      seek(Math.max(0, index - 1))
      ask(false)
    } catch (err) {
      fail(err instanceof Error ? err.message : '删除失败。')
    } finally {
      setBusy(false)
    }
  }
  const event = book
    ? title(journal.steps, index, catalog)
    : mode === 'demo'
      ? '模拟估值'
      : shot?.marks.some((q) => q.mode === 'delayed')
        ? '行情估值 · 含延时'
        : '行情估值'
  const start = Math.max(0, Math.min(index - 3, last - 6))
  const market = all.filter((s) => s.mode === 'market').length
  const simulated = all.length - market
  const money = book ? '账面资产' : '快照市值'
  return (
    <>
      <City
        name={p.name + ' · 城市回放'}
        personal
        towers={towers}
        dividend={dividend.flight}
        day={day}
        high={high}
        reverse={reverse}
        reduced={reduced}
        labels={labels}
        construction={construction}
        follow={anchor}
        cameraAction={action}
        scene={p.id + '-history'}
        departureTrack={mode}
        panel={!full && last >= 0}
        selected={focus}
        onSelect={pick}
      />
      <div className="replay-heading">
        <div className="replay-name">
          <button
            className="icon glass"
            title={save ? '返回当前城市' : '返回全球市场'}
            data-testid="replay-close"
            onClick={close}
          >
            <ArrowLeft size={19} />
          </button>
          <h1>城市回放</h1>
          <span>{p.name}</span>
        </div>
        <div className="glass tracks" role="group" aria-label="回放类型">
          <button data-testid="track-book" aria-pressed={book} onClick={() => change('book')}>
            <History size={15} />
            建造流水
          </button>
          <button
            data-testid="track-shots"
            aria-pressed={!book}
            onClick={() => change(market ? 'market' : 'demo')}
          >
            <Camera size={15} />
            估值快照 · {all.length}
          </button>
          {book && last > 0 && (
            <button
              data-testid="follow"
              title="镜头跟随当前地块"
              aria-pressed={following}
              onClick={() => follow(!following)}
            >
              <ScanEye size={15} />
              跟随
            </button>
          )}
          {!book && !!market && !!simulated && (
            <select
              aria-label="快照来源"
              value={mode}
              onChange={(e) => change(e.target.value as Track)}
            >
              <option value="market">真实 · {market}</option>
              <option value="demo">模拟 · {simulated}</option>
            </select>
          )}
        </div>
        {tx?.type === 'dividend' && tx.assetId && payable && !playing && !inside && (
          <div className="dividend-route glass" data-testid="dividend-route">
            <Coins size={18} />
            <span>
              <b>{catalog.get(tx.assetId)?.symbol} → 现金</b>
              <small>
                {tx.price} {tx.currency} · {save ? '已入账' : '模拟入账'}
              </small>
            </span>
            {reduced || dividend.paused ? (
              <small>{reduced ? '已减少动效' : '动效已暂停'}</small>
            ) : (
              <button
                data-testid="play-dividend"
                type="button"
                onClick={() => {
                  if (dividend.flight) dividend.stop()
                  else {
                    open(false)
                    select('')
                    dividend.start(tx)
                  }
                }}
              >
                {dividend.flight ? (
                  <>
                    <Square size={13} fill="currentColor" /> 停止播放
                  </>
                ) : (
                  <>
                    <Play size={13} fill="currentColor" /> 播放分红
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
      {last >= 0 && !full && (
        <button
          className="drawer-btn glass"
          aria-expanded={drawer}
          aria-label="回放详情"
          onClick={() => {
            play(false)
            open(!drawer)
          }}
        >
          <PanelRight size={17} />
        </button>
      )}
      {last < 0 ? (
        <div className="glass empty replay-empty">
          <Camera size={26} />
          <h2>还没有{mode === 'demo' ? '模拟' : '行情'}快照</h2>
          <p>在当前城市中点击「保存快照」，留存当时的楼高、布局和估值。</p>
          {all.length > 0 ? (
            <button className="primary" onClick={() => change(market ? 'market' : 'demo')}>
              切换快照来源
            </button>
          ) : (
            <button className="primary" onClick={close}>
              返回当前城市
            </button>
          )}
        </div>
      ) : (
        <>
          {!full && (
            <aside
              className={'detail glass reel-panel' + (drawer ? ' expanded' : '')}
              aria-label="回放详情"
            >
              <div className="reel-date">
                <span>{stamp(frames[index].at)}</span>
                <button className="icon" title="收起详情" onClick={() => open(false)}>
                  <X size={16} />
                </button>
              </div>
              <div className="reel-value">
                <span>{money} · USD</span>
                <strong>{dollars(summary.total)}</strong>
              </div>
              <dl className="reel-stats">
                <div>
                  <dt>现金储备</dt>
                  <dd data-testid="replay-cash">{dollars(summary.cash)}</dd>
                </div>
                <div>
                  <dt>{book ? '账面损益' : '累计投资损益'}</dt>
                  <dd data-testid="replay-profit" className={sign(summary.profit)}>
                    {dollars(summary.profit)}
                  </dd>
                </div>
                {step && (
                  <>
                    <div>
                      <dt>本次资金流</dt>
                      <dd>{dollars(step.flow)}</dd>
                    </div>
                    <div>
                      <dt>累计净投入</dt>
                      <dd>{dollars(step.netInvested)}</dd>
                    </div>
                  </>
                )}
                {metrics && (
                  <>
                    <div>
                      <dt>区间收益率</dt>
                      <dd className={sign(metrics.returnPct)}>{metrics.returnPct.toFixed(2)}%</dd>
                    </div>
                    <div>
                      <dt>最大回撤</dt>
                      <dd>{metrics.drawdownPct.toFixed(2)}%</dd>
                    </div>
                  </>
                )}
              </dl>
              {metrics && (
                <p>
                  从 {localDay(saved[metrics.start].at)} 起的 {index - metrics.start + 1}{' '}
                  张可比快照计算，仅反映采样时点。
                </p>
              )}
              <div className="reel-card">
                <div>
                  {book ? <Building2 size={17} /> : <Camera size={17} />}
                  <b>{event}</b>
                  <span>{towers.length} 栋</span>
                </div>
                {tx?.type === 'dividend' ? (
                  <p data-testid="event-info">
                    {save ? '已入账股息' : '模拟股息'} · {tx.price} {tx.currency}
                    {tx.currency !== 'USD' && ' × ' + tx.fxRate}
                    <br />
                    现金增加 {dollars(positionValue('1', tx.price, tx.fxRate))} · 本金不变
                    <br />
                    {!tx.assetId
                      ? '未关联来源，不播放分红。'
                      : !payable
                        ? '此时缺少来源楼或现金楼，不播放分红。'
                        : '重播仅演示资金流向，不重复入账。'}
                  </p>
                ) : tx?.split ? (
                  <p data-testid="event-info">
                    {tx.split.mode === 'demo' ? '模拟拆股' : '已确认拆股'} · 1 拆 {tx.split.factor}
                    {tx.split.quantityAdjusted ? ' · 数量已调整，仅登记' : ' · 总成本和现金不变'}
                    <br />
                    编号 {tx.split.id}
                  </p>
                ) : tx ? (
                  <p data-testid="event-info">
                    {names[tx.type]} · {tx.assetId && tx.quantity + ' 份 × '}
                    {tx.price} {tx.currency}
                    {Number(tx.fee) > 0 ? ' · 费用 ' + tx.fee : ''}
                    {tx.currency !== 'USD' ? ' · 汇率 ' + tx.fxRate : ''}
                  </p>
                ) : book ? (
                  <p>
                    {last
                      ? '从第一笔记录开始，观察城市逐步建成。'
                      : '这座城市还没有流水，返回当前城市即可添加。'}
                  </p>
                ) : (
                  <p>
                    已记录 {shot.size} 笔流水 ·{' '}
                    {shot.fxDate
                      ? shot.fxSource + ' 汇率 ' + shot.fxDate
                      : mode === 'demo'
                        ? '模拟数据'
                        : '按保存时的价格估值'}
                  </p>
                )}
                {holding ? (
                  <div className="reel-holding">
                    <BrandMark q={holding.quote} />
                    <div>
                      <b>
                        {assetLabel(holding.quote.id, holding.quote.symbol)} · {holding.quantity} 份
                      </b>
                      <p>
                        {book
                          ? '持仓均价 ' + holding.avgPrice
                          : '快照价格 ' + plain(holding.quote.price)}{' '}
                        {holding.quote.currency}
                      </p>
                      {!book && (
                        <p>
                          {holding.quote.source} ·{' '}
                          {quoteDate(holding.quote) ?? stamp(holding.quote.timestamp)}
                        </p>
                      )}
                    </div>
                  </div>
                ) : inspect === 'cash' ? (
                  <div className="reel-holding">
                    <Landmark size={19} />
                    现金 {dollars(summary.cash)}
                  </div>
                ) : null}
                {shot && (
                  <select
                    aria-label="查看快照持仓"
                    value={inspect}
                    onChange={(e) => pick(e.target.value)}
                  >
                    <option value="">查看持仓明细</option>
                    {summary.holdings.map((h) => (
                      <option key={h.quote.id} value={h.quote.id}>
                        {assetLabel(h.quote.id, h.quote.symbol)} · {dollars(h.value)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <button
                type="button"
                className="outline-btn report"
                data-testid="replay-year"
                onClick={() => {
                  play(false)
                  setYear(true)
                }}
              >
                <History size={15} />
                里程碑与年度对照
              </button>
              <div className="reel-sub">
                <b>{book ? '建造记录' : '已保存的快照'}</b>
                <span>点选跳转</span>
              </div>
              <div className="reel-log">
                {frames.slice(start, start + 7).map((f, i) => {
                  const n = start + i
                  return (
                    <button
                      key={n}
                      aria-current={n === index ? 'step' : undefined}
                      onClick={() => {
                        seek(n)
                        open(false)
                      }}
                    >
                      <i />
                      <span>{localDay(f.at).slice(5) || '起点'}</span>
                      <b>{book ? title(journal.steps, n, catalog) : stamp(f.at).slice(-8)}</b>
                      {!book && <small>{dollars(f.total)}</small>}
                    </button>
                  )
                })}
              </div>
              <p>
                {book
                  ? '按流水重建，楼高取持仓成本与现金，使用当前布局和等级。未计入历史行情波动。'
                  : '仅回放本机保存的估值。有出入金、持仓调整或补录时，收益区间重新起算。'}
              </p>
              {shot && save && (
                <button
                  className="remove-shot"
                  onClick={() => {
                    play(false)
                    fail('')
                    ask(true)
                  }}
                >
                  <Trash2 size={13} />
                  删除这张快照
                </button>
              )}
            </aside>
          )}
          <Timeline
            frames={frames}
            index={index}
            seek={seek}
            book={book}
            toggle={toggle}
            playing={playing}
            speed={speed}
            rate={rate}
            caption={event}
          />
        </>
      )}
      {year && (
        <Suspense
          fallback={
            <Modal title="个人帝国年度报告" close={() => setYear(false)}>
              正在核对本机记录…
            </Modal>
          }
        >
          <AnnualReview
            p={p}
            mode={mode === 'book' ? (market ? 'market' : 'demo') : mode}
            timeline
            building={focus}
            close={() => setYear(false)}
            jump={(target, asset) => {
              const i =
                target.mode === 'book'
                  ? journal.steps.findIndex((s) => s.tx?.id === target.eventId)
                  : all.filter((s) => s.mode === target.mode).findIndex((s) => s.at === target.at)
              if (i < 0) return
              track(target.mode)
              seek(i)
              if (asset && target.mode !== 'book') select(asset)
              setYear(false)
              open(false)
            }}
          />
        </Suspense>
      )}
      {confirm && shot && (
        <Modal
          title="删除这张快照？"
          close={() => {
            if (!busy) ask(false)
          }}
        >
          <p>
            {stamp(shot.at)} · {dollars(shot.total)}。删除后无法撤销，原始交易流水会保留。
          </p>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy} onClick={remove}>
            确认删除快照
          </button>
        </Modal>
      )}
    </>
  )
}
