import { lazy, Suspense, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { phoneBuild } from './phone/runtime'
import {
  ArrowRight,
  Bot,
  SendHorizontal,
  Search,
  Sparkles,
  ListChecks,
  Compass,
  BookOpen,
  MapPinned,
  TableProperties,
  ChartCandlestick,
  Landmark,
  ChevronLeft,
} from 'lucide-react'
import { steps, type Progress } from './firstSteps'
import { guideMatches } from './guideIndex'
import type { AnalysisContext } from './DottieAI'
import { cities } from './state'
import type { Quote } from '@marketverse/shared'
import {
  explain,
  matchTopic,
  mentionedQuote,
  topics,
  type Topic,
  type Context,
  type Destination,
} from './dottieGuide'
import './dottie.css'
import { landmarkGuide, type LandmarkGuide } from './landmarkGuide'

const DottieAI = lazy(() => import('./DottieAI'))
type Props = Context & {
  step: Progress
  progress: (step: Progress) => void
  tour: boolean
  rows: Quote[]
  navigate: (to: Destination, focus?: Quote) => void
  visitTower: (id: string, market: Quote['market']) => void
  analysis: AnalysisContext
}
export default function Dottie(props: Props) {
  const [mode, choose] = useState<'guide' | 'check' | 'model'>('guide')
  const analysis = mode !== 'guide'
  const [tour, walk] = useState(props.tour)
  const [initial, topic] = useState<Topic>()
  const [building, showBuilding] = useState<LandmarkGuide>()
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
            guide={(key, question) => {
              showBuilding(
                key === 'landmarks' && !props.empire ? landmarkGuide(question, props.q) : undefined,
              )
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
          building={initial === 'landmarks' ? building : undefined}
          begin={() => {
            topic(undefined)
            walk(true)
          }}
        />
      )}
    </div>
  )
}

function Tour(props: Props & { end: () => void }) {
  const route = steps(props)
  const [page, setPage] = useState(() => (props.step === 'closed' ? 0 : props.step))
  const stop = route[page]
  const Icon = [TableProperties, ChartCandlestick, Landmark][page]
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
        <Bot size={21} /> 我是 Dottie，陪你看第一座城市。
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
        <h3>
          <Icon size={24} aria-hidden />
          {stop.heading}
        </h3>
        <p>{stop.text}</p>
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
          : '关掉面板后点「继续」。有疑问随时问 Dottie。'}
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

function OperationIndex({ pick }: { pick: (key: Topic) => void }) {
  const [term, filter] = useState('')
  const results = guideMatches(term)
  const keys = results.flatMap((group) => group.keys)
  return (
    <div aria-label="操作索引" role="region">
      <label className="dt-find">
        <Search size={17} aria-hidden />
        <input
          type="search"
          aria-label="筛选操作索引"
          autoComplete="off"
          value={term}
          maxLength={60}
          onChange={(e) => filter(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter' && keys.length === 1) {
              e.preventDefault()
              pick(keys[0])
            }
            if (e.key === 'Escape' && term) {
              e.preventDefault()
              e.stopPropagation()
              filter('')
            }
          }}
          placeholder="搜功能，例如「自选」"
        />
        <span role="status" aria-live="polite">
          {keys.length} 项
        </span>
      </label>
      <div className="dt-index" key={term}>
        {results.map(({ label, keys }) => (
          <section key={label}>
            <h3>{label}</h3>
            {keys.map((k) => (
              <button key={k} onClick={() => pick(k)}>
                {topics[k]}
                <ArrowRight size={14} />
              </button>
            ))}
          </section>
        ))}
        {!keys.length && <p>没有找到这项操作。试试短一点的关键词，或在下方直接提问。</p>}
      </div>
    </div>
  )
}

