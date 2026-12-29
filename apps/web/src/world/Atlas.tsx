import { supplyFilter, supplyKeys, supplyFilters } from './supply'
import { SupplyHeaders, SupplyCells } from './TokenSupply'
import { CryptoPeriods, periodLabels } from './CryptoPeriods'
import { topicCounts } from './topics'
import { PriorHeaders, PriorCells } from './PriorTrade'
import { EventHeaders, EventCells } from './EventColumns'
import { mapIndustry } from './businessTheme'
import { platformCounts, sharedSymbols } from './mapModel'
import { eventBook, eventFilter, shownEvent, type EventBook } from './marketEvents'
import { useDirectoryBatch } from './useDirectoryBatch'
import { eventsPayload } from './data'
import { noticeTitle } from './ListingNotice'
import { shareMode, ShareHeaders, ShareCells } from './ShareColumns'
import type { Reports } from './filingReport'
import { useFilings } from './FilingPanel'
import { bondDirectory, hkRestrictedCounter, restrictedUSCounter } from '@marketverse/shared'
import { PriceCoverage } from './PriceCoverage'
import {
  priceGroup,
  filingFilter,
  classRows,
  classificationLabels,
  type ClassFilter,
  type PriceFilter,
} from './coverage'
import { gapLabels, gapKeys } from './usGap'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Layers3,
  Map,
  Minus,
  Maximize,
  Minimize,
  Plus,
  RefreshCw,
  Rotate3D,
  Scan,
  Search,
  Star,
  Tags,
  X,
  Info,
  Settings2,
} from 'lucide-react'
import {
  supportsReferenceBars,
  calendarListing,
  filingListing,
  type Market,
  type WorldItem,
  type WorldSource,
} from '@marketverse/shared'
import { investable, quoteFor } from '@marketverse/market-engine'
import type { CameraAction } from '@marketverse/city-engine'
import { cities, markets, pct, sign, usePrefs } from '../state'
import { useStreet } from '../useStreet'
import { Flag, Modal } from '../Controls'
import { Renderer } from '../explore/Renderer'
import { City, StudioTools } from '../explore/View'
import { immersive, useStudio } from '../explore/studio'
import { GrowthContext, growthDate, useAtlasGrowth } from '../growth/store'
import { LongObservation } from '../growth/LongObservation'
import { CalendarNotice } from '../growth/CalendarNotice'
import {
  ranges,
  type CryptoMeasure,
  initial,
  matches,
  countChanges,
  counts,
  type Filters,
  type Order,
} from './mapModel'
import { capCurrency, district, districtCap } from './district'
import { HeatMap } from './HeatMap'
import { useAtlas, updateBlock } from './data'
import { AssetDetail, clock, asPrice, fmt } from './AssetDetail'
import { AtlasInspector, inspectorOrigin } from './AtlasInspector'
import './atlas.css'
import { Lobby, Neighbourhoods } from './Neighbourhoods'

type PageView = 'sectors' | 'map' | 'directory' | 'city'
const choices = [
  ['sectors', '行业', Layers3],
  ['map', '热力图', Map],
  ['directory', '目录', ClipboardList],
  ['city', '城市', Building2],
] as const
const sourceNames: Record<WorldSource, string> = {
  paprika: 'CoinPaprika',
  kraken: 'Kraken 现货',
  public: '默认行情',
  bonds: '沪市债券',
  szbonds: '深市现券',
  file: '本机行情',
  sample: '美股日线试用',
  east: '东方财富授权源',
}
const names: Record<Market, string> = {
  CN: '沪深北市场',
  US: '美国市场',
  HK: '香港市场',
  CRYPTO: '加密市场',
}
const number = (n?: number) => (n ?? 0).toLocaleString('en-US')
const historyUrl = (m: Market, mode: WorldSource) =>
  location.pathname +
  location.search +
  (mode === 'file'
    ? '#atlas-file-'
    : bondDirectory(mode) || mode === 'kraken'
      ? '#atlas-' + mode + '-'
      : '#atlas-') +
  m

