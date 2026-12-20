/* global window */
import process from 'node:process'
import console from 'node:console'
import { createRequire } from 'node:module'
// Run from the workspace root. Pass a clean comparison checkout with installed
// dependencies for matched before/after images. Everything stays on this machine.
import { build } from 'vite'
import { chromium } from '@playwright/test'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { strict as assert } from 'node:assert'
const out = resolve('artifacts/city-review')
await mkdir(out, { recursive: true })
const scene = `
import * as T from 'three'
import { createTowers } from './buildings'
import { marketLayout } from './layout'
import { quotes } from '../../market-engine/src/demo'
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
document.body.appendChild(renderer.domElement)
const context = renderer.getContext()
const ext = context.getExtension('WEBGL_debug_renderer_info')
window.gpu = ext ? context.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL 2'
const featured = marketLayout(
  ['AAPL', 'NVDA', '0700.HK', '600519.SH'].map((symbol) => quotes.find((q) => q.symbol === symbol)),
).map((t, i) => ({
  ...t,
  x: i - 1.5,
  z: 0,
  width: 2.92,
  height: 6.1,
  grade: 3,
  luxury: 0.74,
  busy: 0.48,
}))
const us = quotes.filter((q) => q.market === 'US')
const rows = marketLayout(
  Array.from({ length: 500 }, (_, i) => ({ ...us[i % us.length], id: 'lot-' + i })),
  'cap',
)
let previous
function view(day, far, focus, mode) {
  const many = mode === 'load'
  const w = 1280,
    h = many ? 720 : 564
  renderer.setSize(w, h)
  const span = many ? 260 : mode === 'overlap' || mode === 'alone' ? 30 : far ? 36 : 19.5
  const camera = new T.OrthographicCamera(
    -span / 2,
    span / 2,
    (span * h) / w / 2,
    (-span * h) / w / 2,
    0.1,
    800,
  )
  const scene = new T.Scene()
  scene.background = new T.Color(day ? 0xd9e2e5 : 0x0b1524)
  scene.fog = new T.Fog(scene.background, 400, 700)
  const overlap = mode === 'overlap' || mode === 'alone'
  const lots = many
    ? rows
    : overlap
      ? featured.map((t, i) => ({ ...t, x: (i - 1.5) * 0.38, z: i - 1.5 }))
      : featured
  const selected = focus || overlap ? lots[many ? 245 : 0].id : ''
  const group = createTowers(
    mode === 'alone' ? [lots[0]] : lots,
    selected,
    day,
    false,
    true,
    { x: 0, z: 0 },
    far,
    focus,
  )
  scene.add(group)
  const grid = new T.GridHelper(240, 240, day ? 0xbccad0 : 0x172637, day ? 0xcedadc : 0x111f31)
  if (!many) scene.add(grid)
  if (previous) previous()
  previous = () =>
    scene.traverse((obj) => {
      obj.geometry?.dispose()
      if (obj.isInstancedMesh) obj.dispose()
      for (const m of [obj.material].flat()) m?.dispose()
    })
  const clip = new T.Matrix4(),
    box = new T.Box3()
  const screen = new T.Box3(new T.Vector3(-1, -1, -1), new T.Vector3(1, 1, 1))
  function render(a) {
    if (many) camera.position.set(120 * Math.sin(a), 238, 120 * Math.cos(a))
    else camera.position.set(5, 18, 30)
    camera.lookAt(0, many ? 5 : 3, 0)
    camera.updateMatrixWorld()
    group.userData.load(camera)
    if (many) {
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      for (const batch of group.children) {
        if (!batch.visible || !screen.containsBox(box.copy(batch.boundingBox).applyMatrix4(clip)))
          throw Error('同屏测试出现屏幕外楼体')
      }
    }
    renderer.render(scene, camera)
  }
  render(0.3)
  const pixels = () => {
    const data = new Uint8Array(4 * w * h)
    context.readPixels(0, 0, w, h, context.RGBA, context.UNSIGNED_BYTE, data)
    return data
  }
  return {
    render,
    pixels,
    count: new Set(group.children.filter((m) => m.visible).flatMap((m) => m.parts.map((p) => p.id)))
      .size,
  }
}
window.show = (day, far, focus = false, mode = '') => view(day, far, focus, mode).count
window.check = () => {
  const [base, opaque, fade] = [
    view(true, false, false, 'alone').pixels(),
    view(true, false, false, 'overlap').pixels(),
    view(true, false, true, 'overlap').pixels(),
  ]
  let changed = 0,
    matched = 0
  for (let i = 0; i < base.length; i += 4) {
    if (
      Math.abs(opaque[i] - base[i]) +
        Math.abs(opaque[i + 1] - base[i + 1]) +
        Math.abs(opaque[i + 2] - base[i + 2]) <
      48
    )
      continue
    changed++
    if ([0, 1, 2].every((j) => Math.abs((base[i + j] + opaque[i + j]) / 2 - fade[i + j]) <= 2))
      matched++
  }
  return { changed, matched, fraction: matched / changed }
}
window.measure = async (focus) => {
  const { render, count } = view(true, false, focus, 'load')
  let start, prev
  const intervals = []
  for (let i = -32; i <= 150; i++) {
    const now = await new Promise(requestAnimationFrame)
    if (i === 0) start = now
    if (i > 0) intervals.push(now - prev)
    prev = now
    render(0.2 + i * 0.008)
  }
  const stats = renderer.info.render
  return {
    focus,
    count,
    frames: intervals.length,
    fps: +(150000 / (prev - start)).toFixed(2),
    p95: +intervals.sort((a, b) => a - b)[142].toFixed(2),
    calls: stats.calls,
    triangles: stats.triangles,
  }
}
`
async function compile(root) {
  const file = resolve(root, 'packages/city-engine/src/__review.ts').replaceAll('\\', '/')
  const three = createRequire(resolve('packages/city-engine/package.json'))
    .resolve('three')
    .replaceAll('\\', '/')
    .replace(/three\.cjs$/, 'three.module.js')
  const zod = createRequire(resolve('packages/market-engine/package.json'))
    .resolve('zod')
    .replaceAll('\\', '/')
  const result = await build({
    root,
    resolve: { alias: { three, zod } },
    configFile: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'city-review',
        enforce: 'pre',
        resolveId: (id) =>
          id.endsWith('/__review.ts') || id.endsWith('\\__review.ts') ? file : null,
        load: (id) => (id === file ? scene : null),
      },
    ],
    build: {
      write: false,
      lib: { entry: file, formats: ['iife'], name: 'Review' },
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  })
  return [result].flat()[0].output.find((o) => o.type === 'chunk').code
}
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--enable-gpu',
    '--force_high_performance_gpu',
    ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []),
  ],
})
const stats = {},
  errors = []
