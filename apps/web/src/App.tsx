import { DottieMark } from './DottieMark'
import { slashMode } from './helpKeys'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { phoneBuild } from './phone/runtime'
import { QuoteStudy } from './phone/QuoteStudy'
import { scheduleStartupCheck } from './modelStartup'
import { usePortraitArea, useShortScreen } from './phone/portrait'
import {
  Globe2,
  Map as MapIcon,
  Building2,
  Star,
  ChartNoAxesColumn,
  TableProperties,
  Settings2,
  SlidersHorizontal,
  CircleHelp,
  Plus,
  Minus,
  Rotate3D,
  Maximize,
  Minimize,
  Tags,
  Sun,
  Moon,
  Layers,
  Scan,
  BadgeInfo,
  Pause,
  Play,
  Activity,
  Radio,
  ArrowUpDown,
  Blocks,
  Landmark,
  ChartCandlestick,
  ChartNoAxesCombined,
  BellRing,
  Compass,
  Ellipsis,
} from 'lucide-react'
import { Renderer } from './explore/Renderer'
import { City, StudioTools } from './explore/View'
import { useStudio, immersive } from './explore/studio'
import { marketLayout, type CameraAction } from '@marketverse/city-engine'
import { quotes, tick, history } from '@marketverse/market-engine'
import type { Market, Quote } from '@marketverse/shared'
import { cities, markets, usePrefs, sign, pct, money } from './state'
import { useStreet } from './useStreet'
import { useFeeds } from './feeds'
import { FeedStatus, SourceBadge } from './FeedStatus'
import { Flag, AssetPanel, SearchBox, SelectMenu, Modal, type AssetSheet } from './Controls'
import { MarketBreadth, QuoteRanking } from './MarketPulse'
import type { Tool } from './AnalysisDesk'
import type { ChartFocus } from './dottieMarket'
import type { PortfolioFocus } from './empire/dottiePortfolio'
import { useMonitor } from './useMonitor'
import { initialStep, rememberStep, type Progress } from './firstSteps'
import './desk.css'
import './marketModes.css'

import { LatencyPanel } from './growth/LatencyPanel'
import { GrowthContext, growthDate, useGrowth } from './growth/store'
import { MarketStats } from './growth/Metrics'
import { InsightCard } from './insights/Panel'
import { stagedInstrument } from './world/assets'
import { publicCatalogue, mergeStocks, street } from './world/stockBook'
import type { GuideSearch } from './guideQuote'
import { currentVisit, openLandmarks, returnToLandmark, type TablePoint } from './marketReturn'
import { useAtlas } from './world/data'
function paintLayer(stage: string) {
  const name = 'paint-' + stage
  if (!performance.getEntriesByName(name).length) performance.mark(name)
}
const StockTable = lazy(() => import('./world/StockTable'))
const Atlas = lazy(() => import('./world/Atlas'))
const Landmarks = lazy(() => import('./world/Landmarks'))
const Lab = lazy(() => import('./growth/Lab'))
const Empire = lazy(() => import('./empire/Empire'))
const Community = lazy(() => import('./community/Community'))
const AnalysisDesk = lazy(() => import('./AnalysisDesk'))
const Dottie = lazy(() => import('./Dottie'))
const BuildingStudio = lazy(() => import('./BuildingStudio'))
const benchmark = new URLSearchParams(location.search).get('benchmark') === '500'
const all = '全部行业'
type View = 'world' | 'empire' | 'tour'
type Pop =
  | '更多'
  | '独立观察'
  | '建筑历史'
  | '行情分析'
  | '行情表'
  | '行情排行'
  | '显示设置'
  | '操作指南'
  | '建筑图例'
  | '行情与外汇'
  | 'Dottie'
