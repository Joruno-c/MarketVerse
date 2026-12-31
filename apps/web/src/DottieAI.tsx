import { useEffect, useId, useRef, useState } from 'react'
import { sameView, type GuideDraft } from './guideDraft'
import { confirmedObservations } from './confirmedObservations'
import { useLocalWeightCheck } from './useLocalWeightCheck'
import { rememberedCheck, rememberCheck } from './modelStartup'
import { analysisTarget, type QuoteRequest } from './guideQuote'
import { phoneBuild } from './phone/runtime'
import {
  ChartCandlestick,
  Check,
  Cpu,
  LockKeyhole,
  SendHorizontal,
  Sparkles,
  Square,
  WalletCards,
  ArrowUpRight,
  ArrowDown,
  RotateCcw,
} from 'lucide-react'
import {
  analysisInputIssue,
  chartReading,
  dottieQuestionLimit,
  type DottieAnswer,
  type DottieRequest,
  type FxSnapshot,
  type Quote,
} from '@marketverse/shared'
import { BrandMark } from './Controls'
import { money, pct, sign } from './state'
import type { MonitorActions } from './useMonitor'
import type { GrowthView } from './growth/store'
import { marketBrief, type ChartFocus, type PricePair } from './dottieMarket'
import { operationTopic, topics, type Topic, type Context, type Destination } from './dottieGuide'
import { DottieInstall, type ModelStatus } from './DottieInstall'
import {
  portfolioBrief,
  portfolioCurrent,
  loadPortfolioFocus,
  citySelectionKey,
  type PortfolioFocus,
} from './empire/dottiePortfolio'
import './dottieAI.css'

export type AnalysisContext = {
  chart?: ChartFocus
  data: Quote[]
  monitor: MonitorActions
  models: ReadonlyMap<string, GrowthView>
  rates?: FxSnapshot
  currentPortfolio: () => PortfolioFocus | undefined
}
type Props = Context & {
  localOnly: boolean
  draft?: GuideDraft
  onDraftRead?: () => void
  guide: (topic: Topic, question: string, requested?: QuoteRequest) => void
  rows: Quote[]
  navigate: (to: Destination, q?: Quote) => void
  analysis: AnalysisContext
}
type Timing = { verifyMs: number; loadMs: number; generateMs: number }
type Snapshot = {
  input: DottieRequest
  q?: Quote
  time: string
  brief: ReturnType<typeof marketBrief>
  early?: ReturnType<typeof confirmedObservations>
  result?: {
    answer: DottieAnswer
    inferenceMs: number
    timing?: Timing
    label: string
    topic: string
  }
}
const periods = { intraday: '分时', day: '日 K', week: '周 K', month: '月 K' }
const changed = '组合已变更或报价已过期，请重新勾选结合组合。'

