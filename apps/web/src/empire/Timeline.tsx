import { useMemo } from 'react'
import { ChevronFirst, ChevronLast, Pause, Play, StepBack, StepForward } from 'lucide-react'
import { dollars } from './model'

export type Frame = { at: string; total: number }
export function localDay(at: string) {
  if (!at) return ''
  const d = new Date(at)
  return [
    String(d.getFullYear()).padStart(4, '0'),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function stamp(at: string) {
  return at ? localDay(at) + ' · ' + new Date(at).toTimeString().slice(0, 8) : '城市起点'
}
export function dayIndex(frames: Frame[], date: string) {
  for (let i = frames.length - 1; i > 0; i--) if (localDay(frames[i].at) <= date) return i
  return 0
}

// Preserve local minima and maxima for long ledgers. Seeking always uses the full index.
function pathFor(frames: Frame[], book: boolean) {
  const max = Math.max(1, ...frames.map((f) => f.total))
  const min = book ? 0 : Math.min(...frames.map((f) => f.total)) * 0.95
  const x = (i: number) => (i * 1000) / Math.max(1, frames.length - 1)
  const y = (i: number) => 55 - (50 * (frames[i].total - min)) / (max - min)
  const stride = Math.ceil(frames.length / 540)
  const indices = new Set([0])
  for (let i = 0; i < frames.length; i += stride) {
    let low = i,
      high = i
    for (let j = i + 1; j < Math.min(frames.length, i + stride); j++) {
      if (frames[j].total < frames[low].total) low = j
      if (frames[j].total > frames[high].total) high = j
    }
    indices.add(Math.min(low, high)).add(Math.max(low, high))
  }
  indices.add(frames.length - 1)
  let line = 'M0 ' + y(0)
  for (const i of indices) line += book ? 'H' + x(i) + 'V' + y(i) : 'L' + x(i) + ' ' + y(i)
  return { line, x, y }
}

type Props = {
  frames: Frame[]
  index: number
  seek: (value: number) => void
  book: boolean
  toggle: () => void
  playing: boolean
  speed: number
  rate: (s: number) => void
  caption: string
}
export function Timeline({
  frames,
  index,
  seek,
  book,
  toggle,
  playing,
  speed,
  rate,
  caption,
}: Props) {
  const { line, x, y } = useMemo(() => pathFor(frames, book), [frames, book])
  const last = frames.length - 1,
    frame = frames[index]
  const firstDate = localDay(frames[book && last ? 1 : 0].at)
  const lastDate = localDay(frames[last].at)
  const progress = x(index) / 10 + '%'
  const at = localDay(frame.at)
  return (
    <section className="glass time-dock" aria-label="回放控制">
      <div className="time-status">
        <b data-testid="frame-title">{caption}</b>
        <span>
          {book ? '账面资产' : '快照市值'}{' '}
          <strong data-testid="replay-total">{dollars(frame.total)}</strong>
        </span>
        <output data-testid="counter">
          {index + (book ? 0 : 1)} / {last + (book ? 0 : 1)} {book ? '笔' : '张'}
        </output>
      </div>
      <div className="time-graph">
        <svg preserveAspectRatio="none" viewBox="0 0 1000 60" aria-hidden>
          <defs>
            <linearGradient id="timeline-wash" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#51cfff" stopOpacity=".46" />
              <stop offset="1" stopColor="#4086ff" stopOpacity=".04" />
            </linearGradient>
            <linearGradient id="timeline-ink">
              <stop stopColor="#4c8dff" />
              <stop offset="1" stopColor="#56edd4" />
            </linearGradient>
            <clipPath id="elapsed">
              <rect width={x(index)} height="60" />
            </clipPath>
          </defs>
          <path d={line + 'V60H0Z'} fill="#98bbf5" opacity=".08" />
          <path
            d={line}
            fill="none"
            stroke="#6383aa"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
          <g clipPath="url(#elapsed)">
            <path d={line + 'V60H0Z'} fill="url(#timeline-wash)" />
            <path
              d={line}
              fill="none"
              stroke="url(#timeline-ink)"
              strokeWidth="2.3"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>
        {frames.length <= 42 &&
          frames.map((_, n) => (
            <i
              key={n}
              style={{
                left: x(n) / 10 + '%',
                top: y(n) / 0.6 + '%',
                background: n <= index ? '#83f5e4' : '#849ec0',
              }}
            />
          ))}
        <div className="sweep" style={{ left: progress }}>
          <i style={{ top: y(index) / 0.6 + '%' }} />
        </div>
        <input
          aria-label="建造时间轴"
          aria-valuetext={stamp(frame.at) + ' ' + caption + ' ' + dollars(frame.total)}
          data-testid="timeline"
          type="range"
          min={0}
          max={last}
          value={index}
          step={1}
          disabled={!last}
          onChange={(e) => seek(Number(e.target.value))}
        />
      </div>
      <div className="time-ends">
        <span>{book ? '起点' : firstDate}</span>
        <span>{lastDate}</span>
      </div>
      <div className="transport">
        <input
          type="date"
          title="跳转至所选日期的最后一条记录"
          aria-label="跳转至日期"
          min={firstDate}
          max={lastDate}
          value={at}
          disabled={!last}
          onChange={(e) => {
            const v = e.target.value
            if (v && v >= firstDate && v <= lastDate) seek(dayIndex(frames, v))
          }}
        />
        <div>
          <button title="回到起点" disabled={!index} onClick={() => seek(0)}>
            <ChevronFirst size={18} />
          </button>
          <button title="上一步" disabled={!index} onClick={() => seek(index - 1)}>
            <StepBack size={17} />
          </button>
          <button
            className="time-play"
            title={playing ? '暂停回放' : last === index ? '从头播放' : '播放回放'}
            data-testid="play-replay"
            onClick={toggle}
            disabled={!last}
          >
            {playing ? (
              <Pause size={17} fill="currentColor" />
            ) : (
              <Play size={17} fill="currentColor" />
            )}
          </button>
          <button title="下一步" disabled={index === last} onClick={() => seek(index + 1)}>
            <StepForward size={17} />
          </button>
          <button title="跳至最后" disabled={index === last} onClick={() => seek(last)}>
            <ChevronLast size={18} />
          </button>
        </div>
        <select aria-label="回放速度" value={speed} onChange={(e) => rate(Number(e.target.value))}>
          {[0.5, 1, 2, 4].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
      </div>
    </section>
  )
}
