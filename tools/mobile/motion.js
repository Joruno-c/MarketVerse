/* global document, window, performance, requestAnimationFrame, PointerEvent, Blob, URL, setTimeout, clearTimeout */
// The isolated lab is loaded by motion-server.mjs. Never copied to Android
// or iOS. Exercise the release camera handlers by simulating a single finger
// and a pinch. Test controls must never access account data or storage.
import { measure, sequence, ms, stats, conclude, names } from './motion-stats.js'
const id = (k) => document.querySelector('[data-testid="' + k + '"]')
const symbol = () => id('asset-symbol')?.textContent
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const check = (condition, note) => {
  if (!condition) throw Error(note)
}
const build = document.querySelector('script[data-build]')
const size = () => [window.innerWidth, window.innerHeight, window.devicePixelRatio]
function sample(canvas) {
  const ctx = canvas.getContext('2d')
  check(
    canvas.width >= 100 && canvas.height >= 100 && ctx && !ctx.isContextLost?.(),
    '城市画布不可用',
  )
  const w = Math.min(canvas.width, 1024),
    h = Math.min(canvas.height, 1024)
  const pixels = ctx.getImageData(
    Math.floor((canvas.width - w) / 2),
    Math.floor((canvas.height - h) / 2),
    w,
    h,
  ).data
  const codes = new Set()
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const i = 4 * (Math.floor(((y + 0.5) * h) / 64) * w + Math.floor(((x + 0.5) * w) / 64))
      if (pixels[i + 3] > 100)
        codes.add(((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3))
    }
  check(codes.size >= 20, '未检测到有效的城市画面')
  return codes.size
}

function gesture(canvas) {
  const box = canvas.getBoundingClientRect()
  const x = box.left + box.width * 0.5,
    y = box.top + box.height * 0.43,
    span = Math.min(80, 0.2 * box.width)
  const active = new Set()
  function send(type, n, left) {
    const key = 9531 + n
    const event = new PointerEvent('pointer' + type, {
      bubbles: true,
      cancelable: true,
      pointerType: 'touch',
      pointerId: key,
      buttons: type === 'cancel' ? 0 : 1,
      button: 0,
      isPrimary: n === 0,
      clientX: left,
      clientY: y,
    })
    if (type !== 'down') return canvas.dispatchEvent(event)
    active.add(n)
    // A synthetic pointer cannot receive browser capture. Route this test
    // pointer directly to the same canvas and restore capture immediately.
    const capture = canvas.setPointerCapture
    const saved = Object.getOwnPropertyDescriptor(canvas, 'setPointerCapture')
    Object.defineProperty(canvas, 'setPointerCapture', {
      configurable: true,
      value: (i) => {
        if (i !== key) return capture.call(canvas, i)
      },
    })
    try {
      canvas.dispatchEvent(event)
    } finally {
      if (saved) Object.defineProperty(canvas, 'setPointerCapture', saved)
      else Reflect.deleteProperty(canvas, 'setPointerCapture')
    }
  }
  function end() {
    for (const n of active) send('cancel', n, x)
    active.clear()
  }
  return {
    move(t, turn) {
      if (turn) {
        if (!active.size) send('down', 0, x)
        // Triangular sweep, bounded to the canvas even at narrow widths.
        const v = ((t * 0.12) / span) % 4
        send('move', 0, x + span * (v < 1 ? v : v < 3 ? 2 - v : v - 4))
      } else {
        if (active.size === 1) end()
        if (!active.size) {
          send('down', 0, x - span * 0.72)
          send('down', 1, x + span * 0.72)
        }
        const offset = span * (0.72 + 0.23 * Math.sin(t * 0.005))
        send('move', 0, x - offset)
        send('move', 1, x + offset)
      }
    },
    end,
  }
}

