import { useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  CircleDashed,
  Coins,
  Layers,
  Scale,
  Orbit,
  ScanSearch,
} from 'lucide-react'
import type { IndicatorInfo, TurnoverSource as Source } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import { Modal } from '../Controls'
import { CorporateCard } from '../corporate/Card'
import { isFileQuote, type Offer } from '../corporate/data'
import { useMarkets } from '../growth/store'
import { matchingView } from './matching'
import { pct, unit } from '../state'
import {
  useLayers,
  useReading,
  amplitudeCap,
  referenceHeight,
  priceBasis,
  type PriceBasis,
  type Layer,
} from './derive'
import './insights.css'

const items = [
  { key: 'volatility', name: '波动率', title: '波动率光环', icon: Activity },
  { key: 'vwap', name: 'VWAP', title: 'VWAP 参考线', icon: Scale },
  { key: 'turnover', name: '换手率', title: '换手率刻度', icon: CircleDashed },
] as const
function when(iso: string) {
  return iso.replace('T', ' ').replace(/:\d\d\.\d{3}Z$/, '')
}
function span(a: string, b: string) {
  return (
    when(a) +
    ' 至 ' +
    (a.slice(0, 10) === b.slice(0, 10) ? when(b).slice(11) : when(b)) +
    (a.length > 10 ? ' UTC' : '')
  )
}
function percent(n: number) {
  return n > 0 && n < 0.00005 ? '<0.005%' : (n * 100).toFixed(2) + '%'
}
function price(n: number) {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: n >= 1 ? 2 : Math.max(4, 3 - Math.floor(Math.log10(n))),
  })
}
type FieldProps = { q: Quote; info: IndicatorInfo; basis?: PriceBasis; source?: Source }
function ShareCount({ q, source }: { q: Quote; source: Source }) {
  const { key, date, unit, unitConfirmed, volume } = source
  const entry = useLayers((s) => s.entries[q.id])
  const save = useLayers((s) => s.setEntry)
  const current = entry?.key === key ? entry : undefined
  const [count, setCount] = useState('')
  const [basis, choose] = useState<'total' | 'float'>('total')
  const [confirmed, confirm] = useState(false)
  const valid = /^[1-9][0-9]{0,15}$/.test(count) && Number.isSafeInteger(Number(count))
  const etf = q.kind === 'etf'
  if (current)
    return (
      <div className="ins-shares">
        <span>
          已用本页录入的{etf ? '总份额' : current.basis === 'total' ? '总股本' : '流通股本'}
        </span>
        <button
          type="button"
          className="outline-btn"
          onClick={() => {
            save(q.id)
            confirm(false)
            setCount('')
          }}
        >
          清除
        </button>
      </div>
    )
  return (
    <details className="ins-shares">
      <summary>补充同期{etf ? '总份额' : '股本'}计算换手率</summary>
      <p>
        {q.symbol} · {date} · 累计量 {volume.toLocaleString('zh-CN')}
        {unitConfirmed ? ' ' + unit : '（待确认单位）'}。仅适用于当前来源和交易日，刷新页面后清除。
      </p>
      <div>
        {!etf && (
          <select
            aria-label="股本口径"
            value={basis}
            onChange={(e) => {
              choose(e.target.value === 'float' ? 'float' : 'total')
              confirm(false)
            }}
          >
            <option value="total">总股本</option>
            <option value="float">流通股本</option>
          </select>
        )}
        <input
          aria-label="同期股数或份额"
          inputMode="numeric"
          maxLength={16}
          value={count}
          placeholder={etf ? '总份额' : '股数'}
          onChange={(e) => {
            setCount(e.target.value)
            confirm(false)
          }}
        />
        {unit}
      </div>
      {count && !valid && <p role="alert">请输入安全范围内的正整数。</p>}
      <label>
        <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
        已核对当日{etf ? '份额' : '股本'}和拆股口径
        {unitConfirmed ? '' : '，确认成交量按「' + unit + '」计，未使用手数'}
      </label>
      <button
        type="button"
        className="outline-btn"
        disabled={!valid || !confirmed}
        onClick={() => save(q.id, { key, date, unit, basis, shares: Number(count), confirmed })}
      >
        计算换手率
      </button>
    </details>
  )
}
function texts({ q, info }: FieldProps) {
  const { volatility: v, vwap: w, turnover: t } = info
  return {
    volatility: v ? percent(v.value) : '—',
    vwap: w ? (w.approximate ? '≈ ' : '') + unit(q) + price(w.price) : '—',
    turnover: t ? percent(t.rate) : '—',
  }
}

