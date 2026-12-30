import type { Quote } from '@marketverse/shared'
import { analyse, sampleTime, type ChartSample } from './proChartData'
import { compact, money } from './state'
import { stockDaySource, stockHistoryStatus } from './ChartData'

const movingAverages = [
  ['ma5', '#f5cc83', 'MA5'],
  ['ma20', '#a2c3ff', 'MA20'],
] as const

export function AssetDaily({ q, samples }: { q: Quote; samples: ChartSample[] }) {
  const rows = analyse(samples).slice(-32)
  const end = rows.at(-1)
  if (!end || rows.length < 2)
    return <p className="daily-hint">尚无日线数据。可在专业 K 线中按需查询支持的历史行情。</p>
  const status = stockHistoryStatus(q.market, q, rows)
  const hasBars = rows.every((r) => r.bar)
  const hasVolume = hasBars && rows.some((r) => r.volume !== undefined)
  const prices = rows.flatMap((r) => [
    r.bar?.high ?? r.value,
    r.bar?.low ?? r.value,
    r.ma5 ?? r.value,
    r.ma20 ?? r.value,
  ])
  const bottom = Math.min(...prices),
    top = Math.max(...prices)
  const maxVol = Math.max(1, ...rows.map((r) => r.volume ?? 0))
  const x = (i: number) => ((i + 0.5) * 288) / rows.length
  const y = (v: number) => (top === bottom ? 52 : 8 + (92 * (top - v)) / (top - bottom))
  const w = Math.min(7, 196 / rows.length)
  const title =
    (q.mode === 'demo'
      ? '模拟'
      : q.market === 'CRYPTO'
        ? '已收盘'
        : stockDaySource(q.source)
          ? '复权口径未列 · '
          : '未复权') + (hasVolume ? '日 K 与成交量' : hasBars ? '日 K 线' : '每日收盘价')
  return (
    <section className="daily-summary" aria-label={title}>
      <div className="daily-title">
        <b>{title}</b>
        <time>{sampleTime(end.time)}</time>
      </div>
      {status && <p className="daily-hint">{status.note}</p>}
      <div className="daily-averages">
        {movingAverages.map(([key, color, label]) => (
          <span key={key} style={{ color }}>
            {label} {end[key] === undefined ? '—' : money(end[key])}
          </span>
        ))}
      </div>
      <svg
        role="img"
        aria-label={
          title +
          '，最近 ' +
          rows.length +
          ' 个交易日，末日收盘 ' +
          money(end.value) +
          ' ' +
          q.currency
        }
        viewBox={'0 0 288 ' + (hasVolume ? '142' : '108')}
      >
        {[8, 54, 100].map((v) => (
          <path key={v} d={'M0 ' + v + 'H288'} stroke="var(--line)" strokeDasharray="3 3" />
        ))}
        {hasBars ? (
          rows.map(({ bar: b }, i) => {
            if (!b) return null
            const color =
              b.close === b.open ? 'var(--muted)' : b.close > b.open ? 'var(--green)' : 'var(--red)'
            const h = b.volume === undefined ? undefined : (29 * b.volume) / maxVol
            return (
              <g key={i} fill={color}>
                <title>
                  {sampleTime(b.time)} · 开 {money(b.open)} · 高 {money(b.high)} · 低 {money(b.low)}{' '}
                  · 收 {money(b.close)} ·{' '}
                  {b.volume === undefined ? '成交量未核实' : '量 ' + compact(b.volume)}
                </title>
                <path d={'M' + x(i) + ' ' + y(b.high) + 'V' + y(b.low)} stroke={color} />
                <rect
                  x={x(i) - w / 2}
                  y={y(Math.max(b.open, b.close))}
                  width={w}
                  height={Math.max(1, Math.abs(y(b.close) - y(b.open)))}
                />
                {h !== undefined && (
                  <rect x={x(i) - w / 2} y={140 - h} height={h} width={w} opacity=".58" />
                )}
              </g>
            )
          })
        ) : (
          <polyline
            fill="none"
            stroke="var(--muted)"
            points={rows.map((r, i) => x(i) + ',' + y(r.value)).join(' ')}
          />
        )}
        {movingAverages.map(([key, color]) => (
          <polyline
            key={key}
            fill="none"
            stroke={color}
            strokeWidth="1.2"
            points={rows
              .map((r, i) => (r[key] === undefined ? '' : x(i) + ',' + y(r[key])))
              .join(' ')}
          />
        ))}
      </svg>
      <div className="daily-endpoints">
        <time>{sampleTime(rows[0].time)}</time>
        <span>
          {!hasBars
            ? '仅提供收盘价'
            : end.volume === undefined
              ? '成交量未核实'
              : '最近一日成交量 ' + compact(end.volume)}
        </span>
      </div>
    </section>
  )
}
