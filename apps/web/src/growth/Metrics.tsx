import { InsightCard } from '../insights/Panel'
import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, Info, Layers3 } from 'lucide-react'
import { capDimensions, positive, tiers } from '@marketverse/city-engine'
import { activityView } from '@marketverse/market-engine'
import type { ActivityInfo, Quote } from '@marketverse/shared'
import { compact, pct, sign, money, unit } from '../state'
import { Modal } from '../Controls'
import type { GrowthView, ChangeAnchor } from './store'
import './growth.css'

export const sessions = {
  Open: '交易中',
  Auction: '集合竞价',
  Break: '午间休市',
  Closed: '已休市',
  Halted: '已停牌',
  Unknown: '状态未知',
}
export const links = { Connected: '已连接', Reconnecting: '重连中', Offline: '已断线' }
export const fields = { Fresh: '有效', Stale: '已过期', Invalid: '无效', Missing: '缺失' }
export const modes = { Demo: '模拟', Live: '实时', Delayed: '延迟' }
export const time = (iso?: string) => (iso ? iso.slice(0, 10) + ' ' + iso.slice(11, 19) : '—')
const ratioText = (n: number) => (n > 0 && n < 0.005 ? n.toPrecision(3) : n.toFixed(2))
export const rvol = (n?: number) => (n === undefined ? '数据不足' : ratioText(n) + '×')
const amount = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 8 })
function volume(value?: number) {
  if (value === undefined || !Number.isFinite(value)) return '—'
  return value > 0 && value < 1e-8 ? value.toPrecision(4) : amount.format(value)
}