export function LayerSwitch({ kind, disabled = false }: { kind: Layer; disabled?: boolean }) {
  const { visible, flip } = useLayers()
  const item = items.find((it) => it.key === kind)!
  return (
    <button
      type="button"
      data-testid={'layer-' + kind}
      className={'ins-toggle ink-' + kind}
      role="switch"
      aria-label={item.title}
      aria-checked={visible[kind] && !disabled}
      disabled={disabled}
      onClick={() => flip(kind)}
    >
      <i />
    </button>
  )
}

function Details({ q, info, basis, source }: FieldProps) {
  const { volatility: v, vwap: w, turnover: t } = info
  const line = referenceHeight(info, basis)
  const values = texts({ q, info })
  return (
    <div className="ins-detail" data-testid="indicator-details">
      <div className="ins-headline">
        <span>
          {q.exchange} · {info.source}
        </span>
        <strong>
          {q.mode === 'demo' ? '模拟行情' : q.mode === 'delayed' ? '延迟行情' : '真实行情'}
        </strong>
      </div>
      {items.map(({ key, icon: Icon, title }) => (
        <section key={key} className={'ink-' + key}>
          <div className="ins-key">
            <Icon size={16} />
            <b>{title}</b>
            <strong>{values[key]}</strong>
            <LayerSwitch kind={key} disabled={!info[key] || (key === 'vwap' && !line)} />
          </div>
          {key === 'volatility' &&
            (v ? (
              <>
                <p>
                  {v.frequency} · {v.window} · {v.samples} 个对数收益率样本
                  <br />
                  {span(v.from, v.to)}
                </p>
                <p>
                  用样本标准差衡量价格波动，不年化。紫色光环越宽，波动幅度越大。光环在{' '}
                  {percent(amplitudeCap(v.frequency))}{' '}
                  达到最宽，数值仍按实显示。波动率不表示涨跌方向。
                </p>
              </>
            ) : (
              <p>{info.volatilityReason}</p>
            ))}
          {key === 'vwap' &&
            (w ? (
              <>
                <p>
                  {w.method}
                  <br />
                  {span(w.from, w.to)}
                </p>
                <p>
                  成交量加权均价 · 现价相对均价偏离 {pct(100 * w.deviation)}。
                  {line
                    ? '金线按当前成长基准和视觉增益映射，参考高度 ' +
                      line.height.toFixed(2) +
                      (line.bound ? '（' + line.bound + '）' : '') +
                      '。'
                    : '仅在价格成长模式且价格可用时显示楼体参考线。'}
                </p>
              </>
            ) : (
              <p>{info.vwapReason}</p>
            ))}
          {key === 'turnover' &&
            (t ? (
              <>
                <p>
                  {t.period} ·{' '}
                  {q.kind === 'etf' ? '总份额' : t.basis === 'float' ? '流通股本' : '总股本'}口径
                </p>
                <p>
                  {t.volume.toLocaleString('zh-CN')} {info.unit} 成交量 ÷{' '}
                  {t.shares.toLocaleString('zh-CN')} {info.unit}。楼底青色刻度每格 0.1 个百分点，5%
                  时满格。它和同分钟相对成交量使用不同的分母。
                </p>
              </>
            ) : (
              <p>{info.turnoverReason}</p>
            ))}
          {key === 'turnover' && source && <ShareCount key={source.key} q={q} source={source} />}
        </section>
      ))}
      <p>开关只影响当前页面的选中楼。摄影时隐藏金融图层，账本和楼高不受开关影响。</p>
    </div>
  )
}