function Guide(props: Props & { initial?: Topic; building?: LandmarkGuide; begin: () => void }) {
  const [text, edit] = useState('')
  const [visit, setVisit] = useState(props.building)
  const [topic, setTopic] = useState<Topic | 'unknown' | undefined>(props.initial)
  const [index, browse] = useState(false)
  const answer = useRef<HTMLDivElement>(null)
  // Only move to a new answer on an explicit request, never on a quote update.
  const [request, revealAnswer] = useReducer((id: number) => id + 1, props.initial ? 1 : 0)
  useLayoutEffect(() => {
    if (!request) return
    answer.current?.focus({ preventScroll: true })
    answer.current?.scrollIntoView({ block: 'nearest' })
  }, [request])
  const pick = (key?: Topic) => {
    setVisit(undefined)
    setTopic(key)
    focus(undefined)
    edit('')
    browse(false)
    revealAnswer()
  }
  const { q, market, real, error, frozen, empire, navigate } = props
  const [requested, focus] = useState<string>()
  const found = props.rows.find((x) => x.id === requested)
  const reply =
    topic &&
    explain(
      topic === 'unknown' ? undefined : topic,
      found ? { ...props, q: found, frozen: false } : props,
    )
  const link = reply?.link
  const suggestions: Topic[] = empire
    ? ['replay', 'building', 'portfolio', 'privacy']
    : error || frozen
      ? ['feed', 'intraday', 'table']
      : ['start', 'chart', 'flow', 'watch', 'portfolio', 'camera']
  const next = reply?.related ?? suggestions
  return (
    <>
      <div className="dg-welcome">
        <i>
          <Bot size={27} />
        </i>
        <div>
          <strong>你好，我是 Dottie。</strong>
          <div>
            本机向导 · {empire ? '我的帝国' : cities[market][0] + (q ? ' · ' + q.symbol : '')} ·{' '}
            {real ? '真实行情' : '离线模拟'}
          </div>
        </div>
      </div>
      <div className="dt-index-bar">
        <button onClick={props.begin}>
          <MapPinned size={16} />
          {props.step !== 0 && props.step !== 'closed' ? '继续上手' : '三步上手'}
        </button>
        <button aria-expanded={index} onClick={() => browse(!index)}>
          {index ? <ChevronLeft size={16} /> : <BookOpen size={16} />}
          {index ? '返回问答' : '操作索引'}
        </button>
      </div>
      {index ? (
        <OperationIndex pick={pick} />
      ) : (
        <>
          <div role="status" className="dg-reply" ref={answer} tabIndex={-1}>
            {visit && !empire ? (
              <>
                <b>市值 500 · 建筑图鉴</b>
                <p>{visit.text}</p>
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
            ) : reply ? (
              <>
                <b>{topic === 'unknown' ? '换个说法试试' : topic && topics[topic]}</b>
                <p>{reply.text}</p>
                {link && !requested && (
                  <button type="button" onClick={() => navigate(link[0])}>
                    {link[1]}
                    <ArrowRight size={15} />
                  </button>
                )}
                {requested &&
                  (!found ? (
                    <p>这只证券的报价已失效，请重新加载行情。</p>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          link && ['chart', 'intraday', 'watch'].includes(link[0])
                            ? link[0]
                            : 'locate',
                          found,
                        )
                      }
                    >
                      {found.symbol} ·{' '}
                      {link && ['chart', 'intraday', 'watch'].includes(link[0])
                        ? link[1]
                        : '查看行情'}
                      <ArrowRight size={15} />
                    </button>
                  ))}
              </>
            ) : (
              <p>
                {empire
                  ? '想回到第一笔持仓，看看这座城是怎么长起来的吗？'
                  : error || frozen
                    ? '有些报价还没有更新。我可以带你检查数据源。'
                    : '想先了解今天的市场，还是走近一栋楼，看看它为什么变高了？'}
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
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          browse(false)
          const intent = matchTopic(text)
          setVisit(intent === 'landmarks' && !empire ? landmarkGuide(text, q) : undefined)
          const match =
            (!intent || ['table', 'chart', 'intraday', 'watch'].includes(intent)) &&
            mentionedQuote(text, props.rows)
          focus(match ? match.id : undefined)
          setTopic(intent ?? (match ? 'table' : 'unknown'))
          edit('')
          revealAnswer()
        }}
      >
        <input
          aria-label="向 Dottie 提问"
          value={text}
          placeholder="问我怎么用 MarketVerse…"
          maxLength={120}
          onChange={(e) => edit(e.target.value)}
        />
        <button type="submit" aria-label="提问" disabled={!text.trim()}>
          <SendHorizontal size={17} />
        </button>
      </form>
      <small>本机匹配操作指南，不联网、不记录问题。请勿输入密码或密钥。</small>
    </>
  )
}
