import { StockNotice, stockProblem, type StockMessage } from './StockNotice'
import type { GuideSearch } from '../guideQuote'
import type { LandmarkPoint, TablePoint } from '../marketReturn'
import { phoneBuild } from '../phone/runtime'
import { DirectoryButton } from '../phone/DirectoryButton'
import { QuoteRow, TableTrace } from '../phone/QuoteRow'
import { useLayoutEffect, type MutableRefObject, useEffect, useMemo, useRef, useState } from 'react'
import { Star, Search, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import {
  supportsPersonalQuote,
  canCheckSnapshot,
  zeroTurnoverOn,
  dateOnly,
  type Quote,
  type Market,
  type WorldItem,
} from '@marketverse/shared'
import { cities, money, pct, sign, compact, usePrefs } from '../state'
import type { Order } from './mapModel'
import { stockSearch, scopes, type Scope } from './stockSearch'
import { type PanelState, stockSnapshot, personalSnapshot, supplementStocks, later } from './data'
import { stockGap, type StockBook } from './stockBook'
import { byFacet, priorPrint, stockFacets } from './stockSources'
import { StockStream } from './StockStream'
import { referenceLandmark, searchedLandmark } from './landmarkRank'
import { GroupPicker } from './GroupPicker'
import MarketClocks, { ClockBadge } from '../MarketClocks'
import './stockTable.css'

const pageSize = 50
const precisePrice = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
})
const displayPrice = (price: number) => (price < 1 ? money(price) : precisePrice.format(price))
const venue: Record<Market, string> = { US: '美股', HK: '港股', CN: 'A 股', CRYPTO: '加密资产' }
export default function StockTable({
  market,
  book,
  record,
  choose,
  retry,
  search,
  changeMarket,
  cursor,
  landmarks,
  selected,
  lookup,
}: {
  lookup?: Pick<LandmarkPoint, 'market' | 'symbol' | 'id'>
  market: Market
  book: StockBook
  record: PanelState
  choose: (q: Quote) => void
  retry: () => void
  cursor: MutableRefObject<TablePoint | undefined>
  landmarks: (id?: string) => void
  search: string | GuideSearch
  changeMarket: (m: Market) => void
  selected: string
}) {
  const [initialPoint] = useState(() => cursor.current)
  const draft =
    typeof search !== 'string' && 'group' in search && search.market === market && !initialPoint
      ? search.group
      : undefined
  const [query, setQuery] = useState(
      initialPoint?.query ??
        (typeof search === 'string' ? search : 'group' in search ? '' : search.symbol),
    ),
    [scope, filter] = useState<Scope>(initialPoint?.scope ?? '全部'),
    [sector, group] = useState(initialPoint?.sector ?? ''),
    [order, sort] = useState<Order>(initialPoint?.order ?? 'stable')
  const stars = usePrefs((s) => s.stars)
  const [at, go] = useState(initialPoint?.at ?? 0)
  const [busy, wait] = useState(''),
    [feedback, tell] = useState<StockMessage>('')
  const request = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => request.current?.abort(), [])
  const industries = useMemo(
    () => Array.from(new Set(book.directory.ordered.map((i) => i.sector))).sort(),
    [book.directory],
  )
  const loading = !!record.status?.loading || (!record.status && !record.error)
  const [groupView, viewGroup] = useState<'guide' | 'manual' | 'closed'>(draft ? 'guide' : 'closed')
  const [directoryReady, setReady] = useState(!loading && !record.error)
  // Only wait on first load. Background refreshes must not throw away edits
  // or reopen a dialog that the user has already dismissed.
  useEffect(() => {
    if (!directoryReady && groupView === 'guide' && !loading && !record.error) setReady(true)
  }, [directoryReady, groupView, loading, record.error])
  const groupOpen = groupView === 'manual' || (groupView === 'guide' && directoryReady)
  const groupButton = useRef<HTMLButtonElement>(null)
  const groupAction = (
    <button
      ref={groupButton}
      className="sg-open"
      aria-haspopup="dialog"
      onClick={() => viewGroup('manual')}
      disabled={!!busy || !!record.error || loading || book.items.length < 2}
    >
      多股查价
    </button>
  )
  const [expanded, expand] = useState(false)
  const [facet, setFacet] = useState(initialPoint?.facet ?? '')
  // A rank is from a historical snapshot. Exact listing identity must
  // survive the handoff. A search hit with a similar name is not enough.
  const exact = typeof search === 'string' ? lookup : 'group' in search ? undefined : search
  const fromTower =
    exact?.market === market && query.trim().toUpperCase() === exact.symbol ? exact.id : undefined
  const selectRows = useMemo(
    () => stockSearch(book.directory, { order, query, sector, scope, stars, fromTower }),
    [book.directory, order, query, sector, scope, stars, fromTower],
  )
  const matching = useMemo(() => selectRows(book), [selectRows, book])
  const facets = useMemo(() => stockFacets(matching), [matching])
  const available =
    facet === 'prior'
      ? facets.historical
      : facets.sources.some(([key]) => 'source:' + key === facet) ||
        facets.gaps.some(([key]) => 'gap:' + key === facet)
  const totalReady = book.items.length > 0
  const active = available ? facet : ''
  useEffect(() => {
    if (!loading && totalReady && !active && facet) setFacet('')
  }, [active, facet, loading, totalReady])
  const results = useMemo(() => byFacet(matching, active), [matching, active])
  const reference = useMemo(
    () =>
      phoneBuild && !fromTower && !loading && totalReady
        ? referenceLandmark(market, query, book.directory.listings)
        : undefined,
    [market, query, fromTower, loading, totalReady, book.directory],
  )
  const destination = useMemo(
    () => (lookup || reference ? undefined : searchedLandmark(query, results)),
    [lookup, reference, query, results],
  )
  const pages = Math.max(1, Math.ceil(results.length / pageSize))
  const page = Math.min(pages - 1, at)
  const visible = results.slice(page * pageSize, (page + 1) * pageSize)
  const total = book.items.length
  const awaitingDirectory = !phoneBuild && !record.error && !total && loading

  const info = record.status
  const jump = (to = 0) => {
    go(to)
    if (scroll.current) scroll.current.scrollTop = 0
  }
  // Only examine the broader directory for an empty, filtered view. Don't
  // rerun a second full search on every quote tick or change the input text.
  const input = useRef<HTMLInputElement>(null)
  const hiddenCount = useMemo(() => {
    if (
      loading ||
      !totalReady ||
      results.length ||
      reference ||
      (scope === '全部' && !sector && !active)
    )
      return 0
    return stockSearch(book.directory, {
      query,
      fromTower,
      order: 'stable',
      sector: '',
      scope: '全部',
      stars: [],
    })(book).length
  }, [
    loading,
    totalReady,
    results.length,
    reference,
    scope,
    sector,
    active,
    book,
    query,
    fromTower,
  ])
  const scroll = useRef<HTMLDivElement>(null)
  const restored = useRef(!initialPoint)
  useLayoutEffect(() => {
    const el = scroll.current
    if (!el || !totalReady || loading) return

    function remember() {
      if (el)
        cursor.current = {
          query,
          scope,
          sector,
          order,
          at: page,
          facet: active,
          scrollTop: el.scrollTop,
        }
    }
    const connect = () => {
      if (!restored.current) {
        el.scrollTop = initialPoint?.scrollTop ?? 0
        restored.current = true
      }
      remember()
      el.addEventListener('scroll', remember)
    }
    // Wait until same-document navigation and modal focus have both finished.
    const frame = restored.current ? undefined : requestAnimationFrame(connect)
    if (frame === undefined) connect()
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      el.removeEventListener('scroll', remember)
    }
  }, [cursor, initialPoint, query, scope, sector, order, page, active, totalReady, loading])
  const refresh = async (item: WorldItem, personal: boolean | 'intraday' = false) => {
    if (request.current) return

    const noPrint = info?.stockDay && zeroTurnoverOn(item, info.stockDay)
    const controller = new AbortController()
    request.current = controller
    wait(item.id)
    tell('正在查询 ' + item.symbol + '…')
    try {
      const result = personal
        ? await personalSnapshot(item, controller.signal, personal === 'intraday')
        : await stockSnapshot(item, 'public', controller.signal)
      if (controller.signal.aborted) return
      const row = result.quote
      tell(
        item.symbol +
          ' · ' +
          ('preserved' in result && result.preserved
            ? '延迟快照 ' +
              displayPrice(row.price) +
              ' ' +
              item.currency +
              ' · ' +
              row.timestamp.slice(11, 19) +
              ' UTC，已保留原报价'
            : later(item, row)
              ? row.source +
                ' · ' +
                displayPrice(row.price) +
                ' ' +
                item.currency +
                ('ignoredUnopened' in result && result.ignoredUnopened
                  ? ' · 已跳过未开市的重复记录，采用 ' + row.timestamp.slice(0, 10) + ' 收盘'
                  : '')
              : '返回记录较旧或未通过核验，已保留原报价'),
      )
    } catch (error) {
      if (!controller.signal.aborted)
        tell(
          noPrint
            ? item.symbol + ' · 该日成交量为零，已保留缺价说明'
            : stockProblem(error, '暂时无法核实，请稍后再试', item.symbol + ' · '),
        )
    } finally {
      if (!controller.signal.aborted) {
        if (personal === 'intraday') expand(false)
        wait('')
        request.current = undefined
      }
    }
  }
  const day = info?.stockDay
  const eligible = useMemo(
    () => (day ? book.items.filter((i) => !i.quote && canCheckSnapshot(i, day)).length : 0),
    [book.items, day],
  )
  const requestedSymbol = query.trim().toUpperCase()
  const single = useMemo(
    () =>
      day && requestedSymbol
        ? book.items.find((i) => i.symbol === requestedSymbol && canCheckSnapshot(i, day))
        : undefined,
    [book.items, day, requestedSymbol],
  )
  const supplement = async (item?: WorldItem) => {
    if (request.current || !day || (market !== 'HK' && market !== 'US')) return
    const controller = new AbortController()
    request.current = controller
    wait('extension')
    tell('正在向腾讯财经核对' + (item?.symbol ?? venue[market] + '公开目录缺价') + '…')
    try {
      const result = await supplementStocks(market, controller.signal, item)
      if (controller.signal.aborted) return
      const q = result.accepted[0]
      tell(
        item
          ? item.symbol +
              ' · ' +
              (q
                ? '快照 ' + displayPrice(q.price) + ' ' + item.currency
                : '无更新或未通过核验，已保留原记录')
          : (result.partial ? '部分完成 · ' : '') +
              '核查 ' +
              result.attempted +
              ' 项，补回 ' +
              result.accepted.length +
              ' 项' +
              (result.partial ? '，请在一分钟后继续核查' : '，已保留未核实记录'),
      )
      if (q) {
        expand(false)
        if (!item) {
          setQuery('')
          filter('有报价')
          group('')
          setFacet('source:' + q.source)
          jump()
        }
      }
    } catch (e) {
      if (!controller.signal.aborted)
        tell(
          e instanceof Error && e.name === 'Error' ? e.message : '扩展快照暂不可用，已保留原记录',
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
    <section
      className={phoneBuild ? 'stock-table phone-book' : 'stock-table'}
      data-testid="stock-table"
    >
      <div className="stk-line">
        <div className="stk-tabs" role="group" aria-label="股票市场">
          {(['US', 'HK', 'CN'] as const).map((m) => (
            <button key={m} aria-pressed={m === market} onClick={() => changeMarket(m)}>
              {venue[m]}
            </button>
          ))}
        </div>
        <button
          className={'stk-refresh' + (destination ? ' stk-tower' : '')}
          onClick={() => {
            if (cursor.current && scroll.current && restored.current)
              cursor.current = { ...cursor.current, scrollTop: scroll.current.scrollTop }
            landmarks(destination?.id)
          }}
          data-testid="stock-landmarks"
          aria-label={destination ? '在市值 500 定位 ' + destination.symbol + ' 的建筑' : undefined}
          title={
            lookup
              ? '返回市值街区，继续查看 ' + lookup.symbol
              : destination
                ? '打开 ' + destination.symbol + ' 所在的市值 500 街区，查看收盘快照'
                : undefined
          }
        >
          {lookup ? '返回市值 500' : destination ? '定位大楼' : '市值 500'}
        </button>
        {!phoneBuild && (
          <span className="stk-state">
            {awaitingDirectory
              ? '正在读取' + venue[market] + '目录'
              : (record.error ? '连接中断' : loading ? '正在同步' : '已读取') +
                ' · ' +
                total.toLocaleString('zh-CN') +
                ' 个股票柜台'}
          </span>
        )}
        {(!phoneBuild || !!record.error) && (
          <button
            className="stk-refresh"
            onClick={retry}
            aria-label="重新读取股票目录"
            title={phoneBuild ? '重新读取手机目录' : '重新向本机网关读取目录'}
          >
            <RefreshCw size={15} />
            同步
          </button>
        )}
      </div>
      {phoneBuild ? (
        <div className="phone-banner">
          <strong>精选 {total} 只</strong>
          <span>
            已核对 <b>{book.priced}</b> 只 ·{' '}
            {total ? ((book.priced / total) * 100).toFixed(2) : '—'}%
          </span>
          {groupAction}
        </div>
      ) : (
        <div className="stk-summary">
          <div>
            <strong>{total ? ((book.priced / total) * 100).toFixed(2) + '%' : '—'}</strong>{' '}
            报价覆盖率
          </div>
          <span>
            有报价 <b>{awaitingDirectory ? '—' : book.priced}</b>
          </span>
          <span>
            其中日线参考 <b>{awaitingDirectory ? '—' : book.daily}</b>
          </span>
          <span>
            缺价 <b>{awaitingDirectory ? '—' : book.missing}</b>
          </span>
          {groupAction}
          <div className="stk-progress">
            <i style={{ width: (total ? (100 * book.priced) / total : 0) + '%' }} />
          </div>
        </div>
      )}
      <div className="stk-line stk-tools">
        <label>
          <Search size={15} />
          <input
            ref={input}
            type="search"
            autoComplete="off"
            aria-label="搜索全部股票"
            value={query}
            placeholder={phoneBuild ? '代码或公司名称' : '代码、公司、行业或 ISIN'}
            onChange={(e) => {
              setQuery(e.target.value)
              jump()
            }}
          />
        </label>
        {phoneBuild && market !== 'CRYPTO' && (
          <DirectoryButton key={market} market={market} initial={query} />
        )}
        <div className="stk-tabs" role="group" aria-label="报价状态">
          {scopes.map((s) => (
            <button
              key={s}
              aria-pressed={scope === s}
              onClick={() => {
                filter(s)
                setFacet('')
                jump()
              }}
            >
              {phoneBuild && s === '缺价' ? '待查' : s}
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
          {!phoneBuild && (
            <>
              <option value="gainers">涨幅优先</option>
              <option value="losers">跌幅优先</option>
              <option value="cap">市值优先</option>
            </>
          )}
        </select>
      </div>
      {phoneBuild ? (
        <div className="phone-hint" role="status">
          {feedback ? (
            <StockNotice text={feedback} />
          ) : book.priced ? (
            '点公司或价格查看建筑和图表。'
          ) : (
            '查报价只发送该股票代码，每分钟最多两次。'
          )}
        </div>
      ) : (
        <div className="stk-line stk-evidence">
          <select
            value={active}
            aria-label="报价来源或缺价原因"
            onChange={(e) => {
              setFacet(e.target.value)
              jump()
            }}
          >
            <option value="">全部来源与原因 · {matching.length}</option>
            {facets.sources.length > 0 && (
              <optgroup label="报价来源">
                {facets.sources.map(([name, n]) => (
                  <option value={'source:' + name} key={name}>
                    {name} · {n}
                  </option>
                ))}
              </optgroup>
            )}
            {facets.gaps.length > 0 && (
              <optgroup label="缺价原因">
                {facets.gaps.map(([name, n]) => (
                  <option value={'gap:' + name} key={name}>
                    {name} · {n}
                  </option>
                ))}
              </optgroup>
            )}
            {facets.historical > 0 && (
              <option value="prior">缺价但有历史成交 · {facets.historical}</option>
            )}
          </select>
          {facets.historical > 0 && (
            <button
              className="stk-prior"
              aria-pressed={active === 'prior'}
              onClick={() => {
                setFacet(active === 'prior' ? '' : 'prior')
                jump()
              }}
            >
              历史成交 {facets.historical}
            </button>
          )}
          {day && (market === 'US' || market === 'HK') && (
            <button
              className="stk-prior stk-more"
              onClick={() => expand(!expanded)}
              aria-expanded={expanded}
              aria-controls="stk-check"
            >
              扩展快照
            </button>
          )}
          <span>
            {phoneBuild
              ? '点查报价获取公开日线，点击已有报价的公司返回街区。'
              : active === 'prior'
                ? '历史成交不计入现价、楼高或估值。'
                : info?.personalQuote
                  ? (market === 'US'
                      ? '输入完整美股代码，展开快照可跟踪成交。'
                      : '输入完整港股代码，展开快照可查盘中报价。') + '个人查询使用账户额度。'
                  : market === 'HK'
                    ? '历史成交单列，零成交不作现价。'
                    : '选择来源或缺价原因，查看对应股票。'}
          </span>
        </div>
      )}
      {expanded && day && (market === 'US' || market === 'HK') && (
        <div id="stk-check" className="stk-batch">
          <div>
            <strong>腾讯财经 · 延迟快照</strong> {day}
            <p>
              请确认有权使用。只查公开目录中的缺价，每批最多 300
              个代码，不发送持仓或筛选条件。无需密钥。
              {!single &&
                (market === 'US'
                  ? ' 搜索完整代码可单查，如 AAPL。'
                  : ' 搜索完整代码可单查，如 0700.HK。')}
            </p>
          </div>
          <div className="stk-actions">
            {single && (
              <button
                className="stk-prior"
                disabled={!!busy || loading}
                onClick={() => void supplement(single)}
              >
                只查 {single.symbol}
              </button>
            )}
            <button
              className="stk-prior"
              disabled={!!busy || loading || !eligible}
              onClick={() => void supplement()}
            >
              {busy === 'extension' ? '正在核查…' : '核查缺价'}
            </button>
          </div>
          {single && info?.personalQuote === 'Finnhub' && !loading && (
            <StockStream
              key={single.id + ':' + info.cursor}
              symbol={single.symbol}
              id={single.id}
              cursor={info.cursor}
            />
          )}
          {single && info?.personalQuote === 'EODHD' && !loading && (
            <div className="stk-stream">
              <button
                className="stk-prior"
                disabled={!!busy}
                onClick={() => void refresh(single, 'intraday')}
              >
                EODHD 快照 · {single.symbol}
              </button>
              <span>查询个人账户的延迟快照，只提交该港元代码并使用一次查询额度。</span>
            </div>
          )}
        </div>
      )}
      {record.error && (
        <p className="stk-warn">
          {record.error}
          {total ? ' · 正在显示上次同步的数据' : ''}
        </p>
      )}
      <div className="stk-scroll" ref={scroll}>
        {reference && (
          <div className="stk-help">
            <strong>{reference.symbol} · 只读挂牌</strong>
            <span>可在图鉴按需查美元日线。只读挂牌不计入持仓和股票报价覆盖率。</span>
            <button type="button" onClick={() => landmarks(reference.id)}>
              在图鉴查看 {reference.symbol}
            </button>
            {visible.length > 0 && <small>下方是其他匹配的股票</small>}
          </div>
        )}
        {phoneBuild ? (
          visible.map((item) => (
            <QuoteRow
              key={item.id}
              item={item}
              selected={selected === item.id}
              quote={book.prices.get(item.id)}
              starred={stars.includes(item.id)}
              toggle={() => toggle(item.id)}
              busy={busy}
              refresh={() => void refresh(item)}
              choose={choose}
              format={displayPrice}
            />
          ))
        ) : (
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
                const prior = priorPrint(i)
                const noTrade = !!info?.stockDay && zeroTurnoverOn(i, info.stockDay)
                const personal =
                  !q &&
                  !loading &&
                  !noTrade &&
                  info?.personalQuote &&
                  supportsPersonalQuote(i) &&
                  (!info.intradayOnly || (!!day && canCheckSnapshot(i, day)))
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
                          disabled={!target && (!!busy || loading)}
                        >
                          {i.symbol}
                          <small>{i.name}</small>
                        </button>
                      </div>
                    </th>
                    <td>
                      {q ? displayPrice(q.price) : '—'}
                      <small>{i.currency}</small>
                    </td>
                    <td className={sign(q?.change ?? NaN)}>{pct(q?.change ?? NaN)}</td>
                    <td>{Number.isFinite(q?.volume) ? compact(q!.volume!) : '—'}</td>
                    <td>{Number.isFinite(q?.marketCap) ? compact(q!.marketCap!) : '—'}</td>
                    <td>
                      {q ? (
                        <>
                          {q.source}
                          {q.source === 'AlphaDojo · 港股名义收市参考' && (
                            <small className="stk-warn">名义收市价，可能超出成交区间</small>
                          )}
                          {q.source === 'AlphaDojo · 美股独立日线收盘' &&
                            !Number.isFinite(q.change) && (
                              <small className="stk-warn">前收口径不同，仅列收盘价与成交量</small>
                            )}
                          <small>
                            {daily
                              ? q.timestamp.slice(0, 10) + ' · 交易日'
                              : q.timestamp.slice(0, 19).replace('T', ' ') +
                                ' UTC · ' +
                                (q.source === 'Finnhub · 逐笔成交'
                                  ? '成交时间'
                                  : q.mode === 'live'
                                    ? '实时'
                                    : '延迟')}
                          </small>
                          {target && daily && <TableTrace quote={target} compact />}
                        </>
                      ) : (
                        <>
                          <span className="stk-warn">{stockGap(i)}</span>
                          {i.hkIndication && i.currency === 'HKD' && i.market === 'HK' && (
                            <small>
                              {i.hkIndication.date} · 来源记录 {displayPrice(i.hkIndication.price)}{' '}
                              HKD（不计价）
                            </small>
                          )}
                          {prior && (
                            <small className="stk-history">
                              历史成交 · <time dateTime={prior.date}>{prior.date}</time> ·{' '}
                              {displayPrice(prior.price)} HKD
                            </small>
                          )}
                        </>
                      )}
                    </td>
                    <td>
                      <button
                        className="stk-fetch"
                        disabled={!!busy || loading}
                        aria-label={'查询报价 ' + i.symbol}
                        onClick={() => void refresh(i)}
                      >
                        {busy === i.id ? '核验中' : '查报价'}
                      </button>
                      {personal && (
                        <button
                          className="stk-personal"
                          disabled={!!busy}
                          aria-label={'用' + info.personalQuote + '核查 ' + i.symbol}
                          onClick={() => void refresh(i, info.intradayOnly ? 'intraday' : true)}
                        >
                          {info.personalQuote}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {!visible.length && !reference && (
          <div className="stk-empty stk-help">
            {awaitingDirectory ? (
              <span className="stk-loading" role="status">
                <span aria-hidden="true" className="stk-loading-grid">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <strong>正在读取{venue[market]}挂牌目录</strong>
                <span>
                  {market === 'HK' ? '首次读取可能需要一两分钟。' : '正在核对挂牌名单和报价。'}
                  可以先输入代码，目录到达后自动筛选。
                </span>
              </span>
            ) : (
              <span role="status">
                {loading
                  ? '正在核对挂牌名单和报价…'
                  : !total
                    ? phoneBuild
                      ? '手机精选目录未载入，请重新读取目录。'
                      : '未读到股票名单，请检查本机网关或重试。'
                    : hiddenCount
                      ? '当前筛选隐藏了 ' + hiddenCount + ' 只匹配的股票。'
                      : phoneBuild
                        ? '在' +
                          venue[market] +
                          '精选的 ' +
                          total +
                          ' 只股票中未找到匹配项。点「扩大搜索」可查公开目录，也可以核对市场或代码。'
                        : fromTower && !book.directory.listings.has(fromTower)
                          ? '这份行情目录没有该挂牌，可能发生更名、转板或退市。请核对代码，未使用同名股票替代。'
                          : '没有符合条件的股票'}
              </span>
            )}
            {!loading && hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  filter('全部')
                  group('')
                  setFacet('')
                  jump()
                  input.current?.focus({ preventScroll: true })
                }}
              >
                {query.trim() ? '保留搜索词，清除筛选' : '清除筛选'}
              </button>
            )}
            {!loading && total > 0 && !hiddenCount && query.trim() && (
              <button
                type="button"
                onClick={() => {
                  input.current?.focus()
                  input.current?.select()
                }}
              >
                修改搜索词
              </button>
            )}
          </div>
        )}
      </div>
      <div className="stk-line stk-bottom">
        {phoneBuild ? (
          <span>AShareAPI · 日线</span>
        ) : (
          <span aria-live="polite">
            {feedback ? (
              <StockNotice text={feedback} />
            ) : (
              '点代码查看建筑。单股与多股查价共用每分钟两次额度。'
            )}
          </span>
        )}
        <div className="stk-pages">
          <span>{reference && !results.length ? '图鉴 1 项' : results.length + ' 项'}</span>
          {(!phoneBuild || pages > 1) && (
            <>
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
            </>
          )}
        </div>
      </div>
      <details>
        <summary>
          数据范围与更新时间
          <ClockBadge market={market} />
        </summary>
        <p>
          {info?.source || '等待数据源'} · {info?.asOf || '等待更新'}
        </p>
        {phoneBuild ? (
          <p>
            仅统计本机精选股票的有效报价。「扩大搜索」可查更多挂牌，单独显示日线参考，不计入本表或城市估值。
          </p>
        ) : (
          <p>
            仅统计已收到的股票柜台，双柜台分别计数。报价含日线参考、延迟和实时行情。缺价不按零计算。
            {market === 'US' ? '公开源可另读最多 40 MiB 的日线分段，核实缺价股票的收盘价。' : ''}
          </p>
        )}
        <p>
          「查报价」和「多股查价」共用 AShareAPI 免费日线，盘中约每 5
          分钟刷新。每分钟最多查两次，多股查询按返回的日线条数合计。只供个人查阅，可能延迟。
        </p>
        <MarketClocks market={market} />
        {info?.personalQuote && (
          <p>
            个人核查仅在点击对应来源后发出，不自动补查自选或组合。
            {market === 'US'
              ? 'Finnhub 返回美股单股快照，按延迟显示。'
              : 'EODHD 仅在港股收市后核对当日有成交的港元股票，零成交不补价。'}
          </p>
        )}
        {info?.notes.map((v, n) => (
          <p key={n}>{v}</p>
        ))}
      </details>
      {groupOpen && (
        <GroupPicker
          key={market}
          name={venue[market]}
          book={book}
          suggestion={groupView === 'guide' ? draft : undefined}
          close={() => {
            viewGroup('closed')
            requestAnimationFrame(() => groupButton.current?.focus({ preventScroll: true }))
          }}
          choose={choose}
        />
      )}
    </section>
  )
}
