import { DottieMark } from '../DottieMark'
import {
  aimLandmark,
  type LandmarkPoint,
  landmarkEntry,
  leaveLandmarks,
  lookupFromLandmarks,
  switchLandmarks,
} from '../marketReturn'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { investable, referenceCode } from '@marketverse/market-engine'
import { ReferenceQuote } from './ReferenceQuote'
import { stockQueryCode } from '@marketverse/market-engine/public'
import { matchesInstrument, type Instrument } from '@marketverse/shared'
import { phoneBuild } from '../phone/runtime'
import {
  ArrowLeft,
  ChartNoAxesCombined,
  ChartNoAxesColumnIncreasing,
  Cuboid,
  ChevronLeft,
  ChevronRight,
  Focus,
  Landmark,
  LayoutGrid,
  Minus,
  Moon,
  Plus,
  Rotate3D,
  Scan,
  Search,
  Sun,
  Tags,
} from 'lucide-react'
import {
  City,
  capDimensions,
  companyDesign,
  markSource,
  portraitLot,
  seedOf,
  type CityProps,
  type Tower,
} from '@marketverse/city-engine'
import { BrandMark, Flag } from '../Controls'
import { cities, compact, usePrefs } from '../state'
import { coordinate } from './mapModel'
import {
  rankCurrency as currency,
  rankDate,
  rankDirectory,
  rankLanding,
  rankNeighborhood,
} from './landmarkRank'
import Preview from './BuildingPreview'
import { EditionSwitch } from './BuildingComparison'
import './Landmarks.css'
import LandmarkDottie from './LandmarkDottie'
import LandmarkGallery from './LandmarkGallery'
import { galleryMatches, gallerySymbol } from './galleryFind'

const venues = ['US', 'CN', 'HK'] as const
type Venue = (typeof venues)[number]
const units = { US: '美元', CN: '元', HK: '港元' }
const styles = ['简约', '标准', '精装', '高阶', '旗舰']
const catalogue = rankDirectory().map(
  ({ id, market, symbol, exchange, theme, intro, name, rank, companyRank, kind, cap }) => {
    const listing = { id, symbol, kind, market, sector: theme, industry: theme }
    const design = companyDesign({ ...listing, siteStudy: true })
    const original = design?.site ? companyDesign(listing) : design
    return {
      id,
      market,
      rank,
      companyRank,
      name,
      exchange,
      theme,
      symbol,
      cap,
      quotedStock: kind === 'stock',
      kind: 'stock' as const,
      site: design?.site,
      detail: [design?.inspiration, original === design ? undefined : original?.inspiration]
        .join(' ')
        .normalize('NFKC')
        .toLowerCase(),
      hasChoice: !!design?.site && !original?.site,
      key: [
        name,
        symbol,
        theme,
        exchange,
        intro,
        design?.title,
        design?.site,
        original?.title,
        original?.section,
      ]
        .join(' ')
        .normalize('NFKC')
        .toLowerCase(),
    }
  },
)
type Entry = (typeof catalogue)[number]