function suggestions(brief: Snapshot['brief'], portfolio?: string[]) {
  const prompts: [string, string][] = []
  if (portfolio) {
    if (portfolio.some((line) => /组合暂不可估值|暂不计算占比与集中度/.test(line))) {
      prompts.push(['估值缺项', '为什么我的组合暂时不能估值？'])
    } else {
      if (portfolio.some((line) => line.startsWith('按持仓市值计算')))
        prompts.push([
          '组合风险',
          brief.period
            ? '这项资产在我的组合中占总资产多少？请区分持仓市值和集中度。'
            : '组合的最大单项和前三项持仓集中度是多少？',
        ])
      if (portfolio.some((line) => line.startsWith('现金占总资产')))
        prompts.push(['现金占比', '现金占总资产的比例是多少？'])
      if (portfolio.some((line) => line.startsWith('行业或资产类别中')))
        prompts.push(['行业占比', '哪个行业占持仓市值的比例最高？'])
    }
  }
  if (!brief.period) return prompts
  if (!brief.points) {
    prompts.push(['样本范围', '当前图表为什么没有走势？缺少哪些样本？'])
  } else if (brief.period === 'intraday') {
    prompts.push(
      ['分时涨跌', '末点相对首个观测点、前一个观测点各涨跌多少？'],
      ['分时均价', '分时末点价格和样本算术均价相比怎样？'],
      ['分钟量', '分时的分钟成交量有哪些数据可核对？'],
    )
  } else {
    if (brief.period !== 'day')
      prompts.push(['周期涨跌', '图表末点比上期收盘涨跌多少？这个周期怎样合并？'])
    else if (brief.facts.some((line) => line.startsWith('末根日 K 较前一根')))
      prompts.push(['量价解读', '末根日 K 和前一根相比，收盘价和成交量怎样变化？'])
    else prompts.push(['收盘变化', '前一根与末根的收盘价相比怎样？'])
    const indicators =
      brief.facts
        .find((line) => line.startsWith('所选指标 · '))
        ?.slice('所选指标 · '.length)
        .split('、')
        .filter((name) => name !== '成交量')
        .join('、') || '均线和 MACD'
    prompts.push([
      '核对指标',
      brief.cursor
        ? '光标和图表末点的' + indicators + '有什么不同？'
        : '末点的' + indicators + '位置怎样？',
    ])
  }
  if (brief.cursor) prompts.push(['光标对比', '光标处与图表末点的价格如何比较？'])
  return prompts
}
const issues: Record<string, string> = {
  clarify: '请说清这次想核对的内容，或选一个推荐问题再试。',
  timeout: '本机推理超时。请关闭占用内存的应用后重试。',
  unavailable: '暂时无法运行模型。请检查安装、显卡驱动和可用内存后重试。',
  busy: '本机正在处理另一条提问，请稍后再试。',
  invalid: '问题或摘要无法核对，请重新选择证券或调整问题。',
  unverified: '这次回答的内容、数字或引用未通过核对，已隐藏。请查看原始依据，或换个问法。',
}
const options: RequestInit = {
  credentials: 'omit',
  cache: 'no-store',
  mode: 'same-origin',
  redirect: 'error',
}
const headers = { 'X-MarketVerse': '1' }

function fields<K extends string>(data: unknown, ...keys: K[]): data is Record<K, unknown> {
  return (
    !!data &&
    typeof data === 'object' &&
    Object.keys(data).length === keys.length &&
    keys.every((key) => Object.hasOwn(data, key))
  )
}

