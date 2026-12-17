import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Market, Quote } from '@marketverse/shared'
import {
  X,
  Check,
  ChevronDown,
  Search,
  SlidersHorizontal,
  Clock3,
  Star,
  LocateFixed,
} from 'lucide-react'
import { drawMark, type Tower } from '@marketverse/city-engine'
import { BuildingStudy } from './world/BuildingStudy'
import { Chart } from './Chart'
import { hkVendorFor } from './hkQuotes'
import { cities, money, unit, compact, sign, pct, usePrefs } from './state'
import './mobile-quotes.css'
export function Flag({ market }: { market: Market }) {
  if (market === 'CRYPTO') return <i className="coin">₿</i>
  return (
    <svg className="flag" viewBox="0 0 30 30" aria-hidden>
      <rect width="30" height="30" fill={market === 'US' ? '#f4f7ff' : '#e43a41'} />
      {market === 'US' ? (
        <>
          {[1, 5, 9, 13, 17, 21, 25, 29].map((y) => (
            <rect key={y} width="30" height="2.25" y={y} fill="#df4a58" />
          ))}
          <rect width="15" height="16" fill="#284799" />
          {[5, 9, 13].map((x) =>
            [5, 9, 13].map((y) => <circle key={y} cx={x} cy={y} r="1" fill="white" />),
          )}
        </>
      ) : market === 'HK' ? (
        Array.from({ length: 5 }, (_, i) => (
          <path
            key={i}
            fill="white"
            transform={'rotate(' + i * 72 + ' 15 15)'}
            d="M15 15Q8 9 17 4Q15 6 17 9Q20 14 15 15"
          />
        ))
      ) : (
        <g fill="#ffdf47">
          <path d="M10 5l1.6 4.5 4.8.1-3.8 3 1.4 4.6-4-2.7-4 2.7 1.4-4.6-3.8-3 4.8-.1z" />
          <circle cx="18" cy="5" r="1.2" />
          <circle cx="21" cy="9" r="1.2" />
          <circle cx="21" cy="14" r="1.2" />
          <circle cx="18" cy="18" r="1.2" />
        </g>
      )}
    </svg>
  )
}
export function SelectMenu({
  value,
  items,
  onChange,
  icon,
  id,
}: {
  value: string
  items: string[]
  onChange: (v: string) => void
  icon?: ReactNode
  id?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <div
      className="select-wrap"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <button
        className="glass select"
        aria-expanded={open}
        data-testid={id}
        onClick={() => setOpen(!open)}
      >
        {icon || <SlidersHorizontal size={15} />}
        {value}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="glass flyout menu">
          {items.map((item) => (
            <button
              key={item}
              onClick={() => {
                onChange(item)
                setOpen(false)
              }}
            >
              {item}
              {item === value && <Check size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
export function AssetRow({ q, choose }: { q: Quote; choose: (q: Quote) => void }) {
  return (
    <button className="result" onClick={() => choose(q)}>
      <Flag market={q.market} />
      <div>
        <strong>{q.symbol}</strong>
        <small>{q.name}</small>
      </div>
      <span className="result-quote">
        <strong>
          {unit(q)}
          {money(q.price)}
        </strong>
        <b className={sign(q.change)}>{pct(q.change)}</b>
      </span>
    </button>
  )
}
export function SearchBox({ quotes, choose }: { quotes: Quote[]; choose: (q: Quote) => void }) {
  const [text, setText] = useState('')
  const [active, setActive] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const results = quotes
    .filter((q) => (q.symbol + ' ' + q.name).toLowerCase().includes(text.toLowerCase().trim()))
    .slice(0, 8)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement) &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])
  const select = (q: Quote) => {
    choose(q)
    setActive(false)
    setText('')
    input.current?.blur()
  }
  return (
    <div
      className="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setActive(false)
      }}
    >
      <Search size={17} />
      <input
        ref={input}
        placeholder="搜索资产代码或名称"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => setActive(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) select(results[0])
          if (e.key === 'Escape') input.current?.blur()
        }}
      />
      <kbd>/</kbd>
      {active && (
        <div className="glass flyout results">
          {results.map((q) => (
            <AssetRow q={q} key={q.id} choose={select} />
          ))}
          {!results.length && <p>当前已加载的行情中未找到此资产</p>}
        </div>
      )}
    </div>
  )
}
export function BrandMark({ q }: { q: Pick<Quote, 'symbol' | 'name' | 'kind' | 'id' | 'market'> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128)
      drawMark(ctx, q.symbol, q.name, 0, 0, 128, q.kind, q.id, q.market)
    }
  }, [q.symbol, q.name, q.kind, q.id, q.market])
  return <canvas ref={ref} className="brand-mark" height={128} width={128} aria-hidden />
}
export function AssetPanel({
  q,
  tower,
  unavailable,
  frozen = false,
  close,
  focus,
  action,
  metrics,
  tools,
}: {
  q: Quote
  tower?: Tower
  unavailable?: string
  frozen?: boolean
  close: () => void
  focus: () => void
  action?: ReactNode
  metrics?: ReactNode
  tools?: ReactNode
}) {
  const { stars, set } = usePrefs(),
    starred = stars.includes(q.id)
  const panel = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    if (!expanded) return
    const narrow = matchMedia('(max-width: 800px)')
    const reset = () => {
      if (!narrow.matches) setExpanded(false)
    }
    narrow.addEventListener('change', reset)
    return () => narrow.removeEventListener('change', reset)
  }, [expanded])
  function resizePanel(next: boolean) {
    panel.current?.scrollTo({ top: 0 })
    toggle.current?.focus({ preventScroll: true })
    setExpanded(next)
  }
  const diff = q.absoluteChange ?? q.price - q.price / (1 + q.change / 100)
  const crypto = q.kind === 'crypto' && q.mode !== 'demo'
  const hkVendor = hkVendorFor(q)
  const amount = (n: number | undefined) =>
    n !== undefined && Number.isFinite(n) ? unit(q) + compact(n) : '—'
  return (
    <aside
      ref={panel}
      id="market-asset-panel"
      aria-label={q.symbol + ' 行情详情'}
      className={'glass detail' + (expanded ? ' quote-expanded' : '')}
      onKeyDown={(e) => {
        if (!expanded || (e.target as Element).closest('dialog,input,textarea,select')) return
        // The city camera listens on window. Let arrow keys scroll the sheet instead.
        if (/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|[wasd])$/i.test(e.key)) e.stopPropagation()
        if (e.key === 'Escape') {
          e.stopPropagation()
          resizePanel(false)
        }
      }}
    >
      <div className="asset-panel-head">
        <div className="panel-top">
          <h2>{q.kind === 'stock' ? '个股行情' : '资产行情'}</h2>
          <button
            ref={toggle}
            type="button"
            className="quote-expand"
            aria-expanded={expanded}
            aria-controls="market-asset-panel"
            onClick={() => resizePanel(!expanded)}
          >
            {expanded ? '收起行情' : '展开行情'}
            <ChevronDown size={14} aria-hidden />
          </button>
          <button
            className="icon"
            title={starred ? '取消自选' : '加入自选'}
            onClick={() =>
              set({ stars: starred ? stars.filter((x) => x !== q.id) : [...stars, q.id] })
            }
          >
            <Star
              size={18}
              fill={starred ? '#ffbb45' : 'none'}
              color={starred ? '#ffbb45' : undefined}
            />
          </button>
          <button className="icon" title="关闭详情" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="asset-title">
          <BrandMark q={q} />
          <div>
            <div className="flex items-center gap-2">
              <h3 data-testid="asset-symbol">{q.symbol}</h3>
              <em>{q.exchange}</em>
            </div>
            <p>
              {q.name} · {q.sector}
            </p>
          </div>
        </div>
      </div>
      {unavailable && (
        <p className="quote-caution" data-testid="quote-fallback">
          {unavailable} 暂无报价，当前显示 {q.symbol}。
        </p>
      )}
      {frozen && (
        <p className="quote-caution" data-testid="quote-frozen">
          报价待更新。下方为上次数据，不计入排行和估值。
        </p>
      )}
      <div className="price">
        {unit(q)}
        {money(q.price)} <small>{q.currency}</small>
      </div>
      <div className={'change ' + sign(q.change)}>
        {Number.isFinite(diff) ? (
          <>
            {diff > 0 ? '+' : ''}
            {Math.abs(diff) < 0.01 ? diff.toPrecision(3) : diff.toFixed(2)}{' '}
            <span>{pct(q.change)}</span>
            <small>
              {frozen ? '上次报价' : crypto ? '24 小时' : q.mode === 'demo' ? '今日' : '较昨收'}
            </small>
          </>
        ) : (
          '涨跌幅暂无数据'
        )}
      </div>
      <div className="source">
        <Clock3 size={13} />
        <div>
          {q.source} ·{' '}
          {frozen
            ? '旧报价'
            : q.mode === 'demo'
              ? '模拟数据'
              : q.mode === 'live'
                ? '实时行情'
                : hkVendor === 'tushare'
                  ? '收盘行情'
                  : '延迟行情'}
          <br />
          <time dateTime={hkVendor === 'tushare' ? q.timestamp.slice(0, 10) : q.timestamp}>
            {q.timestamp.slice(0, 10)}{' '}
            {hkVendor === 'tushare' ? '交易日' : q.timestamp.slice(11, 19) + ' UTC'}
          </time>
        </div>
      </div>
      {!frozen && tools}
      {!frozen && <Chart q={q} />}
      <dl className="stats">
        {[
          ['市值', amount(q.marketCap)],
          [
            crypto
              ? '24h 成交量'
              : q.mode === 'demo'
                ? '模拟成交量'
                : hkVendor === 'eodhd'
                  ? '日累计量（来源单位）'
                  : '日累计成交量',
            Number.isFinite(q.volume) ? compact(q.volume) : '—',
          ],
          ...(crypto
            ? [['24h 成交额（估）', amount(q.turnover24h)]]
            : q.mode === 'demo'
              ? [['模拟日均成交额', amount(q.turnover)]]
              : []),
          q.mode === 'demo' ? ['相对成交量', q.rvol.toFixed(2) + '×'] : ['报价币种', q.currency],
          ['所属市场', cities[q.market][0]],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {metrics}
      {/* A folded sheet must not retain an open model that keeps the camera hidden. */}
      {tower?.kind === 'stock' && <BuildingStudy key={expanded ? 'full' : 'peek'} tower={tower} />}
      <div className="actions">
        <button
          onClick={() => {
            if (expanded) resizePanel(false)
            focus()
          }}
          className={action ? 'outline-btn' : 'primary'}
          title="定位建筑"
        >
          <LocateFixed size={17} />
          {!action && '定位建筑'}
        </button>
        {action}
      </div>
    </aside>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
  toolbar,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
  toolbar?: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={'glass modal ' + (wide ? 'wide' : '')}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="modal-inner">
        <div className="panel-top">
          <h2>{title}</h2>
          {toolbar}
          <button title="关闭" className="icon" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