function tower(q: Entry, i: number, count: number, businessId?: string): Tower {
  return {
    ...coordinate(i, count, q.market === 'HK'),
    ...capDimensions(q.market, q.cap),
    id: q.id,
    symbol: q.symbol,
    name: q.name,
    sector: q.theme,
    industry: q.theme,
    kind: q.kind,
    market: q.market,
    seed: seedOf(q.id),
    rank: q.rank,
    siteStudy: (q.hasChoice && businessId !== q.id) || undefined,
    changeMissing: true,
    change: 0,
    activity: 0,
    busy: 0,
  }
}
function canLookup(q: Entry) {
  if (!q.quotedStock) return false
  const item: Instrument = {
    id: q.id,
    symbol: q.symbol,
    market: q.market,
    name: q.name,
    kind: 'stock',
    exchange: q.exchange,
    currency: currency[q.market],
    category: '股票',
    sector: q.theme,
  }
  return matchesInstrument(item) && investable(item) && (!phoneBuild || !!stockQueryCode(item))
}
function View({
  q,
  t,
  lookup,
  setStudy,
}: {
  q: Entry
  t: Tower
  lookup: () => void
  setStudy: (site: boolean) => void
}) {
  const design = companyDesign(t)!
  return (
    <section className="lm-detail" data-testid="landmark-detail">
      <div className="lm-issuer">
        <BrandMark q={q} />
        <div>
          <small>
            {q.exchange} · {q.symbol}
          </small>
          <h2>{q.name}</h2>
        </div>
        <strong>#{q.rank}</strong>
      </div>
      <div className="lm-value">
        {compact(q.cap)}
        <span>{units[q.market]}</span>
      </div>
      <div className="lm-scale" aria-hidden>
        <div style={{ width: (t.height / 16.65) * 100 + '%' }} />
      </div>
      <div className="lm-grade">
        <span>相对高度 {t.height.toFixed(2)}</span>
        <span>{styles[t.grade!]}楼体</span>
      </div>
      {canLookup(q) ? (
        <button
          type="button"
          className="lm-lookup"
          data-testid="landmark-lookup"
          aria-label={'在真实行情表查找 ' + q.symbol}
          onClick={lookup}
        >
          <ChartNoAxesCombined size={16} aria-hidden />
          <span>查看真实行情</span>
          <small>{phoneBuild ? '按需查询' : '联网'}</small>
          <ChevronRight size={14} aria-hidden />
        </button>
      ) : referenceCode(q.id) === 'us' + q.symbol && q.market === 'US' && q.exchange === 'NYSE' ? (
        <ReferenceQuote key={q.id} id={q.id} symbol={q.symbol} />
      ) : (
        <p className="lm-note lm-readonly">仅供查看市值快照，未接入单股查询。</p>
      )}
      <div className="at-model">
        {q.hasChoice && <EditionSwitch site={!!t.siteStudy} setStudy={setStudy} />}
        <h3 aria-live="polite">
          <Landmark size={16} />
          {design.title}
        </h3>
        <div className={'lm-basis' + (design.site ? ' from-site' : '')} data-testid="model-origin">
          {!q.hasChoice && <span>{design.site ? '实景取材' : '业务意象'}</span>}
          <strong>{design.site ?? [q.theme, design.section].filter(Boolean).join(' · ')}</strong>
        </div>
        <p className="at-inspiration">{design.inspiration}</p>
        <Preview tower={t} title={design.title} />
      </div>
      <p className="lm-note">楼牌采用{markSource(t)}</p>
      <p className="lm-note">
        楼高随本币总市值递增，占地和装饰分五档。切换街区保留同一尺度。按公司排名取同一市场排名最高的股类，按挂牌排名分别展示各股类，市值请勿相加。
      </p>
    </section>
  )
}
const cameras = [
  ['out', '缩小', Minus],
  ['in', '放大', Plus],
  ['rotate', '旋转 45 度', Rotate3D],
  ['focus', '定位选中建筑', Focus],
  ['reset', '重置视角', Scan],
] as const

