import { phoneBuild } from '../phone/runtime'
import { onDeviceSave } from '../phone/files'
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Plus,
  Pencil,
  Move,
  RotateCcw,
  Landmark,
  FileChartColumn,
  CalendarDays,
  Trash2,
  Upload,
  Download,
  ReceiptText,
  ChartPie,
  Building2,
  Check,
  SlidersHorizontal,
  Activity,
  X,
  Palette,
  History,
  Camera,
  Share2,
} from 'lucide-react'
import { fx, quotes, quoteFor, instrumentOf } from '@marketverse/market-engine'
import { createPortal } from 'react-dom'
import { preview } from '../community/skyline'
import {
  clearStagedInstrument,
  stagedInstrument,
  usePublicPrices,
  nextPriceExpiry,
  sameInstrument,
  mergePublicPrices,
  metadataFor,
  rememberAssets,
} from '../world/assets'
import {
  bookAtCost,
  buildingLevel,
  type Portfolio,
  type Transaction,
} from '@marketverse/portfolio-engine'
import {
  loadPortfolios,
  savePortfolio,
  serialize,
  parseBackup,
  parseCsv,
  MAX_IMPORT_BYTES,
  MAX_SNAPSHOTS,
} from '@marketverse/storage'
import type { Quote, FxSnapshot } from '@marketverse/shared'
import { City } from '../explore/View'
import { type CameraAction, type Grid } from '@marketverse/city-engine'
import { usePrefs, sign } from '../state'
import { useStreet } from '../useStreet'
import { SelectMenu, Modal } from '../Controls'
import { Editor, type EditorState } from './Editor'
import { assetLabel, designCity, dividendExample, dollars, example, names, planCity } from './model'
import { useDividend } from './dividend'
import { Report, breakdown } from './Report'
import { openPositions, valuation } from './valuation'
import { captureSnapshot, seedExample } from './recordings'
import type { Current } from './annual'
import { Replay, type Track } from './Replay'
import { useMarkets } from '../growth/store'
import { PositionView, usePositionFrame } from './PositionView'
import { BuildingStudy } from '../world/BuildingStudy'
import { reviewMarks } from './review'
import {
  citySelectionKey,
  portfolioFocus,
  rememberOpenedCity,
  type PortfolioFocus,
} from './dottiePortfolio'
import { SplitEditor } from './SplitEditor'
import './empire.css'

const PortfolioCalendar = lazy(() => import('./PortfolioCalendar'))
const AnnualReview = lazy(() => import('./AnnualReview'))

type Props = {
  behindGuide?: boolean
  performanceBar?: HTMLElement | null
  data: Quote[]
  real: boolean
  rates?: FxSnapshot
  full: boolean
  action?: { action: CameraAction }
  initial?: string
  exitTour?: () => void
  onPortfolio?: (value: PortfolioFocus | undefined) => void
}
function message(err: unknown) {
  return err instanceof Error ? err.message : '保存失败，请检查浏览器本地存储权限。'
}
function exportCity(p: Portfolio) {
  const blob = new Blob([serialize(p)], { type: 'application/json' })
  if (phoneBuild) return onDeviceSave(blob, 'json')
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = p.name + '.marketverse.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 2000)
}
export default function Empire(props: Props) {
  if (props.exitTour) return <Tour action={props.action} full={props.full} exit={props.exitTour} />
  return <Library {...props} />
}

function Tour({ action, full, exit }: Pick<Props, 'action' | 'full'> & { exit: () => void }) {
  const [sample] = useState(() =>
    location.hash === '#dividend'
      ? dividendExample(quotes, matchMedia('(max-width: 800px)').matches)
      : seedExample(example(quotes), quotes),
  )
  return <Replay p={sample} initial="book" action={action} full={full} close={exit} />
}