function Coverage({
  market,
  source,
  choose,
  close,
}: {
  market: Market
  source: WorldSource
  choose: (s: WorldSource) => void
  close: () => void
}) {
  return (
    <Modal title="数据来源与使用范围" close={close}>
      <Renderer />
      <p>
        只向上游查询公开品种。个人记录保存在本机。进入其他市场、切换数据源或查看某只证券的资料时，数据商可看到相应的市场或代码。
      </p>
      <div className="at-options">
        <button
          aria-pressed={source === 'file'}
          data-testid="source-file"
          onClick={() => choose('file')}
        >
          读取本机行情 CSV
        </button>
        <p>
          在 .env 设置 WORLD_QUOTES_FILE，支持全市场授权文件。只读取本机数据，不查询在线个股资料。
        </p>
        <button aria-pressed={source === 'public'} onClick={() => choose('public')}>
          使用默认行情
        </button>
        <p>
          {market === 'US'
            ? 'Nasdaq Trader 提供上市目录，AlphaDojo 提供部分股票和 ETF 的交易日参考价。EODHD 公开延迟样本和日线限 AAPL、AMZN、TSLA、VTI。'
            : market === 'CRYPTO'
              ? 'CoinLore 按页读取美元报价、24 小时涨跌和可用的行业标签。同步可能需要几分钟。同名代币以编号区分。'
              : market === 'HK'
                ? '公开目录提供部分港股的交易日参考价与近期日线。完整交易所名单与更长的历史需相应授权。'
                : '交易所及公开文件按可用日期提供行情，部分证券只有目录。缺失的行业与价格不会用模拟数据填充。'}
        </p>
        {market === 'CRYPTO' && (
          <>
            <button
              data-testid="source-kraken"
              aria-pressed={source === 'kraken'}
              onClick={() => choose('kraken')}
            >
              Kraken 美元现货
            </button>
            <p>
              只读实时版图。按交易所美元交易对订阅成交更新，不使用密钥。与聚合行情分开，不写入组合。离开约
              20 秒后断开。
            </p>
            <button
              data-testid="source-paprika"
              aria-pressed={source === 'paprika'}
              onClick={() => choose('paprika')}
            >
              个人查阅 · 加载 CoinPaprika
            </button>
            <p>
              独立目录，按项目编号读取行业标签和最多 2,000
              项美元延迟报价。仅供本机个人学习，不能直接用于商业服务或转发数据。与其他目录有重复，不合并报价或持仓。
              <a href="https://coinpaprika.com/api/licensing" rel="noreferrer" target="_blank">
                Powered by CoinPaprika · 使用范围
              </a>
            </p>
          </>
        )}
        {market === 'CN' && (
          <>
            <button
              data-testid="source-bonds"
              aria-pressed={source === 'bonds'}
              onClick={() => choose('bonds')}
            >
              沪市债券目录
            </button>
            <p>
              单独读取上交所债券表。已在默认版图出现的债券也可能列在这里，数量不能相加。仅供浏览，不参与持仓估值。无有效成交时仅保留目录。
            </p>
            <button
              data-testid="source-szbonds"
              aria-pressed={source === 'szbonds'}
              onClick={() => choose('szbonds')}
            >
              深市现券目录
            </button>
            <p>
              读取深交所最近一期已结束交易日的现券汇总。只展示日表内的品种和核实的成交数据，不含上市公司可转债。未列上市状态，不作为在市清单。
            </p>
          </>
        )}
        {market === 'US' && (
          <>
            <button
              data-testid="source-sample"
              aria-pressed={source === 'sample'}
              onClick={() => choose('sample')}
            >
              同意个人试用条款，读取美股日线样本
            </button>
            <p>
              MarketParquet 最新可用日线为拆股复权样本，仅在本机试用，禁止商用或再分发。图表单独读取
              GetMarketHistory 未复权日线，价格口径可能不同。
            </p>
            <p>
              <a
                target="_blank"
                rel="noreferrer"
                href="https://marketparquet.com/guides/free-historical-stock-data"
              >
                样本说明
              </a>{' '}
              ·{' '}
              <a target="_blank" rel="noreferrer" href="https://marketparquet.com/terms">
                使用条款
              </a>{' '}
              ·{' '}
              <a target="_blank" rel="noreferrer" href="https://getmarkethistory.com/docs/terms/">
                日线条款
              </a>
            </p>
          </>
        )}
        {market !== 'CRYPTO' && (
          <>
            <button
              data-testid="source-east"
              aria-pressed={source === 'east'}
              onClick={() => choose('east')}
            >
              我已有书面许可，启用东方财富
            </button>
            <p>
              仅在具有相应许可时启用。可补充部分行业、现价和公司资料。
              <a href="https://about.eastmoney.com/home/legal" target="_blank" rel="noreferrer">
                查看说明
              </a>
            </p>
          </>
        )}
      </div>
    </Modal>
  )
}
function Directory({
  rows,
  availability,
  reports,
  events,
  chosen,
  select,
}: {
  rows: WorldItem[]
  availability: PriceFilter
  reports?: Reports
  events?: EventBook
  chosen: string
  select: (q: WorldItem, trigger: HTMLElement) => void
}) {
  const supply = supplyFilter(availability) ? availability : null
  const periods = availability === 'cryptoMoves'
  const mode = shareMode(availability)
  const prior = availability === 'priorTrade' || availability === 'bjArchive'
  const showEvents = rows.length > 0 && eventFilter(availability) && events
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!document.querySelector('dialog.at-inspector[open]'))
      el.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }, [chosen])
  return (
    <div
      className={
        periods
          ? 'at-table at-period-table'
          : supply
            ? 'at-table at-capital-table at-supply-table'
            : mode || showEvents || prior
              ? 'at-table at-capital-table'
              : 'at-table'
      }
      ref={el}
      role="region"
      tabIndex={-1}
      data-testid="atlas-directory"
      aria-label="证券和加密资产目录"
    >
      <div className="at-colheads">
        <span>名称 / 代码</span>
        <span>行业 / 品种</span>
        {periods ? (
          periodLabels.map((label) => <span key={label}>{label}</span>)
        ) : supply ? (
          <SupplyHeaders filter={supply} />
        ) : prior ? (
          <PriorHeaders mainland={availability === 'bjArchive'} />
        ) : showEvents ? (
          <EventHeaders
            market={rows[0].market}
            amounts={
              availability === 'reportedCash' ||
              availability === 'scripChoice' ||
              availability === 'upcomingEx'
            }
            scheduled={availability === 'upcomingEx'}
            special={availability === 'specialCash'}
          />
        ) : mode ? (
          <ShareHeaders mode={mode} />
        ) : (
          <>
            <span>报价</span>
            <span>涨跌幅</span>
            <span>{rows[0]?.exchange === 'KRAKEN' ? '24h 成交额' : '市值'}</span>
          </>
        )}
      </div>
      {rows.map((q) => (
        <button
          key={q.id}
          data-at-id={q.id}
          aria-pressed={chosen === q.id}
          onClick={(e) => select(q, e.currentTarget)}
        >
          <span>
            <b>{q.symbol}</b>
            {q.nasdaqStatus && (
              <em
                className="at-status-code"
                title={noticeTitle(q)}
                aria-label={'交易所提示 · ' + noticeTitle(q)}
              >
                {q.nasdaqStatus.code}
              </em>
            )}
            <small>{q.name}</small>
          </span>
          <span>
            {q.sector}
            <small>
              {q.usNonCommon
                ? q.category
                : q.fundTheme
                  ? q.category + ' · ' + q.fundTheme
                  : mapIndustry(q) || q.category}
            </small>
          </span>
          {periods ? (
            <CryptoPeriods item={q} />
          ) : supply ? (
            <SupplyCells filter={supply} item={q} />
          ) : prior ? (
            <PriorCells item={q} />
          ) : eventFilter(availability) && events ? (
            <EventCells market={q.market} id={q.id} filter={availability} book={events} />
          ) : mode ? (
            <ShareCells mode={mode} item={q} report={reports?.get(q.id)} />
          ) : (
            <>
              <span>
                {asPrice(q)}
                <small>{q.currency}</small>
              </span>
              <span className={sign(q.quote?.change ?? NaN)}>{pct(q.quote?.change ?? NaN)}</span>
              <span>
                {fmt(q.exchange === 'KRAKEN' ? q.quote?.turnover24h : q.quote?.marketCap)}
              </span>
            </>
          )}
        </button>
      ))}
    </div>
  )
}