export default function Landmarks({ market }: { market: Venue }) {
  const preferences = usePrefs()
  const [{ view, key, target }] = useState(landmarkEntry)
  const [arrival] = useState(() => (view ? undefined : rankLanding(target, market)))
  const [day, light] = useState(view?.day ?? preferences.day)
  const [labels, tag] = useState(view?.labels ?? preferences.labels)
  const [query, search] = useState(view?.query ?? ''),
    [theme, filter] = useState(view?.theme ?? '')
  const [size, limit] = useState(view?.size ?? arrival?.size ?? 25),
    [page, turn] = useState(view?.page ?? arrival?.page ?? 0)
  const [selected, pick] = useState(view?.id ?? arrival?.id ?? '')
  const [asking, ask] = useState(false)
  const [gallery, browse] = useState(false)
  const galleryButton = useRef<HTMLButtonElement>(null)
  const fromGallery = useRef<'card' | 'dismiss' | undefined>(undefined)
  const [focused, isolate] = useState(view?.focused ?? !!arrival)
  const [modelFor, setModel] = useState<string>()
  const [command, move] = useState<
    (NonNullable<CityProps['cameraAction']> & { filter?: boolean }) | undefined
  >(arrival ? { action: 'focus' } : undefined)
  const [info, show] = useState(view?.info ?? !!arrival)
  const list = useRef<HTMLDivElement>(null)
  const detail = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (gallery || !fromGallery.current) return
    const target = fromGallery.current === 'card' ? detail : galleryButton
    fromGallery.current = undefined
    target.current?.focus({ preventScroll: true })
  }, [gallery])
  const [companies, group] = useState(view?.companies ?? arrival?.companies ?? true)
  const [edition, setEdition] = useState<LandmarkPoint['edition']>(view?.edition ?? 'all')
  const [businessId, setBusinessId] = useState(view?.businessId)
  useLayoutEffect(() => {
    if (!view) return
    if (list.current) list.current.scrollTop = view.listTop
    if (detail.current) detail.current.scrollTop = view.detailTop
  }, [view])
  const marketRows = useMemo(
    () =>
      catalogue
        .filter((q) => q.market === market && (!companies || !!q.companyRank))
        .slice(0, 500)
        .map((q, i) => ({ ...q, rank: i + 1 })),
    [market, companies],
  )
  const counts = useMemo(() => {
    const both = marketRows.filter((row) => row.hasChoice).length
    return { all: marketRows.length, both, single: marketRows.length - both }
  }, [marketRows])
  const themes = useMemo(
    () =>
      Array.from(new Set(marketRows.map((q) => q.theme))).sort((a, b) =>
        a.localeCompare(b, 'zh-CN'),
      ),
    [marketRows],
  )
  const filtered = useMemo(
    () =>
      marketRows.filter(
        (q) =>
          (edition === 'all' || (edition === 'both' ? q.hasChoice : !q.hasChoice)) &&
          (!theme || q.theme === theme),
      ),
    [marketRows, theme, edition],
  )
  const ranked = useMemo(
    () =>
      catalogue.filter(
        (r) => r.market === market && (r.rank <= 500 || (r.companyRank && r.companyRank <= 500)),
      ),
    [market],
  )
  const symbols = useMemo(() => ranked.map((q) => q.symbol), [ranked])
  const rows = useMemo(() => {
    if (!query.trim()) return filtered
    return galleryMatches(filtered, symbols, query).map((index) => filtered[index])
  }, [symbols, filtered, query])
  const camera = useMemo(
    () => (command?.filter && rows.length === 1 ? { action: 'inspect' as const } : command),
    [command, rows],
  )
  // A cross-section includes both extremes, keeping the underlying ranks and scales.
  const visible = useMemo(
    () =>
      size === 0
        ? rows.length > 25
          ? Array.from({ length: 25 }, (_, i) => rows[Math.round((i * (rows.length - 1)) / 24)])
          : rows
        : rows.slice(page * size, (page + 1) * size),
    [rows, page, size],
  )
  const galleryItems = size ? rows : visible
  const galleryTower = useCallback(
    (i: number) => tower(galleryItems[i], 0, 1, businessId),
    [galleryItems, businessId],
  )
  const towers = useMemo(
    () => visible.map((q, i) => tower(q, i, visible.length, businessId)),
    [visible, businessId],
  )
  const index = Math.max(
    0,
    visible.findIndex((q) => q.id === selected),
  )
  const q = visible[index],
    t = towers[index]
  const neighborhood = useMemo(
    () =>
      rows.length === 1 && q && query.trim() ? rankNeighborhood(filtered, q.id, size) : undefined,
    [rows, q, query, filtered, size],
  )
  const model = !!q && modelFor === q.id
  const individual = visible.length === 1 || focused || model
  // The scale belongs to this lens only. The detail panel, ticker lookup,
  // Dottie and gallery must keep using the original ranking and cap height.
  const street = useMemo(() => (model && t ? [portraitLot(t)] : towers), [model, t, towers])
  const restoreScale = useCallback(() => {
    setModel(undefined)
    move({
      action: visible.length === 1 ? 'inspect' : focused ? 'focus' : 'reset',
      modelView: 'close',
    })
  }, [visible.length, focused])
  function studyModel() {
    if (!q) return
    setModel(q.id)
    move({ action: 'inspect', modelView: 'open' })
  }
  const rooftop = labels && individual
  const design = asking && t ? companyDesign(t) : undefined
  function readGuide() {
    show(true)
    if (detail.current) detail.current.scrollTop = 0
  }
  function lookup() {
    if (!q || !canLookup(q)) return
    lookupFromLandmarks(key, {
      market,
      id: q.id,
      symbol: q.symbol,
      query,
      theme,
      size,
      page,
      companies,
      edition,
      businessId,
      focused,
      day,
      labels,
      info,
      listTop: list.current?.scrollTop ?? 0,
      detailTop: detail.current?.scrollTop ?? 0,
    })
  }
  const pages = Math.max(1, size ? Math.ceil(rows.length / size) : 1)
  function reset(n = 0) {
    setModel(undefined)
    setBusinessId(undefined)
    turn(n)
    pick('')
    isolate(false)
    move({ action: 'reset', filter: true })
    if (list.current) list.current.scrollTop = 0
  }
  function selectBuilding(id: string) {
    if (id !== businessId) setBusinessId(undefined)
    pick(id)
    isolate(true)
  }
  function choose(id: string) {
    setModel(undefined)
    selectBuilding(id)
    move({ action: visible.length === 1 && model ? 'inspect' : 'focus' })
  }
  const pendingListFocus = useRef(false)
  function otherRanking(term: string) {
    const symbol = gallerySymbol(symbols, term)
    if (!symbol || marketRows.some((item) => item.symbol === symbol)) return
    const row = ranked.find((item) => item.symbol === symbol)
    if (!row) return
    const rank = companies ? row.rank : row.companyRank
    if (!rank || rank > 500) return
    const incompatibleTheme = !!theme && row.theme !== theme
    const incompatiblePlan = edition !== 'all' && (edition === 'both') !== row.hasChoice
    const clear = [
      ...(incompatibleTheme ? ['行业'] : []),
      ...(incompatiblePlan ? ['造型'] : []),
    ].join('和')
    const mode = companies ? '挂牌' : '公司'
    return (
      <div className="lm-alternative">
        <span role="status">
          <b>{symbol}</b> · {row.name}
          <span>
            {mode}排名第 {rank} 名
          </span>
        </span>
        <button
          type="button"
          onClick={() => {
            if (incompatibleTheme) filter('')
            if (incompatiblePlan) setEdition('all')
            group(!companies)
            search(symbol)
            pendingListFocus.current = true
            show(false)
            browse(false)
            reset()
          }}
        >
          {clear && '取消' + clear + '筛选，'}按{mode}查看 {symbol}
          <ChevronRight size={15} aria-hidden />
        </button>
      </div>
    )
  }
  function reveal() {
    if (!q || !neighborhood) return
    pendingListFocus.current = true
    show(false)
    search('')
    limit(neighborhood.size)
    turn(neighborhood.page)
    choose(q.id)
  }
  useEffect(() => {
    if ((!focused && !model) || asking || gallery) return
    const cancel = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !document.querySelector('dialog[open]') &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        if (model) restoreScale()
        else isolate(false)
      }
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [focused, asking, gallery, model, restoreScale])
  useEffect(() => {
    const root = list.current,
      active = root?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
    if (root && active) {
      if (pendingListFocus.current) {
        pendingListFocus.current = false
        active.focus({ preventScroll: true })
      }
      const y = active.offsetTop - root.scrollTop
      if (y < 0 || y + active.offsetHeight > root.clientHeight)
        root.scrollTop = active.offsetTop - (root.clientHeight - active.offsetHeight) / 2
    }
  }, [q, visible])
  return (
    <div className="lm" data-testid="landmarks-page">
      <div className="lm-top">
        <button
          title="返回市场"
          onClick={() => {
            leaveLandmarks()
          }}
        >
          <ArrowLeft size={19} />
        </button>
        <h1>
          市值 <b>500</b>
        </h1>
        <nav aria-label="市值市场">
          {venues.map((m) => (
            <button
              key={m}
              aria-pressed={market === m}
              onClick={() => {
                switchLandmarks(m)
              }}
            >
              <Flag market={m} />
              {cities[m][0]}
            </button>
          ))}
        </nav>
        <small>
          {rankDate[market]} 收盘快照 · {currency[market]}
          <span className="lm-offline"> · 离线可用</span>
        </small>
        <button
          className="lm-gallery-button"
          type="button"
          ref={galleryButton}
          title="按楼找公司"
          aria-label="打开建筑图册"
          aria-haspopup="dialog"
          disabled={!q}
          onClick={() => browse(true)}
        >
          <LayoutGrid size={17} aria-hidden />
          <span>建筑图册</span>
        </button>
        <button
          className="lm-guide"
          aria-label="问 Dottie"
          title="问 Dottie"
          aria-haspopup="dialog"
          onClick={() => ask(true)}
        >
          <DottieMark size={18} />
          <span>问 Dottie</span>
        </button>
      </div>
      {gallery && q && (
        <LandmarkGallery
          key={market}
          items={galleryItems}
          otherRanking={otherRanking}
          symbols={symbols}
          market={cities[market][0]}
          companies={companies}
          sampled={!size}
          theme={theme}
          selected={q.id}
          date={rankDate[market]}
          model={galleryTower}
          close={() => {
            fromGallery.current = 'dismiss'
            browse(false)
          }}
          choose={(i) => {
            const row = galleryItems[i]
            if (!row) return
            if (size) turn(Math.floor(i / size))
            choose(row.id)
            readGuide()
            fromGallery.current = 'card'
            browse(false)
          }}
        />
      )}
      {asking && (
        <LandmarkDottie
          market={market}
          close={() => ask(false)}
          counts={counts}
          pickEdition={(value) => {
            ask(false)
            show(false)
            search('')
            filter('')
            setEdition(value)
            reset()
          }}
          current={
            q && t && design
              ? {
                  name: q.name,
                  symbol: q.symbol,
                  id: q.id,
                  rank: q.rank,
                  companies,
                  amount: compact(q.cap) + ' ' + units[market],
                  height: t.height,
                  title: design.title,
                  origin: design.site ?? q.theme,
                  story: design.inspiration,
                  site: !!design.site,
                  canLookup: canLookup(q),
                  choice: q.hasChoice,
                  model,
                  neighborhood: neighborhood && {
                    page: neighborhood.page,
                    size: neighborhood.size,
                    cross: !size,
                  },
                }
              : undefined
          }
          jump={(id, to) => {
            if (!rankLanding(id, to)) return
            ask(false)
            if (to === market && visible.some((item) => item.id === id)) {
              choose(id)
              readGuide()
            } else aimLandmark(key, to, id)
          }}
          act={(action) => {
            ask(false)
            if (!q) return
            if (action === 'model') {
              show(false)
              studyModel()
            } else if (action === 'compare') {
              show(false)
              restoreScale()
            } else if (action === 'gallery') browse(true)
            else if (action === 'neighbors') reveal()
            else if (action === 'lookup') lookup()
            else if (action === 'focus') {
              show(false)
              choose(q.id)
            } else readGuide()
          }}
        />
      )}
      <div className="lm-directory">
        <div className="lm-query">
          <label>
            <Search size={15} />
            <input
              type="search"
              aria-label="搜索公司或排名"
              placeholder="公司、建筑、城市或 #排名"
              value={query}
              onChange={(e) => {
                search(e.target.value)
                reset()
              }}
            />
          </label>
          <div>
            <select
              aria-label="行业主题"
              value={theme}
              onChange={(e) => {
                filter(e.target.value)
                reset()
              }}
            >
              <option value="">全部行业</option>
              {themes.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <select
              aria-label="街区规模"
              value={size}
              onChange={(e) => {
                limit(Number(e.target.value))
                reset()
              }}
            >
              <option value={0}>跨排名对比</option>
              {[25, 50, 100, 500].map((n) => (
                <option value={n} key={n}>
                  {n} 栋一组
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="lm-legend">
          <button
            title="切换公司或挂牌排名"
            onClick={() => {
              group(!companies)
              reset()
            }}
          >
            {companies ? '按公司' : '按挂牌'} ⇄
          </button>
          <select
            className="lm-site-filter"
            aria-label="筛选建筑造型"
            title="双造型可在实景取材和业务意象之间切换"
            value={edition}
            data-filtered={edition !== 'all'}
            onChange={(e) => {
              const next = e.currentTarget.value
              if (next === 'all' || next === 'both' || next === 'single') {
                setEdition(next)
                reset()
              }
            }}
          >
            <option value="all">全部造型</option>
            <option value="both">双造型</option>
            <option value="single">单造型</option>
          </select>
          <span>总市值（{units[market]}）</span>
        </div>
        <div
          className={'lm-list' + (neighborhood ? ' lm-one' : '')}
          ref={list}
          data-testid="landmark-list"
        >
          {visible.map((a) => (
            <button key={a.id} aria-pressed={q === a} onClick={() => choose(a.id)}>
              <i>{a.rank}</i>
              <BrandMark q={a} />
              <span>
                <b>{a.name}</b>
                <small>
                  {a.symbol}
                  {a.site && <em>{a.hasChoice ? '双造型' : '实景'}</em>}
                </small>
              </span>
              <span>{compact(a.cap)}</span>
            </button>
          ))}
        </div>
        {q && neighborhood ? (
          <section key={q.id} className="lm-near" aria-label="搜索结果与所在街区">
            <div className="lm-near-actions">
              {canLookup(q) ? (
                <button
                  type="button"
                  className="lm-near-shortcut"
                  aria-label={'打开 ' + q.symbol + ' 的行情表'}
                  onClick={lookup}
                >
                  <ChartNoAxesCombined size={16} aria-hidden />
                  行情表<small>{phoneBuild ? '按需' : '联网'}</small>
                </button>
              ) : (
                <button
                  type="button"
                  className="lm-near-shortcut"
                  aria-label={'查看 ' + q.symbol + ' 的建筑图鉴'}
                  onClick={readGuide}
                >
                  <Landmark size={16} aria-hidden />
                  看图鉴
                </button>
              )}
              <button
                type="button"
                className="lm-near-locate"
                onClick={reveal}
                title={'清除搜索，保留行业、造型和排名口径' + (size ? '' : '，切换到 25 栋一组')}
              >
                <Focus size={16} aria-hidden />
                {size ? '回到第 ' + (neighborhood.page + 1) + ' 街区' : '定位到 25 栋街区'}
              </button>
            </div>
            <div className="lm-near-content" role="group" aria-label="附近排名">
              <div className="lm-near-caption">
                <h2>附近排名</h2>
                <span>
                  {theme || '全部行业'} ·{' '}
                  {edition === 'all' ? '全部造型' : edition === 'both' ? '双造型' : '单造型'}
                </span>
              </div>
              {neighborhood.nearby.map((a) => (
                <button
                  type="button"
                  key={a.id}
                  aria-label={'单独看第 ' + a.rank + ' 名 ' + a.name + ' ' + a.symbol}
                  onClick={() => {
                    search('#' + a.rank)
                    reset()
                    show(false)
                    pendingListFocus.current = true
                  }}
                >
                  <i>#{a.rank}</i>
                  <BrandMark q={a} />
                  <span>
                    <b>{a.name}</b>
                    <small>{a.symbol}</small>
                  </span>
                  <span>{compact(a.cap)}</span>
                  <ChevronRight size={14} aria-hidden />
                </button>
              ))}
            </div>
          </section>
        ) : (
          <div className="lm-pages">
            <button title="上一街区" disabled={!page} onClick={() => reset(page - 1)}>
              <ChevronLeft size={16} />
            </button>
            {size ? (
              <select
                value={page}
                aria-label="选择街区"
                onChange={(e) => reset(Number(e.target.value))}
              >
                {Array.from({ length: pages }, (_, n) => (
                  <option key={n} value={n}>
                    {n + 1} / {pages} · 共 {rows.length} 条
                  </option>
                ))}
              </select>
            ) : (
              <small>
                选取 {visible.length} / {rows.length} 栋
              </small>
            )}
            <button title="下一街区" disabled={page >= pages - 1} onClick={() => reset(page + 1)}>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="lm-scene" data-scale={model ? 'model' : 'cap'}>
        {q ? (
          <>
            <City
              capView
              viewKey={'rank-' + key + '-' + market}
              rememberView={!model}
              animated={!asking && !gallery}
              ensureFirstPaint={phoneBuild}
              towers={street}
              selected={q.id}
              onSelect={selectBuilding}
              focusSelected={focused && street.length > 1}
              rooftopMark={rooftop}
              hideMarks={rooftop}
              scene={market}
              day={day}
              reverse={false}
              high={preferences.high}
              reduced={preferences.reduced}
              labels={labels}
              cameraAction={camera}
              panel={false}
              renderer={preferences.renderer}
              adaptive={preferences.adaptive}
              labelLimit={preferences.labelLimit}
            />
            <div className="lm-heading">
              <h2>{cities[market][1]}</h2>
              <span>
                {theme || '全部行业'} ·{' '}
                {model
                  ? q.symbol + ' · 单栋造型'
                  : neighborhood
                    ? '单栋查看 · #' + q.rank
                    : (size ? '第 ' + (page + 1) + ' 街区' : '跨排名对比') +
                      ' · ' +
                      visible.length +
                      ' 栋'}
              </span>
            </div>
            {individual && (
              <div className="lm-form">
                <button
                  type="button"
                  aria-label={model ? '看市值 · 恢复原楼高' : '等高看造型'}
                  title={model ? '恢复按市值比较楼高' : '将这一栋按统一楼高放大，查看造型'}
                  aria-describedby="lm-proportion"
                  onClick={model ? restoreScale : studyModel}
                >
                  {model ? (
                    <ChartNoAxesColumnIncreasing aria-hidden size={16} />
                  ) : (
                    <Cuboid aria-hidden size={16} />
                  )}
                  {model ? '看市值' : '看造型'}
                </button>
                <span id="lm-proportion" role="status">
                  {model ? '等高模型 · 仅看造型' : '楼高按市值'}
                </span>
              </div>
            )}
            <div className="lm-dock">
              <div>
                {cameras.map(([action, title, Icon]) => (
                  <button
                    title={title}
                    key={action}
                    onClick={() => {
                      if (model && (action === 'focus' || action === 'reset')) {
                        move({
                          action: 'inspect',
                          modelView: action === 'reset' ? 'reset' : undefined,
                        })
                        return
                      }
                      if (action === 'reset') isolate(false)
                      else if (action === 'focus') isolate(true)
                      move({ action })
                    }}
                  >
                    <Icon size={17} />
                  </button>
                ))}
                <button title="显示排名" aria-pressed={labels} onClick={() => tag(!labels)}>
                  <Tags size={17} />
                </button>
                <button title={day ? '切到夜间' : '切到白天'} onClick={() => light(!day)}>
                  {day ? <Moon size={17} /> : <Sun size={17} />}
                </button>
              </div>
              <span>方向键、WASD 或拖动平移 · Shift + 拖动旋转 · 滚轮缩放</span>
            </div>
            <button className="lm-toggle" aria-expanded={info} onClick={() => show(!info)}>
              <BrandMark q={q} />#{q.rank} {q.name} · {info ? '收起' : '图鉴'}
            </button>
          </>
        ) : (
          <div className="lm-empty">
            {otherRanking(query) ?? '没有匹配的公司'}
            <button
              onClick={() => {
                search('')
                filter('')
                setEdition('all')
                reset()
              }}
            >
              清空筛选
            </button>
          </div>
        )}
      </div>
      <div
        ref={detail}
        tabIndex={-1}
        role="region"
        aria-label="建筑详情"
        className={'lm-study' + (info ? ' open' : '')}
      >
        {q && (
          <View
            q={q}
            t={t}
            lookup={lookup}
            setStudy={(site) => setBusinessId(site ? undefined : q.id)}
          />
        )}
      </div>
    </div>
  )
}
