import { useEffect, useRef, useState } from 'react'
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
  RotateCcw,
} from 'lucide-react'
import {
  analysisInputIssue,
  chartReading,
  dottieQuestionLimit,
  supportedAnalysis,
  type DottieAnswer,
  type DottieRequest,
  type FxSnapshot,
  type Quote,
} from '@marketverse/shared'
import { BrandMark } from './Controls'
import { money, pct, sign } from './state'
import type { MonitorActions } from './useMonitor'
import type { GrowthView } from './growth/store'
import { marketBrief, type ChartFocus } from './dottieMarket'
import { mentionedQuote, type Context, type Destination } from './dottieGuide'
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
  rows: Quote[]
  navigate: (to: Destination, q?: Quote) => void
  analysis: AnalysisContext
}
type Snapshot = {
  input: DottieRequest
  q?: Quote
  time: string
  brief: ReturnType<typeof marketBrief>
  answer?: DottieAnswer
  inferenceMs?: number
}
const periods = { intraday: '分时', day: '日 K', week: '周 K', month: '月 K' }
const changed = '组合已变更或报价已过期，请重新勾选结合组合。'
const prompts = [
  ['量价解读', '最近的价格和成交量怎样变化？请结合图表说明，再告诉我应核对什么。'],
  ['核对指标', '当前图表的指标说明了什么？如果有光标定位，区分定位点与图表末点。'],
  ['组合风险', '这项资产在我的组合中占多大比重？请区分总资产与持仓市值，并说明集中度风险。'],
]
const issues: Record<string, string> = {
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
function Insights({ answer, lines }: { answer: DottieAnswer; lines: string[] }) {
  return (
    <div className="da-answer" data-testid="dottie-answer">
      <strong>{answer.overview}</strong>
      {answer.points.map(({ text, refs }, i) => (
        <section key={i}>
          {text.trim() !== answer.overview.trim() && <p>{text}</p>}
          <details>
            <summary>查看依据 · {[...new Set(refs)].join('、')}</summary>
            <Evidence lines={lines} refs={[...new Set(refs)]} />
          </details>
        </section>
      ))}
      <div className="da-guide">
        <Check size={16} />
        {answer.guide}
      </div>
    </div>
  )
}

export default function DottieAI(props: Props) {
  const [selected, select] = useState(props.q?.id ?? '')
  const [focus, include] = useState<PortfolioFocus>()
  const [model, setModel] = useState<ModelStatus>()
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
      setModel={setModel}
    />
  )
}