async function runTrial(full, report, progress, signal) {
  const viewport = size().join('/')
  let error
  const stop = () => {
    error = '页面不可见，已停止本轮'
  }
  const lost = () => {
    error = '画布或运行环境异常'
  }
  function ok() {
    if (signal.aborted) throw Error('已停止本轮')
    check(!error && !document.hidden, error || '页面不可见')
    check(viewport === size().join('/'), '视口或像素比发生变化')
  }
  async function until(fn, note) {
    const start = performance.now()
    while (!fn()) {
      ok()
      if (performance.now() - start > 14000) throw Error(note)
      await pause(30)
    }
    ok()
  }
  const frame = () =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('画面没有继续刷新')), 3200)
      requestAnimationFrame((t) => {
        clearTimeout(timer)
        resolve(t)
      })
    })
  function details(step) {
    const c = id('city')
    return c?.dataset.ready === 'true' &&
      c.dataset.renderer === 'cpu' &&
      c.dataset.paintedMarket === step.market &&
      c.dataset.count === '48' &&
      id('market-' + step.market)?.getAttribute('aria-pressed') === 'true' &&
      !!symbol()
      ? c
      : undefined
  }
  const selected = (c, focus) => c.dataset.otherOpacity === (focus ? '0.5' : '1')
  const read = (c, stamp) => ({ camera: c.dataset.camera, serial: Number(c.dataset.frames), stamp })
  const todo = sequence(full)
  const start = performance.now()
  document.addEventListener('visibilitychange', stop)
  window.addEventListener('pagehide', stop)
  window.addEventListener('error', lost)
  window.addEventListener('unhandledrejection', lost)
  document.addEventListener('contextlost', lost, true)
  try {
    await until(() => id('city')?.dataset.ready === 'true' && id('market-US'), '未找到离线城市')
    check(
      id('live')?.getAttribute('aria-pressed') !== 'true' &&
        id('labels')?.getAttribute('aria-pressed') === 'true',
      '需要离线模拟行情和建筑标签',
    )
    for (const [i, step] of todo.entries()) {
      const mark = performance.now()
      ok()
      progress(i, todo.length, step)
      const market = id('market-' + step.market)
      check(market, '找不到目标市场')
      const changing = market.getAttribute('aria-pressed') !== 'true'
      if (changing) market.click()
      await until(() => details(step), '未显示相应市场的 48 栋大楼')
      const switched = ms(performance.now() - mark)
      const city = details(step)
      const canvas = city.querySelector('canvas')
      id('reset-camera').click()
      await until(() => selected(city, false) && details(step), '未能恢复全城')
      // Select a real label (prefer one other than the previous selection).
      const labels = () =>
        Array.from(city.querySelectorAll('[data-testid^="label-"]')).filter(
          (el) => el.getClientRects().length > 0,
        )
      await until(() => labels().length, '没有可选择的楼牌')
      const buttons = labels()
      const target = buttons.find((el) => el.dataset.testid !== 'label-' + symbol()) ?? buttons[0]
      const expected = target.dataset.testid.slice(6)
      target.click()
      await until(() => symbol() === expected && selected(city, true), '切换楼栋未生效')
      if (!step.focus) id('reset-camera').click()
      await until(
        () => selected(city, step.focus) && symbol() === expected && city.dataset.ready === 'true',
        '复位时丢失选中项',
      )
      await frame()
      const before = sample(canvas)
      const controls = gesture(canvas)
      const guard = () => {
        ok()
        check(
          canvas.isConnected &&
            city.dataset.count === '48' &&
            city.dataset.paintedMarket === step.market &&
            selected(city, step.focus) &&
            symbol() === expected,
          '运动中视图或选中项改变',
        )
      }
      let capture
      let rotate = 0,
        pinch = 0
      const buffers = new Set()
      const lead = full ? 900 : 300
      try {
        let t = await frame()
        const warming = t
        while (t - warming < lead) {
          guard()
          controls.move(t - warming, true)
          t = await frame()
        }
        const begin = t
        const probe = measure(read(city, t))
        let split
        while (t - begin < step.duration) {
          guard()
          const turn = t - begin < step.duration * 0.64
          if (!turn) split ??= t
          controls.move(turn ? t - warming : t - split, turn)
          t = await frame()
          guard()
          const active = read(city, t)
          const painted = probe.read(active)
          if (painted) {
            if (turn) rotate++
            else pinch++
            buffers.add(canvas.width + 'x' + canvas.height)
          }
        }
        capture = probe.finish()
      } finally {
        controls.end()
      }
      guard()
      const shades = Math.min(before, sample(canvas))
      check(rotate >= 3 && pinch >= 3, '旋转或缩放未形成足够的运动帧')
      report.push({
        ...step,
        changing,
        switched,
        buffers: [...buffers],
        shades,
        rotate,
        pinch,
        ...capture,
      })
    }
    ok()
    return { ...conclude(report, full), wallMs: ms(performance.now() - start) }
  } finally {
    document.removeEventListener('visibilitychange', stop)
    window.removeEventListener('pagehide', stop)
    window.removeEventListener('error', lost)
    window.removeEventListener('unhandledrejection', lost)
    document.removeEventListener('contextlost', lost, true)
  }
}
const box = document.createElement('aside')
box.id = 'motion-lab'
const style = document.createElement('style')
style.textContent = `
#motion-lab{position:fixed;z-index:15000;inset:0;display:grid;place-items:center;background:#041020b5;color:#e7f3ff;line-height:1.55;font-family:system-ui,sans-serif;font-size:14px;pointer-events:auto}
#motion-lab article{box-sizing:border-box;width:min(92%,470px);max-height:90dvh;overflow:auto;background:#0c1c30;border:1px solid #2e526a;border-radius:18px;padding:20px;box-shadow:0 20px 70px #0005}
#motion-lab button,#motion-lab a{background:#183751;color:#eff5ff;border:1px solid #376082;padding:10px;min-height:44px;border-radius:11px;margin:6px 6px 0 0;text-decoration:none;display:inline-flex;align-items:center;font-weight:600}
#motion-lab .primary{background:#84e9d6;color:#062124}
#motion-lab small{font-size:12px;color:#80e2d4;letter-spacing:.08em}
#motion-lab h2{font-size:21px;margin:6px 0 12px}
#motion-lab p{margin:10px 0;color:#c5d5e6}
#motion-lab strong{color:#f4d68d}
#motion-lab table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;margin:8px 0}
#motion-lab td,#motion-lab th{text-align:right;padding:7px 1px;border-bottom:1px solid #2b4059}
#motion-lab td:first-child,#motion-lab th:first-child{text-align:left}
#motion-lab progress{accent-color:#72dccc;max-width:90px}
#motion-lab.moving{display:flex;inset:auto 8px calc(8px + env(safe-area-inset-bottom));padding:4px 8px;background:#0a1b30ed;justify-content:space-between;gap:5px;align-items:center;border:1px solid #2e526a;border-radius:14px;font-size:13px}
#motion-lab.moving button{margin:0}
#motion-lab:focus{outline:none}
@media(max-width:400px){#motion-lab progress{display:none}}
`
document.head.append(style)
document.body.append(box)
box.tabIndex = -1
box.setAttribute('aria-label', '手机运动帧检查')
function add(parent, tag, text, cls) {
  const e = document.createElement(tag)
  if (text) e.textContent = text
  if (cls) e.className = cls
  parent.append(e)
  return e
}
const button = (parent, title, click, primary = false) => {
  const b = add(parent, 'button', title, primary ? 'primary' : '')
  b.type = 'button'
  b.addEventListener('click', click, { once: true })
  return b
}
function panel(title) {
  box.className = ''
  box.replaceChildren()
  const card = add(box, 'article')
  add(card, 'small', 'MarketVerse  /  手机流畅度检查')
  add(card, 'h2', title)
  box.focus()
  return card
}
let download
function start() {
  if (download) {
    URL.revokeObjectURL(download)
    download = undefined
  }
  const card = panel('测一测，转动城市流畅吗？')
  add(
    card,
    'p',
    '美股、港股、A 股和加密市场各显示 48 栋楼。逐个选楼、切换市场、旋转和缩放，比较全城与邻楼半透明两种状态。',
  )
  add(
    card,
    'p',
    '请在测试设备上的空白浏览器中打开，保持竖屏、前台和屏幕常亮。全程只用模拟行情。开始前记下机型、系统、浏览器版本、屏幕刷新率和省电设置。',
  )
  add(card, 'strong', '十分钟轮测约需 12 分钟。快速检查只验证流程。')
  add(card, 'p', '结果仅在本页显示，可以保存到设备。没有联网行情，也不会上传结果。')
  button(card, '快速检查', () => act(false), true)
  button(card, '十分钟轮测', () => act(true))
  box.dataset.state = 'ready'
}
async function act(full) {
  const ctrl = new window.AbortController()
  box.dataset.state = 'running'
  box.replaceChildren()
  box.className = 'moving'
  const status = add(box, 'span', '准备城市…')
  status.setAttribute('role', 'status')
  const bar = add(box, 'progress')
  button(box, '停止', () => ctrl.abort())
  const readings = []
  let result
  try {
    result = await runTrial(
      full,
      readings,
      (i, n, step) => {
        bar.max = n
        bar.value = i
        status.textContent =
          i + 1 + '/' + n + ' · ' + names[step.market] + ' · ' + (step.focus ? '聚焦' : '全城')
      },
      ctrl.signal,
    )
  } catch (e) {
    const stopped = ctrl.signal.aborted
    const card = panel(stopped ? '已停止' : '这轮未完成')
    add(card, 'p', stopped ? '没有把未完成的轮次计入结果。' : String(e.message).slice(0, 90))
    add(card, 'p', '完成 ' + readings.length + ' 段。请检查设备状态，用新的空白窗口重新开始。')
    box.dataset.state = stopped ? 'stopped' : 'invalid'
    button(card, '返回', start, true)
    return
  }
  const card = panel(
    full ? (result.withinBudget ? '两种视图都在预算内' : '存在超过预算的场景') : '快速检查已完成',
  )
  const table = add(card, 'table')
  const row = (head, cells) => {
    const tr = add(table, 'tr')
    for (const cell of cells) add(tr, head ? 'th' : 'td', String(cell))
  }
  row(true, ['运动帧 P95', '全城', '聚焦'])
  for (const name of Object.keys(names)) {
    const pair = result.venues.filter((x) => x.market === name)
    row(false, [names[name], ...pair.map((v) => v.p95Ms.toFixed(1) + ' ms')])
  }
  row(false, ['合计', ...result.modes.map((v) => v.p95Ms.toFixed(1) + ' ms')])
  add(
    card,
    'p',
    '用时 ' +
      (result.wallMs / 1000).toFixed(1) +
      ' 秒。95% 的运动帧间隔不超过表中数值。预算为每种状态 33.3 毫秒。',
  )
  const times = result.switches
  add(
    card,
    'p',
    '切换市场 ' +
      times.count +
      ' 次。从操作到显示 48 栋楼，中位数 ' +
      times.p50Ms.toFixed(0) +
      ' 毫秒，最慢 ' +
      times.worstMs.toFixed(0) +
      ' 毫秒。不含联网取价。',
  )
  add(
    card,
    'strong',
    full ? '请另附测试设备记录并复核画面，网页不认证硬件。' : '此结果不参与十分钟真机验收。',
  )
  const data = {
    schema: 1,
    version: build.dataset.version,
    build: build.dataset.build,
    viewport: size(),
    backend: 'Canvas 2D',
    input: 'synthetic-pointer',
    kind: full ? 'sustained' : 'quick',
    hardwareVerified: false,
    ...result,
    segments: readings.map(({ gaps, ...rest }, i) => ({
      ...rest,
      ...stats([readings[i]]),
      gaps: gaps.map(ms),
    })),
  }
  download = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  const actions = add(card, 'div')
  const link = add(actions, 'a', '保存本机报告', 'primary')
  link.download = 'MarketVerse-motion-' + data.kind + '-' + data.build.slice(0, 10) + '.json'
  link.href = download
  button(actions, '返回', start)
  box.dataset.state = 'done'
}
start()
