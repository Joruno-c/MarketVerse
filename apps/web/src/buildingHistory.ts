import { gradeFor, target, type Tower } from '@marketverse/city-engine'
import type { RealPoint } from '@marketverse/shared'

export function parseCloses(csv: string): RealPoint[] {
  const lines = csv.trim().split(/\r?\n/)
  if (
    lines.length < 3 ||
    lines.length > 5001 ||
    !/^(?:date,close|日期,收盘价)$/i.test(lines[0].trim())
  )
    throw Error('请提供含 date,close 表头和 2 至 5000 条日线的 CSV。')
  let prev = -Infinity
  return lines.slice(1).map((line, i) => {
    const match = /^(\d{4}-\d\d-\d\d),([0-9]+(?:\.[0-9]+)?)$/.exec(line.trim())
    if (match) {
      const ms = Date.parse(match[1] + 'T00:00:00Z')
      const value = Number(match[2])
      if (
        ms > prev &&
        ms <= Date.now() &&
        new Date(ms).toISOString().slice(0, 10) === match[1] &&
        value >= 1e-12 &&
        value <= Number.MAX_SAFE_INTEGER
      ) {
        prev = ms
        return { time: ms / 1000, value }
      }
    }
    throw Error('第 ' + (i + 2) + ' 行有误，请按日期升序提供不重复的交易日期和正数收盘价。')
  })
}

// History is read-only. Never project a current cap, trading volume, valuation
// or a current corporate-action factor backwards onto an earlier trading day.
export function buildingFrames(points: RealPoint[], source: Tower) {
  const frames: {
    tower: Tower
    time: number
    value: number
    growth: number
    peak: number
    pullback: number
  }[] = []
  let peak = 0,
    rolling = 0
  for (const [i, point] of points.entries()) {
    const height = target(point.value, points[0].value, 6.5, 1)
    if (!height || !Number.isFinite(point.time) || point.time <= (points[i - 1]?.time ?? -Infinity))
      return []
    peak = Math.max(peak, point.value)
    // A trailing month of observations sets the finish. A single tick never
    // advances a whole campus. Starting a replay at any index is deterministic.
    rolling += height.luxury
    if (i >= 20) rolling -= target(points[i - 20].value, points[0].value, 6.5, 1)!.luxury
    const luxury = i < 19 ? 0.5 : Math.min(1, Math.max(0, rolling / 20))
    const previous = points[i - 1]?.value
    frames.push({
      time: point.time,
      value: point.value,
      peak,
      growth: height.growthReturn,
      pullback: point.value / peak - 1,
      tower: {
        ...source,
        x: 0,
        z: 0,
        height: height.height,
        grade: gradeFor(luxury),
        luxury,
        peak: undefined,
        busy: undefined,
        level: undefined,
        activity: 0,
        changeMissing: !previous,
        change: previous ? (point.value / previous - 1) * 100 : 0,
      },
    })
  }
  return frames
}