const cards = []
try {
  for (const key of process.argv[2] ? ['before', 'after'] : ['after']) {
    const code = await compile(key === 'before' ? resolve(process.argv[2]) : process.cwd())
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setContent('<style>body{margin:0}</style>')
    await page.addScriptTag({ content: code })
    const gpu = await page.evaluate(() => window.gpu)
    assert.ok(gpu, errors.join('\n'))
    const result = (stats[key] = { gpu })
    for (const far of [false, true])
      for (const day of [true, false]) {
        const size = far ? 'far' : 'near',
          light = day ? 'day' : 'night'
        const count = await page.evaluate(([d, f]) => window.show(d, f), [day, far])
        assert.equal(count, 4)
        const name = key + '-' + size + '-' + light + '.png'
        await page.locator('canvas').screenshot({ path: join(out, name) })
        cards.push({ key, name, size, light })
      }
    if (key === 'after') {
      result.alpha = await page.evaluate(() => window.check())
      for (const focus of [false, true]) {
        await page.evaluate((f) => window.show(true, false, f, 'overlap'), focus)
        await page
          .locator('canvas')
          .screenshot({ path: join(out, focus ? 'focused.png' : 'normal.png') })
      }
    }
    const measure = async (focus) => {
      const runs = []
      for (let i = 0; i < 3; i++) runs.push(await page.evaluate((f) => window.measure(f), focus))
      return { ...runs.slice().sort((a, b) => a.fps - b.fps)[1], runs }
    }
    result.load = await measure(false)
    await page.locator('canvas').screenshot({ path: join(out, key + '-500.png') })
    if (key === 'after') result.focus = await measure(true)
    await page.close()
    console.log(key, JSON.stringify(result))
  }
} finally {
  await browser.close()
}
await writeFile(join(out, 'metrics.json'), JSON.stringify(stats, null, 2))
let html =
  '<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>MarketVerse · 建筑对照</title><style>body{max-width:1500px;background:#0a131f;color:#e7eef6;font:16px/1.65 system-ui;margin:4vw auto;padding:0 3vw}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,540px),1fr));gap:12px}img{display:block;width:100%;border-radius:12px}figure{margin:0}figcaption,p{color:#9fb3c8}th,td{padding:6px 1vw;border-bottom:1px solid #2a4158}table{font-size:clamp(11px,2vw,16px);text-align:left}</style><h1>MarketVerse · 建筑对照</h1><p>苹果 / 英伟达 / 腾讯控股 / 贵州茅台<br>同机位、同占地和高度输入，关闭标识和行情标签。远景采用简化几何。点击图片可查看原始尺寸。</p>'
