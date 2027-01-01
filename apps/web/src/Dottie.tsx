import { DottieMark } from './DottieMark'
import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from 'react'
import { phoneBuild } from './phone/runtime'
import {
  ArrowRight,
  SendHorizontal,
  Search,
  Sparkles,
  ListChecks,
  Compass,
  BookOpen,
  MapPinned,
  TableProperties,
  ChartCandlestick,
  ChartNoAxesCombined,
  Bell,
  Landmark,
  ChevronLeft,
} from 'lucide-react'
import { steps, practiceRows, type Progress } from './firstSteps'
import { BrandMark } from './Controls'
import { PracticeBuilding } from './PracticeBuilding'
import { CandleLesson } from './CandleLesson'
import { practiceDay } from './candlePractice'
import { offerDraft, sameView, type GuideDraft } from './guideDraft'
import { operationMatches, type Operation } from './operationMatches'
import type { AnalysisContext } from './DottieAI'
import { cities, usePrefs } from './state'
import type { Tower } from '@marketverse/city-engine'
import { buildingEditions } from './world/buildingEditions'
import type { Market, Quote } from '@marketverse/shared'
import {
  explain,
  matchTopic,
  requestedClock,
  topics,
  type Topic,
  type Context,
  type Destination,
} from './dottieGuide'
import {
  currentQuote,
  lookupRoute,
  openGuide,
  quoteRequest,
  type QuoteRequest,
  type Listing,
  type GuideSearch,
} from './guideQuote'
import { useKeyboardViewport } from './useKeyboardViewport'
import './dottie.css'
import { indexedLandmark, landmarkGuide, type LandmarkGuide } from './landmarkGuide'

const DottieAI = lazy(() => import('./DottieAI'))
const MarketClocks = lazy(() => import('./MarketClocks'))
const StudyCard = lazy(() => import('./StudyCard'))
const DottieHeight = lazy(() => import('./DottieHeight'))

type Props = Context & {
  guideTower?: Tower
  practice?: (q: Quote) => void
  step: Progress
  progress: (step: Progress) => void
  tour: boolean
  directIndex?: boolean
  rows: Quote[]
  navigate: (to: Destination, focus?: Quote) => void
  searchListing: (listing: GuideSearch) => void
  visitTower: (id: string, market: Quote['market']) => void
  analysis: AnalysisContext
}
export default function Dottie(props: Props) {
  const [mode, switchTo] = useState<'guide' | 'check' | 'model'>('guide')
  const [transferred, transfer] = useState<GuideDraft>()
  const [showIndex, setShowIndex] = useState(!!props.directIndex)
  const choose = (next: typeof mode) => {
    transfer(undefined)
    if (next !== 'guide') setShowIndex(false)
    switchTo(next)
  }
  const analysis = mode !== 'guide'
  const [tour, walk] = useState(props.tour)
  const [initial, topic] = useState<Topic>()
  const [clockLead, orderClock] = useState<Market>()
  const [building, showBuilding] = useState<LandmarkGuide>()
  const [requested, request] = useState<QuoteRequest>()
  return (
    <div className={'dottie' + (analysis ? ' ai-active' : '')} data-testid="dottie">
      <div className="dt-tabs" role="group" aria-label="Dottie 功能">
        <button aria-pressed={!analysis} onClick={() => choose('guide')}>
          <Compass size={16} />
          操作向导
        </button>
        <button aria-pressed={mode === 'check'} onClick={() => choose('check')}>
          <ListChecks size={16} />
          本机核对
        </button>
        {!phoneBuild && (
          <button aria-pressed={mode === 'model'} onClick={() => choose('model')}>
            <Sparkles size={16} />
            AI 解读
          </button>
        )}
      </div>
      {analysis ? (
        <Suspense fallback={<p>正在打开本机分析…</p>}>
          <DottieAI
            key={mode}
            {...props}
            localOnly={mode === 'check' || phoneBuild}
            draft={transferred}
            onDraftRead={() => transfer(undefined)}
            guide={(key, question, resolved) => {
              showBuilding(
                key === 'landmarks' && !props.empire ? landmarkGuide(question, props.q) : undefined,
              )
              request(resolved ?? requestFor(question, key, props))
              setShowIndex(openGuide(question) === 'index')
              orderClock(key === 'hours' ? requestedClock(question) : undefined)
              topic(key)
              walk(false)
              choose('guide')
            }}
          />
        </Suspense>
      ) : tour ? (
        <Tour
          {...props}
          end={() => {
            topic(undefined)
            walk(false)
          }}
        />
      ) : (
        <Guide
          {...props}
          initial={initial}
          firstClock={initial === 'hours' ? clockLead : undefined}
          review={(next, draft) => {
            if (!sameView(draft, props)) return
            topic(undefined)
            transfer(draft)
            switchTo(next)
          }}
          initialIndex={showIndex}
          initialRequest={initial ? requested : undefined}
          building={initial === 'landmarks' ? building : undefined}
          begin={() => {
            topic(undefined)
            setShowIndex(false)
            walk(true)
          }}
        />
      )}
    </div>
  )
}

