import { useState, type FormEvent } from 'react'
import { GitFork } from 'lucide-react'
import {
  appendSplit,
  postSplitPrice,
  applySplit,
  compareTimestamps,
  splitDay,
  type Portfolio,
  type Holding,
  type SplitRecord,
} from '@marketverse/portfolio-engine'
import { quoteDate } from '../world/quoteDate'
import { Modal } from '../Controls'
import { instant, localTime } from './Editor'
import { plain } from './model'

type Props = {
  p: Portfolio
  holding: Holding
  close: () => void
  save: (city: Portfolio) => Promise<void>
  real: boolean
  ratio?: number
  at?: string
  confirmedDay?: string
}

/** A rehearsal creates an independent local journal. Live prices are never
 * changed here. The recorded event updates the user's ledger only. */
export function SplitEditor({ p, holding, real, close, save, ratio, at, confirmedDay }: Props) {
  const q = holding.quote
  const [factor, change] = useState(ratio ? plain(ratio) : '2')
  const requiredDay = confirmedDay ?? (at ? splitDay(q.currency, at) : undefined)
  const dateLabel = real ? quoteDate(q) : undefined
  const [time, setTime] = useState(() =>
    dateLabel || (requiredDay && !at)
      ? ''
      : localTime(real ? new Date(at ?? q.timestamp) : new Date()),
  )
  const [code, identify] = useState('')
  const [adjusted, setAdjusted] = useState(false)
  const [confirm, check] = useState(false)
  const [error, fail] = useState('')
  const [saving, busy] = useState(false)
  const copy = !real && !p.transactions.some((tx) => tx.split)
  const day = Number.isFinite(Date.parse(time)) ? splitDay(q.currency, time) : undefined
  const event: SplitRecord = {
    id: code.trim() || (day ? 'split-' + day : ''),
    factor,
    mode: real ? 'market' : 'demo',
    quantityAdjusted: adjusted,
  }
  function preview() {
    try {
      return applySplit(
        { quantity: holding.quantity, price: plain(q.price), applied: [] },
        { ...event, priceAdjusted: real || adjusted },
      )
    } catch {
      return undefined
    }
  }
  const next = preview()
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving || !confirm) return
    busy(true)
    try {
      const timestamp = instant(time)
      if (Date.parse(timestamp) > Date.now()) throw new Error('不能登记未来生效的拆股。')
      if (real && !postSplitPrice(q, q.currency, timestamp))
        throw new Error(
          dateLabel
            ? '仅有日期，无法确认报价在拆股生效后。请使用生效后的带时间报价，或之后交易日的价格。'
            : '请先获取该资产生效后的报价。',
        )
      if (
        !adjusted &&
        p.transactions.some(
          // A dividend is a fixed payment and cannot alter a stock quantity.
          (tx) =>
            tx.assetId === q.id &&
            tx.type !== 'dividend' &&
            compareTimestamps(tx.timestamp, timestamp) > 0,
        )
      )
        throw new Error(
          '生效后已有该资产的持仓变动，请先核对后续记录。仅支持在最后一笔持仓变动之后调整数量。',
        )
      if (
        requiredDay &&
        (Number(factor) !== ratio || splitDay(q.currency, timestamp) !== requiredDay)
      )
        throw new Error('倍数与生效日须与已确认的市场口径一致。')
      if (!next) throw new Error('请检查编号、倍数和拆股后的数量精度。')
      const updated = appendSplit(p, q, timestamp, event)
      if (updated === p) throw new Error('该事件已生效，不会重复调整。')
      await save(
        copy
          ? {
              ...updated,
              id: crypto.randomUUID(),
              name: Array.from(p.name).slice(0, 11).join('') + ' · 拆股演示',
            }
          : updated,
      )
      close()
    } catch (err) {
      fail(err instanceof Error ? err.message : '无法登记拆股。')
      busy(false)
    }
  }
  return (
    <Modal title={q.symbol + (real ? ' · 登记拆股' : ' · 模拟拆股')} close={close}>
      <form className="editor split-editor" onSubmit={submit} onChange={() => fail('')}>
        <p>
          {real
            ? '只登记已确认的事件，当前行情应为拆股后单价。调整数量会改变本城估值，原始流水保留。'
            : copy
              ? '将新建一座独立的拆股演示城市，原城市不变。演示城市仅使用模拟报价。'
              : '仅在本演示城市中调整模拟单价与持仓。'}
        </p>
        {real && (
          <p>
            {q.source} ·{' '}
            {dateLabel ?? new Date(q.timestamp).toLocaleString('zh-CN', { hour12: false })} ·{' '}
            {plain(q.price)} {q.currency}
          </p>
        )}
        {requiredDay && <p>已确认的拆股日期为 {requiredDay}（交易所当地日期）。</p>}
        {dateLabel && <p>报价未提供时刻，请按实际凭证填写生效时间。同日参考价不能确认拆股先后。</p>}
        <label>
          生效时间（本地）
          <input
            type="datetime-local"
            data-testid="split-time"
            step="0.001"
            required
            value={time}
            onChange={(e) => {
              setTime(e.target.value)
              check(false)
            }}
          />
        </label>
        <div className="pairs">
          <label>
            每 1 份拆为
            <input
              type="number"
              step="0.000001"
              min="1.000001"
              max="1000"
              data-testid="split-factor"
              required
              value={factor}
              onChange={(e) => {
                change(e.target.value)
                check(false)
              }}
            />
          </label>
          <label>
            事件编号（选填）
            <input
              data-testid="split-code"
              maxLength={96}
              placeholder={event.id}
              value={code}
              onChange={(e) => {
                identify(e.target.value)
                check(false)
              }}
            />
          </label>
        </div>
        {day && (
          <p>
            {q.exchange} 当地日期为 {day}，同一资产当日只能登记一次。
          </p>
        )}
        <label className="split-check">
          <input
            type="checkbox"
            data-testid="already-adjusted"
            checked={adjusted}
            onChange={(e) => {
              setAdjusted(e.target.checked)
              check(false)
            }}
          />
          持仓已按拆股调整，仅登记事件
        </label>
        <div className="split-sheet" data-testid="split-preview">
          <b>
            <GitFork size={14} /> {real ? '账本调整预览' : '模拟结果预览'}
          </b>
          <div>
            持仓数量
            <span>
              {holding.quantity} → {next?.quantity ?? '—'}
            </span>
          </div>
          <div>
            {real ? '拆股后参考单价' : '模拟单价'}
            <span>
              {!real && plain(q.price) + ' → '}
              {next ? plain(Number(next.price)) : '—'} {q.currency}
            </span>
          </div>
          <div>
            总成本、现金与累计本金<span>不变</span>
          </div>
        </div>
        <label className="split-check">
          <input
            type="checkbox"
            data-testid="split-confirm"
            checked={confirm}
            onChange={(e) => check(e.target.checked)}
          />
          {real ? '已核对事件、持仓及拆股后单价，确认追加到本机账本' : '我已核对数量和模拟单价'}
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button className="outline-btn" type="button" disabled={saving} onClick={close}>
            取消
          </button>
          <button
            className="primary"
            type="submit"
            disabled={!confirm || saving}
            data-testid="split-save"
          >
            {copy ? '创建演示副本' : '确认登记'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