async function add(name, title) {
  html +=
    '<figure><figcaption>' +
    title +
    '</figcaption><a href="' +
    name +
    '"><img alt="' +
    title +
    '" src="data:image/png;base64,' +
    (await readFile(join(out, name))).toString('base64') +
    '"></a></figure>'
}
for (const size of ['near', 'far'])
  for (const light of ['day', 'night']) {
    html +=
      '<h2>' +
      (size === 'near' ? '近景' : '远景') +
      ' · ' +
      (light === 'day' ? '日间' : '夜间') +
      '</h2><section>'
    for (const c of cards.filter((c) => c.size === size && c.light === light))
      await add(c.name, c.key === 'before' ? '改造前' : '改造后')
    html += '</section>'
  }
html += '<h2>视线遮挡</h2><section>'
await add('normal.png', '常规显示')
await add('focused.png', '选中苹果，其他楼体 50%')
html += '</section><h2>压力测试机位</h2><section>'
if (stats.before) await add('before-500.png', '改造前')
await add('after-500.png', '改造后')
html +=
  '</section><h2>500 栋楼体同屏</h2><p>' +
  stats.after.gpu +
  '<br>1280 × 720，WebGL 2，模拟市值，同一段旋转路径。每组预热后采集 150 帧，列出三轮中帧率居中的一轮。逐帧检查整批楼体是否落在画幅内。范围仅为建筑批次，不含城市街景、标签或应用界面。</p><table><tr><th>画面</th><th>帧/秒</th><th>P95 毫秒</th><th>绘制调用</th><th>三角形</th></tr>'
for (const [title, s] of [
  ['改造前', stats.before?.load],
  ['改造后', stats.after.load],
  ['选中后', stats.after.focus],
])
  if (s)
    html +=
      '<tr><td>' +
      title +
      '</td><td>' +
      s.fps +
      '</td><td>' +
      s.p95 +
      '</td><td>' +
      s.calls +
      '</td><td>' +
      s.triangles +
      '</td></tr>'
await writeFile(join(out, 'index.html'), html + '</table></html>')
assert.deepEqual(errors, [])
for (const test of [stats.before?.load, stats.after.load, stats.after.focus])
  if (test) assert.equal(test.count, 500)
assert.ok(stats.after.alpha.changed > 10000 && stats.after.alpha.fraction > 0.95)