function Library(props: Props) {
  const [list, setList] = useState<Portfolio[]>([])
  const [key, setKey] = useState('')
  const [error, fail] = useState('')
  useEffect(() => {
    let here = true
    async function hydrate() {
      const items = await loadPortfolios(quotes, fx)
      if (!items.length) {
        const demo = seedExample(example(quotes), quotes)
        await savePortfolio(demo, quotes, fx)
        items.push(demo)
      }
      if (here) {
        rememberAssets(items.flatMap((p) => p.instruments ?? []))
        const preferred = localStorage.getItem(citySelectionKey)
        const id = items.find((p) => p.id === preferred)?.id ?? items[0].id
        rememberOpenedCity(id, preferred)
        setKey(id)
        setList(items)
      }
    }
    hydrate().catch((err) => fail(message(err)))
    return () => {
      here = false
    }
  }, [])
  function choose(id: string) {
    localStorage.setItem(citySelectionKey, id)
    rememberOpenedCity(id, id)
    setKey(id)
  }
  async function save(input: Portfolio) {
    const p = metadataFor(input)
    await savePortfolio(
      p,
      quotes,
      fx,
      list.find((c) => c.id === p.id),
    )
    if (p.instruments) rememberAssets(p.instruments)
    setList((prev) =>
      [...prev.filter((t) => t.id !== p.id), p].sort((a, b) =>
        a.name.localeCompare(b.name, 'zh-CN'),
      ),
    )
    choose(p.id)
  }
  const p = list.find((c) => c.id === key)
  if (!p) return <div className="glass no-matches">{error || '正在读取本地城市…'}</div>
  return <PortfolioView {...props} p={p} list={list} choose={choose} save={save} />
}

