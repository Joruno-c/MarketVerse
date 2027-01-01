import { slashMode } from './helpKeys'
import { DottieMark } from './DottieMark'
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { dateOnly, type Market, type Quote } from '@marketverse/shared'
import {
  X,
  Check,
  ChartCandlestick,
  ChevronDown,
  Search,
  SlidersHorizontal,
  Clock3,
  Star,
  LocateFixed,
  Layers,
} from 'lucide-react'
import { drawMark, type Tower } from '@marketverse/city-engine'
import { BuildingStudy } from './world/BuildingStudy'
import { quoteMovement } from './growth/explain'
import { AssetDaily } from './AssetDaily'
import { dailySnapshot, sessionBar } from './assetSnapshot'
import { phoneBuild } from './phone/runtime'
import { Summary } from './phone/Summary'
import { adjacentClose } from './phone/comparison'
import { cachedHistory, historyPath, stockDaySource } from './ChartData'
import { hkVendorFor } from './hkQuotes'
import { cities, money, unit, compact, sign, pct, usePrefs } from './state'
import './mobile-quotes.css'
const AssetArchitecture = lazy(() =>
  import('./AssetArchitecture').then(({ AssetArchitecture }) => ({ default: AssetArchitecture })),
)
const Chart = lazy(() => import('./Chart').then(({ Chart }) => ({ default: Chart })))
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
export function SearchBox({
  quotes,
  choose,
  searchAll,
}: {
  quotes: Quote[]
  choose: (q: Quote) => void
  searchAll?: (query: string) => void
}) {
  const [text, setText] = useState('')
  const [active, setActive] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const results = useMemo(() => {
    if (!active) return []
    const term = text.normalize('NFKC').toLowerCase().trim()
    if (!term) return quotes.slice(0, 8)
    const exact: Quote[] = [],
      other: Quote[] = []
    const hk = /^(?:hk[.:]?)?(\d{1,5})(?:\.hk)?$/.exec(term)?.[1]
    for (const q of quotes) {
      const code = q.symbol.toLowerCase()
      if (
        code === term ||
        q.id.toLowerCase() === term ||
        (q.market === 'HK' && hk && Number(hk) === Number(code.split('.')[0])) ||
        code.replace(/\.(sh|sz|bj)$/, '') === term
      )
        exact.push(q)
      else if (other.length < 8 && (code.includes(term) || q.name.toLowerCase().includes(term)))
        other.push(q)
    }
    return [...exact, ...other].slice(0, 8)
  }, [active, quotes, text])
  const allStocks = () => {
    searchAll?.(text)
    setActive(false)
    setText('')
    input.current?.blur()
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (slashMode(e) === 'stock') {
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
          else if (e.key === 'Enter' && searchAll) allStocks()
          if (e.key === 'Escape') input.current?.blur()
        }}
      />
      <kbd>/</kbd>
      {active && (
        <div className="glass flyout results">
          {results.map((q) => (
            <AssetRow q={q} key={q.id} choose={select} />
          ))}
          {searchAll && (
            <button className="search-stocks" onClick={allStocks}>
              查找全部股票（含缺价）
            </button>
          )}
          {!results.length && !searchAll && <p>当前已加载的行情中未找到此资产</p>}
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
const sheets = ['概览', '图表', '建筑'] as const
export type AssetSheet = (typeof sheets)[number]
export function AssetPanel({
  q,
  compact: compactCard,
  openChart,
  tower,
  cap,
  ask,
  invitation,
  observe,
  landmarks,
  resumeExpanded,
  onHeightArrival,
  focused,
  release,
  unavailable,
  frozen = false,
  close,
  focus,
  action,
  metrics,
  insights,
  sheet,
  setSheet,
  tools,
}: {
  q: Quote
  compact: boolean
  openChart: () => void
  tower: Tower
  cap: boolean
  ask: () => void
  invitation?: ReactNode
  observe: (history: boolean) => void
  landmarks: (id: string, expanded: boolean) => void
  resumeExpanded?: boolean
  onHeightArrival?: () => void
  focused: boolean
  release: () => void
  unavailable?: string
  frozen?: boolean
  close: () => void
  focus: () => void
  action?: ReactNode
  metrics?: ReactNode
  insights?: ReactNode
  sheet: AssetSheet
  setSheet: (label: AssetSheet) => void
  tools?: ReactNode
}) {
  const { stars, set } = usePrefs(),
    starred = stars.includes(q.id)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const simulated = useMemo(() => (q.mode === 'demo' ? dailySnapshot(q) : undefined), [q])
  const daily = frozen ? [] : (simulated ?? dailySnapshot(q))
  const bar = sessionBar(q, daily)
  const panel = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [expanded, expand] = useState(
    () => !!resumeExpanded && matchMedia('(max-width: 800px)').matches,
  )
  // The collapsed phone card has its own summary. Hold off constructing
  // charts and detailed studies until first opened, then preserve the range.
  const [detailsReady, allowDetails] = useState(
    () => expanded || !phoneBuild || !matchMedia('(max-width: 800px)').matches,
  )
  function setExpanded(next: boolean) {
    if (next) allowDetails(true)
    expand(next)
  }
  // Don't fold an active detail tab or a form when a user rotates the
  // device, changes window size or opens a keyboard. An explicitly closed
  // panel stays closed while moving between compact layouts.
  const wasCard = useRef(compactCard && matchMedia('(max-width: 800px)').matches)
  useLayoutEffect(() => {
    const narrow = matchMedia('(max-width: 800px)')
    const resize = () => {
      const next = compactCard && narrow.matches
      const entering = next && !wasCard.current
      wasCard.current = next
      if (!narrow.matches) {
        expand(false)
        allowDetails(true)
      } else if (
        entering &&
        (sheet !== '概览' ||
          panel.current?.querySelector('#asset-content :focus, #asset-content details[open]'))
      ) {
        allowDetails(true)
        expand(true)
      }
    }
    narrow.addEventListener('change', resize)
    resize()
    return () => narrow.removeEventListener('change', resize)
  }, [compactCard, sheet])
  useLayoutEffect(() => {
    if (onHeightArrival && matchMedia('(max-width: 800px)').matches) setExpanded(true)
  }, [onHeightArrival])
  function resizePanel(next: boolean) {
    panel.current?.scrollTo({ top: 0 })
    toggle.current?.focus({ preventScroll: true })
    setExpanded(next)
  }
  const { absolute: diff, daily: change } = quoteMovement(q)
  const closePair =
    phoneBuild && !frozen && change === undefined && diff === undefined && stockDaySource(q.source)
      ? adjacentClose(q, cachedHistory(historyPath(q, '1Y')))
      : undefined
  const crypto = q.kind === 'crypto' && q.mode !== 'demo'
  const hkVendor = hkVendorFor(q)
  const dateQuote = hkVendor === 'tushare' || dateOnly(q.source)
  const amount = (n: number | undefined) =>
    n !== undefined && Number.isFinite(n) ? unit(q) + compact(n) : '—'
  return (
    <aside
      ref={panel}
      id="market-asset-panel"
      data-reading={
        !expanded && !compactCard && !frozen && tools && sheet !== '建筑'
          ? unavailable
            ? 'fallback'
            : 'current'
          : undefined
      }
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
          {invitation}
          {focused && (
            <button
              className="quick-restore"
              title="其他建筑当前为 50% 不透明度，按 Esc 恢复"
              onClick={release}
            >
              <Layers size={14} />
              恢复全城
            </button>
          )}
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
      {compactCard && !expanded && (
        <Summary
          q={q}
          frozen={frozen}
          change={change}
          missing={unavailable}
          pair={closePair}
          daily={daily}
        />
      )}
      <div className="asset-sheet-nav">
        <div className="asset-tabs" role="tablist" aria-label="详情页面">
          {sheets.map((label, i) => (
            <button
              key={label}
              type="button"
              id={'asset-tab-' + i}
              role="tab"
              aria-selected={sheet === label}
              aria-controls="asset-content"
              tabIndex={sheet === label ? 0 : -1}
              onClick={() => {
                setSheet(label)
                if (!expanded && matchMedia('(max-width: 800px)').matches) setExpanded(true)
                panel.current?.scrollTo({ top: 0 })
              }}
              onKeyDown={(e) => {
                const next =
                  e.key === 'ArrowRight'
                    ? (i + 1) % 3
                    : e.key === 'ArrowLeft'
                      ? (i + 2) % 3
                      : e.key === 'Home'
                        ? 0
                        : e.key === 'End'
                          ? 2
                          : undefined
                if (next === undefined) return
                e.preventDefault()
                e.stopPropagation()
                panel.current?.querySelector<HTMLButtonElement>('#asset-tab-' + next)?.focus()
                setSheet(sheets[next])
                if (compactCard && !expanded && matchMedia('(max-width: 800px)').matches)
                  setExpanded(true)
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {compactCard && !expanded && !frozen && (
          <button
            type="button"
            className="summary-chart"
            aria-label="专业 K 线"
            title="专业 K 线与分时"
            onClick={openChart}
          >
            <ChartCandlestick size={15} aria-hidden />K 线
          </button>
        )}
      </div>
      {!detailsReady ? (
        <div id="asset-content" hidden />
      ) : (
        <div
          role="tabpanel"
          tabIndex={0}
          id="asset-content"
          aria-labelledby={'asset-tab-' + sheets.indexOf(sheet)}
        >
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
          {sheet === '建筑' ? (
            <Suspense fallback={<p role="status">正在载入建筑说明…</p>}>
              <AssetArchitecture
                q={q}
                onHeightArrival={onHeightArrival}
                chart={() => {
                  setSheet('图表')
                  panel.current?.scrollTo({ top: 0 })
                  panel.current
                    ?.querySelector<HTMLButtonElement>('#asset-tab-' + sheets.indexOf('图表'))
                    ?.focus({ preventScroll: true })
                }}
                tower={tower}
                observe={observe}
                landmarks={(id) => landmarks(id, expanded)}
                cap={cap}
                frozen={frozen}
              />
            </Suspense>
          ) : (
            <>
              <div className="asset-quote">
                <div className="price">
                  {unit(q)}
                  {money(q.price)} <small>{q.currency}</small>
                </div>
                <div className={'change ' + sign(change ?? diff ?? closePair?.relative ?? 0)}>
                  {change !== undefined || diff !== undefined ? (
                    <>
                      {diff !== undefined && (
                        <>
                          {diff > 0 ? '+' : ''}
                          {Math.abs(diff) < 0.01 ? diff.toPrecision(3) : diff.toFixed(2)}{' '}
                        </>
                      )}
                      {change !== undefined && <span>{pct(change)}</span>}
                      <small>
                        {frozen
                          ? '上次报价'
                          : q.market === 'CRYPTO'
                            ? '24 小时'
                            : q.mode === 'demo'
                              ? '今日'
                              : '较前收'}
                      </small>
                    </>
                  ) : closePair ? (
                    <>
                      <span>{pct(closePair.relative)}</span>
                      <small>
                        收盘比较 · {closePair.start.slice(5)} 至 {q.timestamp.slice(5, 10)} ·
                        复权未列
                      </small>
                    </>
                  ) : (
                    '涨跌幅暂无数据'
                  )}
                </div>
              </div>
              <div className="source">
                <Clock3 size={13} />
                <div>
                  {q.source}
                  {(!dateQuote || frozen || hkVendor === 'tushare') && ' · '}
                  {frozen
                    ? '旧报价'
                    : q.mode === 'demo'
                      ? '模拟数据'
                      : q.mode === 'live'
                        ? '实时行情'
                        : hkVendor === 'tushare'
                          ? '收盘行情'
                          : dateQuote
                            ? ''
                            : '延迟行情'}
                  <br />
                  <time dateTime={dateQuote ? q.timestamp.slice(0, 10) : q.timestamp}>
                    {q.timestamp.slice(0, 10)}{' '}
                    {dateQuote ? '交易日' : q.timestamp.slice(11, 19) + ' UTC'}
                  </time>
                </div>
              </div>
              {!frozen && tools}
              {!frozen && (
                <Suspense
                  fallback={
                    <div className="chart" role="status">
                      正在绘制行情…
                    </div>
                  }
                >
                  <Chart q={q} onHistory={refresh} />
                </Suspense>
              )}
              {sheet === '图表' && !frozen && <AssetDaily q={q} samples={daily} />}
              {sheet === '概览' && (
                <dl className="stats">
                  {[
                    ...(!crypto
                      ? [
                          [
                            dateQuote ? '交易日最高' : '今日最高',
                            bar ? unit(q) + money(bar.high) : '—',
                          ],
                          [
                            dateQuote ? '交易日最低' : '今日最低',
                            bar ? unit(q) + money(bar.low) : '—',
                          ],
                        ]
                      : []),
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
                    q.mode === 'demo'
                      ? ['相对成交量', q.rvol.toFixed(2) + '×']
                      : ['报价币种', q.currency],
                    ['所属市场', cities[q.market][0]],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {!frozen && (
                <button
                  className="ask-asset"
                  aria-label={'请 Dottie 解读 ' + q.symbol + ' 行情'}
                  onClick={ask}
                >
                  <DottieMark size={16} />问 Dottie
                </button>
              )}
              {sheet === '图表' ? insights : metrics}
            </>
          )}
          {/* A folded sheet must not retain an open model that keeps the camera hidden. */}
          {sheet === '概览' && tower.kind === 'stock' && (
            <BuildingStudy key={expanded ? 'full' : 'peek'} tower={tower} />
          )}
        </div>
      )}
      <div className="actions">
        <button
          onClick={() => {
            if (expanded) resizePanel(false)
            focus()
          }}
          className={action ? 'outline-btn' : 'primary'}
          aria-pressed={focused}
          title="定位建筑"
        >
          <LocateFixed size={17} />
          {!action && '定位建筑'}
        </button>
        {action}
      </div>
      {focused && (
        <button className="release-tower" onClick={release}>
          <Layers size={14} />
          其他建筑半透明 · 恢复全城
        </button>
      )}
    </aside>
  )
}
export function Modal({
  className = '',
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
  className?: string
  toolbar?: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  // Close while the native dialog is still connected. Removing it first
  // loses the browser's return focus target on Escape and programmatic close.
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={'glass modal ' + className + ' ' + (wide ? 'wide' : '')}
      onCancel={(e) => {
        // A portal dialog still has a React parent. Escape or Android Back
        // should close just the top sheet, leaving the underlying table open.
        e.stopPropagation()
        close()
      }}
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
