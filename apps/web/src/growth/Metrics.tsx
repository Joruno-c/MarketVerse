import { InsightCard } from '../insights/Panel'
import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, Info, Layers3 } from 'lucide-react'
import { tiers } from '@marketverse/city-engine'
import type { ActivityInfo, Quote } from '@marketverse/shared'
import { pct, sign, money, unit } from '../state'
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
export const rvol = (n?: number) => (n === undefined ? '数据不足' : n.toFixed(2) + '×')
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
        上个完整分钟 {v.volume?.toLocaleString('zh-CN') ?? '—'} {v.unit} 均量{' '}
        {v.mean?.toLocaleString('zh-CN') ?? '—'}
      </div>
      <div>
        同一分钟 · {v.samples} / 20 个可比交易日 RVOL {rvol(v.rvol)}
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
  const draw = v.layers.drawdown
  const Arrow = (v.direction ?? 0) > 0 ? ArrowUp : ArrowDown
  const locked = !!v.frozen || !!v.error
  return (
    <>
      <div className="market-growth">
        <button className="growth-button" data-testid="growth-details" onClick={() => show(true)}>
          <span>
            <Layers3 size={14} />
            {cap ? '市值体量' : '价格成长'} · {cap ? '直接映射' : a.gain + ' 倍增益'}
            {!cap && v.bound ? ' · ' + v.bound : ''}
          </span>
          <ChevronRight size={15} />
        </button>
        <div className="growth-facts">
          <span>
            相对基准{' '}
            <b data-testid="growth-return" className={sign(v.growthReturn)}>
              {pct(100 * v.growthReturn)}
            </b>
          </span>
          <span>
            分钟 RVOL <b>{rvol(v.info.rvol)}</b>
          </span>
        </div>
        <div className="growth-facts">
          <span>
            {tiers[v.grade]}
            {v.next !== undefined ? ' · 观察中' : ''}
          </span>
          <span>
            {!cap && v.direction !== undefined && <Arrow size={12} />}
            {a.last.time.slice(0, 10)} · {sessions[v.info.marketStatus]}
          </span>
        </div>
        {(v.error || v.frozen || v.point.cap === null) && (
          <div className="growth-notice">
            {v.error ?? v.frozen ?? '基准市值缺失 · 使用统一起始高度'}
          </div>
        )}
        <button className="growth-more" onClick={() => show(true)}>
          成长基准与行情状态
        </button>
        {open && (
          <Modal title={q.symbol + ' · 成长基准与行情状态'} close={() => show(false)}>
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
              {cap
                ? '当前市值模式直接映射最新市值。'
                : '楼高按可比价格比的 ' + a.gain + ' 次方变化，最低为起始高度的 60%，最高 180%。'}
            </p>
            <p>
              装饰度 {Math.round(v.luxury * 100)}% · {tiers[v.grade]}
              。装饰只表达相对价格表现，不评价企业质量或未来回报。
            </p>
            {v.frozen && <p className="growth-notice">{v.frozen}，保留最后可信的金融体量。</p>}
            {v.needsReview && (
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
            <div className="growth-choices">
              <button
                className="outline-btn"
                data-testid="gain"
                disabled={locked || cap}
                onClick={() => send({ id: q.id, action: 'gain' })}
              >
                视觉增益 {a.gain}× 切至 {3 - a.gain}×
              </button>
              <button
                className="outline-btn"
                disabled={locked || (!a.alternate && v.point.time === q.timestamp)}
                data-testid="anchor"
                onClick={() =>
                  send({
                    id: q.id,
                    action: !a.alternate ? 'observe' : a.active === 'start' ? 'alternate' : 'start',
                  })
                }
              >
                {!a.alternate
                  ? '另存当前基准 ' + q.timestamp.slice(0, 10)
                  : '换至 ' + (a.active === 'start' ? a.alternate : a.start).time.slice(0, 10)}
              </button>
            </div>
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
              最近一个完整分钟的量除以同一交易时段的历史分钟均量。至少 5
              份有效样本。亮灯、人群和车流是活跃度示意，不表示投资者人数或资金流向。
            </p>
          </Modal>
        )}
      </div>
      <InsightCard market cap={cap} q={q} />
    </>
  )
}