function PortfolioView({
  behindGuide,
  performanceBar,
  p,
  list,
  choose,
  save,
  data,
  real,
  rates: snapshot,
  initial,
  full,
  action,
  onPortfolio,
}: Props & {
  p: Portfolio
  list: Portfolio[]
  choose: (id: string) => void
  save: (p: Portfolio) => Promise<void>
}) {
  const { day, reverse, high, labels, reduced } = usePrefs()
  const [replay, watch] = useState<{
    track: Track
    eventId?: string
    snapshotAt?: string
    building?: string
  }>()
  const [year, setYear] = useState<{ current?: Current; building?: string }>()
  const [saving, pending] = useState(false)
  const [notice, showSaved] = useState<'demo' | 'market'>()
  const [focus, point] = useState('')
  const [editor, edit] = useState<EditorState | undefined>()
  const [intent, requestAsset] = useState(initial)
  const [stage, setStage] = useState(() =>
    real && initial === stagedInstrument()?.id ? stagedInstrument() : undefined,
  )
  const publicPrices = usePublicPrices()
  const [report, display] = useState(false)
  const [diary, showDiary] = useState(false)
  const [byProfit, color] = useState(false)
  const [shock, simulate] = useState<number | null>(null)
  const [splitId, split] = useState('')
  const markets = useMarkets()
  const positions = useMemo(() => openPositions(p), [p])
  const [fileCheckedAt, checkFileAt] = useState(0)
  const combined = useMemo(
    () =>
      real
        ? mergePublicPrices(p, data, publicPrices, stage, Math.max(Date.now(), fileCheckedAt))
        : data,
    [p, data, real, publicPrices, stage, fileCheckedAt],
  )
  // Local-only pages can sit open without receiving feed updates. Revalue at
  // the first expiry without polling any market, even after a background pause.
  useEffect(() => {
    if (!real) return
    const next = nextPriceExpiry(combined)
    if (!next) return
    const check = () => {
      if (Date.now() >= next) checkFileAt(Date.now())
    }
    const timer = setTimeout(
      () => checkFileAt(Math.max(next, Date.now())),
      Math.max(1, next - Date.now()),
    )
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [combined, real])
  const result = useMemo(
    () => valuation(p, positions, combined, real, snapshot, shock ?? 0, stage),
    [p, positions, combined, real, snapshot, shock, stage],
  )
  const review = useMemo(
    () => (real && result.summary ? reviewMarks(p, result.summary, markets) : undefined),
    [real, p, result.summary, markets],
  )
  const { rates, choices, rows, label } = result
  const issue = review?.issue ?? result.issue
  const summary = review ? undefined : result.summary
  const cityQuotes = useMemo(
    () => (shock === null ? summary?.holdings.map(({ quote }) => quote) : undefined),
    [summary, shock],
  )
  useLayoutEffect(() => () => onPortfolio?.(undefined), [onPortfolio])
  useLayoutEffect(() => {
    onPortfolio?.(
      portfolioFocus(p, result, data, real, !!review, {
        selected: focus,
        stress: shock !== null,
        replay: !!replay,
      }),
    )
  }, [onPortfolio, p, result, data, real, review, focus, shock, replay])
  const projected = review ? undefined : result.projected
  const splitHolding = result.summary?.holdings.find((h) => h.quote.id === splitId)
  const frame = usePositionFrame(p, real, rates, summary, byProfit)
  const requested = stage ?? quotes.find((q) => q.id === intent)
  const conflict = Boolean(
    stage && p.instruments?.some((i) => i.id === stage.id && !sameInstrument(i, stage)),
  )
  const stagePrice =
    stage && !conflict ? combined.find((q) => q.id === stage.id && q.mode !== 'demo') : undefined
  const manualPending = !!p.instruments?.length && !summary && !review && !result.incompatible
  const missingMarkets = Array.from(
    new Set(
      p.instruments
        ?.filter((i) => rows.some((r) => r.id === i.id && r.status === '缺少报价'))
        .map((i) => i.market),
    ),
  )
  const editorChoices = stage
    ? [stagePrice ?? quoteFor(instrumentOf(stage))]
    : manualPending && editor?.mode === 'record'
      ? p.instruments!.map((i) => choices.find((q) => q.id === i.id) ?? quoteFor(i))
      : choices
  const currentHoldings = useMemo(() => {
    if (summary) return summary.holdings
    if (
      (stage && positions.some((h) => h.id === stage.id)) ||
      (manualPending && editor?.mode === 'record')
    )
      return bookAtCost(p, quotes).holdings
    return []
  }, [p, positions, summary, stage, editor, manualPending])
  useEffect(() => {
    if (!editor && stage && intent === stage.id) {
      edit({
        mode: positions.some((h) => h.id === stage.id) ? 'edit' : 'add',
        id: stage.id,
        staged: true,
      })
      requestAsset(undefined)
      return
    }
    if (editor || !intent || !summary || !choices.some((q) => q.id === intent)) return
    edit({ mode: summary.holdings.some((h) => h.quote.id === intent) ? 'edit' : 'add', id: intent })
    requestAsset(undefined)
  }, [editor, intent, summary, choices, stage, positions])
  const [error, fail] = useState('')
  const [csv, append] = useState<Transaction[]>()
  const file = useRef<HTMLInputElement>(null)
  const [camera, moveCam] = useState(action)
  useEffect(() => moveCam(action), [action])
  useEffect(() => {
    point('')
    fail('')
    simulate(null)
    showSaved(undefined)
  }, [p.id])
  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => showSaved(undefined), 6500)
    return () => clearTimeout(timeout)
  }, [notice])
  async function recordSnapshot() {
    if (!summary || shock !== null || saving) return
    fail('')
    showSaved(undefined)
    pending(true)
    try {
      if ((p.snapshots?.length ?? 0) >= MAX_SNAPSHOTS)
        throw new Error('已保存 256 张快照。请先导出备份，在城市回放中删除不再需要的快照。')
      const shot = captureSnapshot(p, summary, rates, real, snapshot)
      await save({ ...p, snapshots: [...(p.snapshots ?? []), shot] })
      showSaved(shot.mode)
    } catch (err) {
      fail(message(err))
    } finally {
      pending(false)
    }
  }
  const projectedTowers = useMemo(
    () =>
      projected && projected !== summary
        ? designCity(p, projected, byProfit)
        : (frame?.towers ?? []),
    [p, projected, summary, frame, byProfit],
  )
  const towers = useStreet(projectedTowers)
  const parts = summary ? breakdown(summary) : []
  const dividend = useDividend(
    p.id + (real ? '/market' : '/demo'),
    towers,
    !!summary && !replay && shock === null && !report && !diary && !year,
    reduced,
  )
  const select = useCallback((id: string) => {
    point(id)
    const holding = document.querySelector<HTMLElement>('[data-asset="' + CSS.escape(id) + '"]')
    holding?.scrollIntoView({ block: 'nearest' })
  }, [])
  const move = useCallback(
    (id: string, g: Grid) => {
      const layout = planCity(p)
      if (
        Object.entries(layout).some(
          ([other, grid]) => other !== id && grid.x === g.x && grid.z === g.z,
        )
      ) {
        fail('此地块已为原有持仓或现金储备保留。请移动到其他空地。')
        return
      }
      layout[id] = g
      save({ ...p, layout })
        .then(() => {
          point(id)
          fail('')
        })
        .catch((err) => fail(message(err)))
    },
    [p, save],
  )
  const update = (patch: Partial<Portfolio>) =>
    save({ ...p, ...patch }).catch((err) => fail(message(err)))
  async function restore(f: File) {
    try {
      fail('')
      if (f.size > MAX_IMPORT_BYTES) throw new Error('文件不能超过 8 MB。')
      const raw = await f.text()
      if (f.name.toLowerCase().endsWith('.csv')) {
        const rows = parseCsv(raw)
        if (rows.some((tx) => Date.parse(tx.timestamp) > Date.now()))
          throw new Error('流水中包含未来的交易，无法导入。')
        append(rows)
        return
      }
      // Storage validates historical IDs against the complete catalogue, even
      // while feeds are offline. The valuation uses only the active price book.
      const fresh = parseBackup(raw, quotes, fx)
      fresh.name = Array.from(fresh.name).slice(0, 13).join('') + ' · 副本'
      if (fresh.transactions.some((tx) => Date.parse(tx.timestamp) > Date.now()))
        throw new Error('备份中包含未来的交易，无法导入。')
      await save(fresh)
    } catch (err) {
      fail(message(err))
    }
  }
  function locate(id: string) {
    point(id)
    moveCam({ action: 'focus' })
  }
  function begin(track: Track, eventId?: string, snapshotAt?: string, building?: string) {
    simulate(null)
    showSaved(undefined)
    watch({ track, eventId, snapshotAt, building })
  }
  if (replay)
    return (
      <Replay
        key={p.id}
        p={p}
        initial={replay.track}
        eventId={replay.eventId}
        snapshotAt={replay.snapshotAt}
        building={replay.building}
        full={full}
        action={action}
        close={() => watch(undefined)}
        save={save}
      />
    )
  return (
    <>
      {performanceBar &&
        !full &&
        createPortal(
          <>
            <div className="ticker-header">
              <Building2 size={16} />
              {p.name} · {shock !== null ? '压力测试前' : label}
            </div>
            {summary ? (
              <>
                <div className="ticker">
                  持仓 <b>{summary.holdings.length} 项</b>
                </div>
                <div className="ticker">
                  总资产 <b>{dollars(summary.total)}</b>
                </div>
                <div className="ticker">
                  累计投资损益{' '}
                  <strong className={sign(summary.profit)}>{dollars(summary.profit)}</strong>
                </div>
                <button className="ticker" onClick={() => display(true)}>
                  查看组合表现 <FileChartColumn size={15} />
                </button>
              </>
            ) : (
              <span className="ticker">估值待核对</span>
            )}
          </>,
          performanceBar,
        )}
      <City
        name={p.name}
        animated={!behindGuide || !!dividend.flight}
        rememberView
        quotes={cityQuotes}
        onClearFocus={() => point('')}
        towers={towers}
        marks={summary?.holdings}
        dividend={dividend.flight}
        selected={focus}
        onSelect={select}
        scene={p.id}
        departureTrack={summary && shock === null ? frame?.key : undefined}
        day={day}
        high={high}
        reverse={reverse}
        labels={labels && !full}
        hideMarks={full}
        reduced={reduced}
        personal
        panel={!full}
        cameraAction={camera}
        onMove={p.manual && summary ? move : undefined}
      />
      {!full && (
        <>
          <div className="city-title my-title">
            <div className="flex items-center gap-2">
              <select
                data-testid="portfolio"
                aria-label="切换城市"
                value={p.id}
                onChange={(e) => choose(e.target.value)}
              >
                {list.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                className="glass icon"
                title="重命名"
                onClick={() => edit({ mode: 'rename' })}
              >
                <Pencil size={15} />
              </button>
              <button
                className="glass select create-city"
                data-testid="new-city"
                title="新建城市"
                onClick={() => edit({ mode: 'new' })}
              >
                <Plus size={16} />
                新建城市
              </button>
            </div>
            <div className="planning flex flex-wrap gap-2">
              <button
                className="glass select replay-trigger"
                data-testid="replay"
                onClick={() => begin('book')}
              >
                <History size={16} />
                城市回放
              </button>
              {summary && (
                <>
                  <button
                    className="glass select"
                    data-testid="layout"
                    title="切换自动或手动布局"
                    aria-pressed={p.manual}
                    onClick={() => update({ manual: !p.manual })}
                  >
                    <Move size={16} />
                    {p.manual ? '手动布局' : '自动布局'}
                  </button>
                  <SelectMenu
                    icon={<Palette size={16} />}
                    value={byProfit ? '持仓损益' : '今日涨跌'}
                    items={['今日涨跌', '持仓损益']}
                    onChange={(val) => color(val === '持仓损益')}
                  />
                  <button
                    title="建筑等级"
                    className="glass select"
                    onClick={() => edit({ mode: 'levels' })}
                  >
                    <SlidersHorizontal size={16} />
                    等级
                  </button>
                  <button
                    className="glass select"
                    data-testid="stress"
                    aria-pressed={shock !== null}
                    onClick={() => simulate(shock === null ? 0 : null)}
                  >
                    <Activity size={16} />
                    压力测试
                  </button>
                  {p.manual && (
                    <button
                      className="glass select"
                      data-testid="reset-layout"
                      onClick={() => update({ layout: {} })}
                    >
                      <RotateCcw size={15} />
                      重置布局
                    </button>
                  )}
                </>
              )}
            </div>
            {p.manual && summary && <p className="drag-tip">拖动楼体至空地，松开自动保存</p>}
          </div>
          {shock !== null && summary && projected && (
            <div className="glass stress">
              <div className="flex items-center justify-between">
                全市场价格冲击{' '}
                <b className={sign(shock)}>
                  {shock > 0 ? '+' : ''}
                  {shock}%
                </b>
                <button className="icon" title="退出压力测试" onClick={() => simulate(null)}>
                  <X size={16} />
                </button>
              </div>
              <input
                type="range"
                aria-label="全市场价格冲击"
                min="-50"
                max="50"
                step="1"
                value={shock}
                onChange={(e) => simulate(Number(e.target.value))}
              />
              <div className="flex justify-between">
                {[-50, -25, 0, 25, 50].map((n) => (
                  <button key={n} onClick={() => simulate(n)}>
                    {n > 0 ? '+' : ''}
                    {n}%
                  </button>
                ))}
              </div>
              <div className="flex justify-between items-center mt-3">
                情景估值 <strong data-testid="projected">{dollars(projected.total)}</strong>
              </div>
              <div className="flex justify-between items-center">
                估值变化 <b className={sign(shock)}>{dollars(projected.total - summary.total)}</b>
              </div>
              <small>仅预览楼高变化，现金和原始账本不变。</small>
            </div>
          )}
          <aside className="glass detail personal">
            <div className="panel-top">
              <h2>我的帝国</h2>
              <button
                className="shot-button"
                data-testid="save-snapshot"
                aria-label="保存快照"
                title={
                  !summary
                    ? '等待完整行情'
                    : shock !== null
                      ? '压力测试期间无法保存快照'
                      : '将当前估值和布局保存到本机'
                }
                disabled={saving || !summary || shock !== null}
                onClick={recordSnapshot}
              >
                <Camera size={16} />
                <span>保存快照</span>
              </button>
              <button
                className="icon"
                title="导入 JSON 或 CSV"
                onClick={() => file.current?.click()}
              >
                <Upload size={17} />
              </button>
              <input
                hidden
                ref={file}
                data-testid="import"
                type="file"
                accept=".json,.csv"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void restore(f)
                  e.target.value = ''
                }}
              />
              <button
                className="icon"
                title="导出城市 JSON"
                data-testid="export"
                onClick={() => {
                  try {
                    exportCity(p)
                  } catch (err) {
                    fail(message(err))
                  }
                }}
              >
                <Download size={17} />
              </button>
            </div>
            {dividend.receipt && (
              <div className="dividend-receipt" role="status" data-testid="dividend-receipt">
                <Check size={15} />
                <span>
                  {dividend.receipt.assetId?.split(':')[2]} 股息已入账 · {dividend.receipt.price}{' '}
                  {dividend.receipt.currency}
                </span>
                <button type="button" title="关闭股息提示" onClick={dividend.stop}>
                  <X size={14} />
                </button>
              </div>
            )}
            {notice && (
              <div className="shot-saved" role="status">
                <Check size={15} />
                {notice === 'demo' ? '模拟' : '行情'}快照已保存
                <button onClick={() => begin(notice)}>立即回看</button>
              </div>
            )}
            {error && <p role="alert">{error}</p>}
            {requested && !stage && !choices.some((q) => q.id === requested.id) && (
              <p className="quote-warning" role="status">
                {requested.symbol} 缺少有效报价或汇率。恢复后可继续添加。
                <button onClick={() => requestAsset(undefined)}>取消添加</button>
              </p>
            )}
            {summary ? (
              <>
                <div className="worth">{shock !== null ? '原始总资产' : '城市总资产'} · USD</div>
                <div className="price" data-testid="total">
                  {dollars(summary.total)}
                </div>
                <div className="worth flex gap-2">
                  累计投资损益 <b className={sign(summary.profit)}>{dollars(summary.profit)}</b>
                </div>
                <div className="stack">
                  {parts.map((r) => (
                    <i key={r.id} style={{ width: r.percent, background: r.fill }} />
                  ))}
                </div>
                <div className="quick-actions">
                  <button
                    className="primary"
                    data-testid="add-asset"
                    disabled={summary.holdings.length === choices.length}
                    onClick={() => edit({ mode: 'add' })}
                  >
                    <Plus size={16} />
                    添加持仓
                  </button>
                  <button
                    className="outline-btn"
                    data-testid="record"
                    onClick={() => edit({ mode: 'record' })}
                  >
                    <ReceiptText size={16} />
                    记录交易
                  </button>
                </div>
                {real && !choices.length && (
                  <p className="quote-warning" role="status">
                    尚无可估值的真实行情。请检查行情与外汇连接，可先记录现金流水。
                  </p>
                )}
                <div className="section-title">
                  <ChartPie size={15} />
                  资产配置<span>{summary.holdings.length} 项持仓</span>
                </div>
                <div className="positions">
                  {summary.holdings.map(({ quote: q, value }, i) => (
                    <div
                      key={q.id}
                      data-asset={q.id}
                      className={'holding ' + (focus === q.id ? 'picked' : '')}
                    >
                      <button className="holding-main" onClick={() => locate(q.id)}>
                        <i style={{ background: parts[i].fill }} />
                        <div>
                          <b>{assetLabel(q.id, q.symbol)}</b>
                          <small>
                            {q.name} · Lv.
                            {shock === null ? towers[i].level : buildingLevel(value, p.thresholds)}
                          </small>
                        </div>
                        <div>
                          <b>{dollars(value)}</b>
                          <small>{parts[i].percent}</small>
                        </div>
                      </button>
                      <button
                        className="icon"
                        title={'编辑 ' + assetLabel(q.id, q.symbol)}
                        data-testid={'edit-' + q.symbol}
                        onClick={() => edit({ mode: 'edit', id: q.id })}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        className="icon"
                        title={'移除 ' + assetLabel(q.id, q.symbol)}
                        data-testid={'remove-' + q.symbol}
                        onClick={() => edit({ mode: 'remove', id: q.id })}
                      >
                        <Trash2 size={13} />
                      </button>
                      {q.id === focus && q.kind === 'stock' && towers[i]?.id === q.id && (
                        <BuildingStudy tower={towers[i]} />
                      )}
                      {q.id === focus && (
                        <PositionView
                          h={summary.holdings[i]}
                          rate={rates[q.currency]}
                          trace={frame?.traces.get(q.id)}
                          stress={shock !== null}
                          projected={projected?.holdings[i]}
                          onSplit={() => split(q.id)}
                          onCompare={() => setYear({ building: q.id })}
                          onDividend={(notice) =>
                            edit({ mode: 'record', dividendSource: q.id, notice })
                          }
                        />
                      )}
                    </div>
                  ))}
                  <button
                    data-asset="cash"
                    className={'holding-main reserve ' + (focus === 'cash' ? 'picked' : '')}
                    onClick={() => (summary.cash > 0 ? locate('cash') : edit({ mode: 'record' }))}
                  >
                    <Landmark size={17} />
                    <span>现金储备</span>
                    <b>{dollars(summary.cash)}</b>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="quote-warning" role="status" data-testid="valuation-pending">
                  <b>暂停估值</b>
                  <p>
                    {issue}。
                    {!review &&
                      !result.incompatible &&
                      (p.instruments?.length
                        ? '请在全市场页面手动加载所需市场，开启真实行情并核对汇率。全市场资产不使用模拟报价。'
                        : real && '请打开对应市场加载行情，或检查外汇连接。')}
                    {frame ? '建筑保留最近完整估值时的体量。' : '当前持仓和流水均保留在本机。'}
                  </p>
                  {review?.ratio && (
                    <button
                      data-testid="review-split"
                      onClick={() => split(review.holding.quote.id)}
                    >
                      核对持仓拆股
                    </button>
                  )}
                  {manualPending &&
                    missingMarkets.map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => {
                          location.hash = 'atlas-' + m
                        }}
                      >
                        打开{{ US: '美股', CN: 'A 股', HK: '港股', CRYPTO: '加密资产' }[m]}目录
                      </button>
                    ))}
                </div>
                {manualPending && (
                  <button
                    type="button"
                    className="outline-btn report"
                    onClick={() => edit({ mode: 'record' })}
                    data-testid="record"
                  >
                    <ReceiptText size={16} />
                    记录交易
                  </button>
                )}
                <div className="section-title">
                  <ChartPie size={15} />
                  账本持仓<span>{rows.length} 项</span>
                </div>
                <div className="positions">
                  {rows.map((row) => (
                    <div className="quote-status" data-asset={row.id} key={row.id}>
                      <b>{assetLabel(row.id, row.symbol)}</b>
                      <span>{row.quantity} 份</span>
                      <small
                        className={
                          row.status === '已就绪' && review?.holding.quote.id !== row.id
                            ? ''
                            : 'missing'
                        }
                      >
                        {review?.holding.quote.id === row.id ? '待核对' : row.status}
                      </small>
                    </div>
                  ))}
                </div>
              </>
            )}
            {shock === null && (
              <button
                className="outline-btn report"
                data-testid="open-diary"
                onClick={() => showDiary(true)}
              >
                <CalendarDays size={16} /> 持仓分红日历
              </button>
            )}
            <button
              className="outline-btn report"
              data-testid="dashboard"
              onClick={() => display(true)}
            >
              <FileChartColumn size={16} />
              {summary ? '组合报告与流水' : '查看交易流水'}
            </button>
            <button
              className="outline-btn report"
              data-testid="open-year"
              disabled={shock !== null}
              title={
                shock !== null
                  ? '压力测试期间暂停生成年度报告'
                  : '按保存的估值查看年度变化，生成本机海报'
              }
              onClick={() =>
                setYear({
                  current: summary
                    ? { at: new Date().toISOString(), summary, mode: real ? 'market' : 'demo' }
                    : undefined,
                })
              }
            >
              <History size={16} />
              年度报告与里程碑
            </button>
            <div className="saved">
              <Check size={14} />
              已保存在本机 · {summary ? label : '等待完整行情'}
            </div>
            {!phoneBuild && (
              <div className="city-sharing">
                {summary && (
                  <button
                    data-testid="share-skyline"
                    disabled={saving || shock !== null || !summary.holdings.length}
                    title={
                      shock !== null
                        ? '压力测试期间不能分享'
                        : !summary.holdings.length
                          ? '添加持仓后可生成匿名预览'
                          : '只在本机生成预览，确认前不会发布'
                    }
                    onClick={() => preview(towers)}
                  >
                    <Share2 size={14} />
                    分享城市外观
                  </button>
                )}
                <a href="#community">浏览展馆</a>
              </div>
            )}
          </aside>
          {!summary && !frame && (
            <div className="glass empty pending">
              <Building2 size={30} />
              <h2>{requested ? '继续添加 ' + requested.symbol : '等待完整行情'}</h2>
              <p>你可以切换到其他城市，或创建空白城市，仅添加已有报价的资产。</p>
              <button
                className="primary"
                data-testid="create-priced-city"
                onClick={() => edit({ mode: 'new' })}
              >
                新建空白城市
              </button>
            </div>
          )}
          {summary && shock === null && !towers.length && (
            <div className="glass empty">
              <Building2 size={30} />
              <h2>开始建设你的城市</h2>
              <p>
                {choices.length
                  ? '添加已有持仓，或记录第一笔入金。'
                  : '等待行情时，可以先记录现金流水。'}
              </p>
              <button
                className="primary"
                onClick={() => edit({ mode: choices.length ? 'add' : 'record' })}
              >
                {choices.length ? '添加第一栋建筑' : '记录入金'}
              </button>
            </div>
          )}
        </>
      )}
      {diary && (
        <Suspense
          fallback={
            <Modal title="持仓分红日历" close={() => showDiary(false)}>
              <p role="status">正在打开日历…</p>
            </Modal>
          }
        >
          <PortfolioCalendar
            key={p.id}
            positions={positions}
            instruments={p.instruments}
            real={real}
            close={() => showDiary(false)}
            locate={summary ? locate : undefined}
          />
        </Suspense>
      )}
      {year && (
        <Suspense
          fallback={
            <Modal title="个人帝国年度报告" close={() => setYear(undefined)}>
              正在核对本机记录…
            </Modal>
          }
        >
          <AnnualReview
            key={p.id}
            mode={real ? 'market' : 'demo'}
            p={p}
            current={year.current}
            building={year.building ?? focus}
            direct={!!year.building}
            close={() => setYear(undefined)}
            jump={(target, building) => {
              setYear(undefined)
              if (target.mode === 'book') begin('book', target.eventId)
              else begin(target.mode, undefined, target.at, building)
            }}
          />
        </Suspense>
      )}
      {report && (
        <Report
          p={p}
          s={summary}
          label={label}
          close={() => display(false)}
          replayDividend={(eventId) => {
            display(false)
            begin('book', eventId)
          }}
        />
      )}
      {splitHolding && (
        <SplitEditor
          key={p.id + splitId}
          p={p}
          holding={splitHolding}
          close={() => split('')}
          save={save}
          real={real}
          ratio={review?.holding.quote.id === splitId ? review.ratio : undefined}
          confirmedDay={review?.holding.quote.id === splitId ? review.day : undefined}
          at={review?.holding.quote.id === splitId ? review.at : undefined}
        />
      )}
      {editor && (
        <Editor
          editor={editor}
          key={String(real)}
          data={editorChoices}
          independentOnly={!!stage && (!!review || result.incompatible || conflict)}
          conflict={conflict}
          real={real || manualPending}
          rates={!real && manualPending ? { USD: 1, CNY: NaN, HKD: NaN } : rates}
          p={p}
          holdings={conflict ? [] : currentHoldings}
          close={() => {
            if (stage) {
              setStage(undefined)
              clearStagedInstrument()
            }
            edit(undefined)
          }}
          save={async (next, id) => {
            if (
              !summary &&
              next.id === p.id &&
              id !== undefined &&
              !stage &&
              !(manualPending && editor.mode === 'record')
            )
              throw new Error('请等待组合行情恢复后再保存持仓。')
            if (next.transactions.some((tx) => Date.parse(tx.timestamp) > Date.now()))
              throw new Error('请选择当前或过去的交易时间。')
            await save(stage ? metadataFor(next, publicPrices, stage) : next)
            fail('')
            const row = next.transactions.at(-1)
            if (
              next.id === p.id &&
              next.transactions.length === p.transactions.length + 1 &&
              row?.type === 'dividend'
            ) {
              showSaved(undefined)
              dividend.start(row)
              point(row.assetId ?? 'cash')
            } else if (id) locate(id)
            else point('')
          }}
        />
      )}
      {csv && (
        <Modal title="导入 CSV 流水" close={() => append(undefined)}>
          <p>
            将向“{p.name}”追加 {csv.length} 条记录。重复导入会产生重复流水。
          </p>
          <div className="ledger mb-3">
            <table>
              <thead>
                <tr>
                  <th>类型</th>
                  <th>资产</th>
                  <th>数量</th>
                  <th>单价 / 金额</th>
                </tr>
              </thead>
              <tbody>
                {csv.slice(0, 10).map((t) => (
                  <tr key={t.id}>
                    <td>{names[t.type]}</td>
                    <td>
                      {t.assetId?.split(':')[2] ?? (t.type === 'dividend' ? '未关联' : '现金')}
                    </td>
                    <td>{t.type === 'dividend' ? '—' : t.quantity}</td>
                    <td>
                      {t.price} {t.currency}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {csv.length > 10 && <p>预览前 10 条</p>}
          </div>
          <button
            className="primary"
            onClick={async () => {
              await update({ transactions: [...p.transactions, ...csv] })
              append(undefined)
            }}
          >
            确认追加
          </button>
        </Modal>
      )}
    </>
  )
}