function Footer({
  quotes,
  go,
  real,
  market,
}: {
  quotes: Quote[]
  go: (q: Quote) => void
  real: boolean
  market: Market
}) {
  const stars = usePrefs((state) => state.stars)
  const picks = [...quotes]
    .sort((a, b) => Number(stars.includes(b.id)) - Number(stars.includes(a.id)))
    .slice(0, 8)
  return (
    <footer>
      <div className="ticker-header">
        <Activity size={16} />
        {cities[market][0]} · {real ? '真实行情' : '模拟行情'}
      </div>
      {picks.map((q) => {
        const s = q.symbol
        const ys = real ? [] : history(q, '1D'),
          min = Math.min(...ys),
          range = Math.max(...ys) - min
        return (
          <button
            key={q.id}
            title={q.name}
            onClick={() => go(q)}
            className={'ticker ' + sign(q.change)}
          >
            {stars.includes(q.id) && (
              <Star size={13} fill="#ffbb45" color="#ffbb45" aria-label="自选" />
            )}
            <b>{s}</b>
            {!real && (
              <svg width="56" height="21" viewBox="0 0 56 21">
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  points={ys
                    .map((v, i) => i * 0.58 + ',' + (range ? 19 - (17 * (v - min)) / range : 10))
                    .join(' ')}
                />
              </svg>
            )}
            <span>{money(q.price)}</span>
            {pct(q.change)}
          </button>
        )
      })}
    </footer>
  )
}
export default function App() {
  // A hash-only navigation can switch between two examples using the same
  // component. Remount the scene so its initial selection and ledger match.
  const [route, navigate] = useState(() => ({ hash: location.hash, serial: 0 }))
  const sync = useCallback(() => {
    const hash = location.hash
    useStudio.getState().patch({ photo: false, conditions: false })
    navigate((previous) => ({ hash, serial: previous.serial + 1 }))
  }, [])
  useEffect(() => {
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [sync])
  const landmarkRoute = /^#landmarks(?:-(US|HK|CN))?$/.exec(route.hash)
  if (landmarkRoute)
    return (
      <Suspense fallback={<div className="glass no-matches">正在打开市值街区…</div>}>
        <Landmarks key={route.serial} market={(landmarkRoute[1] || 'US') as 'US' | 'CN' | 'HK'} />
      </Suspense>
    )
  if (
    !phoneBuild &&
    (route.hash === '#atlas-bonds-CN' ||
      route.hash === '#atlas-szbonds-CN' ||
      route.hash === '#atlas-kraken-CRYPTO' ||
      /^#atlas(?:-(?:file-)?(US|HK|CN|CRYPTO))?$/.test(route.hash))
  )
    return (
      <Suspense fallback={<div className="glass no-matches">正在打开全市场版图…</div>}>
        <Atlas
          key={route.serial}
          bonds={
            route.hash === '#atlas-bonds-CN'
              ? 'bonds'
              : route.hash === '#atlas-szbonds-CN'
                ? 'szbonds'
                : undefined
          }
          kraken={route.hash === '#atlas-kraken-CRYPTO'}
          start={
            route.hash.replace(/^#atlas(?:-file|-bonds|-szbonds|-kraken)?-?/, '') as Market | ''
          }
          local={route.hash.startsWith('#atlas-file-')}
        />
      </Suspense>
    )
  if (!phoneBuild && (route.hash === '#community' || route.hash.startsWith('#community/'))) {
    return (
      <Suspense fallback={<div className="glass no-matches">正在打开城市社区…</div>}>
        <Community key={route.serial} route={route.hash} />
      </Suspense>
    )
  }
  if (['#growth', '#insights'].includes(route.hash))
    return (
      <Suspense fallback={<div className="glass no-matches">正在生成示范楼…</div>}>
        <Lab
          key={route.serial}
          close={() => {
            window.history.replaceState(null, '', location.pathname + location.search)
            sync()
          }}
        />
      </Suspense>
    )
  return <Markets key={route.serial} />
}
function Markets() {
  useEffect(() => {
    if (!phoneBuild) return scheduleStartupCheck()
  }, [])
  const {
    day,
    reverse,
    high,
    longTerm,
    reduced,
    labels,
    stars,
    set,
    adaptive,
    structure,
    crowd,
    labelLimit,
    streetSites,
  } = usePrefs()
  const [{ saved, lookup: fromBuilding, id: visitId }] = useState(currentVisit)
  const [lookup, setLookup] = useState(fromBuilding)
  const tablePoint = useRef<TablePoint | undefined>(saved?.table)
  const [portfolio] = useState(location.hash === '#portfolio')
  const entryMarket = /^#stocks-(US|HK|CN)$/.exec(location.hash)?.[1] as Market | undefined
  const [market, setMarket] = useState<Market>(saved?.market ?? entryMarket ?? 'US')
  const [selected, select] = useState(saved?.selected ?? lookup?.id ?? quotes[0].id)
  const [sheet, setSheet] = useState<AssetSheet>(saved?.sheet ?? '概览')
  // Default quotes populate the desk without fading an entire city on arrival.
  const [focused, spotlight] = useState(saved?.focused ?? false)
  const clearFocus = useCallback(() => {
    spotlight(false)
    reveal(false)
  }, [])
  const [roam, setRoam] = useState(saved?.roam ?? false)
  const [roamPanel, reveal] = useState(saved?.panel ?? false)
  const [performanceBar, mountBar] = useState<HTMLElement | null>(null)
  const [sector, setSector] = useState(saved?.sector ?? all)
  const [filter, setFilter] = useState(saved?.filter ?? '全部涨跌')
  const [action, command] = useState<{ action: CameraAction }>()
  const [showFilters, showPhoneFilters] = useState(false)
  const shortScreen = useShortScreen()
  const compactDesk = (phoneBuild || shortScreen) && !roam
  const [pop, show] = useState<Pop | undefined>(
    (saved ? saved.tableOpen : entryMarket) ? '行情表' : undefined,
  )
  const [stockSearch, findStock] = useState<string | GuideSearch>(lookup?.symbol ?? '')
  const [refreshBook, reloadBook] = useState(0)
  const openBook = (query?: string | GuideSearch) => {
    if (query !== undefined) tablePoint.current = undefined
    findStock(query ?? '')
    show('行情表')
  }
  const [tool, setTool] = useState<Tool>('heat')
  const [guide, setGuide] = useState(initialStep)
  const [tour, startTour] = useState(false)
  function progress(step: Progress) {
    rememberStep(step)
    setGuide(step)
  }
  const chart = useRef<ChartFocus | undefined>(undefined)
  const portfolioView = useRef<PortfolioFocus | undefined>(undefined)
  const rememberChart = useCallback((value?: ChartFocus) => {
    chart.current = value
  }, [])
  const rememberPortfolio = useCallback((value?: PortfolioFocus) => {
    portfolioView.current = value
  }, [])
  const [reading, setReading] = useState<{
    chart?: ChartFocus
    stock?: string
    directIndex?: boolean
  }>({})
  const [expanded, maximize] = useState(false)
  const inside = useStudio(immersive)
  const full = expanded || inside
  const [playing, play] = useState(false)
  const [step, advance] = useState(() => {
    try {
      const time = Number(localStorage.getItem('marketverse.demo.seconds.1'))
      if (Number.isInteger(time) && time >= 0 && time <= 1e9) return time
    } catch {
      /* 浏览器可能禁用存储 */
    }
    return 0
  })
  useEffect(() => {
    if (step === 0) return
    try {
      localStorage.setItem('marketverse.demo.seconds.1', String(step))
    } catch {
      /* 继续使用本页模拟时钟 */
    }
  }, [step])
  const [view, viewAs] = useState<View>(
    portfolio ? 'empire' : ['#replay', '#dividend'].includes(location.hash) ? 'tour' : 'world',
  )
  const empire = view !== 'world'
  useEffect(() => {
    if (view !== 'tour' && ['#replay', '#dividend', '#portfolio'].includes(location.hash))
      window.history.replaceState(null, '', location.pathname + location.search)
  }, [view, inside])
  const [entry, fromAsset] = useState<string | undefined>(() =>
    portfolio ? stagedInstrument()?.id : undefined,
  )
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => advance((n) => Math.min(1e9, n + 5)), 5000)
    return () => clearInterval(timer)
  }, [playing])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || inside || document.querySelector('dialog[open]')) return
      if (expanded) maximize(false)
      else if (!empire && !(e.target instanceof HTMLInputElement)) clearFocus()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [expanded, inside, empire, clearFocus])
  const [real, switchSource] = useState(
    saved?.real ?? (!!lookup || (!phoneBuild && (portfolio || !!entryMarket))),
  )
  const [cap, setCap] = useState(saved?.cap ?? false)
  const feeds = useFeeds(real, market, (phoneBuild || portfolio) && empire)
  const snapshot = feeds.markets[market]
  const settlement = useRef<(() => void) | undefined>(undefined)
  const simulated = useMemo(() => quotes.map((q) => tick(q, step)), [step])
  const equities = real && !empire && market !== 'CRYPTO'
  const directory = useAtlas(market, 'public', refreshBook, equities)
  const base = useMemo(() => publicCatalogue(market, directory.items), [market, directory.items])
  const book = useMemo(
    () => (equities && base.listings.size ? mergeStocks(base, snapshot?.rows) : undefined),
    [equities, base, snapshot?.rows],
  )
  const local = useMemo(
    () =>
      book
        ? street(book, selected, sector === all ? '' : sector, stars, filter)
        : real
          ? [...(snapshot?.rows ?? []), ...(snapshot?.frozen ?? [])]
          : simulated.filter((q) => q.market === market),
    [market, real, simulated, snapshot, book, selected, sector, stars, filter],
  )
  const available = useMemo(
    () => book?.rows ?? (real ? (snapshot?.rows ?? []) : local),
    [book, real, snapshot?.rows, local],
  )
  const data = useMemo(
    () =>
      book
        ? [...book.rows, ...feeds.data.filter((q) => q.market !== market)]
        : real
          ? feeds.data
          : simulated,
    [book, feeds.data, market, real, simulated],
  )
  const streetFeeds = useMemo(
    () =>
      book
        ? {
            ...feeds.markets,
            [market]: {
              rows: local,
              slots: local.map((q) => q.id),
              connection: directory.error ? ('Offline' as const) : ('Connected' as const),
            },
          }
        : feeds.markets,
    [book, feeds.markets, market, local, directory.error],
  )
  const marketData = useMemo(
    () =>
      real
        ? Object.values(streetFeeds).flatMap((m) => [...m.rows, ...(m.frozen ?? [])])
        : simulated,
    [real, streetFeeds, simulated],
  )
  const watched = useMemo(
    () =>
      book
        ? [
            ...local,
            ...feeds.data.filter((q) => q.market !== market),
            ...Array.from(new Set(stars)).flatMap((id) => {
              const q = book.prices.get(id)
              return q && !local.includes(q) ? [q] : []
            }),
          ]
        : data,
    [book, data, local, stars, feeds.data, market],
  )
  const monitor = useMonitor(watched, stars, real, streetFeeds)
  const heightByCap = !real && cap
  const longPrice = longTerm && !heightByCap && !empire && !benchmark
  const { models, send } = useGrowth(
    marketData,
    streetFeeds,
    benchmark || view === 'tour',
    longPrice,
  )
  const [outline, trace] = useState(false)
  const sectorRows = useMemo(
    () => (sector === all ? available : available.filter((q) => q.sector === sector)),
    [available, sector],
  )
  const missing =
    real && selected && selected !== 'first' && !local.some((q) => q.id === selected)
      ? quotes.find((q) => q.id === selected)
      : undefined
  const currentId = selected === 'first' || missing ? (local[0]?.id ?? '') : selected
  const layout = useMemo(() => {
    if (benchmark && !real) {
      const batch = Array.from({ length: 500 }, (_, i) => ({ ...local[i % 48], id: 'bench' + i }))
      return marketLayout(batch, 'price').map((t, i) => {
        const v = models.get(local[i % 48].id)
        return {
          ...t,
          height: v?.height ?? t.height,
          luxury: v?.luxury,
          grade: v?.grade,
          busy: v?.busy,
        }
      })
    }
    const aligned = marketLayout(
      local,
      heightByCap ? 'cap' : 'price',
      book ? undefined : snapshot?.slots,
      models,
    )
    return aligned.map((t) => {
      const m = models.get(t.id)
      if (!m) return t
      return {
        ...t,
        change: m.change,
        changeMissing: m.changeMissing,
        peak:
          !heightByCap && outline && currentId === t.id ? m.layers.drawdown?.peakHeight : undefined,
      }
    })
  }, [book, local, models, real, snapshot?.slots, heightByCap, outline, currentId])
  const visibleLayout = useMemo(
    () =>
      layout.filter(
        (t) =>
          (sector === all || sector === t.sector) &&
          (filter === '全部涨跌' || (filter === '仅看上涨' ? t.change > 0 : t.change < 0)),
      ),
    [sector, filter, layout],
  )
  const towers = useStreet(visibleLayout)
  const active = towers.some((t) => t.id === currentId)
    ? local.find((q) => q.id === currentId)
    : undefined
  const panelShown = !!active && !full && (!roam || roamPanel)
  // A one-shot handoff from Dottie's price diagram, not a preference.
  // Cancel on any change of listing, market source, sheet or open dialog.
  const [heightRequest, requestHeight] = useState<{
    id: string
    source: string
    mode: Quote['mode']
  }>()
  const heightArrival =
    !!heightRequest &&
    panelShown &&
    !!active &&
    !empire &&
    !pop &&
    sheet === '建筑' &&
    heightRequest.id === active.id &&
    heightRequest.source === active.source &&
    heightRequest.mode === active.mode
  const endArrival = useCallback(() => requestHeight(undefined), [])
  useEffect(() => {
    if (heightRequest && !heightArrival) endArrival()
  }, [heightRequest, heightArrival, endArrival])
  // An isolated live counter can arrive after the market opens with an
  // empty result. Treat its first reset as a portrait, never a user focus
  // or a valuation change. Price-only updates keep the same camera action.
  const singleLot =
    real &&
    towers.length === 1 &&
    panelShown &&
    !roam &&
    !benchmark &&
    !empire &&
    (phoneBuild ? equities && focused : local.length === 1)
  const portraitId = singleLot && !phoneBuild ? currentId : undefined
  const cityAction = useMemo(
    () => (portraitId && action?.action === 'reset' ? { action: 'focus' as const } : action),
    [action, portraitId],
  )
  const { stage, area } = usePortraitArea(
    (singleLot || shortScreen) && panelShown && !roam && !benchmark && !empire,
    currentId,
  )
  const activeTower = active && towers.find((t) => t.id === active.id)
  const since = active && growthDate(models.get(active.id))
  const basis = heightByCap ? '按市值查看体量' : longPrice ? '长期成长' : '短期价格成长'
  const observation =
    longPrice && active ? (since ? active.symbol + ' · 自 ' + since + ' 起' : '等待可信报价') : ''
  function filterCity(industry: string, direction: string) {
    clearFocus()
    setSector(industry)
    setFilter(direction)
    const item = (book?.rows ?? local).find(
      (q) =>
        (industry === all || q.sector === industry) &&
        (direction === '全部涨跌' || (direction === '仅看上涨' ? q.change > 0 : q.change < 0)),
    )
    select(item?.id ?? '')
    command({ action: industry === all ? 'reset' : 'focus' })
  }
  const pick = useCallback((id: string) => {
    select(id)
    spotlight(!!id)
    reveal(!!id)
  }, [])
  function mode(next: 'roam' | 'desk' | 'empire') {
    show(undefined)
    if (next === 'empire') {
      if (view !== 'empire') {
        fromAsset(undefined)
        command(undefined)
        viewAs('empire')
      }
      return
    }
    if (empire) command(undefined)
    viewAs('world')
    setRoam(next === 'roam')
    reveal(false)
  }
  function go(q: Quote, focus = true) {
    showPhoneFilters(false)
    viewAs('world')
    show(undefined)
    setSector(all)
    setFilter('全部涨跌')
    if (q.market !== market) tablePoint.current = undefined
    setMarket(q.market)
    pick(q.id)
    command({ action: focus ? 'focus' : 'reset' })
  }
  function openMarket(m: Market, keepDesk = false) {
    showPhoneFilters(false)
    clearFocus()
    viewAs('world')
    if (!keepDesk) show(undefined)
    setSector(all)
    setFilter('全部涨跌')
    tablePoint.current = undefined
    setMarket(m)
    select('first')
    command({ action: 'reset' })
  }
  function analyze(target: Tool) {
    setTool(target)
    show('行情分析')
  }
  function selectInSector(q: Quote) {
    viewAs('world')
    show(undefined)
    pick(q.id)
    if ((filter === '仅看上涨' && !(q.change > 0)) || (filter === '仅看下跌' && !(q.change < 0)))
      setFilter('全部涨跌')
    command({ action: 'focus' })
  }
  function toggleSource() {
    play(false)
    tablePoint.current = undefined
    if (real && location.hash.startsWith('#stocks-')) {
      window.history.replaceState(null, '', location.pathname + location.search)
      if (lookup) {
        setLookup(undefined)
        findStock('')
      }
    }
    switchSource(!real)
    openMarket(market)
    if (phoneBuild && !real && market !== 'CRYPTO') openBook('')
    // Resolve the 'first' sentinel before the feed changes its ordering.
    select(real && !quotes.some((q) => q.id === currentId) ? 'first' : currentId || selected)
  }
  const menus = [
    ['全球市场', Globe2, () => mode('desk')],
    ['自选列表', Star, () => analyze('watch')],
    ['行情表', TableProperties, () => openBook()],
    ['行情分析', ChartCandlestick, () => analyze('heat')],
    ['我的帝国', Building2, () => mode('empire')],
  ] as const
  const title = cities[market][1]
  const cameraButtons = [
    ['缩小', Minus, () => command({ action: 'out' }), 'zoom-out'],
    ['放大', Plus, () => command({ action: 'in' }), 'zoom-in'],
    ['旋转视角', Rotate3D, () => command({ action: 'rotate' }), 'rotate'],
    [
      '复位视角',
      Scan,
      () => {
        clearFocus()
        command({ action: 'reset' })
      },
      'reset-camera',
    ],
    ['建筑标签', Tags, () => set({ labels: !labels }), 'labels'],
    [day ? '切换夜景' : '切换日景', day ? Moon : Sun, () => set({ day: !day }), 'day'],
    [
      full ? '退出全景' : '全景模式 · 隐藏金融信息',
      full ? Minimize : Maximize,
      () => maximize(!full),
      'full',
    ],
  ] as const
  const latest = monitor.alerts[0]
  function askDottie() {
    openDottie(false)
  }
  const activeId = active?.id
  const openDottie = useCallback(
    (first: boolean, directIndex = false) => {
      startTour(first)
      const context = pop === '行情分析' ? chart.current : undefined
      setReading({
        chart: context,
        stock: context?.id ?? (empire ? portfolioView.current?.selected : activeId),
        directIndex,
      })
      show('Dottie')
    },
    [pop, empire, activeId],
  )
  useEffect(() => {
    if (pop || full || benchmark) return
    const open = (event: KeyboardEvent) => {
      if (slashMode(event) !== 'index') return
      event.preventDefault()
      openDottie(false, true)
    }
    document.addEventListener('keydown', open)
    return () => document.removeEventListener('keydown', open)
  }, [pop, full, openDottie])
  const subject = data.find((q) => q.id === reading.stock)
  const studio = pop === '独立观察' || pop === '建筑历史'
  const currentMode = empire ? 'empire' : roam ? 'roam' : 'desk'
  const invitation = guide !== 'closed' && !real && !empire && !roam && !full && !benchmark && (
    <button
      className="guide-invite"
      type="button"
      aria-label={guide ? '继续 Dottie 上手指引' : '跟 Dottie 三步上手'}
      onClick={() => openDottie(true)}
    >
      <DottieMark size={18} />
      <span>{guide ? '继续' : '三步上手'}</span>
      {!!guide && <b>{guide + 1}/3</b>}
    </button>
  )
  const modeSwitcher = (
    <div className="market-modes" role="group" aria-label="切换城市模式">
      {(
        [
          ['desk', '专业看盘', ChartCandlestick],
          ['roam', '城市漫游', Compass],
          ['empire', '我的帝国', Building2],
        ] as const
      ).map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          title={label}
          data-testid={'mode-' + id}
          aria-label={id === 'empire' ? '进入持仓城市' : label}
          aria-pressed={currentMode === id}
          onClick={() => mode(id)}
        >
          <Icon size={16} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
  function landmarks(target?: string, panelExpanded = false, destination = market) {
    if (lookup && (!target || target === lookup.id) && returnToLandmark()) return
    openLandmarks(
      destination,
      visitId,
      empire
        ? undefined
        : {
            market,
            real,
            cap,
            roam,
            panel: roamPanel,
            sector,
            filter,
            selected: currentId,
            focused,
            sheet,
            expanded: panelExpanded,
            tableOpen: pop === '行情表',
            table: real ? tablePoint.current : undefined,
          },
      target,
    )
  }
  const lostListing =
    saved &&
    saved.selected === selected &&
    saved.market === market &&
    selected !== '' &&
    selected !== 'first' &&
    equities &&
    !!directory.status &&
    !directory.status.loading &&
    !book?.prices.has(selected)
  const secondary = (
    <>
      {!phoneBuild && (
        <button
          data-testid="atlas"
          title="访问真实行情的全市场版图"
          className="atlas-link"
          onClick={() => {
            location.hash = real ? 'atlas-' + market : 'atlas'
          }}
        >
          <MapIcon size={22} />
          全市场版图
        </button>
      )}
      <button
        data-testid="landmarks"
        title={
          lookup && real ? '返回市值街区，继续查看 ' + lookup.symbol : '按市值参观三地各 500 栋地标'
        }
        className="landmarks-open"
        onClick={() => {
          landmarks()
        }}
      >
        <Landmark size={21} />
        市值 500
      </button>
      {!real && (
        <button
          data-testid="lab"
          className="lab-link"
          onClick={() => {
            location.hash = 'growth'
          }}
        >
          <Blocks size={22} />
          动态城市
        </button>
      )}
      <div className="grow" />
      <button
        className="dottie-link"
        aria-keyshortcuts="Control+/ Meta+/"
        title="Dottie · AI 解读与本机向导"
        onClick={askDottie}
      >
        <DottieMark size={25} />
        Dottie
      </button>
      <button onClick={() => show('建筑图例')}>
        <Layers size={20} />
        图例
      </button>
      <button onClick={() => show('操作指南')}>
        <CircleHelp size={21} />
        帮助
      </button>
    </>
  )
  return (
    <GrowthContext.Provider value={models}>
      <main
        data-workspace={currentMode}
        data-phone={phoneBuild || undefined}
        data-compact-desk={compactDesk || phoneBuild || undefined}
        className={
          'app ' +
          (reverse ? 'reverse ' : '') +
          (day ? 'day ' : '') +
          (full ? 'full ' : '') +
          (inside ? 'immersive ' : '') +
          (reduced ? 'reduced' : '')
        }
      >
        {real && snapshot?.diagnostics && (
          <LatencyPanel
            settlement={settlement}
            key={market + snapshot.diagnostics.session}
            data={snapshot.diagnostics}
            models={models}
            towers={towers}
            paused={empire || !!pop}
          />
        )}
        <header>
          <div className="brand">
            <img src="/mark.svg" width="36" alt="" />
            <span>MarketVerse</span>
            {invitation}
            {phoneBuild &&
              real &&
              activeTower &&
              panelShown &&
              !missing &&
              !expanded &&
              !empire &&
              !roam &&
              !pop &&
              !benchmark && <QuoteStudy key={activeTower.id} tower={activeTower} />}
          </div>
          <nav aria-label="切换市场">
            {markets.map((m) => (
              <button
                data-testid={'market-' + m}
                key={m}
                aria-pressed={market === m && !empire}
                onClick={() => openMarket(m)}
              >
                <Flag market={m} />
                {cities[m][0]}
              </button>
            ))}
          </nav>
          {pop !== '更多' && modeSwitcher}
          <SearchBox quotes={data} choose={go} searchAll={equities ? openBook : undefined} />
          <div className="feed-toggle">
            {!real && (
              <button
                className="demo"
                title={playing ? '暂停更新模拟行情' : '每五秒更新一次模拟行情'}
                onClick={() => play(!playing)}
              >
                <i />
                模拟行情{playing ? <Pause size={12} /> : <Play size={12} />}
              </button>
            )}
            <button
              className="source-toggle"
              aria-pressed={real}
              onClick={toggleSource}
              data-testid="live"
              title={
                real
                  ? '返回离线模拟'
                  : phoneBuild
                    ? '打开手机行情与外汇参考价'
                    : '连接' + cities[market][0] + '精选行情与外汇'
              }
            >
              <Radio size={15} />
              {real ? '返回模拟' : '真实行情'}
            </button>
            {real && (
              <button title="行情与外汇" className="icon" onClick={() => show('行情与外汇')}>
                <ArrowUpDown size={17} />
              </button>
            )}
          </div>
          <button
            className="mobile-assistant dottie-link icon"
            aria-keyshortcuts="Control+/ Meta+/"
            aria-label="Dottie"
            onClick={askDottie}
          >
            <DottieMark size={23} />
          </button>
          <button title="显示设置" className="icon settings" onClick={() => show('显示设置')}>
            <Settings2 size={20} />
          </button>
        </header>
        <aside className="rail">
          {menus.map(([title, Icon, onClick]) => (
            <button
              className={title === (empire ? '我的帝国' : '全球市场') ? 'current' : ''}
              key={title}
              aria-label={title}
              data-entry={title}
              onClick={onClick}
            >
              <Icon size={22} />
              <span
                className="rail-title"
                data-short={
                  title === '全球市场'
                    ? '市场'
                    : title === '自选列表'
                      ? '自选'
                      : title === '行情分析'
                        ? '分析'
                        : title
                }
              >
                {title}
              </span>
              {title === '自选列表' && !!monitor.unread && (
                <b className="wl-dot" aria-hidden>
                  {monitor.unread}
                </b>
              )}
            </button>
          ))}
          {pop !== '更多' && <div className="rail-secondary">{secondary}</div>}
          <button className="rail-more" aria-expanded={pop === '更多'} onClick={() => show('更多')}>
            <Ellipsis size={22} />
            更多
          </button>
        </aside>
        <section
          ref={stage}
          className={'stage ' + (!full && (empire || panelShown) ? 'panel-open' : '')}
        >
          {lostListing && (
            <div role="status" className="glass no-matches">
              {base.listings.has(selected) ? '原挂牌暂时没有可用报价' : '目录中已找不到原挂牌'}
              <button onClick={() => openBook()}>查看股票表</button>
            </div>
          )}
          {full && (
            <div className="simulation-badge">
              {real ? '真实行情' : '模拟行情'}
              {!empire && !expanded && ' · ' + basis + (observation && ' · ' + observation)}
            </div>
          )}
          {empire ? (
            <Suspense fallback={<div className="glass no-matches">加载个人城市…</div>}>
              <Empire
                behindGuide={pop === 'Dottie'}
                performanceBar={performanceBar}
                onPortfolio={rememberPortfolio}
                real={real}
                rates={feeds.fx}
                data={data}
                action={action}
                full={full}
                initial={entry}
                exitTour={view === 'tour' ? () => openMarket(market) : undefined}
              />
            </Suspense>
          ) : (
            <>
              <City
                name={title}
                // Stop ambient traffic behind the chart, book or assistant.
                // Leave the quote feed, watch alerts and price changes active.
                animated={
                  pop !== 'Dottie' && pop !== '行情分析' && pop !== '行情表' && pop !== '行情排行'
                }
                priceMode={!heightByCap}
                capView={heightByCap && !benchmark}
                soloPortrait={singleLot ? area : undefined}
                deskFrame={!singleLot ? area : undefined}
                ensureFirstPaint={phoneBuild}
                firstLayer={phoneBuild ? paintLayer : undefined}
                towers={towers}
                scene={market}
                selected={currentId}
                rememberView
                settlement={snapshot?.diagnostics ? settlement : undefined}
                viewKey={visitId + '-' + market + '-' + String(real)}
                focusSelected={focused && !missing && !!active && !benchmark}
                onClearFocus={clearFocus}
                quotes={book ? local : sectorRows}
                samples={monitor}
                watchIds={stars}
                roam={roam}
                hideMarks={expanded}
                onSelect={pick}
                day={day}
                reverse={reverse}
                high={high}
                reduced={reduced}
                labels={labels && !benchmark && !expanded}
                panel={panelShown}
                cameraAction={cityAction}
                benchmark={benchmark}
              />
              {!full && (
                <>
                  <div
                    className="city-title"
                    data-solo={area && singleLot ? true : undefined}
                    key={market}
                    data-filters={compactDesk ? String(showFilters) : undefined}
                  >
                    <div className="flex items-center gap-3">
                      <h1>{title}</h1>
                      {!roam && (
                        <MarketBreadth
                          rows={sectorRows}
                          real={real}
                          open={() => show('行情排行')}
                        />
                      )}
                      {compactDesk && (
                        <button
                          type="button"
                          className="phone-filters"
                          aria-label="行业、涨跌与楼高"
                          data-active={
                            sector !== all || filter !== '全部涨跌' || heightByCap || longPrice
                          }
                          aria-expanded={showFilters}
                          onClick={() => showPhoneFilters(!showFilters)}
                        >
                          <SlidersHorizontal size={15} />
                          {showFilters ? '收起' : '筛选'}
                        </button>
                      )}
                    </div>
                    <div className="flex gap-2 market-filters">
                      <SelectMenu
                        id="sector"
                        items={[all, ...new Set((book?.rows ?? local).map((q) => q.sector))]}
                        value={sector}
                        onChange={(v) => filterCity(v, filter)}
                      />
                      <SelectMenu
                        icon={<Layers size={15} />}
                        items={['全部涨跌', '仅看上涨', '仅看下跌']}
                        value={filter}
                        onChange={(v) => filterCity(sector, v)}
                      />
                      {!real && (
                        <button
                          data-testid="height"
                          title="切换楼高依据"
                          className="glass select by-height"
                          onClick={() => setCap(!cap)}
                        >
                          <ChartNoAxesColumn size={15} />
                          {cap ? '按市值' : '按价格'}
                        </button>
                      )}
                    </div>
                    {!roam && (
                      <div className="price-scale" role="group" aria-label="市场楼高尺度">
                        {heightByCap ? (
                          <small>{basis}</small>
                        ) : (
                          <>
                            <button
                              data-testid="short-scale"
                              aria-pressed={!longPrice}
                              onClick={() => set({ longTerm: false })}
                            >
                              短期价格
                            </button>
                            <button
                              data-testid="long-scale"
                              aria-pressed={longPrice}
                              onClick={() => set({ longTerm: true })}
                            >
                              长期成长
                            </button>
                            {observation && <small data-testid="market-since">{observation}</small>}
                          </>
                        )}
                      </div>
                    )}
                    {equities && (
                      <button
                        className="glass stocks-open"
                        data-testid="stocks-open"
                        onClick={() => openBook()}
                        title="按公司或代码查找股票，查看报价覆盖率和缺价原因"
                      >
                        <TableProperties size={15} />
                        {phoneBuild ? '手机选股' : '全部股票'}{' '}
                        <b>
                          {book
                            ? book.priced + ' / ' + book.items.length
                            : directory.error
                              ? '重试'
                              : '同步中'}
                        </b>
                      </button>
                    )}
                    {real && (
                      <SourceBadge market={market} feeds={feeds} open={() => show('行情与外汇')} />
                    )}
                  </div>
                  {panelShown && active && activeTower && (
                    <AssetPanel
                      key={active.id}
                      compact={compactDesk || phoneBuild}
                      openChart={() => analyze('chart')}
                      q={active}
                      sheet={sheet}
                      resumeExpanded={
                        saved?.selected === active.id && saved.expanded && sheet === '建筑'
                      }
                      setSheet={setSheet}
                      onHeightArrival={heightArrival ? endArrival : undefined}
                      unavailable={missing?.symbol}
                      frozen={real && !available.some((q) => q.id === active.id)}
                      tools={
                        <div className="asset-analysis">
                          <button onClick={() => analyze('chart')}>
                            <ChartCandlestick size={15} />
                            专业 K 线
                          </button>
                          <button onClick={() => analyze('intraday')}>
                            <Activity size={15} />
                            分时
                          </button>
                          <button onClick={() => analyze('compare')}>
                            <ChartNoAxesCombined size={15} />
                            对比
                          </button>
                        </div>
                      }
                      tower={activeTower}
                      cap={heightByCap}
                      ask={askDottie}
                      invitation={invitation}
                      observe={(history) => show(history ? '建筑历史' : '独立观察')}
                      landmarks={landmarks}
                      focused={focused && !missing && (!phoneBuild || towers.length > 1)}
                      release={clearFocus}
                      insights={
                        models.has(active.id) && <InsightCard market q={active} cap={heightByCap} />
                      }
                      metrics={
                        models.has(active.id) && (
                          <MarketStats
                            q={active}
                            v={models.get(active.id)!}
                            cap={heightByCap}
                            send={send}
                            outline={outline}
                            onOutline={() => trace(!outline)}
                          />
                        )
                      }
                      action={
                        <button
                          className="primary"
                          disabled={real && !data.some((q) => q.id === active.id)}
                          onClick={() => {
                            command(undefined)
                            fromAsset(active.id)
                            viewAs('empire')
                          }}
                        >
                          <Plus size={17} />
                          添加至持仓
                        </button>
                      }
                      close={() => pick('')}
                      focus={() => {
                        pick(active.id)
                        command({ action: 'focus' })
                      }}
                    />
                  )}
                  {!roam && (
                    <button className="glass legend" onClick={() => show('建筑图例')}>
                      <div>
                        {real
                          ? market === 'CRYPTO'
                            ? '24h 涨跌幅'
                            : '较昨收涨跌幅'
                          : '当日涨跌幅'}
                        <BadgeInfo size={13} />
                      </div>
                      <i />
                      <div>
                        <span>−3%</span>
                        <span>0%</span>
                        <span>+3%</span>
                      </div>
                    </button>
                  )}
                </>
              )}
            </>
          )}
          {!inside && (
            <div className="glass camera">
              {cameraButtons.map(([title, Icon, act, id]) => (
                <button
                  key={id}
                  title={
                    phoneBuild && focused && id === 'reset-camera' ? '复位视角 · 恢复全城' : title
                  }
                  data-testid={id}
                  onClick={act}
                  disabled={id === 'labels' && expanded}
                  aria-pressed={id === 'labels' ? labels && !expanded : undefined}
                >
                  <Icon size={18} />
                </button>
              ))}
              <StudioTools />
            </div>
          )}
          {!inside &&
            !empire &&
            !towers.length &&
            (phoneBuild && equities && !available.length && !local.length ? (
              <div className="glass missing-feed" role="status">
                <h2>{cities[market][0]} · 选一家公司</h2>
                <p>点「查报价」核对公开日线，再点代码进入这家公司的街区。手机目录限精选股票。</p>
                <button className="primary" onClick={() => openBook('')}>
                  打开手机选股
                </button>
              </div>
            ) : real && !available.length && !local.length ? (
              <div className="glass missing-feed" role="status">
                <h2>
                  {snapshot?.error ? '暂无可用报价' : '正在连接' + cities[market][0] + '行情…'}
                </h2>
                {snapshot?.error && (
                  <>
                    <p>
                      {snapshot.error}
                      {market === 'CRYPTO' ? '，正在自动重连。' : ''}
                    </p>
                    <div className="flex gap-2">
                      <button className="outline-btn" onClick={() => show('行情与外汇')}>
                        行情与外汇
                      </button>
                      <button
                        className="primary"
                        onClick={() => {
                          if (market === 'CRYPTO') toggleSource()
                          else openBook()
                        }}
                      >
                        {market === 'CRYPTO' ? '离线模拟' : '查询' + cities[market][0] + '全部股票'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="glass no-matches">没有符合条件的建筑</div>
            ))}
        </section>
        {empire ? (
          <footer className="portfolio-strip" data-testid="portfolio-strip" ref={mountBar} />
        ) : (
          !roam && <Footer quotes={sectorRows} go={selectInSector} real={real} market={market} />
        )}
        {!pop && !full && latest && !!monitor.unread && (
          <div className="wl-toast glass" role="status">
            <button onClick={() => analyze('watch')}>
              <BellRing size={17} />
              <span>
                {real ? '行情' : '模拟'}提醒 · {latest.symbol} {latest.reasons.join('，')}
                <small>查看 {monitor.unread} 条新提醒</small>
              </span>
            </button>
            <button onClick={monitor.read}>已读</button>
          </div>
        )}
        {pop && (
          <Modal
            key={pop}
            className={studio ? 'studio-modal' : pop === '更多' ? 'more-modal' : ''}
            title={pop === '行情排行' ? '行情表' : pop}
            close={() => show(undefined)}
            toolbar={
              pop === '行情分析' && (
                <>
                  <small className={'desk-mode' + (real ? ' real' : '')}>
                    {real ? (book ? '有报价' : '精选') : '模拟'} · {available.length} 项
                  </small>
                  <select
                    className="desk-market"
                    value={market}
                    aria-label="分析市场"
                    onChange={(e) => openMarket(e.target.value as Market, true)}
                  >
                    {markets.map((m) => (
                      <option key={m} value={m}>
                        {cities[m][0]}
                      </option>
                    ))}
                  </select>
                  <button className="icon dottie-link" title="询问 Dottie" onClick={askDottie}>
                    <DottieMark size={23} />
                  </button>
                </>
              )
            }
          >
            {studio &&
              (activeTower && active ? (
                <Suspense fallback={<p>正在载入建筑…</p>}>
                  <BuildingStudio
                    tower={activeTower}
                    quote={active}
                    day={day}
                    reverse={reverse}
                    reduced={reduced}
                    real={real}
                    history={pop === '建筑历史'}
                    close={() => show(undefined)}
                  />
                </Suspense>
              ) : (
                <p role="status">当前建筑已不在筛选结果中，请重新选择。</p>
              ))}
            {pop === '更多' && (
              <>
                {modeSwitcher}
                <div className="more-grid">
                  <button onClick={() => openBook()}>
                    <TableProperties size={22} />
                    行情表
                  </button>
                  {secondary}
                </div>
              </>
            )}
            {pop === '行情与外汇' && <FeedStatus market={market} feeds={feeds} />}
            {pop === '行情表' && equities ? (
              <Suspense fallback={<p>正在打开股票行情…</p>}>
                <StockTable
                  key={market}
                  record={directory}
                  market={market}
                  selected={currentId}
                  search={stockSearch}
                  lookup={lookup}
                  cursor={tablePoint}
                  landmarks={landmarks}
                  book={book ?? mergeStocks(base)}
                  retry={() => reloadBook((n) => n + 1)}
                  choose={go}
                  changeMarket={(m) => {
                    findStock('')
                    openMarket(m, true)
                  }}
                />
              </Suspense>
            ) : (
              (pop === '行情表' || pop === '行情排行') && (
                <QuoteRanking
                  ranking={pop === '行情排行'}
                  selected={currentId}
                  market={market}
                  sector={sector}
                  real={real}
                  rows={sectorRows}
                  choose={selectInSector}
                />
              )
            )}
            {pop === '行情分析' && (
              <Suspense fallback={<p>正在打开看盘工具…</p>}>
                <AnalysisDesk
                  onChart={rememberChart}
                  key={market}
                  initial={tool}
                  remember={setTool}
                  data={data}
                  real={real}
                  rows={available}
                  market={market}
                  selected={active?.id ?? ''}
                  choose={go}
                  open={openMarket}
                  book={book}
                  lookup={(item) => {
                    if (!real) {
                      play(false)
                      switchSource(true)
                    }
                    openMarket(item.market)
                    openBook(item)
                  }}
                  monitor={monitor}
                  issue={book ? directory.error : snapshot?.error}
                />
              </Suspense>
            )}
            {pop === 'Dottie' && (
              <Suspense fallback={<p>正在打开本机向导…</p>}>
                <Dottie
                  searchListing={(item) => {
                    if ('group' in item && !real) {
                      play(false)
                      switchSource(true)
                    }
                    openMarket(item.market)
                    openBook(item)
                  }}
                  visitTower={(id, target) => landmarks(id, false, target)}
                  practice={
                    !real && !empire && !roam && !full && view === 'world' && !benchmark
                      ? (q) => {
                          progress(1)
                          setSheet('概览')
                          go(q)
                        }
                      : undefined
                  }
                  guideBasis={heightByCap ? 'cap' : longPrice ? 'long' : 'short'}
                  guideTower={
                    !empire && subject && activeTower?.id === subject.id ? activeTower : undefined
                  }
                  tour={tour}
                  directIndex={reading.directIndex}
                  step={guide}
                  progress={progress}
                  rows={available}
                  market={subject?.market ?? market}
                  real={real}
                  q={subject}
                  frozen={!!reading.stock && !subject}
                  analysis={{
                    chart: reading.chart,
                    data,
                    monitor,
                    models,
                    rates: feeds.fx,
                    currentPortfolio: () => portfolioView.current,
                  }}
                  empire={empire}
                  error={feeds.markets[subject?.market ?? market]?.error}
                  hkVendor={real ? feeds.markets.HK?.hkVendor : undefined}
                  stars={stars.length}
                  navigate={(target, focus) => {
                    if (target === 'heightRecord') {
                      if (
                        !focus ||
                        !active ||
                        empire ||
                        active.id !== focus.id ||
                        active.mode !== focus.mode ||
                        active.source !== focus.source
                      )
                        return
                      // Keep the user's market filter, camera and selected share.
                      show(undefined)
                      if (!panelShown) reveal(true)
                      setSheet('建筑')
                      requestHeight({ id: focus.id, source: focus.source, mode: focus.mode })
                      return
                    }
                    if (target === 'building') {
                      const row = focus ?? subject
                      if (row && !empire) {
                        go(row)
                        setSheet('建筑')
                      } else show('建筑图例')
                      return
                    }
                    if (target === 'landmarks') {
                      landmarks()
                      return
                    }
                    if (target === 'desk') {
                      mode('desk')
                      return
                    }
                    if (target === 'settings') {
                      show('显示设置')
                      return
                    }
                    if (focus) go(focus)
                    if (target === 'locate') return
                    if (target === 'empire') {
                      show(undefined)
                      mode('empire')
                    } else if (target === 'help') show('操作指南')
                    else if (target === 'table') openBook()
                    else if (target === 'status') show('行情与外汇')
                    else if (target === 'legend') show('建筑图例')
                    else analyze(target)
                  }}
                />
              </Suspense>
            )}
            {pop === '显示设置' && (
              <>
                <Renderer />
                {(
                  [
                    ['日间场景', day, 'day'],
                    ['红涨绿跌', reverse, 'reverse'],
                    ['显示建筑标签', labels, 'labels'],
                    ['街区优先实景取材', streetSites === true, 'streetSites'],
                    ['高画质', high, 'high'],
                    ['移动时自适应分辨率', adaptive, 'adaptive'],
                    ['减少动态效果', reduced, 'reduced'],
                  ] as const
                ).map(([name, value, key]) => (
                  <label className="setting" key={key}>
                    {name}
                    <input
                      type="checkbox"
                      checked={value}
                      onChange={() => set({ [key]: !value })}
                    />
                  </label>
                ))}
                <label className="setting">
                  标签上限 · {labelLimit}
                  <input
                    aria-label="标签上限"
                    type="range"
                    min={1}
                    max={30}
                    value={labelLimit}
                    onChange={(e) => set({ labelLimit: +e.target.value })}
                  />
                </label>
                <label className="setting">
                  楼体缓动 · {structure} 秒
                  <input
                    aria-label="楼体缓动"
                    type="range"
                    min={0.1}
                    max={2}
                    step={0.1}
                    value={structure}
                    onChange={(e) => set({ structure: +e.target.value })}
                  />
                </label>
                <label className="setting">
                  活动缓动 · {crowd} 秒
                  <input
                    aria-label="活动缓动"
                    type="range"
                    min={0.5}
                    max={4}
                    step={0.5}
                    value={crowd}
                    onChange={(e) => set({ crowd: +e.target.value })}
                  />
                </label>
              </>
            )}
            {pop === '操作指南' && (
              <>
                <button className="outline-btn dottie-link" onClick={askDottie}>
                  <DottieMark size={17} />
                  询问 Dottie
                </button>
                <p>
                  「行情分析」可以查看热力图、行业资金和多股对比。个股详情提供专业 K
                  线和分时入口。点「自选列表」为关注的资产设置价格提醒。
                </p>
                <p>
                  用方向键、WASD 或鼠标拖动平移。按住 Shift
                  拖动可旋转，滚轮缩放。触摸屏可单指旋转、双指缩放。点击楼体或标签查看资产，按 /
                  搜索。
                </p>
                {phoneBuild ? (
                  <p>
                    手机默认离线。选好美股、港股或 A
                    股再点「真实行情」。在手机目录点「查报价」，核验后点代码进入街区。换到加密资产可查看
                    Kraken
                    美元现货。联网模式同时读取欧洲央行参考汇率。未查询和缺价的股票不参与估值。
                  </p>
                ) : (
                  <p>
                    默认使用离线模拟。先选美股、港股或 A
                    股，点击「真实行情」自动同步该市场的挂牌股票。打开「全部股票」可筛选行业、核对缺价原因或查询单股。城市优先展示自选和当前选中的股票，每次最多绘制
                    48 栋。点击精选行情状态核对来源、时间、授权和汇率。
                  </p>
                )}
                <p>
                  「行情表」可以按代码、价格、涨跌幅、成交量或市值排序，点星标加入自选。点城名旁的涨跌分布可直接打开排行。排行和分布按当前行业统计，不受「仅看上涨」或「仅看下跌」影响。
                </p>
                <p>
                  打开「我的帝国」里的「城市回放」，拖动时间轴或逐笔查看建造过程。流水按持仓成本和现金重建。点击「保存快照」可在本机留存当时的行情估值和地块布局，模拟与真实行情分开回看。
                </p>
                <p>
                  <a href="/#replay" target="_blank" rel="noreferrer">
                    打开只读的城市回放示例
                  </a>
                  ，无需读取个人存档。
                </p>
                <p>天气按钮可控制模拟天气和街景动画。点相机拍照，在预览里点击保存。</p>
                {phoneBuild ? (
                  <p>
                    <a href="#landmarks-US">参观三地市值 500 街区</a> ·
                    账户行情、全市场版图与城市展馆请使用桌面版。
                  </p>
                ) : (
                  <>
                    <p>
                      <a href="/#atlas">按市场和行业探索全市场版图</a>
                    </p>
                    <p>
                      可在「我的帝国」预览并分享城市外观，或
                      <a data-testid="community" href="#community">
                        浏览城市展馆
                      </a>
                      。
                    </p>
                  </>
                )}
                <p>
                  <a href="/#insights" target="_blank" rel="noreferrer">
                    调节波动率、VWAP 和换手率
                  </a>
                  {' · '}
                  <a href="/#dividend" target="_blank" rel="noreferrer">
                    观看分红到账
                  </a>
                </p>
                <p>MarketVerse · Build Your Financial Empire</p>
                <p>
                  <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
                    TradingView Lightweight Charts™
                  </a>{' '}
                  © 2026 TradingView, Inc.
                </p>
              </>
            )}
            {pop === '建筑图例' && (
              <p>
                选中楼底部的紫色光环表示波动幅度，青色刻度表示换手率。价格成长模式下，金线标出成交量加权均价（VWAP）的参考高度。点击资产的「金融图层」可查看口径及开关。缺少数据时隐藏对应标记。
              </p>
            )}
            {pop === '建筑图例' && empire && (
              <p>
                个人城市按持仓美元估值分为八级，级内按对数缩放。柱廊代表现金和金融资产，双塔代表
                ETF，阶梯数字塔代表加密资产。切换手动布局后，可以拖动楼体到空地。
              </p>
            )}
            {pop === '建筑图例' && !empire && (
              <>
                <p>
                  每栋彩色建筑代表一项资产。默认由基准市值确定初始楼高，再按相对基准的可比价格成长。缺少市值时统一起步。加密实价使用滚动
                  24
                  小时涨跌幅。短期价格放大日常变化，长期成长让涨至两倍、五倍的楼高仍有区别。切换尺度不重置基准，不改变收益或持仓市值。模拟模式还可以按市值切换高度。楼高不用于比较跨市场估值。
                </p>
                <p>
                  金融总部有阶梯和柱廊，科技楼带芯片，能源设施有储罐。楼体展示品牌图标或专属简称徽章。蓝灰色背景建筑只作装饰。
                </p>
                <p>
                  <b className="up">上涨</b> 与 <b className="down">下跌</b>{' '}
                  的颜色随涨跌幅加深。楼高与装饰根据可比价格更新。灯光、车流和行人优先跟随分钟相对量。历史不足时按上一个完整分钟的成交量变化，暂不能比较放量。只有日频数据或缺少可靠成交量时，街景保持中性。
                </p>
              </>
            )}
          </Modal>
        )}
      </main>
    </GrowthContext.Provider>
  )
}