export default function Atlas({
  start,
  local,
  bonds,
  kraken,
}: {
  kraken?: boolean
  start: Market | ''
  local: boolean
  bonds?: 'bonds' | 'szbonds'
}) {
  return start ? (
    <MarketAtlas
      start={start}
      initialSource={
        local
          ? 'file'
          : start === 'CN' && bonds
            ? bonds
            : start === 'CRYPTO' && kraken
              ? 'kraken'
              : 'public'
      }
    />
  ) : (
    <Lobby />
  )
}
function MarketAtlas({ start, initialSource }: { start: Market; initialSource: WorldSource }) {
  const [market, marketAs] = useState(start),
    [source, switchTo] = useState<WorldSource>(initialSource)
  const marketTitle =
    source === 'paprika'
      ? 'CoinPaprika 项目'
      : source === 'kraken'
        ? 'Kraken 美元现货'
        : bondDirectory(source)
          ? sourceNames[source] + '目录'
          : names[market]
  const [view, move] = useState<PageView>('sectors')
  const [byCap, setByCap] = useState(false)
  const [filters, setFilters] = useState(initial),
    query = useDeferredValue(filters.query)
  const [size, resize] = useState(25),
    [at, go] = useState(0),
    [chosen, select] = useState('')
  // An implicit first row (including after search, starred filtering or
  // pagination) must not initiate a public company lookup.
  const [consulted, consult] = useState('')
  const [cover, explain] = useState(false),
    [notes, describe] = useState(false)
  const [detail, reveal] = useState(false),
    [expanded, expand] = useState(false)
  const [attempt, retry] = useState(0),
    [notice, say] = useState(''),
    [loading, wait] = useState(false)
  const [action, command] = useState<{ action: CameraAction }>()
  const inside = useStudio(immersive)
  const full = inside || expanded
  const { day, reverse, reduced, labels, stars, high, set, labelLimit, autoEvents, autoFilings } =
    usePrefs()
  const { items, lookup, status, error } = useAtlas(market, source, attempt)
  const sharedCodes = useMemo(
    () => (market === 'CRYPTO' ? sharedSymbols(items) : undefined),
    [items, market],
  )
  const asOf =
    status?.asOf &&
    (source === 'szbonds'
      ? '交易日 · ' + status.asOf.slice(0, 10)
      : '目录时间 · ' + clock(status.asOf))
  const shouldLoadFilings = useMemo(
    () =>
      autoFilings === true &&
      market === 'US' &&
      source === 'public' &&
      items.some((i) => filingListing(i, source)),
    [autoFilings, market, source, items],
  )
  const supportsCalendar = useMemo(
    () =>
      market !== 'CRYPTO' && source === 'public' && items.some((i) => calendarListing(i, source)),
    [market, source, items],
  )
  const control = useFilings(
    market === 'US' && source === 'public' && status && !status.loading ? status.cursor : undefined,
    lookup,
    shouldLoadFilings,
  )
  const filings = control && {
    ...control,
    close: () => {
      control.close()
      if (autoFilings === true) set({ autoFilings: false })
      if (filingFilter(filters.availability)) filter({ availability: 'all' })
    },
  }
  const eventCursor = supportsCalendar && status && !status.loading ? status.cursor : undefined
  const calendar = useDirectoryBatch(
    eventCursor ? market + '/' + eventCursor : undefined,
    async (signal) => {
      if (!eventCursor) throw new Error('请先加载公开市场目录。')
      const value = await eventsPayload(market, eventCursor, signal)
      signal.throwIfAborted()
      return eventBook(value, market, eventCursor, lookup, signal)
    },
    autoEvents === true,
  )
  const events = calendar?.value
  const eventControl = calendar && {
    ...calendar,
    close: () => {
      calendar.close()
      if (autoEvents === true) set({ autoEvents: false })
      if (eventFilter(filters.availability)) filter({ availability: 'all' })
    },
  }
  const reports = control?.reports
  const availability =
    (filingFilter(filters.availability) && !reports) ||
    (eventFilter(filters.availability) && !events)
      ? 'all'
      : filters.availability
  const selection = useMemo(
    () => ({ ...filters, query, availability }),
    [filters, query, availability],
  )
  const found = useMemo(
    () => matches(items, selection, stars, reports, events),
    [items, selection, stars, reports, events],
  )
  const position = chosen ? found.findIndex((q) => q.id === chosen) : -1
  const pages = Math.ceil(found.length / size)
  const page = position >= 0 ? Math.floor(position / size) : Math.max(0, Math.min(pages - 1, at))
  const block = useMemo(() => found.slice(page * size, (page + 1) * size), [found, page, size])
  const current = position >= 0 ? lookup.get(chosen) : block[0]
  const id = current?.id ?? ''
  const tally = useMemo(() => countChanges(found), [found])
  const groups = useMemo(() => classRows(items), [items])
  const buckets = useMemo(
    () => ({
      marketCap: market === 'CRYPTO' ? ranges(items, 'marketCap') : [],
      turnover24h: market === 'CRYPTO' ? ranges(items, 'turnover24h') : [],
      category: counts(items, 'category'),
      topic: market === 'CRYPTO' ? topicCounts(items) : [],
      platform: market === 'CRYPTO' ? platformCounts(items) : [],
      fundTheme:
        market === 'CN' && (filters.sector || filters.category || availability === 'fundNames')
          ? counts(
              items.filter(
                (i) =>
                  (!filters.category || i.category === filters.category) &&
                  (!filters.sector || i.sector === filters.sector),
              ),
              'fundTheme',
            )
          : [],
      feeds: [...new Set(items.filter((i) => i.quote).map(priceGroup))],
      venue: counts(items, 'board'),
      sector: counts(items, 'sector'),
      industry: filters.sector
        ? counts(
            items.filter((q) => q.sector === filters.sector),
            'industry',
          )
        : [],
    }),
    [items, filters.sector, filters.category, market, availability],
  )
  const quotes = useMemo(
    () =>
      view === 'sectors'
        ? []
        : block
            .filter(investable)
            .filter((i) => i.quote)
            .map(quoteFor),
    [block, view],
  )
  const feeds = useMemo(
    () => ({
      [market]: {
        rows: quotes,
        connection: error
          ? ('Offline' as const)
          : status?.stream === 'retrying'
            ? ('Reconnecting' as const)
            : ('Connected' as const),
      },
    }),
    [quotes, market, error, status?.stream],
  )
  const { models, send, longTerm, setLongTerm } = useAtlasGrowth(quotes, feeds)
  const growth = models.get(id)
  const since = growthDate(growth)
  const capView = view === 'city' && byCap
  const canCompareCaps = useMemo(
    () => view === 'city' && items.some((item) => districtCap(item) !== undefined),
    [items, view],
  )
  const missingCaps = useMemo(
    () => (capView ? block.filter((item) => districtCap(item) === undefined).length : 0),
    [block, capView],
  )
  const street = useMemo(() => district(block, models, capView), [models, block, capView])
  const towers = useStreet(street)
  const currentCap = capView && current ? districtCap(current) : undefined
  const districtName = filters.fundTheme
    ? filters.fundTheme + ' · ' + (filters.category || '基金')
    : filters.industry || filters.sector
  const filter = (f: Partial<Filters>) => {
    if (f.sector !== undefined && !f.sector && view === 'city') move('sectors')
    setFilters((s) => ({
      ...s,
      ...(s.availability === 'cryptoMoves' &&
      f.availability !== undefined &&
      f.availability !== 'cryptoMoves' &&
      /^(hour|week)/.test(s.order)
        ? { order: 'stable' as const }
        : {}),
      ...(f.sector !== undefined ? { industry: '' } : {}),
      ...(f.category !== undefined ||
      (f.availability !== undefined && !s.category && !s.sector) ||
      (f.sector !== undefined && f.sector !== s.sector && s.sector !== '')
        ? { fundTheme: '' }
        : {}),
      ...f,
    }))
    jump(0)
  }
  const jump = (p: number) => {
    go(p)
    select('')
    consult('')
    reveal(false)
    say('')
    command({ action: 'reset' })
  }
  const origin = useRef<ReturnType<typeof inspectorOrigin>>(undefined)
  const lastTarget = useRef<EventTarget | null>(null)
  const pick = useCallback(
    (q: WorldItem, trigger?: HTMLElement) => {
      origin.current = inspectorOrigin(
        q.id,
        trigger ?? lastTarget.current ?? document.activeElement,
      )
      select(q.id)
      consult(q.id)
      reveal(true)
      if (view === 'city') command({ action: 'focus' })
    },
    [view],
  )
  const onTower = useCallback((id: string) => {
    origin.current = inspectorOrigin(id, lastTarget.current ?? document.activeElement)
    select(id)
    consult(id)
    reveal(true)
  }, [])
  const inspector = useRef<HTMLDivElement>(null)
  const enter = (sector: string, q?: WorldItem) => {
    if (!sector) return
    // The entry button is below the quote. Surface the selected asset and its basis again.
    inspector.current?.scrollTo({ top: 0, behavior: 'instant' })
    filter({
      sector,
      ...(q ? { query: '', industry: filters.sector === sector ? filters.industry : '' } : {}),
    })
    move('city')
    if (q) {
      select(q.id)
      if (consulted === q.id) consult(q.id)
      command({ action: 'focus' })
    }
  }
  const allSectors = () => {
    filter({ sector: '', query: '', fundTheme: '' })
    move('sectors')
    expand(false)
  }
  const navigate = (m: Market, mode: WorldSource) => {
    if (m !== market || mode !== source) {
      setByCap(false)
      control?.close()
      calendar?.close()
    }
    move('sectors')
    marketAs(m)
    switchTo(mode)
    filter(initial)
    explain(false)
    describe(false)
    window.history.replaceState(null, '', historyUrl(m, mode))
  }
  const refreshing = useRef<AbortController | undefined>(undefined)
  useEffect(() => {
    wait(false)
    return () => refreshing.current?.abort()
  }, [market, source])
  const update = useCallback(
    async (q: WorldItem[], auto = false) => {
      if (!q.length || (refreshing.current && !refreshing.current.signal.aborted)) return
      const request = new AbortController()
      refreshing.current = request
      if (!auto) {
        wait(true)
        say('')
      }
      try {
        const n = await updateBlock(market, source, q, request.signal)
        if (!auto && !request.signal.aborted)
          say('本次返回 ' + n + ' / ' + q.length + ' 项报价，较旧的报价不会覆盖新值。')
      } catch (e) {
        if (!auto && !request.signal.aborted)
          say(e instanceof Error && e.name === 'Error' ? e.message : '本次查询没有返回报价')
      } finally {
        if (!request.signal.aborted) {
          refreshing.current = undefined
          wait(false)
        }
      }
    },
    [market, source],
  )
  const visible = useRef(block)
  useEffect(() => {
    visible.current = block
  }, [block])
  useEffect(() => {
    if (
      market !== 'CRYPTO' ||
      !status?.canRefresh ||
      status.loading ||
      view !== 'city' ||
      filters.stars ||
      filters.query
    )
      return
    const timer = setInterval(() => {
      if (!document.hidden) void update(visible.current.slice(0, 100), true)
    }, 65000)
    return () => clearInterval(timer)
  }, [market, status?.canRefresh, status?.loading, view, filters.stars, filters.query, update])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || inside) return
      if (e.key === 'Escape') {
        if (expanded) expand(false)
        else reveal(false)
      }
      if (
        e.key === '/' &&
        e.target instanceof HTMLElement &&
        !e.target.matches('input,select,textarea')
      ) {
        e.preventDefault()
        document.getElementById('atlas-search')?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [expanded, inside])
  const controls = (
    key: 'category' | 'venue' | 'sector' | 'industry' | 'fundTheme' | 'platform' | 'topic',
    label: string,
  ) =>
    (buckets[key].length > 0 || !!filters[key]) && (
      <select
        aria-label={label}
        value={filters[key]}
        onChange={(e) => filter({ [key]: e.target.value })}
      >
        <option value="">{label}</option>
        {filters[key] && !buckets[key].some(([k]) => k === filters[key]) && (
          <option value={filters[key]}>{filters[key]} · 0</option>
        )}
        {buckets[key].map(([k, n]) => (
          <option key={k} value={k}>
            {k} · {number(n)}
          </option>
        ))}
      </select>
    )
  const band = (key: CryptoMeasure, title: string) => (
    <select
      aria-label={title}
      title={title}
      value={filters[key]}
      onChange={(e) => filter({ [key]: e.target.value })}
    >
      <option value="">{title}</option>
      {key === 'turnover24h' && (
        <option value="positive">
          全部正成交额 ·{' '}
          {number(
            buckets[key].reduce(
              (sum, r) => sum + (!['missing', 'zero'].includes(r.id) ? r.count : 0),
              0,
            ),
          )}
        </option>
      )}
      {buckets[key].map(({ id, label, count }) => (
        <option key={id} value={id}>
          {label} · {number(count)}
        </option>
      ))}
    </select>
  )
  const candidates = (block.length <= 100 ? block : current ? [current] : []).filter(
    (i) =>
      !hkRestrictedCounter(i) &&
      !restrictedUSCounter(i) &&
      (i.kind !== 'security' || (source === 'east' && i.market !== 'CN')),
  )
  const permitted = status?.refreshSymbols
  const queryBlock = permitted ? candidates.filter((i) => permitted.includes(i.symbol)) : candidates
  const reference = !!(current && status?.referenceBars && supportsReferenceBars(current))
  const history =
    !!current &&
    !hkRestrictedCounter(current) &&
    !restrictedUSCounter(current) &&
    (reference ||
      (!!status?.canHistory &&
        (!status.referenceBars || (!!current && !!permitted?.includes(current.symbol)))))
  const info = error
    ? '连接中断'
    : status?.stream === 'retrying'
      ? '正在重连'
      : status?.stream === 'live'
        ? status.loading
          ? '订阅中'
          : '实时推送'
        : status?.loading || !status
          ? '正在同步'
          : status.partial
            ? '部分覆盖'
            : '本批已读完'
  return (
    <GrowthContext.Provider value={models}>
      <main
        className={[
          'app atlas',
          view === 'sectors' ? 'by-sector' : '',
          reverse ? 'reverse' : '',
          day ? 'day' : '',
          reduced ? 'reduced' : '',
          full ? 'at-full' : '',
          inside ? 'immersive' : '',
          detail ? 'at-show' : '',
        ].join(' ')}
      >
        <div className="at-top">
          <button
            title={view === 'city' ? '返回行业选择' : '返回市场选择'}
            className="at-back"
            onClick={() => {
              if (view === 'city') allSectors()
              else location.hash = 'atlas'
            }}
          >
            <ArrowLeft size={17} />
            <img src="/mark.svg" width={27} alt="" />
            <b>全市场版图</b>
          </button>
          <div className="at-markets">
            {markets.map((m) => (
              <button
                data-testid={'atlas-' + m}
                key={m}
                aria-pressed={m === market}
                onClick={() => {
                  if (
                    m !== market ||
                    bondDirectory(source) ||
                    source === 'kraken' ||
                    source === 'paprika'
                  )
                    navigate(m, source === 'file' ? 'file' : 'public')
                }}
              >
                <Flag market={m} />
                {cities[m][0]}
              </button>
            ))}
          </div>
          <label className="at-search">
            <Search size={15} />
            <input
              id="atlas-search"
              value={filters.query}
              placeholder="搜索代码、公司、行业或 ISIN"
              aria-label="搜索全市场目录"
              onChange={(e) => {
                filter({ query: e.target.value })
                if (view === 'sectors' && e.target.value.trim()) move('directory')
              }}
            />
            {filters.query ? (
              <button title="清空搜索" onClick={() => filter({ query: '' })}>
                <X size={14} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </label>
          <button
            className="at-src"
            data-testid="atlas-source"
            onClick={() => explain(true)}
            title="切换数据源"
          >
            <Settings2 size={16} />
            {sourceNames[source]}
          </button>
        </div>
        <div className="at-strip">
          <div className="at-caption">
            <h1>{marketTitle}</h1>
            <button
              className="at-status"
              title="查看数据来源和缺口"
              data-testid="atlas-info"
              onClick={() => describe(true)}
            >
              <i className={error || status?.partial ? 'partial' : ''} />
              <span>
                {info}
                {market === 'CN' && <CalendarNotice compact />}
              </span>
              <Info size={13} />
            </button>
          </div>
          <button
            type="button"
            className="at-stats"
            data-testid="atlas-counts"
            onClick={() => describe(true)}
            title="按来源查看报价和缺口"
          >
            <span>
              收录<b>{number(items.length)}</b>
              {status?.expected && status.expected !== items.length && (
                <small> / {number(status.expected)}</small>
              )}
            </span>
            <span>
              有报价<b>{number(status?.priced)}</b>
            </span>
            <span>
              已归类<b>{number(status?.classified)}</b>
            </span>
          </button>
          <div className="at-tabs">
            {choices.map(([key, title, Icon]) => (
              <button
                key={key}
                data-testid={'view-' + key}
                aria-pressed={view === key}
                disabled={key === 'city' && !filters.sector && (view === 'sectors' || !current)}
                title={
                  key === 'city' && view === 'sectors' && !filters.sector
                    ? '选择行业后进入城市'
                    : undefined
                }
                onClick={() => {
                  if (key === 'sectors') allSectors()
                  else if (key === 'city') {
                    if (filters.sector) move('city')
                    else if (current && view !== 'sectors') enter(current.sector, current)
                  } else move(key)
                  reveal(false)
                  if (key !== 'city') command({ action: 'reset' })
                }}
              >
                <Icon size={15} />
                {title}
              </button>
            ))}
          </div>
        </div>
        <div className="at-filter">
          {market === 'CRYPTO' && source === 'public' && (
            <button
              type="button"
              data-testid="open-paprika"
              className="at-bonds"
              onClick={() => explain(true)}
            >
              更多加密项目
            </button>
          )}
          {source === 'paprika' && (
            <>
              <button
                type="button"
                data-testid="return-aggregate"
                className="at-bonds"
                onClick={() => navigate('CRYPTO', 'public')}
              >
                返回全球聚合
              </button>
              <a
                className="at-paprika"
                href="https://coinpaprika.com/"
                rel="noreferrer"
                target="_blank"
              >
                Powered by CoinPaprika
              </a>
            </>
          )}
          {market === 'CRYPTO' && (source === 'public' || source === 'kraken') && (
            <button
              type="button"
              data-testid="switch-kraken"
              className="at-bonds"
              onClick={() => navigate('CRYPTO', source === 'kraken' ? 'public' : 'kraken')}
            >
              {source === 'kraken' ? '返回全球聚合' : 'Kraken 实时现货'}
            </button>
          )}
          {market === 'CN' && (source === 'public' || bondDirectory(source)) && (
            <>
              <button
                className="at-bonds"
                data-testid="switch-bonds"
                onClick={() => navigate('CN', bondDirectory(source) ? 'public' : 'bonds')}
              >
                {bondDirectory(source) ? '返回沪深北' : '沪市债券目录'}
              </button>
              <button
                className="at-bonds"
                data-testid="switch-venue"
                onClick={() => navigate('CN', source === 'szbonds' ? 'bonds' : 'szbonds')}
              >
                {source === 'szbonds' ? '沪市债券目录' : '深市现券目录'}
              </button>
            </>
          )}
          {!bondDirectory(source) &&
            (market !== 'CRYPTO' || buckets.venue.length > 1) &&
            controls('venue', '所有板块')}
          {!bondDirectory(source) &&
            (market !== 'CRYPTO' || buckets.category.length > 1) &&
            controls('category', '所有品种')}
          {market === 'CRYPTO' && source !== 'kraken' && band('marketCap', '市值（美元）')}
          {market === 'CRYPTO' && band('turnover24h', '24h 成交额（美元）')}
          {controls('sector', '所有行业')}
          {controls('industry', '细分行业')}
          {controls('fundTheme', '基金名称主题')}
          {controls('topic', '项目特征')}
          {controls('platform', '平台标签')}
          <select
            value={filters.order}
            aria-label="排序"
            onChange={(e) => filter({ order: e.target.value as Order })}
          >
            <option value="stable">
              {availability === 'upcomingPay'
                ? '派发日 ↑'
                : availability === 'upcomingEx'
                  ? '预计除息日 ↑'
                  : eventFilter(availability)
                    ? '除息日 ↓'
                    : '默认顺序'}
            </option>
            <option value="code">代码顺序</option>
            {source !== 'kraken' && <option value="cap">市值 ↓（分币种）</option>}
            {market === 'CRYPTO' && <option value="turnover">24h 成交额 ↓</option>}
            {availability === 'cryptoMoves' && (
              <>
                <option value="hourUp">1 小时涨幅优先</option>
                <option value="hourDown">1 小时跌幅优先</option>
              </>
            )}
            <option value="gainers">
              {availability === 'cryptoMoves' ? '24 小时涨幅优先' : '涨幅优先'}
            </option>
            <option value="losers">
              {availability === 'cryptoMoves' ? '24 小时跌幅优先' : '跌幅优先'}
            </option>
            {availability === 'cryptoMoves' && (
              <>
                <option value="weekUp">7 天涨幅优先</option>
                <option value="weekDown">7 天跌幅优先</option>
              </>
            )}
          </select>
          <select
            aria-label="报价范围"
            className={availability === 'all' ? '' : 'at-active-feed'}
            value={availability}
            onChange={(e) => filter({ availability: e.target.value as PriceFilter })}
          >
            <option value="all">全部报价状态</option>
            <option value="priced">仅有报价</option>
            <option value="missing">仅缺报价</option>
            {market === 'CRYPTO' &&
              (source === 'public' || source === 'kraken' || source === 'paprika') && (
                <optgroup label="有报价的项目">
                  {source !== 'kraken' && <option value="cryptoMoves">多周期涨跌</option>}
                  <option value="cryptoChange">有 24h 涨跌幅</option>
                  <option value="cryptoNoChange">未提供 24h 涨跌幅</option>
                </optgroup>
              )}
            {market === 'CRYPTO' && source === 'public' && (
              <optgroup label="代币供应">
                {supplyKeys.map((key) => (
                  <option key={key} value={key}>
                    {supplyFilters[key][0]}
                  </option>
                ))}
              </optgroup>
            )}
            {market === 'US' && source === 'public' && (
              <optgroup label="缺价原因">
                {gapKeys.map((reason) => (
                  <option key={reason} value={'gap:' + reason}>
                    {gapLabels[reason][0]}
                  </option>
                ))}
              </optgroup>
            )}
            {market === 'CN' && source === 'public' && (
              <option value="bjArchive">北交所 · 有历史收盘</option>
            )}
            {market === 'HK' && source === 'public' && (
              <optgroup label="缺价原因">
                <option value="noVolume">成交量为零</option>
                <option value="outsideRange">价格超出区间</option>
                <option value="priorTrade">缺价 · 有历史成交</option>
              </optgroup>
            )}
            {market !== 'CRYPTO' && source === 'public' && (
              <optgroup label="按股本资料">
                <option value="referenceShares">有参考股本</option>
                {market === 'CN' && <option value="bseShares">北交所股本</option>}
                <option value="comparable">股本可对照</option>
                <option value="changed">参考股数有变化</option>
                {reports && (
                  <>
                    <option value="reported">有财报股本</option>
                    <option value="issuedDifference">财报两数不同</option>
                  </>
                )}
              </optgroup>
            )}
            {market === 'US' && source === 'public' && (
              <optgroup label="按证券说明">
                <option value="nasdaqStatus">纳斯达克状态提示</option>
                <option value="usNonCommon">特殊份额及结构化证券</option>
              </optgroup>
            )}
            {events && (
              <optgroup label="按分红记录">
                <option value="events">有除息记录</option>
                <option value="recentEx">近 30 天除息</option>
                <option value="upcomingEx">未来 30 天除息</option>
                <option value="upcomingPay">未来 30 天派发</option>
                {market === 'CN' && <option value="grossCash">有税前每股金额</option>}
                {events.reported > 0 && <option value="reportedCash">有原币每股金额</option>}
                {events.special > 0 && <option value="specialCash">有特别股息</option>}
                {events.scrip > 0 && <option value="scripChoice">可选择以股代息</option>}
                {events.distribution > 0 && <option value="withShares">派现同时送股或转增</option>}
              </optgroup>
            )}
            {(groups.length > 0 || Object.hasOwn(classificationLabels, availability)) && (
              <optgroup label="按分类依据">
                {groups.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
                {Object.hasOwn(classificationLabels, availability) &&
                  !groups.some((g) => g.key === availability) && (
                    <option value={availability}>
                      {classificationLabels[availability as ClassFilter][0]} · 本批暂无
                    </option>
                  )}
              </optgroup>
            )}
            <optgroup label="按数据来源">
              {buckets.feeds.map((feed) => (
                <option key={feed} value={feed}>
                  {feed.slice(5)}
                </option>
              ))}
              {filters.availability.startsWith('feed:') &&
                !buckets.feeds.includes(filters.availability) && (
                  <option value={filters.availability}>
                    {filters.availability.slice(5)} · 本批暂无
                  </option>
                )}
            </optgroup>
          </select>
          <button aria-pressed={filters.stars} onClick={() => filter({ stars: !filters.stars })}>
            <Star size={13} />
            自选
          </button>
          <button className="at-clear" onClick={() => filter(initial)}>
            重置
          </button>
          <div className="at-breadth">
            <span className="up">涨 {number(tally.up)}</span>
            <span className="down">跌 {number(tally.down)}</span>
            <span>平 {number(tally.flat)}</span>
            <span>缺涨跌 {number(tally.blank)}</span>
          </div>
        </div>
        <div className="at-body">
          <div className="at-main">
            {(error ||
              notice ||
              (market === 'US' &&
                source === 'public' &&
                !status?.loading &&
                (status?.priced ?? 0) < 10)) && (
              <div className="at-alert">
                <span>
                  {error || notice || '这批美股只取得少量报价。可试用更多股票和 ETF 的日线。'}
                </span>
                {error ? (
                  <button onClick={() => retry((x) => x + 1)}>重连</button>
                ) : notice ? (
                  <button title="关闭提醒" onClick={() => say('')}>
                    <X size={14} />
                  </button>
                ) : (
                  <button data-testid="try-us" onClick={() => explain(true)}>
                    选择行情
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            )}
            <div
              className="at-stage"
              tabIndex={-1}
              onPointerDownCapture={(event) => {
                lastTarget.current = event.target
              }}
              onClickCapture={(event) => {
                lastTarget.current = event.target
              }}
            >
              {!block.length ? (
                <div className="at-message">
                  <Layers3 size={37} />
                  <b>
                    {!items.length
                      ? error
                        ? '行情不可用'
                        : '正在读取' + names[market] + '目录…'
                      : '没有匹配的资产'}
                  </b>
                  <p>
                    {!items.length
                      ? error ||
                        (status?.stream === 'retrying'
                          ? 'Kraken 连接中断，已清空先前推送。将自动重连，也可返回全球聚合。'
                          : '将按数据源返回的实际范围显示，获取期间可切换市场。')
                      : '可调整行业、板块或搜索词。'}
                  </p>
                  <button
                    className="outline-btn"
                    onClick={() =>
                      items.length
                        ? filter(initial)
                        : error
                          ? retry((x) => x + 1)
                          : (location.hash = '')
                    }
                  >
                    {items.length ? '清除筛选' : error ? '重新连接' : '返回离线城市'}
                  </button>
                </div>
              ) : view === 'sectors' ? (
                <Neighbourhoods
                  items={found}
                  market={market}
                  size={size}
                  enter={(sector) => enter(sector)}
                  showAll={() => move('directory')}
                />
              ) : view === 'map' ? (
                <HeatMap list={found} chosen={id} select={pick} reverse={reverse} />
              ) : view === 'directory' ? (
                <Directory
                  events={events}
                  availability={availability}
                  reports={reports}
                  rows={block}
                  chosen={id}
                  select={pick}
                />
              ) : (
                <>
                  <City
                    name={names[market] + ' · ' + districtName + ' · 第 ' + (page + 1) + ' 区'}
                    priceMode={!capView}
                    capView={capView}
                    towers={towers}
                    scene={market}
                    selected={id}
                    onSelect={onTower}
                    day={day}
                    reverse={reverse}
                    high={high}
                    reduced={reduced}
                    labels={labels}
                    panel={false}
                    labelLimit={Math.min(
                      labelLimit,
                      Math.max(3, Math.ceil(Math.sqrt(block.length))),
                    )}
                    cameraAction={action}
                  />
                  {!inside && (
                    <>
                      <button
                        className="at-zone glass ds-zone"
                        title={'返回行业列表 · ' + districtName}
                        onClick={allSectors}
                        data-testid="district-back"
                      >
                        <ChevronLeft size={15} />
                        <b>{districtName}</b> 第 {number(page + 1)} 区 · {block.length} 栋
                      </button>
                      <div className="at-scale glass">
                        <div className="at-height-switch" role="group" aria-label="街区楼高">
                          <button
                            data-testid="atlas-height-price"
                            aria-pressed={!capView}
                            onClick={() => setByCap(false)}
                          >
                            按价格
                          </button>
                          <button
                            data-testid="atlas-height-cap"
                            aria-pressed={capView}
                            disabled={!canCompareCaps && !capView}
                            title={
                              canCompareCaps ? '按行情中的原币市值比较' : '当前目录暂无可比市值'
                            }
                            onClick={() => setByCap(true)}
                          >
                            按市值
                          </button>
                        </div>
                        <span data-testid="atlas-scale" role="status">
                          {capView ? (
                            <>
                              市值 · {capCurrency[market]} · 可比 {block.length - missingCaps}/
                              {block.length}
                              {missingCaps > 0 && ' · 其余低层占位'}
                            </>
                          ) : (
                            <>
                              {longTerm ? '长期观察' : '本次会话 · 价格成长'}
                              {longTerm &&
                                since &&
                                current &&
                                ' · ' + current.symbol + ' 自 ' + since + ' 起'}
                              {longTerm &&
                                !since &&
                                (current?.quote ? ' · 尚无可信基准' : ' · 等待报价')}
                            </>
                          )}
                        </span>
                      </div>
                      <div className="at-tools glass">
                        <button title="缩小" onClick={() => command({ action: 'out' })}>
                          <Minus size={16} />
                        </button>
                        <button title="放大" onClick={() => command({ action: 'in' })}>
                          <Plus size={16} />
                        </button>
                        <button title="旋转视角" onClick={() => command({ action: 'rotate' })}>
                          <Rotate3D size={16} />
                        </button>
                        <button title="复位视角" onClick={() => command({ action: 'reset' })}>
                          <Scan size={16} />
                        </button>
                        <button
                          title="建筑标签"
                          aria-pressed={labels}
                          onClick={() => set({ labels: !labels })}
                        >
                          <Tags size={16} />
                        </button>
                        <StudioTools />
                        <button
                          title={expanded ? '退出全景' : '全景模式'}
                          onClick={() => expand(!expanded)}
                        >
                          {expanded ? <Minimize size={16} /> : <Maximize size={16} />}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
            <div className="at-bottom">
              <strong>已选范围 {number(found.length)}</strong>
              {view === 'city' && !capView && block.some((i) => !i.quote) && (
                <span className="at-unpriced" title="等高蓝色低楼仅表示目录项目，没有虚构价格">
                  本区缺价 {block.filter((i) => !i.quote).length} 栋
                </span>
              )}
              {view === 'map' ? (
                <div className="at-legend">
                  <span>≤−7%</span>
                  <i />
                  <span>≥+7%</span>
                  <b />
                  缺涨跌
                </div>
              ) : (
                <div className="at-pages">
                  <select
                    aria-label="每区数量"
                    value={size}
                    onChange={(e) => {
                      resize(+e.target.value)
                      select(id)
                      command({ action: 'reset' })
                    }}
                  >
                    {[9, 16, 25, 36, 64, 100, 225, 500].map((n) => (
                      <option key={n} value={n}>
                        {n} / 区
                      </option>
                    ))}
                  </select>
                  <button title="上一区" disabled={!page} onClick={() => jump(page - 1)}>
                    <ChevronLeft size={17} />
                  </button>
                  <span>
                    {pages ? page + 1 : 0} / {pages}
                  </span>
                  <button
                    title="下一区"
                    disabled={page + 1 >= pages}
                    onClick={() => jump(page + 1)}
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              )}
              {status?.canRefresh &&
                queryBlock.length > 0 &&
                view !== 'map' &&
                !filters.stars &&
                source !== 'sample' && (
                  <button
                    className="at-refresh"
                    title="查询所列公开代码的最新可用行情"
                    disabled={loading}
                    onClick={() => void update(queryBlock)}
                  >
                    <RefreshCw size={13} />
                    {loading
                      ? '读取中'
                      : block.length > 100
                        ? '更新所选'
                        : permitted
                          ? '更新公开样本（' + queryBlock.length + '）'
                          : '更新本区'}
                    {status.paid ? '（耗额度）' : ''}
                  </button>
                )}
              {current && view !== 'sectors' && (
                <button
                  className="at-peek"
                  onClick={(e) => {
                    origin.current = inspectorOrigin(id, e.currentTarget)
                    consult(id)
                    reveal(true)
                  }}
                >
                  {current.symbol}
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>
          <AtlasInspector
            desktop={inspector}
            origin={origin}
            identity={source + id}
            name={current?.symbol ?? ''}
            open={detail && !full && !!current && view !== 'sectors'}
            close={() => reveal(false)}
          >
            {current && view !== 'sectors' ? (
              <AssetDetail
                observation={
                  capView ? (
                    <section
                      className="at-observation"
                      aria-label="版图楼高"
                      data-testid="atlas-cap-details"
                    >
                      <strong>
                        {currentCap === undefined
                          ? '无可比市值 · 低层占位'
                          : '市值 · ' + fmt(currentCap) + ' ' + capCurrency[market]}
                      </strong>
                      <p>
                        {market === 'CRYPTO'
                          ? '仅比较有美元市值的币种。'
                          : '仅比较本市场以本币报价的普通股。'}
                        楼高随市值变化，楼宽和装饰分五档。缺值或不适用时统一占位。
                        切回按价格可查看成长基准。
                      </p>
                    </section>
                  ) : (
                    <LongObservation
                      longTerm={longTerm}
                      setLongTerm={setLongTerm}
                      v={growth}
                      send={send}
                    />
                  )
                }
                tower={towers.find((t) => t.id === current.id)}
                sameCode={sharedCodes?.get(current.id)}
                openCode={(entry) => {
                  filter({ ...initial, query: entry.id })
                  move('directory')
                  select(entry.id)
                  reveal(true)
                }}
                eventCalendar={
                  events
                    ? (events.latest.get(current.id)?.calendar ??
                      events.scheduled.get(current.id) ??
                      null)
                    : undefined
                }
                eventDate={
                  eventFilter(availability)
                    ? shownEvent(events, current.id, availability)?.exDate
                    : undefined
                }
                shareView={shareMode(availability)}
                filings={filings}
                item={current}
                onConsult={consulted === current.id ? undefined : () => consult(current.id)}
                key={source + current.id}
                source={source}
                canHistory={history}
                reference={reference}
                paid={!!status?.paid}
                close={() => reveal(false)}
                enter={view === 'city' ? undefined : () => enter(current.sector, current)}
              />
            ) : (
              <div className="at-empty">选择资产可查看价格、行业与公司资料</div>
            )}
            <button className="at-source-info" onClick={() => describe(true)}>
              <Info size={14} />
              <span>
                {status?.source ?? '本地行情网关'}
                {asOf && <small>{asOf}</small>}
              </span>
            </button>
          </AtlasInspector>
        </div>
        {cover && (
          <Coverage
            market={market}
            source={source}
            choose={(s) => navigate(market, s)}
            close={() => explain(false)}
          />
        )}
        {notes && (
          <Modal title={marketTitle + ' · 数据覆盖'} close={() => describe(false)}>
            <div className="at-audit-source">
              {status?.source}
              {asOf && <small>{asOf}</small>}
            </div>
            {market === 'CN' && <CalendarNotice />}
            <PriceCoverage
              events={eventControl}
              filings={filings}
              items={items}
              open={(availability) => {
                describe(false)
                filter({ ...initial, availability })
                move('directory')
                expand(false)
              }}
            />
            <p>
              {info}
              {source === 'paprika'
                ? '。仅统计 CoinPaprika 标记为活跃的项目，免费接口最多返回 2,000 项延迟报价。仅供个人查阅，与其他目录有重叠。'
                : source === 'kraken'
                  ? '。仅统计本交易所的美元现货交易对。其他状态的交易对只列目录，不沿用旧价格。'
                  : '。以上统计仅涵盖已收录的品种，包含延迟及参考数据。未上市、暂停交易和数据源未覆盖的品种可能缺价。'}
            </p>
            <details className="at-explanation">
              <summary>行情来源与分类依据</summary>
              {status?.notes.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
              <p>
                {source === 'file'
                  ? '本机行情每分钟检查文件。'
                  : source === 'kraken'
                    ? '本机网关统一订阅，切换市场后自动停止。'
                    : source === 'szbonds'
                      ? '交易日按深交所报表日期显示。每百元面额以人民币报价，不能推算实际结算金额。'
                      : source === 'bonds'
                        ? '债券按每百元面额报价。沪市债券可能也出现在默认版图，避免重复计数。'
                        : '在线目录通常缓存 15 分钟。已配置的付费源可能消耗授权额度。'}
                单项价格以各自的来源时间为准。记账不会向上游发送持仓列表。
              </p>
            </details>
            <details className="at-explanation">
              <summary>如何读懂热力图与楼高</summary>
              <p>
                已归类包括行业及基金、债券等品种类别。热力图每格代表一个代码，颜色表示涨跌幅，分组面积主要按资产数量分配。灰蓝代表缺少涨跌，不等于平盘。
              </p>
              <p>
                城市仅绘制当前街区。默认按价格成长。首笔可信报价按市值建立基准楼高，缺市值时按原币价格的对数设定。会话模式按可比价格比的平方调整楼高，刷新后重建。没有拆股口径的股票跨日重建临时基准。开启长期观察后，浏览过的可估值资产单独在本机保留基准，楼高随价格平缓变化，遇到拆股口径不明时保留可信状态并等待核对。收盘后可接收有效的新价，街景停止跟随成交量。只有目录的地块使用等高的蓝色低层建筑，有价的只读证券按最新原币价格的对数显示楼高。天气与街景为本机模拟。
              </p>
              <p>
                按市值时使用当前行情提供的原币市值，更新时间以各项来源为准。美股和加密资产用美元，港股用港元，A
                股用人民币。缺少有效市值、非本币柜台和非普通股证券统一显示为低层占位。基金规模和
                Kraken 成交额不参与比较。切换楼高不会重置价格成长基准。
              </p>
            </details>
            <button
              className="outline-btn"
              onClick={() => {
                describe(false)
                explain(true)
              }}
            >
              切换数据源
            </button>
          </Modal>
        )}
      </main>
    </GrowthContext.Provider>
  )
}