function milliseconds(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function checkedTiming(raw: unknown, total: number): Timing | undefined {
  if (!fields(raw, 'verifyMs', 'loadMs', 'generateMs')) return
  const { verifyMs, loadMs, generateMs } = raw
  if (!milliseconds(verifyMs) || !milliseconds(loadMs) || !milliseconds(generateMs)) return
  const sum = verifyMs + loadMs + generateMs
  // The gateway rounds each phase separately to whole milliseconds.
  if (!Number.isSafeInteger(sum) || Math.abs(sum - total) > 3) return
  return { verifyMs, loadMs, generateMs }
}

// Rebuild from the exact submitted snapshot, including the question. A valid
// citation with the wrong denominator, comparison or topic is still invalid.
function verify(input: DottieRequest, model: string, reply: unknown): Snapshot['result'] {
  const reading = chartReading(input)
  if (!reading || reading.clarification) return
  const extra: 'timing'[] = reading.direct ? [] : ['timing']
  if (
    !fields(reply, 'model', 'mode', 'selection', 'inferenceMs', 'answer', ...extra) ||
    reply.model !== model ||
    !fields(reply.selection, 'focus', 'related') ||
    !milliseconds(reply.inferenceMs)
  )
    return
  const { focus, related } = reply.selection
  if (typeof focus !== 'number' || typeof related !== 'number') return
  let timing: Timing | undefined
  // The submitted facts determine which path is allowed. The service cannot
  // claim an instant answer for a question that requires the model to choose.
  if (reading.direct) {
    if (reply.mode !== 'snapshot' || reply.inferenceMs !== 0 || focus !== 1 || related !== 1) return
  } else {
    if (reply.mode !== 'chart' || reply.inferenceMs < 1) return
    if (reading.focusLabel ? focus !== 1 : focus !== related) return
    timing = checkedTiming(reply.timing, reply.inferenceMs)
    if (!timing) return
  }
  const answer = reading.render({ focus, related })
  if (!answer || !fields(reply.answer, 'overview', 'points', 'guide')) return
  const { overview, points, guide } = reply.answer
  if (
    overview !== answer.overview ||
    guide !== answer.guide ||
    !Array.isArray(points) ||
    points.length !== answer.points.length
  )
    return
  const facts = [...input.market, ...(input.portfolio ?? [])]
  for (const [i, { text, refs }] of answer.points.entries()) {
    const row = points[i]
    if (
      !fields(row, 'text', 'refs') ||
      row.text !== text ||
      !Array.isArray(row.refs) ||
      row.refs.length !== 1 ||
      refs.length !== 1 ||
      row.refs[0] !== refs[0] ||
      text !== facts[refs[0] - 1]
    )
      return
  }
  const labels = answer.points.map(
    ({ refs }) => reading.options.find((item) => item.ref === refs[0])?.label,
  )
  if (!labels[0] || reading.focusLabels.some((label, i) => labels[i] !== label)) return
  const label = reading.focusLabels.join('、') || labels[0]
  const topic = reading.followUpQuestion
  return { answer, inferenceMs: reply.inferenceMs, timing, label, topic }
}

function Evidence({ lines, refs }: { lines: string[]; refs?: number[] }) {
  return (
    <ol className="da-facts">
      {(refs ?? lines.map((_, i) => i + 1)).map((n) => (
        <li key={n} value={n}>
          {lines[n - 1]}
        </li>
      ))}
    </ol>
  )
}
// Match both the chosen sentence and its one-based source. A new quote
// cannot provide numbers for an earlier answer.
function Observation({
  text,
  verified,
  overview,
}: {
  text: string
  verified?: PricePair
  overview?: string
}) {
  if (!verified || verified.text !== text) return <p>{text}</p>
  const { title, rows, result, delta, caution } = verified
  const index = delta ? result.indexOf(delta) : -1
  const repeated = overview?.trim().replace(/。$/, '').endsWith(title.replace(/。$/, ''))
  return (
    <p className="da-pair" data-testid="dottie-pair">
      <span className="da-pair-title" hidden={repeated}>
        {title.endsWith('，') ? (
          <>
            {title.slice(0, -1)}
            <span className="da-stop">，</span>
          </>
        ) : (
          title
        )}
      </span>
      {rows.map((row, i) => (
        <span key={i} className="da-pair-row">
          {row.map(({ label, value, end }, j) => (
            <span key={j}>
              <span>{label}</span>
              <span className="da-number">
                {/^[0-9]{5,}$/.test(value)
                  ? value.split(/(?=(?:[0-9]{3})+$)/).map((s, i) => (
                      <span className="da-digits" key={i}>
                        {s}
                      </span>
                    ))
                  : value}
                <span className="da-stop">{end}</span>
              </span>
            </span>
          ))}
        </span>
      ))}
      <span className="da-pair-result">
        {delta && index >= 0 ? (
          <>
            {result.slice(0, index)}
            <span className="da-delta">{delta}</span>
            {result.slice(index + delta.length)}
          </>
        ) : (
          result
        )}
      </span>
      {caution && <span className="da-pair-note">{caution}</span>}
    </p>
  )
}

function Insights({
  result,
  early,
  lines,
  marketCount,
  comparisons,
}: {
  comparisons?: PricePair[]
  result?: Snapshot['result']
  early?: Snapshot['early']
  lines: string[]
  marketCount: number
}) {
  const { answer, inferenceMs = 0, timing } = result ?? {}
  const points = answer?.points ?? early?.points
  if (!points) return null
  return (
    <div className="da-answer" data-testid={result ? 'dottie-answer' : 'dottie-checked'}>
      <div className="da-reading" data-testid={result ? 'dottie-chart-reading' : undefined}>
        <span>
          <Check size={15} />
          按快照核对 · {points.length} 项
        </span>
        {!result ? (
          <span role="status" className="da-checking">
            本机模型正在选择补充信息…
          </span>
        ) : timing ? (
          <details className="da-timing" data-testid="dottie-timing">
            <summary title="展开查看用时明细">
              本机用时 {inferenceMs < 100 ? '不足 0.1' : (inferenceMs / 1000).toFixed(1)} 秒
            </summary>
            <div>
              <dl>
                <dt>文件校验</dt>
                <dd>{timing.verifyMs} 毫秒</dd>
                <dt>独立服务启动</dt>
                <dd>{timing.loadMs ? timing.loadMs + ' 毫秒' : '未单列'}</dd>
                <dt>本机问答</dt>
                <dd>{timing.generateMs} 毫秒</dd>
              </dl>
              <small>Mac 和 Windows 的问答用时包含启动单次进程和加载模型。各阶段分别取整。</small>
            </div>
          </details>
        ) : (
          <span>直接核对 · 未调用模型</span>
        )}
      </div>
      <div className="da-focus" data-testid={result ? 'dottie-focus' : undefined}>
        {result ? '解读重点' : '已核对'} · {result?.label ?? early?.label}
      </div>
      {answer && <strong>{answer.overview}</strong>}
      {points.map(({ text, refs }) => (
        <section key={refs[0]}>
          {text.trim() !== answer?.overview.trim() && (
            <Observation
              text={text}
              overview={answer?.overview}
              verified={
                refs.length === 1 && refs[0] <= marketCount
                  ? comparisons?.find((c) => c.text === lines[refs[0] - 1])
                  : undefined
              }
            />
          )}
          <details>
            <summary>查看依据 · {refs[0]}</summary>
            <small>{refs[0] > marketCount ? '已授权的组合摘要' : '提问时的行情与图表'}</small>
            <Evidence lines={lines} refs={refs} />
          </details>
        </section>
      ))}
      {answer && (
        <div className="da-guide">
          <Check size={16} />
          {answer.guide}
        </div>
      )}
    </div>
  )
}

function StartupCheckChoice() {
  const [enabled, setEnabled] = useState(rememberedCheck)
  const [error, failed] = useState(false)
  const help = useId()
  return (
    <div className="da-check-choice">
      <label>
        <input
          type="checkbox"
          checked={enabled}
          aria-describedby={help}
          onChange={(e) => {
            const on = e.target.checked
            const saved = rememberCheck(on)
            if (saved) setEnabled(on)
            failed(!saved)
          }}
        />
        下次打开行情后提前校验模型
      </label>
      <small id={help}>仅在这个浏览器生效。首屏显示后在本机读取约 660 MB，不启动推理。</small>
      {error && <span role="status">无法保存这个选项，请检查浏览器的本地存储设置。</span>}
    </div>
  )
}

export default function DottieAI(props: Props) {
  const [selected, select] = useState(props.q?.id ?? '')
  const [focus, include] = useState<PortfolioFocus>()
  const [model, setModel] = useState<ModelStatus>()
  // File verification belongs to the panel, independent of the selected ticker.
  const needCheck = !props.localOnly && !!model?.earlyCheck
  const checking = useLocalWeightCheck(needCheck && !model?.prepared)
  const checkNote =
    needCheck && model?.prepared ? '本机模型文件已核验，提问时会复查文件是否有变化。' : checking
  const { data } = props.analysis
  const allowed = new Set([...props.rows.map((row) => row.id), ...(focus?.ids ?? []), props.q?.id])
  const rows = data.filter((row) => allowed.has(row.id))
  const q = rows.find((item) => item.id === selected)
  // A different security, data provider, or loss of coverage ends the session.
  return (
    <Session
      {...props}
      key={[selected, q?.source, q?.mode, q?.splitFactor, props.real].join('|')}
      rows={rows}
      q={q}
      frozen={(!!selected && !q) || (!!props.frozen && !selected)}
      select={select}
      focus={focus}
      include={include}
      model={model}
      checkNote={checkNote}
      setModel={setModel}
    />
  )
}

function Session({
  analysis,
  localOnly,
  draft,
  onDraftRead,
  error,
  guide,
  rows,
  q,
  frozen,
  real,
  navigate,
  empire,
  select,
  focus,
  include,
  model,
  checkNote,
  setModel,
}: Props & {
  select: (id: string) => void
  focus?: PortfolioFocus
  include: (focus?: PortfolioFocus) => void
  model?: ModelStatus
  checkNote: string
  setModel: (model?: ModelStatus) => void
}) {
  const [notice, alert] = useState<string | { message: string; request?: QuoteRequest }>('')
  const message = typeof notice === 'string' ? notice : notice.message
  const available = typeof notice === 'string' ? undefined : notice.request
  const [busy, run] = useState(false)
  const [loading, read] = useState(false)
  const [snapshot, save] = useState<Snapshot>()
  const controller = useRef<AbortController | undefined>(undefined)
  const field = useRef<HTMLTextAreaElement>(null)
  const replyStart = useRef<HTMLDivElement>(null)
  const warning = useRef<HTMLDivElement>(null)
  const previewId = useId()
  const { data, monitor, models, rates, currentPortfolio, chart } = analysis
  const live = marketBrief(q?.mode === 'live' ? { ...q, recent: monitor.minutes.get(q.id) } : q, {
    real,
    frozen,
    observations: q ? (monitor.observations.get(q.id) ?? []) : [],
    focus: chart?.id === q?.id ? chart : undefined,
  })
  const [query, edit] = useState(() =>
    draft &&
    sameView(draft, { q, real, frozen, empire, error, analysis }) &&
    live.period &&
    (!draft.period || draft.period === live.period)
      ? draft.question
      : '',
  )
  const help = operationTopic(query)
  // A ticker change or remount must never restore a previously offered question.
  // No consent, chart snapshot or model call is carried with the text.
  useEffect(() => {
    if (!draft) return
    onDraftRead?.()
    if (!query) alert('图表状态已变化，请重新核对证券、数据源和周期。')
  }, [draft, onDraftRead, query])
  const now = focus ? portfolioBrief(focus, q?.id) : undefined
  const view = snapshot?.q ?? q
  const brief = snapshot?.brief ?? live
  const lines = snapshot
    ? [...snapshot.input.market, ...(snapshot.input.portfolio ?? [])]
    : [...live.facts, ...(now ?? [])]
  const compare = (facts: string[]) => facts.join('\n').replace(/报价距今 \d+ 分钟。/g, '')
  const updated = snapshot && compare(snapshot.input.market) !== compare(live.facts)
  const summary = (snapshot ? snapshot.input.portfolio : now) ?? []
  const weight = summary.find(
    (line) => line.startsWith('当前标的占总资产') || line.startsWith('组合未持有'),
  )
  const top = summary.find((line) => line.startsWith('按持仓市值计算'))
  const ready = localOnly || (!!model && model.state !== 'pending')
  const enabled = ready && !loading && !busy
  const unavailable = !live.period && !focus
  const previous = snapshot?.result?.topic
  const prompts = suggestions(live, now)
  const preview =
    enabled && !unavailable && !analysisInputIssue(query)
      ? chartReading({ question: query.trim(), previous, market: live.facts, portfolio: now })
      : undefined
  const clarification = preview?.clarification
  const availableOptions = rows.map((row) => (
    <option key={row.id} value={row.id}>
      {row.symbol} · {row.name}
    </option>
  ))
  useEffect(() => () => controller.current?.abort(), [])
  // On a phone the quote, consent and evidence can fill a screen on their own.
  // Advance once per submitted question. A slower AI supplement must not
  // interrupt someone already reading the sources or using the keyboard.
  useEffect(() => {
    if (snapshot?.input && window.matchMedia('(max-width: 690px)').matches)
      replyStart.current?.scrollIntoView({ block: 'start' })
  }, [snapshot?.input])
  useEffect(() => {
    if (message && window.matchMedia('(max-width: 690px)').matches)
      warning.current?.scrollIntoView({ block: 'nearest' })
  }, [message])
  function clear() {
    controller.current?.abort()
    controller.current = undefined
    run(false)
    read(false)
    save(undefined)
    alert('')
    edit('')
  }
  useEffect(() => {
    if (!focus && !loading) return
    const switched = (event: StorageEvent) => {
      if (event.key === citySelectionKey || event.key === null) {
        clear()
        include(undefined)
        alert(changed)
      }
    }
    window.addEventListener('storage', switched)
    return () => window.removeEventListener('storage', switched)
  }, [focus, loading, include])
  async function permission(attach: boolean) {
    clear()
    include(undefined)
    if (!attach) return
    const task = new AbortController()
    controller.current = task
    read(true)
    const city = empire ? currentPortfolio() : await loadPortfolioFocus(data, real, rates, models)
    if (task.signal.aborted) return
    read(false)
    if (!city || city.real !== real) return alert('请先进入「我的帝国」选择要解读的城市。')
    if (city.status === 'stress' || city.status === 'replay')
      return alert('请退出压力测试或回放，再结合当前组合。')
    include(city)
  }
  async function ask() {
    if (!busy && help) return guide(help, query)
    if (!enabled || unavailable || clarification) return
    const question = query.trim()
    const problem = analysisInputIssue(question)
    if (problem) return alert(problem)
    const other = analysisTarget(question, q, real, real ? rows : data)
    if (other) return alert(other)
    const task = new AbortController()
    controller.current = task
    const { signal } = task
    const stale = () => {
      if (!signal.aborted) {
        clear()
        include(undefined)
        alert(changed)
      }
    }
    const time = new Date().toLocaleTimeString('zh-CN', { hour12: false })
    // Old observations never stand in for the new question while we recheck consent.
    save(undefined)
    run(true)
    alert('')
    try {
      // Revalue on the same render's prices. Never combine a new quote and a stale weight.
      let portfolio: string[] | undefined
      let submittedCity: PortfolioFocus | undefined
      if (focus) {
        const cityAtClick = empire ? currentPortfolio() : undefined
        if (!(await portfolioCurrent(focus))) return stale()
        if (signal.aborted) return
        const city = empire ? cityAtClick : await loadPortfolioFocus(data, real, rates, models)
        if (signal.aborted) return
        if (
          !city ||
          city.real !== real ||
          !(await portfolioCurrent(city)) ||
          !(await portfolioCurrent(focus))
        )
          return stale()
        portfolio = portfolioBrief(city, q?.id)
        if (!portfolio.length) return stale()
        submittedCity = city
      }
      if (signal.aborted) return
      const input: DottieRequest = { question, market: live.facts, portfolio, previous }
      // Re-check the final authorized valuation, not just the draft preview.
      const plan = chartReading(input)
      if (!plan) return alert(issues.invalid)
      if (plan.clarification) return alert(plan.clarification)
      const current = { q, input, time, brief: live }
      if (localOnly) {
        // No gateway call or guessed model ranking in the on-device checker.
        if (!plan.focusLabel && plan.options.length > 1)
          return alert(
            '请说清想核对哪一项，例如「' +
              plan.options
                .slice(0, 3)
                .map((row) => row.label)
                .join('」「') +
              '」。',
          )
        const answer = plan.render({ focus: 1, related: 1 })
        if (!answer) return alert(issues.unverified)
        if (submittedCity && !(await portfolioCurrent(submittedCity))) return stale()
        if (signal.aborted) return
        const label = plan.focusLabels.join('、') || plan.options[0].label
        save({
          ...current,
          result: { answer, inferenceMs: 0, label, topic: plan.followUpQuestion },
        })
        edit('')
        return
      }
      if (!model) return
      save({ ...current, early: confirmedObservations(plan, input) })
      const res = await fetch('/api/dottie/ask', {
        ...options,
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.any([signal, AbortSignal.timeout(430000)]),
      })
      const result = await res.json()
      if (signal.aborted) return
      if (submittedCity && !(await portfolioCurrent(submittedCity))) return stale()
      if (signal.aborted) return
      if (focus && focus !== submittedCity && !(await portfolioCurrent(focus))) return stale()
      if (signal.aborted) return
      if (!res.ok) {
        if (result.code === 'not_installed') {
          clear()
          include(undefined)
          setModel(undefined)
          return
        }
        return alert(Object.hasOwn(issues, result.code) ? issues[result.code] : issues.unavailable)
      }
      const checked = verify(input, model.name, result)
      if (!checked) return alert(issues.unverified)
      save({ ...current, result: checked })
      edit('')
    } catch (error) {
      if (!signal.aborted)
        alert(
          error instanceof Error && error.name === 'TimeoutError'
            ? issues.timeout
            : issues.unavailable,
        )
    } finally {
      if (!signal.aborted) run(false)
    }
  }

  return (
    <div className={ready ? 'da-grid' : 'da-grid da-setup'}>
      <aside className="da-context">
        <div className="da-title">
          <ChartCandlestick size={17} />
          解读范围
          {ready && (
            <button
              type="button"
              className="da-jump"
              disabled={!enabled}
              onClick={() => {
                field.current?.focus({ preventScroll: true })
                field.current?.scrollIntoView({ block: 'center' })
              }}
            >
              {snapshot?.result ? '继续追问' : query ? '查看问题' : '直接提问'}
              <ArrowDown size={14} />
            </button>
          )}
        </div>
        <select aria-label="解读证券" value={q?.id ?? ''} onChange={(e) => select(e.target.value)}>
          <option value="">{frozen ? '报价已失效' : '选择证券'}</option>
          {availableOptions}
        </select>
        {view && brief.period ? (
          <div className="da-quote">
            <BrandMark q={view} />
            <div>
              <b>
                {money(view.price)} <span>{view.currency}</span>
              </b>
              <div className={sign(view.change)}>{pct(view.change)}</div>
            </div>
          </div>
        ) : null}
        <div className="da-tags">
          <span>{real ? (view?.mode === 'delayed' ? '延迟行情' : '真实行情') : '模拟行情'}</span>
          {brief.period && (
            <span>
              {periods[brief.period]} · {brief.points ? brief.points + ' 个样本' : '暂无走势'}
            </span>
          )}
        </div>
        <small>
          {brief.facts[0].replace('模拟数据，不能视为实盘 · 离线模拟 · ', '模拟时点 · ')}
        </small>
        {brief.last && (
          <div className="da-mark">
            {brief.cursor && (
              <div>
                <span>光标</span>
                {brief.cursor}
              </div>
            )}
            <div>
              <span>末点</span>
              {brief.last}
            </div>
          </div>
        )}
        {brief.gap && <small className="da-gap">{brief.gap}</small>}
        {brief.period && !brief.points && <small>{brief.facts.at(-1)}</small>}
        {q && (
          <button
            className="da-link"
            onClick={() => navigate(brief.period === 'intraday' ? 'intraday' : 'chart', q)}
          >
            查看图表
            <ArrowUpRight size={14} />
          </button>
        )}
        <div className="da-consent">
          <label>
            <input
              type="checkbox"
              checked={!!focus || loading}
              disabled={!ready}
              onChange={(e) => void permission(e.target.checked)}
            />
            结合组合
          </label>
          <small>
            {loading
              ? '正在本机读取所选城市…'
              : focus
                ? focus.status === 'pending'
                  ? '估值暂不完整，仅说明缺项。'
                  : '已选城市 · ' + focus.count + ' 项持仓 · 取消勾选即清空问答'
                : '勾选后仅使用组合摘要，含项数、占比、分类和估值缺项。不含金额及流水。'}
          </small>
          {weight && <small className="da-weight">{weight}</small>}
          {top && <small className="da-weight">{top}</small>}
          <button className="da-link" onClick={() => navigate('empire')}>
            <WalletCards size={14} />
            我的帝国
            <ArrowUpRight size={14} />
          </button>
        </div>
        <details className="da-sources" key={focus ? 'combined' : 'market'}>
          <summary>
            {snapshot ? '提问时的依据' : '预览解读依据'} · {lines.length} 条
          </summary>
          <Evidence lines={lines} />
        </details>
      </aside>
      <div className="da-main">
        <div className="da-head" ref={replyStart}>
          <span>
            <Cpu size={16} />
            本机 · {localOnly ? '逐项核对，无需模型' : (model?.name ?? 'Dottie')}
          </span>
          {snapshot && (
            <button disabled={busy} onClick={clear}>
              <RotateCcw size={13} />
              清空
            </button>
          )}
        </div>
        {!ready && <DottieInstall name={model?.name} onStatus={setModel} />}
        {model?.state === 'completed' && !snapshot && (
          <div className="da-guide" role="status">
            <Check size={16} />
            安装完成。问题只有一条明确依据时可直接核对。首次调用模型时需要校验和加载文件。
          </div>
        )}
        {ready && (
          <>
            <div className="da-result" aria-live="polite">
              {checkNote && <p className="da-file-check">{checkNote}</p>}
              {checkNote && !snapshot && <StartupCheckChoice />}
              {snapshot ? (
                <div className="da-asked">
                  <small>
                    {snapshot.time} · {updated ? '行情已更新，以下保留提问时快照' : '提问时快照'}
                    {snapshot.input.portfolio ? ' · 已结合组合' : ''}
                  </small>
                  <div>{snapshot.input.question}</div>
                </div>
              ) : (
                <div className="da-intro">
                  <Sparkles size={23} />
                  <div>
                    <strong>
                      {unavailable
                        ? '先选一只证券，或勾选结合组合'
                        : query
                          ? '确认范围后再开始解读'
                          : '你想先看懂哪一处变化？'}
                    </strong>
                    <p>
                      {query && brief.period && q && !focus
                        ? `当前选择了 ${q.symbol} 的${periods[brief.period]}。提交时按最新可用快照核对。你可以先修改下方的问题。`
                        : focus
                          ? '可以单独问现金占比、持仓集中度或估值缺项。每条观察都能展开核对。'
                          : localOnly
                            ? '选一个问题，或直接问「比上一期涨了多少」。按当前快照查证，无需安装模型。'
                            : live.period === 'intraday' && live.points
                              ? '试着比较末点和首个观测点，再看它与前一个点的涨跌方向是否相同。'
                              : '选下方的问题或直接输入。提问前可查看解读重点，回答后可逐条核对依据。'}
                    </p>
                  </div>
                </div>
              )}
              {busy && !snapshot?.early && (
                <p role="status">
                  {localOnly
                    ? '正在核对所选资料…'
                    : '正在本机核对资料。若需调用模型，首次加载会稍久一些…'}
                </p>
              )}
              {snapshot && (snapshot.result || (busy && snapshot.early)) && (
                <Insights
                  result={snapshot.result}
                  early={snapshot.early}
                  lines={lines}
                  marketCount={snapshot.input.market.length}
                  comparisons={snapshot.brief.comparisons}
                />
              )}
            </div>
            <div className="da-shortcuts" role="group" aria-label="填入问题">
              {prompts.map(([label, text]) => (
                <button
                  key={label}
                  title={text}
                  disabled={!enabled}
                  onClick={() => {
                    alert('')
                    edit(text)
                    field.current?.focus()
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="da-compose">
              {help && !busy && (
                <button type="button" className="da-guide-link" onClick={() => guide(help, query)}>
                  打开操作向导 · {topics[help]} <ArrowUpRight size={15} />
                </button>
              )}
              <textarea
                ref={field}
                aria-label="向 Dottie 提交行情问题"
                aria-describedby={previewId}
                aria-invalid={!!clarification}
                maxLength={dottieQuestionLimit}
                rows={2}
                disabled={busy}
                value={query}
                placeholder={
                  snapshot?.result ? '继续追问，将沿用上一话题并更新快照…' : '向 Dottie 提问…'
                }
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  alert('')
                  edit(e.target.value)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    void ask()
                  }
                }}
              />
              <small id={previewId} className="da-preview" role="status" aria-atomic="true">
                {clarification ? (
                  <span className="da-clarify" data-testid="dottie-clarification">
                    {clarification} 请改写问题{prompts.length ? '，或点上方的问题重新填写' : ''}。
                  </span>
                ) : preview?.focusLabels.length ? (
                  <span data-testid="dottie-preview">
                    将核对 · {preview.focusLabels.join('、')}
                  </span>
                ) : null}
              </small>
              <div>
                <small>
                  {query.length} / {dottieQuestionLimit}
                </small>
                {busy ? (
                  <button onClick={clear}>
                    <Square size={14} />
                    停止解读
                  </button>
                ) : (
                  <button
                    disabled={
                      !help && (!enabled || !query.trim() || unavailable || !!clarification)
                    }
                    onClick={() => void ask()}
                  >
                    <SendHorizontal size={15} />
                    {help ? '查看指引' : '开始解读'}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
        {message && (
          <div role="alert" className="da-warning" ref={warning}>
            {message}
            {available && !empire && (
              <button
                type="button"
                className="da-guide-link"
                onClick={() => guide('table', '', available)}
              >
                核对证券与市场 <ArrowUpRight size={15} />
              </button>
            )}
          </div>
        )}
        {ready && (
          <small className="da-note">
            <LockKeyhole size={13} />
            {phoneBuild
              ? '在手机上按规则核对，关闭后清空。大模型解读请用桌面版。'
              : localOnly
                ? '只在本页按规则核对，关闭后清空。要让模型选择重点，请切到「AI 解读」。'
                : '仅在本机处理，关闭后清空。AI 可能出错，请核对原始数据，不构成投资建议。'}
          </small>
        )}
      </div>
    </div>
  )
}
