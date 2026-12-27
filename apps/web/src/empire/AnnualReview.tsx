import { useState, useMemo, useLayoutEffect, useRef, Component, type ReactNode } from 'react'
import { ArrowUpRight, Download, Camera, History as HistoryIcon, ShieldCheck } from 'lucide-react'
import { buildHistory, type Portfolio } from '@marketverse/portfolio-engine'
import { paintCityPair, type Tower } from '@marketverse/city-engine'
import { quotes } from '@marketverse/market-engine'
import { Modal } from '../Controls'
import { phoneBuild } from '../phone/runtime'
import { onDeviceSave } from '../phone/files'
import { designCity, dollars } from './model'
import { localDay, stamp } from './Timeline'
import {
  annualReport,
  annualSpan,
  bookYear,
  milestones,
  records,
  yearAgo,
  percentage,
  ranking,
  privatePoster,
  type Annual,
  type Current,
  type Destination,
  type Source,
  type RecordPoint,
  type Privacy,
} from './annual'
import { paintYear, posterData } from './yearPoster'
import { SnapshotAttribution } from './SnapshotAttribution'
import './annual.css'

type Props = {
  p: Portfolio
  mode: Source
  current?: Current
  building?: string
  direct?: boolean
  timeline?: boolean
  close: () => void
  jump: (target: Destination, building?: string) => void
}

const modes = { demo: '模拟估值', market: '行情估值' }

class ReportBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <p role="alert">暂时无法核对这座城市的历史记录，请检查备份。原有数据不会改动。</p>
    ) : (
      this.props.children
    )
  }
}

export default function AnnualReview(props: Props) {
  return (
    <Modal title="个人帝国年度报告" wide close={props.close}>
      <ReportBoundary key={props.p.id + '-' + props.p.snapshots?.map((s) => s.at).join(',')}>
        <Review {...props} />
      </ReportBoundary>
    </Modal>
  )
}

function Thumbnail({ list, other, label }: { list: Tower[]; other: Tower[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (ref.current) paintCityPair(ref.current, list, other)
  }, [list, other])
  if (!list.length) return <span className="year-empty">尚未建楼</span>
  return <canvas ref={ref} role="img" aria-label={label} />
}