export function IndicatorDialog({ close, ...fields }: FieldProps & { close: () => void }) {
  return (
    <Modal title={fields.q.symbol + ' · 金融图层'} close={close}>
      <Details {...fields} />
    </Modal>
  )
}

export function InsightCard({
  q,
  market = false,
  cap = false,
  east,
  local = false,
  onReceive,
}: {
  q: Quote
  market?: boolean
  cap?: boolean
  east?: boolean
  local?: boolean
  onReceive?: (notice: Offer) => void
}) {
  const [open, show] = useState(false)
  const stored = useMarkets().get(q.id)
  const view = local && !isFileQuote(q.source) ? undefined : matchingView(q, stored)
  const reading = useReading(view)
  if (q.kind === 'cash') return null
  const disclosure = (
    <CorporateCard
      key={q.id}
      q={q}
      market={market}
      onReceive={onReceive}
      east={east}
      local={local}
    />
  )
  if (!view || !reading) return disclosure
  const { info } = reading
  const fields = {
    q: view.quote,
    info,
    source: reading.source,
    basis: market && !cap ? priceBasis(view) : undefined,
  }
  const values = texts(fields)
  return (
    <>
      <div className="ins-widget">
        <button
          className="ins-open"
          data-testid="insights"
          type="button"
          aria-label="金融图层与计算口径"
          onClick={() => show(true)}
        >
          <span className="ins-heading">
            <Layers size={13} />
            金融图层 <small>{info.volatility?.frequency.split(' · ')[0] ?? '数据口径'}</small>
            <ChevronRight size={13} />
          </span>
          <span className="ins-row">
            {items.map(({ key, name }) => (
              <span className={'ink-' + key} key={key}>
                <small>{name}</small>
                <b data-testid={'read-' + key}>{values[key]}</b>
              </span>
            ))}
          </span>
        </button>
        {(info.volatility || info.turnover) && (
          <button
            className="ins-inspect"
            type="button"
            data-testid="inspect-layers"
            title="俯看光环"
            onClick={() => useLayers.getState().focus(q.id)}
          >
            <ScanSearch size={14} />
            俯看光环
          </button>
        )}
      </div>
      {open && <IndicatorDialog {...fields} close={() => show(false)} />}
      {disclosure}
    </>
  )
}

export function StudyMetrics(fields: FieldProps) {
  const [open, show] = useState(false)
  const { info, basis } = fields
  const values = texts(fields)
  const w = info.vwap
  const line = referenceHeight(info, basis)
  const facts = {
    volatility: info.volatility
      ? info.volatility.frequency + ' · ' + info.volatility.window
      : info.volatilityReason,
    vwap: w
      ? (w.approximate ? '近似 · ' : '') +
        (line ? '高 ' + line.height.toFixed(2) + (line.bound ?? '') : '持仓不映射价格线')
      : info.vwapReason,
    turnover: info.turnover
      ? '上个交易日 · ' + (fields.q.kind === 'etf' ? '总份额' : '总股本')
      : info.turnoverReason,
  }
  return (
    <>
      <div className="ins-study">
        {items.map(({ key, icon: Icon, title }) => (
          <div key={key} className={'ink-' + key}>
            <Icon size={17} />
            <div>
              <b>{title}</b>
              <small>{facts[key]}</small>
            </div>
            <strong data-testid={'study-' + key}>{values[key]}</strong>
            <LayerSwitch kind={key} disabled={!info[key] || (key === 'vwap' && !line)} />
          </div>
        ))}
      </div>
      <div className="ins-shortcuts">
        <button type="button" data-testid="indicator-method" onClick={() => show(true)}>
          <Orbit size={14} />
          计算口径
        </button>
        <a href="/#dividend" target="_blank" rel="noreferrer">
          <Coins size={14} />
          分红到账示例
          <ArrowUpRight size={12} />
        </a>
      </div>
      {open && <IndicatorDialog {...fields} close={() => show(false)} />}
    </>
  )
}