function StreetOption() {
  const checked = usePrefs((s) => s.streetSites === true)
  const set = usePrefs((s) => s.set)
  const help = useId()
  return (
    <label className="dt-street">
      <input
        type="checkbox"
        aria-label="街区优先实景取材"
        checked={checked}
        aria-describedby={help}
        onChange={(e) => set({ streetSites: e.target.checked })}
      />
      <span>
        街区优先实景取材<small id={help}>市场、版图和我的帝国一起切换</small>
      </span>
    </label>
  )
}

function Tour(props: Props & { end: () => void }) {
  const route = steps(props)
  const [page, setPage] = useState(() => (props.step === 'closed' ? 0 : props.step))
  const stop = route[page]
  const practice = page === 0 && props.practice ? practiceRows(props, props.analysis.data) : []
  const lesson =
    page === 1 && stop.target === 'chart' ? practiceDay(props, props.analysis.data) : undefined
  const Icon = [TableProperties, ChartCandlestick, Landmark][page]
  const tower = stop.target === 'building' ? props.guideTower : undefined
  const editions = tower && buildingEditions(tower)
  const design = editions?.street ? editions.alternate : editions?.base
  const asset = tower?.kind === 'crypto'
  const close = () => {
    props.progress('closed')
    props.end()
  }
  const select = (index: number) => {
    const step = index === 0 ? 0 : index === 1 ? 1 : 2
    if (step !== page) {
      props.progress(step)
      setPage(step)
    }
  }
  const next = () => (page === 2 ? close() : select(page + 1))
  return (
    <section className="dt-tour" aria-label="三步上手">
      <div className="dt-tour-intro">
        <DottieMark size={33} />
        <span>
          {lesson
            ? '点一下价格，我来标出它在 K 线上的位置。'
            : tower && (design?.bespoke || asset)
              ? '想看屋顶或入口？点模型就能放大。'
              : '我是 Dottie，陪你看第一座城市。'}
        </span>
      </div>
      <div className="dt-tour-map" role="group" aria-label="选择上手步骤">
        {route.map((item, i) => (
          <button
            key={item.title}
            aria-current={i === page ? 'step' : undefined}
            onClick={() => select(i)}
          >
            <span>0{i + 1}</span>
            {item.title}
          </button>
        ))}
      </div>
      <div className="dt-tour-stop" aria-live="polite" aria-atomic="true">
        {practice.length ? (
          <div className="dt-practice">
            <h3>
              选一栋楼试试<span>离线模拟</span>
            </h3>
            <p>选好后点「继续」读 K 线。</p>
            <div role="group" aria-label="四个市场的练习示例">
              {practice.map((q, index) => (
                <button
                  type="button"
                  key={q.id}
                  aria-label={'聚焦' + cities[q.market][0] + '示例 ' + q.name + ' ' + q.symbol}
                  onClick={() => props.practice?.(q)}
                >
                  <BrandMark q={q} />
                  <span className="dt-sample-name">
                    <strong>{q.name}</strong>
                    <small>{cities[q.market][0]}</small>
                    <b>{q.symbol}</b>
                  </span>
                  <PracticeBuilding q={q} order={index} />
                </button>
              ))}
            </div>
          </div>
        ) : lesson && props.q ? (
          <CandleLesson key={props.q.id} bar={lesson} q={props.q} />
        ) : tower && design && (design.bespoke || asset) ? (
          <>
            <div className="dt-portrait">
              <div className="dt-study">
                <Suspense fallback={<span>绘制中…</span>}>
                  <StudyCard tower={tower} key={tower.id + String(tower.siteStudy)} />
                </Suspense>
              </div>
              <div>
                <strong>
                  {tower.symbol} · {asset ? '资产意象' : design.site ? '实景取材' : '业务意象'}
                </strong>
                <h3>{design.title}</h3>
                <span>
                  {asset
                    ? '点模型，换到「俯看」认轮廓'
                    : (design.site ??
                      (editions?.alternate?.site
                        ? '可换成' + editions.alternate.site.split(' · ').at(-1)
                        : '点「建筑」查看设计来历'))}
                </span>
              </div>
            </div>
            <p className="dt-caption">
              {asset
                ? '特写使用统一高度。点「聚焦这栋楼」回到行情，查看楼高与价格。'
                : phoneBuild
                  ? '在「建筑」看原型和楼高，双指缩放。'
                  : '周围的楼会变为半透明。点「建筑」看楼高，点「恢复全城」退出。'}
            </p>
            {editions?.choice && <StreetOption />}
          </>
        ) : (
          <>
            <h3>
              <Icon size={24} aria-hidden />
              {stop.heading}
            </h3>
            <p>{stop.text}</p>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            if (page === 2) props.progress('closed')
            else if (page === 0 || stop.target === 'chart' || stop.target === 'intraday')
              props.progress(page === 0 ? 1 : 2)
            props.navigate(stop.target)
          }}
        >
          {stop.action}
          <ArrowRight size={16} />
        </button>
      </div>
      <small>
        {props.real || props.empire
          ? '再打开 Dottie，点「继续上手」回到这里。'
          : '随时点 Dottie 提问，或从「操作索引」找答案。'}
      </small>
      <div className="dt-tour-nav">
        <button onClick={close}>跳过引导</button>
        <button onClick={props.end}>问 Dottie</button>
        <button onClick={next}>
          {page === 2 ? '完成引导' : '下一步'}
          <ArrowRight size={14} />
        </button>
      </div>
    </section>
  )
}