function Pair({
  p,
  first,
  last,
  jump,
  mode,
}: {
  p: Portfolio
  first?: RecordPoint
  last: RecordPoint
  mode?: Source
  jump?: Props['jump']
}) {
  const [a, b] = useMemo(
    () =>
      [first, last].map((row) =>
        row ? designCity({ ...p, thresholds: row.thresholds }, row.summary, false, row.layout) : [],
      ),
    [p, first, last],
  )
  return (
    <div className="year-pair">
      {[first, last].map((row, i) => (
        <div key={i}>
          {row ? (
            <>
              <div className="year-stamp">
                <time dateTime={row.at}>{localDay(row.at)}</time>
                {row.live && <span>本次估值</span>}
                {jump && mode && !row.live && (
                  <button
                    type="button"
                    onClick={() => jump({ mode, at: row.at })}
                    aria-label={'回放' + stamp(row.at)}
                  >
                    回放
                    <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
              <Thumbnail
                list={i ? b : a}
                other={i ? a : b}
                label={localDay(row.at) + (mode ? modes[mode] : '账面成本') + '城市'}
              />
              <div className="year-total">
                <strong>{dollars(row.total)}</strong>
                <span>{row.summary.holdings.length} 项持仓</span>
              </div>
            </>
          ) : (
            <span className="year-gap">没有更早的同源估值</span>
          )}
        </div>
      ))}
    </div>
  )
}

function Review({ p, current, mode, timeline, jump, building, direct }: Props) {
  const section = useRef<HTMLElement>(null)
  const [source, setSource] = useState(mode)
  const [moments, showMoments] = useState(!!timeline)
  const [poster, showPoster] = useState(false)
  const [selection, setSelection] = useState<{ start: number; end: number } | undefined>(() => {
    if (!direct) return
    const n = p.snapshots?.filter((s) => s.mode === mode).length ?? 0
    if (n >= 2) return { start: n - 2, end: n - 1 }
  })
  const [now] = useState(() => new Date().toISOString())
  const points = useMemo(() => records(p, source, current), [p, source, current])
  const saved = points.length - (points.at(-1)?.live ? 1 : 0)
  const history = useMemo(() => buildHistory(p, quotes), [p])
  const events = useMemo(
    () => milestones(p, source, points, history.steps),
    [p, source, points, history],
  )
  const old = useMemo(() => bookYear(p, history, now), [p, history, now])
  const years = useMemo(
    () => Array.from(new Set(points.map((x) => Number(localDay(x.at).slice(0, 4))))).reverse(),
    [points],
  )
  const span = useMemo(() => selection ?? annualSpan(points, years[0]), [selection, points, years])
  const report = useMemo(
    () => span && annualReport(p, source, points, span.start, span.end),
    [p, source, points, span],
  )
  const previous = span ? yearAgo(points, span.end) : -1
  const other = source === 'market' ? 'demo' : 'market'
  const more = current?.mode === other || p.snapshots?.some((s) => s.mode === other)
  useLayoutEffect(() => {
    section.current?.closest('dialog')?.scrollTo(0, 0)
    if (direct && !poster && !moments)
      section.current?.querySelector('.snap-card')?.scrollIntoView({ block: 'nearest' })
  }, [poster, moments, direct])

  if (poster && report) return <Poster view={report} back={() => showPoster(false)} />

  return (
    <section className="year-review" data-testid="year-review" ref={section}>
      <div className="year-tools">
        <div role="group" aria-label="报告视角">
          <button aria-pressed={!moments} onClick={() => showMoments(false)}>
            年度对照
          </button>
          <button aria-pressed={moments} onClick={() => showMoments(true)}>
            里程碑
          </button>
        </div>
        {more ? (
          <select
            aria-label="年度报告来源"
            value={source}
            onChange={(e) => {
              setSelection(undefined)
              setSource(e.target.value as Source)
            }}
          >
            <option value="demo">模拟估值</option>
            <option value="market">行情估值</option>
          </select>
        ) : (
          <span className="year-source">{modes[source]}</span>
        )}
      </div>
      {moments ? (
        <>
          <h3>城市记忆</h3>
          <p>根据建造流水和已保存的{modes[source]}快照整理。点击一条记录，可以回到当时的城市。</p>
          <div className="year-events">
            {events.map((item) => (
              <button key={item.label} onClick={() => jump(item.target)}>
                {item.target.mode === 'book' ? <HistoryIcon size={17} /> : <Camera size={17} />}
                <b>{item.label}</b>
                <small>{item.detail}</small>
                <time>{localDay(item.at)}</time>
                <ArrowUpRight size={15} />
              </button>
            ))}
            {!events.length && <p>还没有里程碑，请在有持仓时保存估值快照。</p>}
          </div>
          <h3>一年前与今天 · 账面成本</h3>
          {old ? (
            <>
              <Pair p={p} first={old[0]} last={old[1]} />
              <p>
                按两日已登记的流水、当前地块与门槛重建，含现金。没有加入历史股价波动。按市值比较请到「年度对照」选择两次估值。
              </p>
            </>
          ) : (
            <p>一年前没有流水，无法还原当时的持仓。</p>
          )}
        </>
      ) : span && report ? (
        <>
          <div className="year-heading">
            <div>
              <strong>{p.name}</strong>
              <small>{report.founded ? '首笔流水 · ' + report.founded : '暂无建城记录'}</small>
            </div>
            <select
              aria-label="报告年份"
              value={report.year}
              onChange={(e) => setSelection(annualSpan(points, Number(e.target.value)))}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y} 年
                </option>
              ))}
            </select>
          </div>
          <div className="year-range">
            {(['start', 'end'] as const).map((key, i) => (
              <label key={key}>
                {i ? '终点' : '起点'}
                <select
                  aria-label={i ? '对照终点' : '对照起点'}
                  value={span[key]}
                  onChange={(e) => {
                    const index = Number(e.target.value)
                    setSelection(
                      i
                        ? { start: Math.min(index, span.start), end: index }
                        : { start: index, end: span.end },
                    )
                  }}
                >
                  {points.map((s, n) => (
                    <option key={s.at} disabled={!i && n > span.end} value={n}>
                      {stamp(s.at)}
                      {s.live ? ' · 本次' : ''}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              type="button"
              disabled={previous < 0}
              title={previous < 0 ? '一年前没有同源估值快照' : '选中终点一年前当日或此前最近的快照'}
              onClick={() => setSelection({ start: previous, end: span.end })}
            >
              一年前
            </button>
            <button
              type="button"
              title="恢复终点年份的默认对照范围"
              onClick={() => setSelection(annualSpan(points, report.year))}
            >
              重置年度
            </button>
          </div>
          <Pair p={p} first={report.first} last={report.last} jump={jump} mode={source} />
          <SnapshotAttribution
            key={source}
            p={p}
            first={report.first}
            last={report.last}
            jump={jump}
            building={building}
            direct={direct}
            latest={
              saved < 2 ? undefined : () => setSelection({ start: saved - 2, end: saved - 1 })
            }
          />
          <div className="year-facts">
            <div>
              <span>{report.whole ? '年度' : '区间'}收益率</span>
              <b data-testid="year-return">
                {report.returnPct === undefined ? '暂不可算' : percentage(report.returnPct)}
              </b>
            </div>
            <div>
              <span>最高建筑</span>
              <b>{ranking(report.highest, true)}</b>
            </div>
            <div>
              <span>成长最快</span>
              <b>{report.first ? ranking(report.fastest, true) : '等待对照'}</b>
            </div>
            <div>
              <span>最大行业或类别</span>
              <b>
                {report.district
                  ? report.district.names.join('、') + ' · ' + report.district.pct.toFixed(2) + '%'
                  : '资料不足'}
              </b>
            </div>
          </div>
          {report.reason && (
            <p className="year-caution">
              {report.reason}。
              {report.returnPct === undefined ? '仅展示已有估值。' : '收益只代表上方时段。'}
            </p>
          )}
          <div className="year-actions">
            <details>
              <summary>这些数据如何计算</summary>
              <p>
                总资产按美元计，包含现金。楼高按各自时点的设置还原。最高楼、行业或类别占比按终点非现金持仓市值统计。成长比较两端都有的持仓，按终点同一套门槛计算楼高增加量，包含增减持。
              </p>
              <p>
                同源估值覆盖上年末或本年首日至本年末时，才列年度收益率。其他情况只算所选区间，不年化。入金、出金、持仓调整或补录使两端不可比。本次估值只在打开报告时读取，不会另存快照。
              </p>
            </details>
            <button
              type="button"
              className="primary"
              data-testid="year-preview"
              onClick={() => showPoster(true)}
            >
              <ShieldCheck size={17} />
              制作隐私海报
            </button>
          </div>
        </>
      ) : (
        <>
          <h3>还没有可用的{modes[source]}</h3>
          <p>
            请回到城市，确认价格和汇率齐全后点「保存快照」。也可以在里程碑里查看按成本重建的城市。
          </p>
        </>
      )}
    </section>
  )
}

function Poster({ view, back }: { view: Annual; back: () => void }) {
  const [privacy, setPrivacy] = useState(privatePoster)
  const [error, fail] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const data = useMemo(() => posterData(view, privacy), [view, privacy])
  useLayoutEffect(() => {
    // Keep repeated privacy previews and the PNG on the same raster path.
    // Chromium can otherwise migrate an accelerated canvas after readback.
    const c = canvas.current?.getContext('2d', { willReadFrequently: true })
    if (!c) {
      fail('浏览器暂时无法生成海报。')
      return
    }
    paintYear(c, data)
  }, [data])
  useLayoutEffect(() => {
    canvas.current?.closest('dialog')?.scrollTo(0, 0)
  }, [])
  function save() {
    canvas.current?.toBlob((blob) => {
      if (!blob) {
        fail('无法生成图片，请检查浏览器下载权限。')
        return
      }
      if (phoneBuild) return onDeviceSave(blob, 'png')
      const href = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.download = 'MarketVerse-' + view.year + '.png'
      a.href = href
      a.click()
      setTimeout(() => URL.revokeObjectURL(href), 2000)
    }, 'image/png')
  }
  return (
    <section className="year-review year-print" data-testid="year-print">
      <canvas
        ref={canvas}
        role="img"
        aria-label={[
          data.year + ' 年',
          data.city,
          data.source,
          '持有 ' + data.end.count + ' 项',
          '最高建筑 ' + data.highest,
          '成长最快 ' + data.fastest,
          '最大街区 ' + data.district,
          data.resultLabel + ' ' + data.result,
          data.end.total,
        ]
          .filter(Boolean)
          .join('，')}
      />
      <div>
        <button className="year-back" onClick={back}>
          ← 返回年度对照
        </button>
        <h3>选择海报显示内容</h3>
        <p>下载与预览一致。默认使用匿名编号和示意楼高，仍会显示持仓项数与日期。</p>
        {(
          [
            ['city', '城市名称与首笔流水日期'],
            ['names', '资产与行业名称'],
            ['money', '总资产金额'],
            ['weights', '行业占比与相对楼高'],
            ['returns', '收益率'],
          ] as [keyof Privacy, string][]
        ).map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={privacy[key]}
              onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
        <button
          type="button"
          className="primary"
          data-testid="year-download"
          onClick={save}
          disabled={!!error}
        >
          <Download size={17} />
          下载 PNG 海报
        </button>
        {error ? <p role="alert">{error}</p> : <p>仅在本机生成，不会上传到展馆。</p>}
      </div>
    </section>
  )
}
