import { useState } from 'react'
import { tiers } from '@marketverse/city-engine'
import { pct, sign, unit } from '../state'
import { growthDate, type ChangeAnchor, type GrowthView } from './store'
import { ObservationManager, observationPrice as price, pauseWarning } from './ObservationManager'
import './longObservation.css'

function Review({ v, send }: { v: GrowthView; send: ChangeAnchor }) {
  const [ratio, edit] = useState('')
  return (
    <form
      className="at-observation-review"
      onSubmit={(event) => {
        event.preventDefault()
        const value = Number(ratio)
        if (!v.error && Number.isFinite(value) && value > 0)
          send({ id: v.id, action: { ratio: value } })
      }}
    >
      <p className="at-note">
        待核对拆股口径，楼高停在 {growthDate(v, 'last')}。请核对从该笔报价至{' '}
        {growthDate(v, 'quote')} 的股数变化。未拆股填 1，一拆二填 2。仅调整版图，不改动持仓。
      </p>
      <label>
        每旧股对应新股数
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min="0.000001"
          max="1000"
          required
          value={ratio}
          onChange={(event) => edit(event.target.value)}
        />
      </label>
      <button disabled={!!v.error || !ratio} type="submit">
        确认已核对
      </button>
    </form>
  )
}

export function LongObservation({
  longTerm,
  setLongTerm,
  v,
  send,
}: {
  longTerm: boolean
  setLongTerm: (next: boolean) => boolean
  v?: GrowthView
  send: ChangeAnchor
}) {
  const [preferenceError, warn] = useState('')
  function choose(next: boolean) {
    const saved = setLongTerm(next)
    warn(saved ? '' : next ? '观察模式未能保存，本页仍仅使用本次会话。' : pauseWarning)
    return saved
  }
  const start = growthDate(v)
  return (
    <section className="at-observation" aria-label="版图楼高" data-testid="atlas-growth">
      <div className="at-observation-title">
        <strong>
          {longTerm
            ? start
              ? '长期观察 · 自 ' + start + ' 起'
              : '长期观察 · 等待可信报价'
            : '本次会话的价格成长'}
        </strong>
        <button
          type="button"
          data-testid="atlas-growth-toggle"
          aria-pressed={longTerm}
          onClick={() => choose(!longTerm)}
        >
          {longTerm ? '切回本次会话' : '开启长期观察'}
        </button>
      </div>
      {v?.hasTrustedAnchor ? (
        <>
          <p>
            {v.frozen ? '上次可信变化' : '相对基准'}{' '}
            <b className={sign(v.growthReturn)}>{pct(v.growthReturn * 100)}</b> · 楼高{' '}
            {((v.height / v.point.baseHeight) * 100).toFixed(1)}% {v.bound} · {tiers[v.grade]}
          </p>
          <details>
            <summary>
              基准 {start} · {unit(v.quote)}
              {price(v.point.price)}
            </summary>
            <p>
              {v.quote.source} · 起始高度按{v.point.cap === null ? '原币价格' : '同期市值'}计算。
              {longTerm
                ? '长期平滑缩放，可比价格翻倍时楼高约为起点的 127%。'
                : '短期按可比价格比的平方调整。刷新后重新起算，缺少拆股口径时跨日重建。'}
              楼高为起点的 60% 至 180%。
            </p>
            <p>
              基准可比价 {unit(v.quote)}
              {price(v.point.price * v.point.factor)}，最近可信可比价 {unit(v.quote)}
              {price(v.anchor.last.price * v.anchor.last.factor)}（{growthDate(v, 'last')}）。
              {v.anchor.basis === 'reviewed' && longTerm && '原始价跨日需核对拆股。'}
            </p>
          </details>
        </>
      ) : (
        <p>{v ? '尚未建立可信基准。' : '只读证券和缺少有效报价的地块不参与价格成长。'}</p>
      )}
      {v?.needsReview ? (
        <Review
          key={JSON.stringify([v.id, v.quote.source, v.anchor.last.time, growthDate(v, 'quote')])}
          v={v}
          send={send}
        />
      ) : v?.frozen ? (
        <p className="at-note">
          {v.frozen}，{v.hasTrustedAnchor ? '保留上次可信楼高。' : '等待有效报价。'}
        </p>
      ) : null}
      {v?.error && (
        <p role="status" className="at-note">
          {v.error} 当前结果仅供本页查看。
        </p>
      )}
      {preferenceError && (
        <p role="status" className="at-note">
          {preferenceError}
        </p>
      )}
      <p>
        {longTerm
          ? '切回会话会暂停此浏览器内各版图页面的长期记录，保留原基准。'
          : '开启后，本机会保存所浏览街区内可估值资产的可信基准，刷新后继续观察。'}
      </p>
      <ObservationManager setLongTerm={choose} />
    </section>
  )
}
