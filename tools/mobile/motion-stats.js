// Motion frame accounting. Do not count idle animation callbacks, CSS
// overlays, or a simulated price change without a new camera transform.
export const markets = ['US', 'HK', 'CN', 'CRYPTO']
export const names = { US: '美股', HK: '港股', CN: 'A 股', CRYPTO: '加密' }
export const ceiling = 33.3

export function sequence(full) {
  const steps = []
  const rounds = full ? 8 : 1
  const duration = full ? 10000 : 1450
  for (let i = 0; i < rounds; i++) {
    // Alternate which state comes first for each exchange across rounds.
    for (let j = 0; j < markets.length; j++) {
      const market = markets[(j + i) % markets.length]
      for (let n = 0; n < 2; n++)
        steps.push({ round: i + 1, market, focus: !!((j + n) % 2), duration })
    }
  }
  return steps
}
export function measure(start) {
  let { stamp, camera, serial } = start
  let latest = stamp
  const gaps = []
  const validate = ({ stamp, camera, serial }) => {
    if (
      !Number.isFinite(stamp) ||
      stamp < 0 ||
      !camera ||
      !Number.isSafeInteger(serial) ||
      serial < 1
    )
      throw Error('帧时间或画布计数无效')
  }
  validate(start)
  return {
    read(next) {
      validate(next)
      if (next.stamp <= latest || next.serial < serial) throw Error('帧计数或时间回退')
      latest = next.stamp
      if (latest - stamp > 3000) throw Error('运动画面停滞超过 3 秒')
      const painted = next.serial > serial && next.camera !== camera
      if (painted) {
        gaps.push(latest - stamp)
        stamp = latest
      }
      serial = next.serial
      camera = next.camera
      return painted
    },
    finish() {
      if (gaps.length < 8 || latest - stamp > 200) throw Error('有效运动帧不足或尾帧停滞')
      // A short trailing interval is never counted as a completed frame.
      return { gaps, elapsed: latest - start.stamp, tail: latest - stamp }
    },
  }
}
export const ms = (x) => Math.round(x * 1000) / 1000
export function stats(rows) {
  const values = rows.flatMap((x) => x.gaps).sort((a, b) => a - b)
  if (!values.length || values.some((v) => !Number.isFinite(v) || v <= 0))
    throw Error('缺少有效的运动数据')
  const pct = (p) => ms(values[Math.ceil(values.length * p) - 1])
  return {
    segments: rows.length,
    frames: values.length,
    elapsedMs: ms(rows.reduce((sum, v) => sum + v.elapsed, 0)),
    p50Ms: pct(0.5),
    p95Ms: pct(0.95),
    p99Ms: pct(0.99),
    worstMs: pct(1),
    over100: values.filter((x) => x > 100).length,
    slowestTailMs: ms(Math.max(...rows.map((r) => r.tail))),
  }
}
export function conclude(segments, full) {
  const expected = sequence(full)
  if (segments.length !== expected.length) throw Error('轮次未完成')
  for (const [i, s] of segments.entries()) {
    const e = expected[i]
    // JSON reports round gaps to microseconds. Check their sum against the
    // clock and require each measured frame to belong to exactly one gesture.
    if (
      s.market !== e.market ||
      s.duration !== e.duration ||
      typeof s.changing !== 'boolean' ||
      (i > 0 && s.changing !== (expected[i - 1].market !== e.market)) ||
      !Number.isFinite(s.switched) ||
      s.switched < 0 ||
      !Array.isArray(s.buffers) ||
      !s.buffers.length ||
      s.buffers.some((v) => typeof v !== 'string' || !/^[1-9]\d{1,4}x[1-9]\d{1,4}$/.test(v)) ||
      !Array.isArray(s.gaps) ||
      !Number.isFinite(s.elapsed) ||
      !Number.isFinite(s.tail) ||
      s.tail < 0 ||
      s.tail > 200 ||
      !Number.isSafeInteger(s.shades) ||
      !Number.isSafeInteger(s.rotate) ||
      !Number.isSafeInteger(s.pinch) ||
      s.rotate + s.pinch !== s.gaps.length ||
      s.gaps.some((t) => !Number.isFinite(t) || t <= 0 || t > 3000) ||
      Math.abs(s.gaps.reduce((a, b) => a + b, 0) + s.tail - s.elapsed) >
        (s.gaps.length + 1) * 0.00051 ||
      s.round !== e.round ||
      s.focus !== e.focus ||
      s.elapsed < e.duration ||
      s.gaps.length < 8 ||
      s.shades < 20 ||
      s.rotate < 3 ||
      s.pinch < 3
    )
      throw Error('场景或运动记录不完整')
  }
  const modes = [false, true].map((focus) => ({
    focus,
    ...stats(segments.filter((v) => v.focus === focus)),
  }))
  const venues = markets.flatMap((market) =>
    [false, true].map((focus) => ({
      market,
      focus,
      ...stats(segments.filter((v) => v.market === market && v.focus === focus)),
    })),
  )
  const times = segments
    .filter((x) => x.changing)
    .map((x) => x.switched)
    .sort((a, b) => a - b)
  const switches = {
    count: times.length,
    p50Ms: ms(times[Math.ceil(times.length * 0.5) - 1]),
    p95Ms: ms(times[Math.ceil(times.length * 0.95) - 1]),
    worstMs: ms(times[times.length - 1]),
  }
  return {
    switches,
    modes,
    venues,
    complete: full === true,
    withinBudget: full === true && [...modes, ...venues].every((row) => row.p95Ms <= ceiling),
  }
}
