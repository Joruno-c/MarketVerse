import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Quote } from '@marketverse/shared'
import { BrandMark } from './Controls'
import { compact, money, pct, sign, unit } from './state'
import { heatGroups, knownCap, studyQuotes, tiles, type StudyProps } from './stockStudies'
import { useStudySize } from './StudySize'
import './stockStudies.css'

function heatColor(change: number) {
  if (!Number.isFinite(change))
    return 'repeating-linear-gradient(135deg,#2e3d53 0 3px,#203047 3px 7px)'
  if (!change) return '#34455c'
  const color = change > 0 ? 'var(--green)' : 'var(--red)'
  const intensity = 16 + Math.min(Math.abs(change), 3) * 12
  return 'color-mix(in srgb, ' + color + ' ' + intensity + '%, #0b1524)'
}

function MapBoard({
  rows,
  cap,
  active,
  select,
  preview,
  focusSector,
}: {
  rows: Quote[]
  cap: boolean
  active: string
  select: (id: string) => void
  preview: (id: string) => void
  focusSector: (sector: string) => void
}) {
  const { ref, width, height } = useStudySize()
  const groups = tiles(heatGroups(rows, cap), { x: 0, y: 0, width, height })
  return (
    <div ref={ref} className="sht-board" onPointerLeave={() => preview('')}>
      {groups.map(({ item, x, y, width, height }) => {
        const header = width >= 56 && height >= 58 ? 22 : 0
        const cells = tiles(item.assets, { x: 0, y: header, width, height: height - header })
        return (
          <div className="sht-group" key={item.id} style={{ left: x, top: y, width, height }}>
            {!!header && (
              <button
                className="sht-group-name"
                aria-label={groups.length > 1 ? '只看' + item.id : '查看全部行业'}
                title={item.id}
                onPointerEnter={() => preview('')}
                onClick={() => focusSector(groups.length > 1 ? item.id : '')}
              >
                <span>{item.id}</span>
                {width >= 100 && (
                  <small>{groups.length > 1 ? item.assets.length : '全部行业'}</small>
                )}
              </button>
            )}
            {cells.map(({ item: { q }, x, y, width, height }) => {
              const side = Math.min(width, height)
              const symbol = width >= Math.max(31, q.symbol.length * 7 + 5) && height >= 20
              const large = width >= 104 && height >= 80
              return (
                <button
                  key={q.id}
                  className="sht-asset"
                  style={{ left: x, top: y, width, height, background: heatColor(q.change) }}
                  data-heat-id={q.id}
                  aria-pressed={active === q.id}
                  aria-label={[q.symbol, q.name, q.sector, pct(q.change)].join(' ')}
                  title={q.name + ' · ' + q.symbol + ' · ' + pct(q.change)}
                  tabIndex={side >= 26 ? 0 : -1}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') preview(q.id)
                  }}
                  onFocus={() => preview(q.id)}
                  onBlur={() => preview('')}
                  onClick={() => select(q.id)}
                >
                  {large && <small>{q.name}</small>}
                  {symbol && (
                    <strong
                      style={{
                        fontSize: Math.max(
                          10,
                          Math.min(22, side / 5 + 5, (width - 6) / (q.symbol.length * 0.8)),
                        ),
                      }}
                    >
                      {q.symbol}
                    </strong>
                  )}
                  {width >= 57 && height >= 41 && (
                    <span style={{ fontSize: large ? 14 : 11 }}>{pct(q.change)}</span>
                  )}
                </button>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

function Heatmap({ rows, choose, selected }: Pick<StudyProps, 'rows' | 'choose' | 'selected'>) {
  const [sector, setSector] = useState('')
  const [weighted, setWeighted] = useState(true)
  const [picked, setPicked] = useState(selected)
  const [hovered, preview] = useState('')
  const sectors = [...new Set(rows.map((q) => q.sector))]
  const filter = sectors.includes(sector) ? sector : ''
  const scope = filter ? rows.filter((q) => q.sector === filter) : rows
  const caps = scope.filter(knownCap)
  const cap = weighted && caps.length > 0
  const shown = cap ? caps : scope
  const active =
    shown.find((q) => q.id === hovered) ?? shown.find((q) => q.id === picked) ?? shown[0]
  const missing = shown.filter((q) => !Number.isFinite(q.change)).length
  const select = (id: string) => {
    setPicked(id)
    preview('')
  }
  const focusSector = (id: string) => {
    setSector(id)
    preview('')
  }
  if (!active)
    return (
      <div className="study-empty" role="status">
        当前市场还没有可用报价。
      </div>
    )
  return (
    <>
      <div className="study-controls">
        <div className="study-switch" role="group" aria-label="热力图面积">
          <button aria-pressed={cap} disabled={!caps.length} onClick={() => setWeighted(true)}>
            市值
          </button>
          <button aria-pressed={!cap} onClick={() => setWeighted(false)}>
            等权
          </button>
        </div>
        <select
          aria-label="热力图行业"
          value={filter}
          onChange={(e) => focusSector(e.target.value)}
        >
          <option value="">全部行业</option>
          {sectors.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
        <span>
          显示 {shown.length} / {scope.length} 只
        </span>
        <div className="sht-legend" aria-label="涨跌幅色阶">
          {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
            <span key={n} style={{ background: heatColor(n) }}>
              {n > 0 ? '+' : ''}
              {n}%
            </span>
          ))}
          {missing > 0 && <span style={{ background: heatColor(NaN) }}>未知</span>}
        </div>
      </div>
      <MapBoard
        rows={shown}
        cap={cap}
        active={active.id}
        select={select}
        preview={preview}
        focusSector={focusSector}
      />
      <div className="sht-details" data-testid="heat-detail">
        <BrandMark q={active} />
        <select aria-label="热力图证券" value={active.id} onChange={(e) => select(e.target.value)}>
          {shown.map((q) => (
            <option key={q.id} value={q.id}>
              {q.symbol} · {q.name}
            </option>
          ))}
        </select>
        <b>
          {unit(active)}
          {money(active.price)}
        </b>
        <strong className={sign(active.change)}>{pct(active.change)}</strong>
        <span>
          {active.sector} · 市值 {knownCap(active) ? unit(active) + compact(active.marketCap) : '—'}
        </span>
        <button onClick={() => choose(active)}>
          查看行情 <ChevronRight size={15} />
        </button>
      </div>
      <div className="study-note">
        {!caps.length
          ? '暂无市值，已按等权展示。'
          : cap && shown.length !== scope.length
            ? '缺市值的 ' + (scope.length - shown.length) + ' 只已隐藏，切到等权可查看。'
            : ''}
        {!!missing && '斜纹代表涨跌幅未知。'}涨跌幅达到 ±3%
        后颜色饱和。点击行业名放大，点击色块锁定明细。
      </div>
    </>
  )
}

export default function StockHeatmap(props: StudyProps) {
  const rows = studyQuotes(props)
  return (
    <section className="stock-study" data-testid="stock-heatmap" aria-label="市场热力图">
      <Heatmap
        key={props.market + rows[0]?.source}
        rows={rows}
        choose={props.choose}
        selected={props.selected}
      />
    </section>
  )
}
