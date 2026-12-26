import { volumeBand } from './volumeBand'
import { activityScale } from '@marketverse/market-engine'
import { useEffect, useMemo, useState } from 'react'
import {
  City,
  architectureProfile,
  marketLayout,
  target,
  type CameraAction,
  type Tower,
} from '@marketverse/city-engine'
import { quotes } from '@marketverse/market-engine'
import type { Quote, RealPoint } from '@marketverse/shared'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Minus,
  Plus,
  RotateCw,
  Scan,
  Sun,
  Moon,
  Play,
  Pause,
} from 'lucide-react'
import { cachedBars, cachedHistory, historyPath, historyDelay, loadHistory } from './ChartData'
import { dailySamples, demoDaily } from './proChartData'
import { hkVendorFor } from './hkQuotes'
import { usePrefs } from './state'
import { buildingFrames, parseCloses } from './buildingHistory'
import './buildingStudio.css'

type Props = {
  tower: Tower
  quote: Quote
  day: boolean
  reverse: boolean
  reduced: boolean
  real: boolean
  history?: boolean
  close: () => void
}
type Mode = '独立观察' | '建筑历史' | '轮廓测试' | '量价实验'
const modes: Mode[] = ['独立观察', '建筑历史', '轮廓测试', '量价实验']
const symbols = ['AAPL', 'NVDA', '0700.HK', '600519.SH']
const gallery = symbols.map((code) => quotes.find((q) => q.symbol === code)!)
const compare = marketLayout(gallery).map((t, i) => ({
  ...t,
  x: (i % 2) - 1,
  z: Math.floor(i / 2) - 1,
  height: 5.2,
  width: 2.7,
  grade: 3,
  luxury: 0.7,
  changeMissing: true,
  change: 0,
  busy: 0,
}))
const iso = (s: number) => new Date(s * 1000).toISOString().slice(0, 10)
const pct = (ratio: number) => (100 * ratio).toFixed(2) + '%'
const money = (n: number) => n.toLocaleString('zh-CN', { maximumSignificantDigits: 8 })
export default function BuildingStudio(props: Props) {
  return <Exhibit key={props.quote.id + props.quote.source + props.real} {...props} />
}
function Exhibit({ tower, quote: q, day, reverse, reduced, history, real }: Props) {
  const [mode, setMode] = useState<Mode>(history ? '建筑历史' : '独立观察')
  const [light, lighting] = useState(day)
  const [marks, signs] = useState(true)
  const [action, command] = useState<{ action: CameraAction }>()
  const [sample, guess] = useState('')
  const [show, reveal] = useState(false)
  const [delta, change] = useState(0)
  const [volume, trade] = useState(1)
  const [busy, load] = useState(false)
  const [warning, warn] = useState('')
  const [playing, play] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [index, seek] = useState(0)
  const renderer = usePrefs((s) => s.renderer)
  const vendor = hkVendorFor(q)
  const enabled =
    real &&
    q.mode !== 'demo' &&
    (q.market === 'CRYPTO'
      ? q.source === 'Kraken'
      : q.market === 'HK'
        ? !!vendor
        : q.source.startsWith('EODHD'))
  const path = enabled ? historyPath(q, '1Y') : ''
  const [raw, setRaw] = useState(() => (path ? cachedHistory(path, vendor) : undefined))
  const [imported, replace] = useState<RealPoint[]>()
  // Hold the series still while live prices continue in the market behind the modal.
  const [demo] = useState(() => (!real && q.mode === 'demo' ? demoDaily(q) : undefined))
  const points = useMemo(
    () =>
      imported ??
      demo ??
      (raw ? dailySamples(raw, cachedBars(path, raw, vendor), q.market === 'CRYPTO') : []),
    [imported, demo, raw, path, vendor, q.market],
  )
  const [initialTower] = useState(tower)
  const frames = useMemo(() => buildingFrames(points, initialTower), [points, initialTower])
  const last = frames.length - 1
  const selected = frames[Math.min(index, last)]
  const replay = mode === '建筑历史',
    test = mode === '轮廓测试',
    lab = mode === '量价实验'
  useEffect(() => {
    if (!busy || !enabled || !replay) return
    let active = true
    const timer = window.setTimeout(
      () =>
        void loadHistory(path, vendor)
          .then((rows) => {
            if (active) {
              setRaw(rows)
              seek(0)
            }
          })
          .catch(() => {
            if (active) warn('未能读取日线，请检查数据来源和权限。')
          })
          .finally(() => {
            if (active) load(false)
          }),
      historyDelay(path),
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [busy, enabled, path, vendor, replay])
  useEffect(() => {
    if (!playing || !replay) return
    if (index >= last) {
      play(false)
      return
    }
    const timer = window.setTimeout(
      () => seek((i) => Math.min(last, i + 1)),
      (reduced ? 600 : 185) / speed,
    )
    return () => clearTimeout(timer)
  }, [playing, replay, index, last, speed, reduced])
  function go(i: number) {
    play(false)
    seek(Math.max(0, Math.min(last, i)))
  }
  const scene = useMemo(() => {
    if (test) return compare
    if (replay) return selected ? [selected.tower] : []
    const base = { ...tower, x: 0, z: 0, peak: undefined }
    if (!lab) return [base]
    return [
      {
        ...base,
        height: target(1 + delta / 100, 1, 6.5, 1)!.height,
        change: delta,
        changeMissing: false,
        busy: activityScale(volume),
        activity: volume,
      },
    ]
  }, [lab, delta, volume, replay, selected, test, tower])
  const current = test ? scene.find((t) => t.id === sample) : scene[0]
  const profile = current && architectureProfile(current)
  const historicalExtent = useMemo(
    () => frames.reduce((max, f) => Math.max(max, f.tower.height), 7),
    [frames],
  )
  const extent = replay ? historicalExtent : lab ? 8.5 : tower.height
  const track = useMemo(() => {
    const values = frames.map((f) => f.value)
    const lo = Math.min(...values),
      span = Math.max(...values) - lo
    return values
      .map((v, i) =>
        [(i * 500) / Math.max(1, last), span ? 48 - ((v - lo) / span) * 43 : 26].join(','),
      )
      .join(' ')
  }, [frames, last])
  return (
    <div className="bs-room" data-testid="building-studio">
      <nav aria-label="观察方式">
        {modes.map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            onClick={() => {
              play(false)
              load(false)
              warn('')
              command(undefined)
              setMode(m)
            }}
          >
            {m}
          </button>
        ))}
      </nav>
      <div className="bs-grid">
        <div className={'bs-viewport' + (test ? ' is-test' : '')}>
          {scene.length > 0 ? (
            <City
              key={mode}
              scene={'studio-' + mode}
              towers={scene}
              selected={test ? '' : (current?.id ?? '')}
              focusSelected={false}
              onSelect={(id) => {
                if (test) {
                  guess(id)
                  reveal(true)
                }
              }}
              day={light}
              high
              reduced={reduced}
              reverse={reverse}
              labels={false}
              panel={false}
              plain={test || mode === '独立观察'}
              animated={lab}
              hideMarks={test || !marks}
              cameraAction={action}
              showGrowth={test}
              renderer={renderer}
              study={test ? undefined : Math.max(7, extent + 3)}
              motion={{ structure: replay ? 0.11 : 0.55, crowd: 0.6 }}
            />
          ) : (
            <div className="bs-blank">等待读取带日期的收盘价</div>
          )}
          <strong className="bs-stamp">
            {test
              ? '同高对照 · 四座总部'
              : lab
                ? '模拟实验 · 独立参数'
                : replay
                  ? imported
                    ? '本地 CSV · 收盘价'
                    : demo
                      ? '模拟日线'
                      : q.source + ' · 历史日线'
                  : (real ? q.source : '离线模拟') + ' · ' + q.symbol}
          </strong>
          {scene.length > 0 && (
            <div className="bs-actions">
              <button title={light ? '切换到夜晚' : '切换到白天'} onClick={() => lighting(!light)}>
                {light ? <Moon /> : <Sun />}
              </button>
              {!test && (
                <button
                  title={marks ? '隐藏企业标识' : '显示企业标识'}
                  onClick={() => signs(!marks)}
                >
                  {marks ? <EyeOff /> : <Eye />}
                </button>
              )}
              <button title="缩小模型" onClick={() => command({ action: 'out' })}>
                <Minus />
              </button>
              <button title="放大模型" onClick={() => command({ action: 'in' })}>
                <Plus />
              </button>
              <button title="旋转建筑" onClick={() => command({ action: 'rotate' })}>
                <RotateCw />
              </button>
              <button title="重置观察" onClick={() => command({ action: 'reset' })}>
                <Scan />
              </button>
            </div>
          )}
        </div>
        <div className="bs-side">
          {test ? (
            <>
              <small>轮廓辨识</small>
              <h3>你认得哪一栋？</h3>
              <p>
                四栋楼采用相同的高度、宽度和装修等级。现在已隐藏楼牌和颜色。点击一栋楼，核对你的判断。
              </p>
              {show && current && (
                <div className="bs-result">
                  <strong>
                    {current.name} · {profile?.type}
                  </strong>
                  <p>{profile?.materials}</p>
                  <button
                    onClick={() => {
                      guess('')
                      reveal(false)
                    }}
                  >
                    继续辨认
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <small>
                {q.name} · {q.symbol}
              </small>
              {profile && (
                <>
                  <h3>{profile.title}</h3>
                  <p>
                    {profile.type} · {profile.district}
                  </p>
                </>
              )}
              {replay ? (
                <>
                  {last > 0 && selected ? (
                    <>
                      <b>{iso(selected.time)}</b>
                      <div className="bs-price">
                        {money(selected.value)} <small>{q.currency}</small>
                      </div>
                      <dl>
                        <dt>相较首日收盘</dt>
                        <dd>{pct(selected.growth)}</dd>
                        <dt>距区间峰值</dt>
                        <dd>{pct(selected.pullback)}</dd>
                        <dt>楼高</dt>
                        <dd>{selected.tower.height.toFixed(2)}</dd>
                        <dt>建筑阶段</dt>
                        <dd>{profile?.stage}</dd>
                      </dl>
                      <p>
                        首日楼高 6.5，增益 1，随收盘价在 60% 至 180% 之间变化。前 19 次装修分为
                        0.5。满 20 个样本后按近 20
                        次装修分均值定级。未计入股息和资金流，注意拆股及复权口径。
                      </p>
                    </>
                  ) : (
                    <p>
                      {busy
                        ? '正在读取日线…'
                        : '当前没有足够的日线样本。可读取已有行情，或导入该标的的日线。'}
                    </p>
                  )}
                  {enabled && !raw && !imported && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        warn('')
                        load(true)
                      }}
                    >
                      读取近一年日线
                    </button>
                  )}
                  <label className="bs-import">
                    导入本地日线 CSV
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      aria-label="导入本地日线 CSV"
                      onChange={async (e) => {
                        const file = e.currentTarget.files?.[0]
                        e.currentTarget.value = ''
                        if (!file) return
                        try {
                          if (file.size > 256000) throw Error('文件超过 250 KB，请缩短日期范围。')
                          const series = parseCloses(await file.text())
                          load(false)
                          play(false)
                          seek(0)
                          replace(series)
                          warn('')
                        } catch (error) {
                          warn(error instanceof Error ? error.message : '无法读取文件。')
                        }
                      }}
                    />
                  </label>
                  {imported && (
                    <button
                      onClick={() => {
                        play(false)
                        replace(undefined)
                        seek(0)
                        warn('')
                      }}
                    >
                      还原行情样本
                    </button>
                  )}
                  <p>
                    两列 date,close，按日期升序。支持多年日线，最多 5000
                    条。请核对代码和币种，文件仅在本次观察中使用。
                  </p>
                  {warning && <p role="alert">{warning}</p>}
                </>
              ) : lab ? (
                <>
                  <label>
                    模拟当日涨跌幅 {delta}%
                    <input
                      aria-label="模拟当日涨跌幅"
                      type="range"
                      min="-30"
                      max="30"
                      value={delta}
                      onChange={(e) => change(+e.target.value)}
                    />
                  </label>
                  <label>
                    模拟相对成交量 {volume.toFixed(1)} 倍
                    <input
                      aria-label="模拟相对成交量"
                      type="range"
                      min="0"
                      max="6"
                      step=".1"
                      value={volume}
                      onChange={(e) => trade(+e.target.value)}
                    />
                  </label>
                  <p>
                    <strong>
                      {volumeBand(volume)}
                      {volume >= 5 ? ' · 成交异常，已达显示上限' : ''}
                    </strong>
                    <br />
                    增益 1，保留原装修。价格改变高度和灯带。相对成交量改变活动强度，5
                    倍时达到显示上限。不会修改市场数据或个人城市。
                  </p>
                  <button
                    onClick={() => {
                      change(-12)
                      trade(5)
                    }}
                  >
                    观察放量下跌
                  </button>
                </>
              ) : (
                <>
                  <dl>
                    <dt>建筑阶段</dt>
                    <dd>
                      Lv.{profile?.level} {profile?.stage}
                    </dd>
                    <dt>地块楼高</dt>
                    <dd>{tower.height.toFixed(2)}</dd>
                  </dl>
                  <b>材料</b>
                  <p>{profile?.materials}</p>
                  <b>设计灵感</b>
                  <p>{profile?.inspiration}</p>
                </>
              )}
            </>
          )}
          <p className="bs-tip">拖动画面平移，按住 Shift 拖动旋转。触屏可用双指缩放。</p>
        </div>
      </div>
      {replay && last > 0 && (
        <section className="bs-timeline">
          <div>
            <button title="前一个样本" disabled={!index} onClick={() => go(index - 1)}>
              <ArrowLeft />
            </button>
            <button
              title={playing ? '暂停回放' : '播放历史'}
              onClick={() => {
                if (index >= last) seek(0)
                play(!playing)
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button title="后一个样本" disabled={index >= last} onClick={() => go(index + 1)}>
              <ArrowRight />
            </button>
            <button title="切换回放速度" onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)}>
              {speed}×
            </button>
          </div>
          <div className="bs-chart">
            <svg viewBox="0 0 500 54" preserveAspectRatio="none" aria-hidden>
              <polyline
                points={track}
                fill="none"
                stroke="#75c7ef"
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
              />
              <path d={'M' + (index * 500) / last + ' 0v54'} stroke="#E8BC78" />
            </svg>
            <input
              aria-label="历史收盘时间轴"
              type="range"
              min={0}
              max={last}
              value={index}
              onChange={(e) => go(+e.target.value)}
            />
            <div>
              <small>{iso(frames[0].time)}</small>
              <small>
                {index + 1} / {last + 1}
              </small>
              <small>{iso(frames[last].time)}</small>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
