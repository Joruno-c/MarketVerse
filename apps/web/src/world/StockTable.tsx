import { useEffect, useMemo, useRef, useState } from 'react'
import { Star, Search, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { dateOnly, type Quote, type Market, type WorldItem } from '@marketverse/shared'
import { cities, money, pct, sign, compact, usePrefs } from '../state'
import { matches, initial, type Order } from './mapModel'
import { type PanelState, stockSnapshot, later } from './data'
import { stockGap, type StockBook } from './stockBook'
import './stockTable.css'

const pageSize = 50
const scopes = ['全部', '有报价', '缺价', '自选'] as const
type Scope = (typeof scopes)[number]
const venue: Record<Market, string> = { US: '美股', HK: '港股', CN: 'A 股', CRYPTO: '加密资产' }
export default function StockTable({
  market,
  book,
  record,
  choose,
  retry,
  search,
  changeMarket,
  selected,
}: {
  market: Market
  book: StockBook
  record: PanelState
  choose: (q: Quote) => void
  retry: () => void
  search: string
  changeMarket: (m: Market) => void
  selected: string
}) {
  const [query, setQuery] = useState(search),
    [scope, filter] = useState<Scope>('全部'),
    [sector, group] = useState(''),
    [order, sort] = useState<Order>('stable')
  const stars = usePrefs((s) => s.stars)
  const [at, go] = useState(0)
  const [busy, wait] = useState(''),
    [feedback, tell] = useState('')
  const request = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => request.current?.abort(), [])
  const industries = useMemo(
    () => Array.from(new Set(book.items.map((i) => i.sector))).sort(),
    [book.items],
  )
  const results = useMemo(
    () =>
      matches(
        book.items,
        {
          ...initial,
          order,
          query,
          sector,
          stars: scope === '自选',
          availability: scope === '有报价' ? 'priced' : scope === '缺价' ? 'missing' : 'all',
        },
        stars,
      ),
    [book.items, order, query, sector, scope, stars],
  )
  const pages = Math.max(1, Math.ceil(results.length / pageSize))
  const page = Math.min(pages - 1, at)
  const visible = results.slice(page * pageSize, (page + 1) * pageSize)
  const total = book.items.length
  const loading = !!record.status?.loading || (!record.status && !record.error)
  const info = record.status
  const jump = (to = 0) => {
    go(to)
    if (scroll.current) scroll.current.scrollTop = 0
  }
  const scroll = useRef<HTMLDivElement>(null)
  const refresh = async (item: WorldItem) => {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    wait(item.id)
    tell('正在查询 ' + item.symbol + '…')
    try {
      const result = await stockSnapshot(item, 'public', controller.signal)
      if (controller.signal.aborted) return
      const row = result.quote
      tell(
        item.symbol +
          ' · ' +
          (later(item, row)
            ? row.source + ' · ' + money(row.price) + ' ' + item.currency
            : '返回记录较旧或未通过核验，已保留原报价'),
      )
    } catch (error) {
      if (!controller.signal.aborted)
        tell(
          item.symbol +
            ' · ' +
            (error instanceof Error && error.name === 'Error'
              ? error.message
              : '暂时无法核实，请稍后再试'),
        )
    } finally {
      if (!controller.signal.aborted) {
        wait('')
        request.current = undefined
      }
    }
  }
  const toggle = (id: string) =>
    usePrefs
      .getState()
      .set({ stars: stars.includes(id) ? stars.filter((x) => x !== id) : [...stars, id] })
  return (
    <section className="stock-table" data-testid="stock-table">
      <div className="stk-line">
        <div className="stk-tabs" role="group" aria-label="股票市场">
          {(['US', 'HK', 'CN'] as const).map((m) => (
            <button key={m} aria-pressed={m === market} onClick={() => changeMarket(m)}>
              {venue[m]}
            </button>
          ))}
        </div>
        <span className="stk-state">
          {record.error ? '连接中断' : loading ? '正在同步' : '已读取'} ·{' '}
          {total.toLocaleString('zh-CN')} 个股票柜台
        </span>
        <button
          className="stk-refresh"
          onClick={retry}
          aria-label="重新读取股票目录"
          title="重新向本机网关读取目录"
        >
          <RefreshCw size={15} />
          同步
        </button>
      </div>
      <div className="stk-summary">
        <div>
          <strong>{total ? ((book.priced / total) * 100).toFixed(2) + '%' : '—'}</strong> 报价覆盖率
        </div>
        <span>
          有报价 <b>{book.priced}</b>
        </span>
        <span>
          其中日线参考 <b>{book.daily}</b>
        </span>
        <span>
          缺价 <b>{book.missing}</b>
        </span>
        <div className="stk-progress">
          <i style={{ width: (total ? (100 * book.priced) / total : 0) + '%' }} />
        </div>
      </div>
      <div className="stk-line stk-tools">
        <label>
          <Search size={15} />
          <input
            type="search"
            autoComplete="off"
            aria-label="搜索全部股票"
            value={query}
            placeholder="代码、公司、行业或 ISIN"
            onChange={(e) => {
              setQuery(e.target.value)
              jump()
            }}
          />
        </label>
        <div className="stk-tabs" role="group" aria-label="报价状态">
          {scopes.map((s) => (
            <button
              key={s}
              aria-pressed={scope === s}
              onClick={() => {
                filter(s)
                jump()
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <select
          aria-label="股票行业"
          value={sector}
          onChange={(e) => {
            group(e.target.value)
            jump()
          }}
        >
          <option value="">全部行业</option>
          {industries.map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
        <select
          aria-label="股票排序"
          value={order}
          onChange={(e) => {
            sort(e.target.value as Order)
            jump()
          }}
        >
          <option value="stable">默认排序</option>
          <option value="code">代码顺序</option>
          <option value="gainers">涨幅优先</option>
          <option value="losers">跌幅优先</option>
          <option value="cap">市值优先</option>
        </select>
      </div>
      {record.error && (
        <p className="stk-warn">
          {record.error}
          {total ? ' · 正在显示上次同步的数据' : ''}
        </p>
      )}
      <div className="stk-scroll" ref={scroll}>
        <table aria-label={cities[market][0] + '全部股票'}>
          <thead>
            <tr>
              <th>代码 / 公司</th>
              <th>价格</th>
              <th>涨跌幅</th>
              <th>成交量</th>
              <th>市值</th>
              <th>来源 / 报价时间</th>
              <th>单股核验</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((i) => {
              const q = i.quote
              const target = book.prices.get(i.id)
              const starred = stars.includes(i.id)
              const daily = q && (dateOnly(q.source) || q.source === 'Tushare · 港股日终')
              return (
                <tr key={i.id} data-selected={selected === i.id}>
                  <th scope="row">
                    <div>
                      <button
                        className="stk-star"
                        aria-label={(starred ? '取消自选 ' : '加入自选 ') + i.symbol}
                        aria-pressed={starred}
                        onClick={() => toggle(i.id)}
                      >
                        <Star size={15} fill={starred ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        title={i.name + ' · ' + i.sector + ' · ' + i.exchange}
                        className="stk-name"
                        onClick={() => (target ? choose(target) : void refresh(i))}
                        disabled={!target && !!busy}
                      >
                        {i.symbol}
                        <small>{i.name}</small>
                      </button>
                    </div>
                  </th>
                  <td>
                    {q ? money(q.price) : '—'}
                    <small>{i.currency}</small>
                  </td>
                  <td className={sign(q?.change ?? NaN)}>{pct(q?.change ?? NaN)}</td>
                  <td>{Number.isFinite(q?.volume) ? compact(q!.volume!) : '—'}</td>
                  <td>{Number.isFinite(q?.marketCap) ? compact(q!.marketCap!) : '—'}</td>
                  <td>
                    {q ? (
                      <>
                        {q.source}
                        <small>
                          {daily
                            ? q.timestamp.slice(0, 10) + ' · 交易日'
                            : q.timestamp.slice(0, 19).replace('T', ' ') +
                              ' UTC · ' +
                              (q.mode === 'live' ? '实时' : '延迟')}
                        </small>
                      </>
                    ) : (
                      <span className="stk-warn">{stockGap(i)}</span>
                    )}
                  </td>
                  <td>
                    <button
                      className="stk-fetch"
                      disabled={!!busy}
                      aria-label={'查询报价 ' + i.symbol}
                      onClick={() => void refresh(i)}
                    >
                      {busy === i.id ? '核验中' : '查报价'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!visible.length && (
          <p className="stk-empty">
            {loading
              ? '正在核对挂牌名单和报价…'
              : total
                ? '没有符合条件的股票'
                : '未读到股票名单，请检查本机网关或重试。'}
          </p>
        )}
      </div>
      <div className="stk-line stk-bottom">
        <span aria-live="polite">{feedback || '点代码查看建筑。单股查询限每分钟两次。'}</span>
        <div className="stk-pages">
          <span>{results.length} 项</span>
          <button aria-label="股票上一页" disabled={!page} onClick={() => jump(page - 1)}>
            <ChevronLeft size={16} />
          </button>
          <span>
            {page + 1} / {pages}
          </span>
          <button
            aria-label="股票下一页"
            disabled={page + 1 >= pages}
            onClick={() => jump(page + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <details>
        <summary>数据范围与更新时间</summary>
        <p>
          {info?.source || '等待数据源'} · {info?.asOf || '等待更新'}
        </p>
        <p>
          仅统计已收到的股票柜台，双柜台分别计数。报价含日线参考、延迟和实时行情。缺价不按零计算。
          {market === 'US' ? '公开源可另读最多 40 MiB 的日线分段，核实缺价股票的收盘价。' : ''}
        </p>
        {info?.notes.map((v, n) => (
          <p key={n}>{v}</p>
        ))}
      </details>
    </section>
  )
}
