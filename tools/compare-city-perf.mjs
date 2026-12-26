import { readFileSync } from 'node:fs'
import process from 'node:process'
import console from 'node:console'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

function decimal(n) {
  if (!Number.isFinite(n) || n <= 0) throw Error('时间值必须为正')
  const [digits, exp = '0'] = String(n).split('e')
  const [a, b = ''] = digits.split('.')
  return [BigInt(a + b), Number(exp) - b.length]
}
export function withinBudget(before, after) {
  const [x, i] = decimal(before)
  const [y, j] = decimal(after)
  const scale = Math.min(i, j)
  return y * 10n * 10n ** BigInt(j - scale) <= x * 11n * 10n ** BigInt(i - scale)
}
function group(rows) {
  if (!Array.isArray(rows) || !rows.length) throw Error('缺失样本')
  const groups = new Map()
  for (const r of rows) {
    const {
      count,
      renderer,
      focus,
      round,
      camera,
      origin,
      device,
      adapter,
      driver,
      browser,
      quality,
      trajectory,
      buffers,
      viewport,
    } = r
    const key = [count, renderer, focus ? '聚焦' : '普通'].join('/')
    const gl = renderer === 'webgl'
    if (
      ![48, 500].includes(count) ||
      typeof focus !== 'boolean' ||
      (!gl && renderer !== 'cpu') ||
      ![1, 2, 3].includes(round) ||
      !Number.isInteger(r.frames) ||
      r.frames < 20 ||
      !Number.isFinite(r.elapsedMs) ||
      r.elapsedMs < 30000 ||
      !(r.p95Ms > 0) ||
      !Number.isFinite(r.p95Ms) ||
      !Number.isInteger(viewport?.width) ||
      !Number.isInteger(viewport.height) ||
      viewport.width <= 0 ||
      viewport.height <= 0 ||
      !Array.isArray(buffers) ||
      !buffers.length ||
      !buffers.every((b) => /^[1-9]\d*x[1-9]\d*$/.test(b)) ||
      ![device, adapter, driver, browser, quality, trajectory, camera, origin].every(
        (s) => typeof s === 'string' && s.trim() && s !== 'unknown',
      ) ||
      (gl &&
        (!(r.draws > 0) ||
          !(r.triangles > 0) ||
          /swiftshader|llvmpipe|softpipe|software|basic render driver/i.test(adapter)))
    )
      throw Error(key + ' 样本缺失或无法核实硬件')
    const config = {
      camera,
      origin,
      device,
      adapter,
      driver,
      browser,
      quality,
      trajectory,
      buffers,
      viewport,
    }
    const scene = groups.get(key) ?? { count, config, values: new Map() }
    if (!isDeepStrictEqual(scene.config, config) || scene.values.has(round))
      throw Error(key + ' 轮次重复或条件变化')
    scene.values.set(round, r.p95Ms)
    groups.set(key, scene)
  }
  return groups
}
export function compare(before, after) {
  const a = group(before),
    b = group(after)
  if (a.size !== b.size) throw Error('场景不全')
  return [...a].map(([scene, left]) => {
    const right = b.get(scene)
    if (
      !right ||
      left.values.size !== 3 ||
      right.values.size !== 3 ||
      !isDeepStrictEqual(left.config, right.config)
    )
      throw Error(scene + ' 条件不一致或缺轮次')
    const median = (group) => [...group.values.values()].sort((x, y) => x - y)[1]
    const base = median(left),
      current = median(right)
    return {
      scene,
      base,
      current,
      change: current / base - 1,
      pass: left.count === 500 ? withinBudget(base, current) : null,
    }
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const load = (p) => JSON.parse(readFileSync(p, 'utf8'))
    const report = compare(load(process.argv[2]), load(process.argv[3]))
    if (report.length !== 8) throw Error('需要 48 和 500 栋、双后端、普通及聚焦八组')
    console.log(JSON.stringify(report, null, 2))
    if (report.some((row) => row.pass === false)) process.exitCode = 1
  } catch (e) {
    console.error('不可比较，待验。', e.message)
    process.exitCode = 2
  }
}