export function ActivityReadout({ info }: { info?: ActivityInfo }) {
  const view = activityView(info)
  const samples = info?.samples ?? 0
  const minute = time(info?.volumeTime).slice(0, 16) + ' UTC'
  let title = '中性背景'
  let detail = info ? sessions[info.marketStatus] + ' · 同分钟样本 ' + samples + ' 个' : ''
  let note = info?.reason ?? '暂无可靠成交数据，街景仅作背景。'
  if (view.kind === 'relative') {
    title = '分钟相对量 ' + ratioText(view.rvol) + ' 倍 · ' + samples + ' 个样本'
    detail = '分钟 RVOL · ' + minute
    note =
      '完整分钟 ' +
      volume(info?.volume) +
      ' ' +
      info?.unit +
      '，同分钟历史均量 ' +
      volume(info?.mean) +
      ' ' +
      info?.unit +
      '。'
  } else if (view.kind === 'minute') {
    title = '当前分钟成交量 ' + volume(info?.volume) + ' ' + info?.unit
    detail = '完整分钟 · ' + minute
    note =
      '同分钟样本 ' +
      samples +
      ' 个，' +
      (samples < 5 ? '至少需要 5 个' : '历史均量为零') +
      '。尚不能与历史比较，街景只反映本分钟数量。'
  } else if (view.kind === 'daily') {
    const { measure, value, unit, period } = view.daily
    title = (measure === 'volume' ? '日成交量 ' : '日成交额 ') + volume(value) + ' ' + unit
    detail = '日频 · ' + period
    note = '没有完整分钟量，无法比较同分钟历史。街景保持中性。'
  }
  return (
    <section
      className="activity-readout"
      data-testid="activity-view"
      data-kind={view.kind}
      aria-label="成交活动"
    >
      <div className="activity-head">
        {info && <span>{modes[info.mode]}</span>}
        <strong>{title}</strong>
      </div>
      {detail && <div>{detail}</div>}
      {view.busy !== undefined && (
        <div className="activity-track" aria-hidden="true">
          <div style={{ width: view.busy * 100 + '%' }} />
        </div>
      )}
      <div>{note}</div>
    </section>
  )
}
export function Quality({ info: v }: { info: ActivityInfo }) {
  return (
    <div className="growth-readout" data-testid="quality">
      <div className="growth-tags">
        <strong>{modes[v.mode]}</strong>
        <span>{sessions[v.marketStatus]}</span>
        <span>{links[v.connection]}</span>
      </div>
      <div>
        {v.provider} · {v.coverage}
      </div>
      <div>
        价格 · {fields[v.priceQuality]} {time(v.priceTime)} UTC
      </div>
      <div>
        分钟量 · {fields[v.volumeQuality]} {time(v.volumeTime)} UTC
      </div>
      <div>
        上个完整分钟 {volume(v.volume)} {v.unit} 均量 {volume(v.mean)}
      </div>
      <div>
        同一分钟 · {v.samples} / 20 个可比交易日
        {v.rvol !== undefined && ' RVOL ' + rvol(v.rvol)}
      </div>
      {v.reason && <div className="growth-notice">{v.reason}</div>}
    </div>
  )
}
export function MarketStats({
  q,
  v,
  send,
  cap,
  outline,
  onOutline,
}: {
  q: Quote
  v: GrowthView
  send: ChangeAnchor
  cap: boolean
  outline: boolean
  onOutline: () => void
}) {
  const [open, show] = useState(false)
  const [ratio, setRatio] = useState('')
  const a = v.anchor
  const draw = v.hasTrustedAnchor && v.layers.drawdown
  const Arrow = (v.direction ?? 0) > 0 ? ArrowUp : ArrowDown
  const locked = !!v.frozen || !!v.error
  const dimensions = cap && positive(q.marketCap) ? capDimensions(q.market, q.marketCap) : undefined
  const details = cap ? '市值体量与行情状态' : '成长基准与行情状态'
  return (
    <>
      <div className="market-growth">
        <button className="growth-button" data-testid="growth-details" onClick={() => show(true)}>
          <span>
            <Layers3 size={14} />
            {cap
              ? '市值体量 · ' + (dimensions ? tiers[dimensions.grade] : '市值缺失')
              : v.longTerm
                ? '长期成长'
                : '价格成长 · ' + a.gain + ' 倍增益'}
            {!cap && v.hasTrustedAnchor && v.bound ? ' · ' + v.bound : ''}
          </span>
          <ChevronRight size={15} />
        </button>
        {cap ? (
          dimensions ? (
            <div className="growth-facts">
              <span>
                楼高 <b>{dimensions.height.toFixed(2)}</b>
              </span>
              <span>
                楼宽 <b>{dimensions.width.toFixed(2)}</b>
              </span>
              <span>
                装饰{' '}
                <b>
                  {dimensions.grade + 1} / {tiers.length} 档
                </b>
              </span>
            </div>
          ) : (
            <div className="growth-notice">暂无有效市值，仅保留低层占位。</div>
          )
        ) : v.hasTrustedAnchor ? (
          <div className="growth-facts">
            <span>
              相对基准{' '}
              <b data-testid="growth-return" className={sign(v.growthReturn)}>
                {pct(100 * v.growthReturn)}
              </b>
            </span>
            <span>
              {tiers[v.grade]}
              {v.next !== undefined ? ' · 观察中' : ''}
            </span>
            <span>
              {v.direction !== undefined && <Arrow size={12} />}
              {a.last.time.slice(0, 10)} · {sessions[v.info.marketStatus]}
            </span>
          </div>
        ) : (
          <div className="growth-notice">等待首笔可信报价建立基准</div>
        )}
        <ActivityReadout info={v.info} />
        {!cap && (v.error || v.frozen || v.point.cap === null) && (
          <div className="growth-notice">
            {v.error ?? v.frozen ?? '基准市值缺失 · 使用统一起始高度'}
          </div>
        )}
        <button className="growth-more" onClick={() => show(true)}>
          {details}
        </button>
        {open && (
          <Modal title={q.symbol + ' · ' + details} close={() => show(false)}>
            {cap && (
              <>
                {dimensions ? (
                  <div className="growth-summary">
                    <div>
                      市值{' '}
                      <strong>
                        {unit(q)}
                        {compact(q.marketCap)}
                      </strong>
                    </div>
                    <div>
                      外观 <strong>{tiers[dimensions.grade]}</strong>
                    </div>
                    <div>
                      楼高 <strong>{dimensions.height.toFixed(2)}</strong>
                    </div>
                    <div>
                      楼宽 <strong>{dimensions.width.toFixed(2)}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="growth-notice">市值缺失，仅显示低层占位，不评定装饰等级。</p>
                )}
                <p>
                  楼高按本市场的原币市值计算，最高 16.65。市值越大，楼体越高，楼宽和装饰分五档提升。
                  筛选行业或翻页不会改变同一市值的楼高。切回价格模式后，原有成长基准继续生效。
                </p>
              </>
            )}
            {!cap && v.hasTrustedAnchor && (
              <>
                <div className="growth-summary">
                  <div>
                    相对基准{' '}
                    <strong className={sign(v.growthReturn)}>{pct(v.growthReturn * 100)}</strong>
                  </div>
                  <div>
                    {q.kind === 'crypto' ? '24 小时' : '当日'}涨跌{' '}
                    <strong className={sign(q.change)}>{pct(q.change)}</strong>
                  </div>
                  <div>
                    起始楼高 <strong>{v.point.baseHeight.toFixed(2)}</strong>
                  </div>
                  <div>
                    成长目标{' '}
                    <strong>
                      {v.height.toFixed(2)} {v.bound}
                    </strong>
                  </div>
                </div>
                <p>
                  基准 {time(v.point.time)} UTC · {unit(q)}
                  {money(v.point.price)}。
                  {v.point.cap === null
                    ? '缺少同期市值，统一从 6.50 起步。'
                    : '同期市值 ' + unit(q) + money(v.point.cap) + '。'}
                  当前可比价格为 {unit(q)}
                  {money(a.last.price * a.last.factor)}，基准可比价格为 {unit(q)}
                  {money(v.point.price * v.point.factor)}。
                </p>
                <p>
                  {a.basis === 'spot'
                    ? '单一交易所现货口径。'
                    : a.basis === 'simulation'
                      ? '模拟目录按固定股本合成前一交易日收盘价和市值。'
                      : a.basis === 'split'
                        ? '原始价乘已确认累计拆股倍数。'
                        : '原始报价，跨交易日需核对拆股。'}{' '}
                  {v.longTerm
                    ? '长期按可比价格比平滑缩放，楼高逐渐接近起点的 60% 或 180%。价格翻倍时楼高约为起点的 127%。'
                    : '楼高按可比价格比的 ' +
                      a.gain +
                      ' 次方变化，最低为起始高度的 60%，最高 180%。'}
                </p>
                <p>
                  装饰度 {Math.round(v.luxury * 100)}% · {tiers[v.grade]}
                  。装饰只表达相对价格表现，不评价企业质量或未来回报。
                </p>
              </>
            )}
            {!cap && v.frozen && (
              <p className="growth-notice">
                {v.frozen}，
                {v.hasTrustedAnchor ? '保留最后可信的金融体量。' : '等待首笔可信报价建立基准。'}
              </p>
            )}
            {!cap && v.needsReview && (
              <form
                className="growth-confirm"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (Number(ratio) > 0) send({ id: q.id, action: { ratio: Number(ratio) } })
                }}
              >
                <p>
                  请核实自 {time(a.last.time)} UTC 起的拆股。未拆股填 1，一拆二填
                  2。只调整本项市场口径，个人持仓请在账本中单独核对。
                </p>
                <input
                  type="number"
                  aria-label="每旧股对应新股数"
                  placeholder="每旧股对应新股数"
                  min=".000001"
                  max="1000"
                  step="any"
                  required
                  value={ratio}
                  onChange={(e) => setRatio(e.target.value)}
                />
                <button className="outline-btn" disabled={!!v.error}>
                  确认已核对
                </button>
              </form>
            )}
            {!cap && v.hasTrustedAnchor && (
              <div className="growth-choices">
                {!v.longTerm && (
                  <button
                    className="outline-btn"
                    data-testid="gain"
                    disabled={locked}
                    onClick={() => send({ id: q.id, action: 'gain' })}
                  >
                    视觉增益 {a.gain}× 切至 {3 - a.gain}×
                  </button>
                )}
                <button
                  className="outline-btn"
                  disabled={locked || (!a.alternate && v.point.time === q.timestamp)}
                  data-testid="anchor"
                  onClick={() =>
                    send({
                      id: q.id,
                      action: !a.alternate
                        ? 'observe'
                        : a.active === 'start'
                          ? 'alternate'
                          : 'start',
                    })
                  }
                >
                  {!a.alternate
                    ? '另存当前基准 ' + q.timestamp.slice(0, 10)
                    : '换至 ' + (a.active === 'start' ? a.alternate : a.start).time.slice(0, 10)}
                </button>
              </div>
            )}
            {draw && !cap && (
              <label className="growth-toggle">
                <input type="checkbox" checked={outline} onChange={onOutline} />
                本机观测高点轮廓 · 回撤 {pct(draw.fromPeak * 100)}
              </label>
            )}
            {draw && !cap && (
              <p>
                {time(draw.from)} 至 {time(draw.to)}{' '}
                UTC，仅覆盖基准与本机实际收到的报价，离线期间不补点。
              </p>
            )}
            <Quality info={v.info} />
            <p>
              <Info size={14} style={{ display: 'inline' }} />{' '}
              分钟相对量用最近一个完整分钟的量除以同一时段的历史分钟均量，至少需要 5
              个有效样本。历史不足时按当前分钟数量单独显示，日频数据不参与。亮灯、人群和车流不表示投资者人数或资金流向。
            </p>
          </Modal>
        )}
      </div>
      <InsightCard market cap={cap} q={q} />
    </>
  )
}