function Session({
  analysis,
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
  setModel,
}: Props & {
  select: (id: string) => void
  focus?: PortfolioFocus
  include: (focus?: PortfolioFocus) => void
  model?: ModelStatus
  setModel: (model?: ModelStatus) => void
}) {
  const [message, alert] = useState('')
  const [query, edit] = useState('')
  const [busy, run] = useState(false)
  const [loading, read] = useState(false)
  const [snapshot, save] = useState<Snapshot>()
  const controller = useRef<AbortController | undefined>(undefined)
  const field = useRef<HTMLTextAreaElement>(null)
  const { data, monitor, models, rates, currentPortfolio, chart } = analysis
  const live = marketBrief(q?.mode === 'live' ? { ...q, recent: monitor.minutes.get(q.id) } : q, {
    real,
    frozen,
    observations: q ? (monitor.observations.get(q.id) ?? []) : [],
    focus: chart?.id === q?.id ? chart : undefined,
  })
  const now = focus ? portfolioBrief(focus, q?.id) : undefined
  const view = snapshot?.q ?? q
  const brief = snapshot?.brief ?? live
  const lines = [...brief.facts, ...(snapshot?.input.portfolio ?? now ?? [])]
  const compare = (facts: string[]) => facts.join('\n').replace(/报价距今 \d+ 分钟。/g, '')
  const updated = snapshot && compare(snapshot.input.market) !== compare(live.facts)
  const summary = snapshot?.input.portfolio ?? now ?? []
  const weight = summary.find(
    (line) => line.startsWith('当前标的占总资产') || line.startsWith('组合未持有'),
  )
  const top = summary.find((line) => line.startsWith('按持仓市值计算'))
  const ready = !!model && model.state !== 'pending'
  const enabled = ready && !loading && !busy
  const unavailable = !live.period && !focus
  const availableOptions = rows.map((row) => (
    <option key={row.id} value={row.id}>
      {row.symbol} · {row.name}
    </option>
  ))
  useEffect(() => () => controller.current?.abort(), [])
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
    if (!enabled || unavailable) return
    const question = query.trim()
    const problem = analysisInputIssue(question)
    if (problem) return alert(problem)
    const other = mentionedQuote(question.replace(/MACD|BOLL|RSI\d*|MA\d*|VWAP|K线/gi, ' '), rows)
    if (other && other.id !== q?.id)
      return alert('问题提到了 ' + other.symbol + '，请先切换解读证券。')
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
    run(true)
    alert('')
    try {
      // Revalue on the same render's prices. Never combine a new quote and a stale weight.
      let portfolio: string[] | undefined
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
      }
      if (signal.aborted) return
      const previous = snapshot?.answer ? snapshot.input.question : undefined
      const input: DottieRequest = { question, market: live.facts, portfolio, previous }
      const current = { q, input, time, brief: live }
      save(current)
      const res = await fetch('/api/dottie/ask', {
        ...options,
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.any([signal, AbortSignal.timeout(430000)]),
      })
      const result = await res.json()
      if (signal.aborted) return
      if (focus && !(await portfolioCurrent(focus))) return stale()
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
      if (
        result.model !== model.name ||
        !supportedAnalysis(result.answer, [...input.market, ...(portfolio ?? [])])
      )
        return alert(issues.unverified)
      // The request determines which contract applies. A stale or malformed
      // response must not opt a chart back into free-form generation.
      const reading = chartReading(input)
      if (reading || result.mode === 'chart') {
        const checked = reading?.render(result.selection)
        if (
          result.mode !== 'chart' ||
          !checked ||
          JSON.stringify(result.answer) !== JSON.stringify(checked) ||
          !Number.isSafeInteger(result.inferenceMs) ||
          result.inferenceMs < 1
        )
          return alert(issues.unverified)
        save({ ...current, answer: checked, inferenceMs: result.inferenceMs })
      } else save({ ...current, answer: result.answer })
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
                  : '已选城市 · ' + focus.count + ' 项持仓 · 仅含汇总'
                : '仅在勾选后使用持仓数、占比和集中度，不包含金额及流水。'}
          </small>
          {weight && <small className="da-weight">{weight}</small>}
          {top && <small className="da-weight">{top}</small>}
          <button className="da-link" onClick={() => navigate('empire')}>
            <WalletCards size={14} />
            我的帝国
            <ArrowUpRight size={14} />
          </button>
        </div>
        <details className="da-sources">
          <summary>
            {snapshot ? '提问时的依据' : '预览解读依据'} · {lines.length} 条
          </summary>
          <Evidence lines={lines} />
        </details>
      </aside>
      <div className="da-main">
        <div className="da-head">
          <span>
            <Cpu size={16} />
            本机 · {model?.name ?? 'Dottie'}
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
            安装完成。首次提问时会校验并加载模型，可能需要一些时间。
          </div>
        )}
        {ready && (
          <>
            <div className="da-result" aria-live="polite">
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
                      {unavailable ? '先选一只证券，或勾选结合组合' : '你想先看懂哪一处变化？'}
                    </strong>
                    <p>
                      我可以结合当前报价和图表，解释量价、指标与组合风险。每条观察都能展开查看依据。
                    </p>
                  </div>
                </div>
              )}
              {busy && <p role="status">正在本机解读，首次加载和校验模型会稍久一些…</p>}
              {snapshot?.inferenceMs && (
                <div className="da-reading" data-testid="dottie-chart-reading">
                  <span>
                    <ChartCandlestick size={15} />
                    按快照核对
                  </span>
                  <span>
                    本机用时{' '}
                    {snapshot.inferenceMs < 100
                      ? '不足 0.1'
                      : (snapshot.inferenceMs / 1000).toFixed(1)}{' '}
                    秒
                  </span>
                  <small>模型选择解读重点，数值和比较来自提问时的资料。</small>
                </div>
              )}
              {snapshot?.answer && <Insights answer={snapshot.answer} lines={lines} />}
            </div>
            <div className="da-shortcuts">
              {prompts.map(([label, text], i) => (
                <button
                  key={label}
                  disabled={!enabled || (i === 2 ? !focus : !live.period)}
                  onClick={() => {
                    edit(text)
                    field.current?.focus()
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="da-compose">
              <textarea
                ref={field}
                aria-label="向 Dottie 提交行情问题"
                maxLength={dottieQuestionLimit}
                rows={2}
                disabled={busy}
                value={query}
                placeholder={
                  snapshot?.answer
                    ? '继续追问，将附上上一问并更新快照…'
                    : '问 Dottie，例如「光标处的量价有什么特点？」'
                }
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => edit(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    void ask()
                  }
                }}
              />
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
                    disabled={!enabled || !query.trim() || unavailable}
                    onClick={() => void ask()}
                  >
                    <SendHorizontal size={15} />
                    开始解读
                  </button>
                )}
              </div>
            </div>
          </>
        )}
        {message && (
          <div role="alert" className="da-warning">
            {message}
          </div>
        )}
        {ready && (
          <small className="da-note">
            <LockKeyhole size={13} />
            仅在本机处理，关闭后清空。AI 可能出错，请核对原始数据，不构成投资建议。
          </small>
        )}
      </div>
    </div>
  )
}