type IndexChoice = { key: Topic; term: string; id?: string }

function ListingIcon({ action }: { action: Topic }) {
  const Icon =
    action === 'landmarks'
      ? Landmark
      : action === 'watch'
        ? Bell
        : action === 'chart'
          ? ChartCandlestick
          : action === 'intraday'
            ? ChartNoAxesCombined
            : TableProperties
  return <Icon aria-hidden size={17} />
}

function OperationIndex({
  real,
  rows,
  previous,
  pick,
  compose,
  hasDraft,
}: {
  real: boolean
  rows?: readonly Quote[]
  previous?: IndexChoice
  pick: (op: Operation, query: string) => void
  compose: (term: string) => void
  hasDraft: boolean
}) {
  const [term, filter] = useState(previous?.term ?? '')
  const search = useRef<HTMLInputElement>(null)
  const selected = useRef<HTMLButtonElement>(null)
  // The guide owns the last chosen topic for this tab only. Use the topic
  // itself as the anchor so changing screen orientation can't shift the row.
  // Wait for the parent dialog to open when the module is already loaded.
  useEffect(() => {
    if (selected.current) {
      selected.current.focus({ preventScroll: true })
      selected.current.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    } else search.current?.focus()
  }, [])
  const results = operationMatches(term, real, rows)
  const keys = results.flatMap((group) => group.rows)
  const chosen = (op: Operation) =>
    previous?.key === op.key && previous.id === op.listing?.id && previous.term === term
  const index = useRef<HTMLDivElement>(null)
  const resultsId = useId()
  // These stay real buttons, including for Tab, Space and screen readers.
  // A focus change must never pick an operation or update the current stock.
  function move(event: React.KeyboardEvent, from?: Operation) {
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.shiftKey ||
      event.ctrlKey ||
      event.metaKey ||
      !keys.length
    )
      return
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    const edge = from && (event.key === 'Home' || event.key === 'End')
    if (!step && !edge) return
    event.preventDefault()
    event.stopPropagation()
    const position =
      from === undefined || edge
        ? event.key === 'End' || step < 0
          ? keys.length - 1
          : 0
        : keys.indexOf(from) + step
    const button = index.current?.querySelectorAll<HTMLButtonElement>('section button')[position]
    if (!button) {
      search.current?.focus()
      return
    }
    button.focus({ preventScroll: true })
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  return (
    <div aria-label="操作索引" role="region">
      <label className="dt-find">
        <Search size={17} aria-hidden />
        <input
          type="search"
          ref={search}
          aria-label="筛选操作索引"
          aria-controls={resultsId}
          aria-keyshortcuts="ArrowDown ArrowUp"
          autoComplete="off"
          value={term}
          maxLength={60}
          onChange={(e) => filter(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            move(e)
            if (e.key === 'Enter' && keys.length === 1) {
              e.preventDefault()
              pick(keys[0], term)
            } else if (e.key === 'Enter' && !keys.length && term.trim()) {
              e.preventDefault()
              compose(term)
            }
            if (e.key === 'Escape' && term) {
              e.preventDefault()
              e.stopPropagation()
              filter('')
            }
          }}
          placeholder={rows ? '搜操作、公司名或代码' : '搜功能，例如「自选」'}
        />
        <span role="status" aria-live="polite">
          {keys.length} 项
        </span>
      </label>
      <div className="dt-index" key={term} id={resultsId} ref={index}>
        {results.map(({ label, rows: items }) => (
          <section
            key={items[0].listing?.id ?? label}
            aria-label={label}
            className={items[0].listing ? 'dt-security' : undefined}
          >
            <h3>{label}</h3>
            {items.map((k) => (
              <button
                key={k.key}
                aria-label={k.listing ? k.label + ' · ' + label : undefined}
                aria-current={chosen(k) ? 'true' : undefined}
                ref={chosen(k) ? selected : undefined}
                onKeyDown={(e) => {
                  move(e, k)
                  if (e.nativeEvent.isComposing || e.key !== 'Escape') return
                  e.preventDefault()
                  e.stopPropagation()
                  search.current?.focus()
                  search.current?.select()
                }}
                onClick={() => pick(k, term)}
              >
                {k.listing && <ListingIcon action={k.key} />}
                {k.label}
                {!k.listing && <ArrowRight size={14} aria-hidden />}
              </button>
            ))}
          </section>
        ))}
        {!keys.length && (
          <div className="dt-index-empty">
            <p>
              没有找到这项操作。
              {hasDraft
                ? '按回车回到未发出的提问。'
                : '可以换个说法，或把原话填到下方，确认后再提问。'}
            </p>
            <button type="button" onClick={() => compose(term)}>
              {hasDraft ? '回到草稿' : '填入提问框'}
              <ArrowRight aria-hidden size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function requestFor(input: string, topic: Topic | undefined, props: Props) {
  if (props.empire) return
  return quoteRequest(input, topic, props.real, props.real ? props.rows : props.analysis.data)
}

// Prefer the already-loaded quote. Never use the visual tower's drawing
// class as the quote identity, or automatically switch markets or feeds.
function SiteMarket({
  target,
  real,
  rows,
  analysis,
  navigate,
  searchListing,
  frozen,
}: Props & { target: NonNullable<LandmarkGuide['preview']> }) {
  const { listing } = target
  if (frozen || listing.kind !== 'stock') return null
  const quote = currentQuote(listing, real, real ? rows : analysis.data)
  const { table } = lookupRoute(listing, real)
  if (!quote && !table) return null
  const caption = quote
    ? real
      ? quote.mode === 'delayed'
        ? '看延迟或日终行情'
        : '查看行情'
      : '查看模拟行情'
    : '去行情表核对挂牌'
  return (
    <button
      type="button"
      className="dg-site-quote"
      onClick={() => {
        if (quote) navigate('locate', quote)
        else if (table) searchListing(table)
      }}
    >
      <ChartCandlestick size={16} aria-hidden />
      {caption}
      <ArrowRight size={15} aria-hidden />
    </button>
  )
}

function QuoteChoices(props: Props & { requested: QuoteRequest; intent: Topic }) {
  const { real, requested, intent, navigate, visitTower, searchListing } = props
  if (requested.real !== real) return <p>行情模式已切换，请重新选择证券。</p>
  if (requested.message)
    return (
      <>
        <b>请核对证券</b>
        <p>{requested.message}</p>
      </>
    )
  const market = requested.group
  if (market) {
    const group = requested.choices
    return (
      <div className="dg-basket">
        <b>
          {{ US: '美股', HK: '港股', CN: 'A 股' }[market]} · 待核对 {group.length} 只
          <span>{group[0].currency}</span>
        </b>
        <ol aria-label="Dottie 找到的股票">
          {group.map((item) => (
            <li key={item.id}>
              <strong>{item.symbol}</strong>
              <span>{item.name}</span>
            </li>
          ))}
        </ol>
        <p>
          {!real && '下一步会联网。'}核对后先添加，点「查询」才向 AShareAPI 发送代码。日线可能延迟。
        </p>
        <button type="button" onClick={() => searchListing({ market, group })}>
          {real ? '核对' : '切到真实行情并核对'} {group.length} 只
          <ArrowRight size={16} aria-hidden />
        </button>
      </div>
    )
  }
  const links = requested.choices.map((item) => {
    const q = currentQuote(item, real, real ? props.rows : props.analysis.data)
    const venue = { US: '美股', HK: '港股', CN: 'A 股', CRYPTO: '加密资产' }[item.market]
    const title = venue + ' · ' + item.symbol + ' · ' + item.name
    if (q) {
      const guide = explain(intent, { ...props, q, market: q.market, frozen: false })
      const target =
        guide.link && ['chart', 'intraday', 'watch'].includes(guide.link[0])
          ? guide.link
          : undefined
      return {
        item,
        title: real && q.mode === 'delayed' ? title + ' · 延迟或日终' : title,
        detail:
          intent === 'table'
            ? '已找到这只证券。点击下方可聚焦到对应街区，查看价格和涨跌。'
            : intent === 'chart' && !real
              ? '打开模拟日 K，点选蜡烛核对开盘、最高、最低和收盘价。图表上方可切换周期。'
              : guide.text,
        label: target?.[1] ?? '查看行情',
        act: () => navigate(target?.[0] ?? 'locate', q),
      }
    }
    const { table, tower, label, detail } = lookupRoute(item, real)
    return {
      item,
      title,
      detail,
      label,
      act: table
        ? () => searchListing(table)
        : tower
          ? () => visitTower(item.id, item.market)
          : undefined,
    }
  })
  const multiple = links.length > 1
  return (
    <>
      <b>{multiple ? '请按市场、代码和股类选择证券' : links[0].title}</b>
      {!multiple && <p>{links[0].detail}</p>}
      <div className="dg-landmarks dg-targets">
        {links.map(({ item, title, label, act, detail }) =>
          act ? (
            <button key={item.id} type="button" onClick={act}>
              <span>
                {multiple ? <strong>{title}</strong> : item.symbol + ' · '}
                {label}
              </span>
              <ArrowRight size={16} aria-hidden />
            </button>
          ) : multiple ? (
            <p key={item.id}>
              {title} · {detail}
            </p>
          ) : null,
        )}
      </div>
    </>
  )
}

function Guide(
  props: Props & {
    initial?: Topic
    firstClock?: Market
    building?: LandmarkGuide
    initialIndex: boolean
    initialRequest?: QuoteRequest
    begin: () => void
    review: (mode: 'check' | 'model', draft: GuideDraft) => void
  },
) {
  const [text, edit] = useState('')
  const [draft, setDraft] = useState<GuideDraft>()
  const input = useRef<HTMLInputElement>(null)
  const [visit, setVisit] = useState(props.building)
  const [firstClock, orderClock] = useState(props.firstClock)
  const [topic, setTopic] = useState<Topic | 'unknown' | undefined>(props.initial)
  const [index, browse] = useState(props.initialIndex)
  const [previous, remember] = useState<IndexChoice>()
  const [requested, focus] = useState(props.initialRequest)
  const sheet = useRef<HTMLDivElement>(null)
  useKeyboardViewport(sheet, 'dg')
  const answer = useRef<HTMLDivElement>(null)
  // Only move to a new answer on an explicit request, never on a quote update.
  const [request, revealAnswer] = useReducer((id: number) => id + 1, props.initial ? 1 : 0)
  useLayoutEffect(() => {
    if (!request) return
    answer.current?.focus({ preventScroll: true })
    answer.current?.scrollIntoView({
      block: answer.current?.querySelector('.dg-basket, .dg-clock, .dg-site') ? 'start' : 'nearest',
    })
  }, [request])
  const pick = (key?: Topic, query = '', listing?: Listing) => {
    // Keep the search box inert. Resolve a named listing only after the
    // user chooses a topic, without changing the current market or feed.
    const term = query.trim()
    const question = !listing && key && term && matchTopic(term) === key ? term : ''
    const match =
      listing && key !== 'landmarks'
        ? { choices: [listing], real: props.real }
        : question && key
          ? requestFor(question, key, props)
          : undefined
    orderClock(key === 'hours' ? requestedClock(term) : undefined)
    setDraft(undefined)
    setVisit(
      key === 'landmarks' && !props.empire
        ? listing
          ? indexedLandmark(listing)
          : question
            ? landmarkGuide(question, props.q)
            : undefined
        : undefined,
    )
    setTopic(key)
    focus(match?.choices.length ? match : undefined)
    // Picking a help topic does not submit or replace the text being typed.
    browse(false)
    revealAnswer()
  }
  const { q, market, real, error, frozen, empire, navigate } = props
  const reply =
    !draft && topic && !requested && explain(topic === 'unknown' ? undefined : topic, props)
  const link = reply && reply.link
  const groupExample =
    market === 'HK'
      ? '查港股腾讯和阿里'
      : market === 'CN'
        ? '查 A 股工行和茅台'
        : '查美股苹果和微软'
  const suggestions: Topic[] = empire
    ? ['replay', 'building', 'portfolio', 'privacy']
    : error || frozen
      ? ['feed', 'intraday', 'table']
      : ['start', 'chart', 'flow', 'watch', 'portfolio', 'camera']
  const next = requested
    ? (['table', 'feed', 'compare'] as Topic[])
    : (reply && reply.related) || suggestions
  return (
    <>
      <div ref={sheet} className="dg-sheet" role="region" aria-label="向导内容" tabIndex={0}>
        <div className={requested ? 'dg-welcome dg-origin' : 'dg-welcome'}>
          <i>
            <DottieMark size={35} />
          </i>
          <div>
            <strong>你好，我是 Dottie。</strong>
            <div>
              {requested ? '当前' : '本机向导'} ·{' '}
              {empire ? '我的帝国' : cities[market][0] + (q ? ' · ' + q.symbol : '')} ·{' '}
              {real ? '真实行情' : '离线模拟'}
            </div>
          </div>
        </div>
        <div className="dt-index-bar">
          <button onClick={props.begin}>
            <MapPinned size={16} />
            {props.step !== 0 && props.step !== 'closed' ? '继续上手' : '三步上手'}
          </button>
          <button
            aria-expanded={index}
            title="从城市按 Ctrl + / 或 ⌘ + / 打开操作索引"
            onClick={() => {
              setDraft(undefined)
              if (index) remember(undefined)
              browse(!index)
            }}
          >
            {index ? <ChevronLeft size={16} /> : <BookOpen size={16} />}
            {index ? '返回问答' : '操作索引'}
          </button>
        </div>
        {index ? (
          <OperationIndex
            previous={previous}
            real={real}
            rows={empire ? undefined : real ? props.rows : props.analysis.data}
            pick={({ key, listing }, term) => {
              remember({ key, term, id: listing?.id })
              pick(key, term, listing)
            }}
            hasDraft={!!text.trim()}
            compose={(question) => {
              // If the user was already writing a question, never replace it.
              if (!text.trim()) edit(question)
              remember(undefined)
              browse(false)
              input.current?.focus()
            }}
          />
        ) : (
          <>
            <div
              role="status"
              aria-live={topic === 'building' ? 'off' : undefined}
              className="dg-reply"
              ref={answer}
              tabIndex={-1}
            >
              {draft ? (
                sameView(draft, props) && q ? (
                  <section className="dg-draft" aria-label="待核对的行情问题">
                    <b>
                      {q.symbol} · {q.name} ·{' '}
                      {real ? (q.mode === 'delayed' ? '延迟行情' : '真实行情') : '模拟行情'}
                    </b>
                    <blockquote>{draft.question}</blockquote>
                    <p>先把问题填到下页。核对证券和周期后，再由你提交。</p>
                    <div className="dg-landmarks">
                      <button type="button" onClick={() => props.review('check', draft)}>
                        <ListChecks size={17} />
                        <span>
                          带到本机核对<small>逐项查图表，无需安装模型</small>
                        </span>
                        <ArrowRight size={16} />
                      </button>
                      {!phoneBuild && (
                        <button type="button" onClick={() => props.review('model', draft)}>
                          <Sparkles size={17} />
                          <span>
                            带到 AI 解读<small>用电脑上的模型选重点，需先安装</small>
                          </span>
                          <ArrowRight size={16} />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        edit(draft.question)
                        setDraft(undefined)
                        input.current?.focus()
                      }}
                    >
                      改写问题
                    </button>
                  </section>
                ) : (
                  <p>证券、图表或数据源已变动。请重新确认要核对的问题。</p>
                )
              ) : visit && !empire ? (
                <>
                  <b>市值 500 · 建筑图鉴</b>
                  {visit.preview && (
                    <div className="dg-site" data-testid="dottie-landmark">
                      <div className="dt-study">
                        <Suspense fallback={<span>绘制中…</span>}>
                          <StudyCard
                            album
                            tower={visit.preview.tower}
                            key={visit.preview.tower.id}
                          />
                        </Suspense>
                      </div>
                      <div>
                        <small>{visit.preview.tower.symbol} · 统一楼高</small>
                        <strong>{visit.preview.title}</strong>
                        <span>点模型看特写</span>
                      </div>
                      <p>{visit.preview.detail}</p>
                    </div>
                  )}
                  <p>{visit.text}</p>
                  {visit.preview && <SiteMarket {...props} target={visit.preview} />}
                  <div className="dg-landmarks">
                    {visit.choices.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => props.visitTower(c.id, c.market)}
                      >
                        <Landmark size={16} />
                        <span>{c.label}</span>
                        <ArrowRight size={15} />
                      </button>
                    ))}
                  </div>
                </>
              ) : requested && !empire ? (
                <QuoteChoices
                  {...props}
                  requested={requested}
                  intent={!topic || topic === 'unknown' ? 'table' : topic}
                />
              ) : reply ? (
                <>
                  <b>{topic === 'unknown' ? '换个说法试试' : topic && topics[topic]}</b>
                  {topic === 'hours' && (
                    <div className="dg-clock">
                      <Suspense fallback={<p>正在核对本机交易日历…</p>}>
                        <MarketClocks market={firstClock ?? market} />
                      </Suspense>
                    </div>
                  )}
                  <p>{reply.text}</p>
                  {topic === 'building' && !empire && q && props.guideTower && props.guideBasis && (
                    <Suspense fallback={<p>正在核对街区楼高…</p>}>
                      <DottieHeight
                        key={
                          q.id +
                          ':' +
                          q.mode +
                          ':' +
                          q.source +
                          ':' +
                          props.guideBasis +
                          ':' +
                          request
                        }
                        q={q}
                        tower={props.guideTower}
                        model={props.analysis.models.get(q.id)}
                        basis={props.guideBasis}
                        real={real}
                        frozen={frozen}
                        open={() => navigate('heightRecord', q)}
                      />
                    </Suspense>
                  )}
                  {topic === 'street' && <StreetOption />}
                  {topic === 'groupQuote' && !empire && (
                    <button
                      type="button"
                      onClick={() => {
                        focus(requestFor(groupExample, 'groupQuote', props))
                        revealAnswer()
                      }}
                    >
                      试一试 · {groupExample}
                      <ArrowRight size={16} aria-hidden />
                    </button>
                  )}
                  {link && (
                    <button type="button" onClick={() => navigate(link[0])}>
                      {link[1]}
                      <ArrowRight size={15} />
                    </button>
                  )}
                </>
              ) : (
                <p>
                  {empire
                    ? '想回到第一笔持仓，看看这座城是怎么长起来的吗？'
                    : error || frozen
                      ? '有些报价还没有更新。我可以带你检查数据源。'
                      : '输入「看港股腾讯的 K 线」，或从下面选个问题。'}
                </p>
              )}
            </div>
            <div className="dg-topics">
              {next.map((key) => (
                <button key={key} onClick={() => pick(key)}>
                  {topics[key]}
                </button>
              ))}
              {topic && (
                <button type="button" onClick={() => pick()}>
                  回到开始
                </button>
              )}
            </div>
          </>
        )}
      </div>
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          setDraft(undefined)
          remember(undefined)
          const direct = openGuide(text)
          if (direct) {
            edit('')
            if (direct === 'index') browse(true)
            else props.begin()
            return
          }
          browse(false)
          const intent = matchTopic(text)
          orderClock(intent === 'hours' ? requestedClock(text) : undefined)
          const suggestion = offerDraft(
            text,
            intent,
            props,
            real ? props.rows : props.analysis.data,
          )
          if (suggestion) {
            setDraft(suggestion)
            setVisit(undefined)
            setTopic(undefined)
            focus(undefined)
            edit('')
            revealAnswer()
            return
          }
          setVisit(intent === 'landmarks' && !empire ? landmarkGuide(text, q) : undefined)
          const match = requestFor(text, intent, props)
          focus(match)
          setTopic(intent ?? (match ? 'table' : 'unknown'))
          edit('')
          revealAnswer()
        }}
      >
        <input
          ref={input}
          aria-label="向 Dottie 提问"
          value={text}
          placeholder="问我怎么用 MarketVerse…"
          maxLength={120}
          onChange={(e) => {
            setDraft(undefined)
            edit(e.target.value)
          }}
        />
        <button type="submit" aria-label="提问" disabled={!text.trim()}>
          <SendHorizontal size={17} />
        </button>
      </form>
      <small>本机匹配操作指南，不联网、不记录问题。请勿输入密码或密钥。</small>
    </>
  )
}
