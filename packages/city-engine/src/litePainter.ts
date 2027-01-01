import { positionFlag } from './flag'
import type { CityProps } from './City'
import { departureTrack, TowerMotion } from './towerMotion'
import { pitch, type Tower } from './layout'
import { arrange, measureControls, watchLabelPanel } from './labels'
import { Navigation, command } from './liteControls'
import { cameraHint } from './cameraKeys'
import { Facades } from './liteFacades'
import { studySilhouettes } from './studyDepth'
import { drawingScale, MotionBudget } from './liteMotion'
import { DistrictPrimer } from './districtPrimer'
import { firstSurface } from './firstSurface'
import { canRest, RestClock } from './liteRest'
import { projection, visible, type Aerial, type Visible } from './liteProjection'
import { atmosphere, overlays, crane } from './liteEffects'
import { ground, movingGround, traffic } from './liteGround'
import { drawRim, type RimLot } from './liteScenery'
import { looks, viewfinder, type PhotoRequest } from './photograph'

const cameras = new Map<string, Navigation['eye']>()
function surface(solid = false, software = !solid) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: !solid, willReadFrequently: software })!
  return { canvas, ctx }
}
type ImageLayer = ReturnType<typeof surface>
function prepare(layer: ImageLayer, w: number, h: number) {
  const { canvas, ctx } = layer
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  } else ctx.clearRect(0, 0, w, h)
  return ctx
}
function dropZone(ctx: CanvasRenderingContext2D, f: Aerial, nav: Navigation) {
  const q = nav.drop
  if (!q) return
  const dx = q.x * pitch,
    dz = q.z * pitch
  ctx.beginPath()
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const v = f.project(dx + a * 1.39, 0.06, dz + b * 1.39)
    ctx.lineTo(v.x, v.y)
  }
  ctx.closePath()
  ctx.fillStyle = q.valid ? '#46f0bb88' : '#ff52628a'
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.stroke()
}
const num = (n: number) => n.toFixed(4)
const copy = (p: CityProps, targets: Tower[]) => ({ ...p, towers: targets })

export interface SurfaceRestart {
  attempts: number
  scene: string
  view: CityProps['viewKey']
  action: CityProps['cameraAction']
  eye: Navigation['eye']
}

export function mount(
  root: HTMLDivElement,
  canvas: HTMLCanvasElement,
  first: CityProps,
  order: Tower[],
  replacement?: SurfaceRestart,
  replaceCanvas?: (saved: SurfaceRestart) => void,
) {
  // Phone WebViews use the lightweight path. Keep the final layer with its
  // software-backed sources instead of relying on a GPU texture at first draw.
  const ctx = canvas.getContext('2d', {
    alpha: false,
    willReadFrequently: !!first.ensureFirstPaint,
  })
  if (!ctx) return
  let p = first,
    priority = order
  const frame = new TowerMotion(),
    nav = new Navigation(),
    facades = new Facades(!first.high)
  const base = surface(true, !first.high),
    skyline = surface()
  // Static perimeter roofs occlude street traffic. Share the existing
  // skyline cache and keep the pickable rows exclusively for assets.
  // Render the neighbourhood into one temporary layer. Per-piece alpha
  // would stack at every mullion and make the front towers opaque again.
  let neighbourhood: ImageLayer | undefined, refining: ImageLayer | undefined
  let brush: typeof import('./lotFinish').streetBrush | undefined
  let requested = false
  function loadBrush() {
    if (requested) return
    requested = true
    void import('./lotFinish')
      .then(({ streetBrush }) => {
        if (disposed) return
        brush = streetBrush
        if (p.capView && p.towers.length === 1) {
          frontKey = ''
          redraw()
        }
      })
      .catch(() => {
        // Leave the original drawing interactive if this optional module is absent.
      })
  }
  const paintTowers = (
    dest: CanvasRenderingContext2D,
    f: Aerial,
    rows: Visible[],
    first = true,
    finish = true,
    all?: Visible[],
  ) => {
    if (!f.p.focusSelected) {
      // Only the single company shown after a market-cap search needs the
      // same depth pass as its model viewer. Do not add it to camera motion.
      const solo = f.p.capView && f.p.towers.length === 1 && !f.quick && !f.orbiting
      const tower =
        solo && rows.length === 1 && rows[0].t.id === f.p.selected ? rows[0].t : undefined
      const single = tower?.kind === 'stock' ? tower : undefined
      if (single && !brush) loadBrush()
      facades.draw(
        dest,
        f,
        rows,
        solo ? studySilhouettes(dest.canvas) : undefined,
        single && brush ? brush(dest, single, f.p.day, f.p.reverse) : undefined,
      )
      if (process.env.NODE_ENV !== 'production') {
        if (single && brush) root.dataset.exterior = single.id
        else if (root.dataset.exterior) delete root.dataset.exterior
      }
      return
    }
    if (process.env.NODE_ENV !== 'production' && root.dataset.exterior) delete root.dataset.exterior
    const { width, height } = dest.canvas
    const faded = all ? (refining ??= surface()) : (neighbourhood ??= surface())
    if (first) prepare(faded, width, height)
    const others = rows.filter((row) => row.t.id !== f.p.selected)
    // On an opaque phone canvas in motion, save the street first. Drawing
    // the neighbours on the main surface avoids flushing every new facade
    // into an intermediate source on each turn. For premultiplied colour N
    // and alpha a, ½ street + ½ (N over street) = ½ N + (1 − ½ a) street.
    // Apply opacity once to the group and draw the selected tower last.
    // Never invert transparent caches, partial batches or photo renders.
    if (
      first &&
      finish &&
      !all &&
      dest === ctx &&
      f.p.ensureFirstPaint &&
      f.quick &&
      f.orbiting &&
      !f.p.plain &&
      !f.p.photo &&
      !f.p.capture
    ) {
      faded.ctx.drawImage(dest.canvas, 0, 0)
      dest.save()
      try {
        facades.draw(dest, f, others)
      } finally {
        dest.restore()
      }
    } else {
      facades.draw(faded.ctx, f, others)
    }
    if (!finish) return
    dest.save()
    dest.globalAlpha = 0.5
    dest.drawImage(faded.canvas, 0, 0)
    dest.restore()
    const target = (all ?? rows).find((row) => row.t.id === f.p.selected)
    if (target) facades.draw(dest, f, [target])
  }
  const rim: RimLot[] = []
  let liveLights: ReturnType<typeof ground>
  let last = 0,
    seconds = 0,
    streetTime = 0,
    ticket = 0,
    disposed = false,
    force = true,
    number = 0
  let signature = '',
    floorKey = '',
    frontKey = '',
    labelsKey = ''
  let captured: PhotoRequest | undefined
  const budget = new MotionBudget()
  const primer = new DistrictPrimer()
  const rest = new RestClock()
  let controls: ReturnType<typeof measureControls> | undefined
  let measuredAt = 0
  let lastQuick = false
  let refine = false
  let recovery: { key: string; rows: Visible[]; cursor: number } | undefined
  // A WebView may pause animation callbacks during launch or a scene switch.
  // Race the first frame for the new view with one ordinary task. Never
  // animate on a timer, draw while hidden, or leave two frame loops running.
  let launchTask: number | undefined
  let backingTask: number | undefined
  let backingMisses = replacement?.attempts ?? 0
  if (backingMisses) {
    root.dataset.surface = 'pending'
    root.dataset.canvasRenewed = 'true'
    root.setAttribute('aria-busy', 'true')
  }
  const delays = [80, 260, 800] as const
  const resumeBacking = () => {
    if (backingTask !== undefined) window.clearTimeout(backingTask)
    backingTask = undefined
    backingMisses = 0
  }
  const lost = new Set<EventTarget>()
  let repaintView = false
  const cancelLaunch = () => {
    if (launchTask === undefined) return
    window.clearTimeout(launchTask)
    launchTask = undefined
  }
  const schedule = () => {
    if (
      disposed ||
      document.hidden ||
      lost.size ||
      backingTask !== undefined ||
      backingMisses > delays.length
    )
      return
    if (!ticket) ticket = requestAnimationFrame(draw)
    // Keep the launch budget until the first screen is ready. When a
    // surface exists, allow four frames at 60 Hz before the one-shot draw.
    if (p.ensureFirstPaint && (!number || repaintView) && launchTask === undefined)
      launchTask = window.setTimeout(
        () => {
          launchTask = undefined
          if (!ticket || (number && !repaintView) || disposed || document.hidden || lost.size)
            return
          cancelAnimationFrame(ticket)
          if (!number) p.firstLayer?.('fallback')
          draw(performance.now(), true)
        },
        number ? 64 : 250,
      )
  }
  const wake = () => {
    const gap = rest.resume()
    if (gap) {
      frame.resetClock()
      seconds += gap.seconds
      streetTime += gap.seconds * (p.roam === false && !p.photo ? 0.78 : 1)
      last = gap.now
    }
  }
  const redraw = () => {
    wake()
    force = true
    schedule()
  }
  const clear = () => {
    primer.clear()
    controls = undefined
    liveLights = undefined
    recovery = undefined
    floorKey = ''
    frontKey = ''
    labelsKey = ''
  }
  // A restored Canvas2D context has an empty drawing buffer, even if the
  // viewport, camera and quote versions are unchanged. Wait for all persistent
  // layers, then force a full draw. Leave the native restoration event enabled.
  const layers = [canvas, base.canvas, skyline.canvas]
  function unavailable(e: Event) {
    if (!e.currentTarget || disposed) return
    resumeBacking()
    lost.add(e.currentTarget)
    root.dataset.ready = 'false'
    root.dataset.settled = 'false'
    root.setAttribute('aria-busy', 'true')
    rest.cancel()
    cancelLaunch()
    cancelAnimationFrame(ticket)
    ticket = last = 0
    frame.resetClock()
  }
  function restored(e: Event) {
    if (!e.currentTarget || !lost.delete(e.currentTarget) || lost.size || disposed) return
    clear()
    repaintView = true
    redraw()
  }
  for (const layer of layers) {
    layer.addEventListener('contextlost', unavailable)
    layer.addEventListener('contextrestored', restored)
  }
  const resize = new ResizeObserver(() => {
    clear()
    redraw()
  })
  resize.observe(root)
  const watchPanel = () =>
    watchLabelPanel(root, () => {
      if (!p.labels || p.photo) return
      controls = undefined
      labelsKey = ''
      redraw()
    })
  let stopWatchingPanel = watchPanel()
  const actions = nav.bind(canvas, () => p, redraw)
  const visibility = () => {
    if (!document.hidden) return redraw()
    primer.stop()
    resumeBacking()
    wake()
    frame.resetClock()
    cancelLaunch()
    cancelAnimationFrame(ticket)
    ticket = last = 0
  }
  document.addEventListener('visibilitychange', visibility)
  canvas.tabIndex = 0
  canvas.style.cursor = 'grab'
  canvas.setAttribute('aria-label', cameraHint + '加减键缩放，Home 键复位。')
  command(nav.eye, p)
  if (p.rememberView && !p.cameraAction) Object.assign(nav.eye, cameras.get(p.viewKey ?? p.scene))
  if (
    replacement?.scene === p.scene &&
    replacement.view === p.viewKey &&
    replacement.action === p.cameraAction
  )
    Object.assign(nav.eye, replacement.eye)
  let streetCamera: Navigation['eye'] | undefined
  function update(next: CityProps, ranked: Tower[]) {
    controls = undefined
    // Photo mode removes the panel. Its replacement is a different DOM node.
    if (next.panel !== p.panel || next.photo !== p.photo) {
      stopWatchingPanel?.()
      stopWatchingPanel = watchPanel()
    }
    // Switching views may reuse this canvas. A render queued in the old
    // market is not evidence that this market has drawn. Keep its single
    // request alive and allow the deadline to draw the latest target.
    if (next.ensureFirstPaint && (next.scene !== p.scene || next.viewKey !== p.viewKey)) {
      resumeBacking()
      repaintView = true
      root.dataset.ready = 'false'
      root.dataset.settled = 'false'
      root.setAttribute('aria-busy', 'true')
    }
    const track = departureTrack(next)
    if (next.animated !== p.animated || next.personal !== p.personal) frame.resetClock()
    const retarget =
      next.towers !== p.towers ||
      next.scene !== p.scene ||
      next.reduced !== p.reduced ||
      track !== departureTrack(p)
    if (retarget && number > 0)
      frame.retarget(next.scene, next.towers, !!next.personal, next.reduced, track)
    const model =
      next.capView && next.cameraAction !== p.cameraAction
        ? next.cameraAction?.modelView
        : undefined
    if (next.scene !== p.scene || next.viewKey !== p.viewKey || next.selected !== p.selected)
      streetCamera = undefined
    else if (model === 'open') streetCamera = { ...nav.eye }
    command(nav.eye, next, p)
    if (model === 'close' && streetCamera) {
      Object.assign(nav.eye, streetCamera)
      streetCamera = undefined
    }
    if (
      retarget ||
      next.high !== p.high ||
      next.day !== p.day ||
      next.construction !== p.construction ||
      next.weather !== p.weather ||
      p.hideMarks !== next.hideMarks ||
      next.photo !== p.photo ||
      next.selected !== p.selected ||
      next.roam !== p.roam ||
      next.focusSelected !== p.focusSelected ||
      next.soloPortrait !== p.soloPortrait ||
      next.deskFrame !== p.deskFrame ||
      p.reverse !== next.reverse
    )
      clear()
    if (
      next.labels !== p.labels ||
      next.labelNews !== p.labelNews ||
      next.watchIds !== p.watchIds ||
      next.roam !== p.roam ||
      next.labelLimit !== p.labelLimit ||
      next.dividend !== p.dividend
    )
      labelsKey = ''
    priority = ranked
    p = next
    redraw()
  }
  function shot(request: PhotoRequest, state: CityProps) {
    const fail = () => request.reject('无法保存照片，请尝试较小画幅。')
    try {
      const box = viewfinder(canvas.width, canvas.height, request.aspect, request.edge)
      if (!(box.w > 0 && box.h > 0)) return fail()
      const k = Math.min(box.width / box.w, 4800 / Math.max(canvas.width, canvas.height))
      const w = Math.round(canvas.width * k),
        h = Math.round(canvas.height * k)
      const full = surface(true),
        g = prepare(full, w, h)
      {
        const f = projection(w, h, state, nav.eye, false, root.clientWidth)
        const photoRim: RimLot[] = []
        ground(g, f, photoRim)
        traffic(g, f, streetTime)
        drawRim(g, f, photoRim)
        facades.draw(g, f, visible(f))
        crane(g, f)
        atmosphere(g, f, seconds)
      }
      const out = surface(true),
        o = prepare(out, box.width, box.height)
      o.filter = looks[request.look]
      o.drawImage(
        full.canvas,
        box.x * k,
        box.y * k,
        box.w * k,
        box.h * k,
        0,
        0,
        box.width,
        box.height,
      )
      out.canvas.toBlob((blob) => {
        if (blob) request.resolve(blob, box.width, box.height)
        else fail()
      }, 'image/png')
    } catch {
      fail()
    }
  }
  function draw(now: number, fallback = false) {
    if (!number || repaintView) cancelLaunch()
    ticket = 0
    if (disposed || document.hidden || !ctx || lost.size) return
    const width = root.clientWidth,
      height = root.clientHeight
    if (!width || !height) return
    const stage = number === 0 ? p.firstLayer : undefined
    stage?.('start')
    // React layout effects can supply the growth model before the first frame.
    // Start from the latest actual targets. No one saw the placeholder heights,
    // so animating from those values would depict a spurious price movement.
    if (!number) frame.retarget(p.scene, p.towers, !!p.personal, p.reduced, departureTrack(p))
    const timing: number[] | undefined = p.ensureFirstPaint && repaintView ? [] : undefined
    const start = performance.now(),
      elapsed = last ? Math.max(1, now - last) : 16
    const delta = Math.min(0.105, elapsed * 0.001)
    const running = !p.reduced && p.animated !== false
    if (
      !force &&
      !p.benchmark &&
      elapsed < 1000 / 34 &&
      nav.movingUntil < now &&
      !p.dividend &&
      !recovery &&
      !lastQuick
    ) {
      schedule()
      return
    }
    last = now
    const invalidate = force
    force = false
    if (running) {
      seconds += delta
      streetTime += delta * (p.roam === false && !p.photo ? 0.78 : 1)
    }
    const moving =
      running && !p.personal && !p.construction && !p.departureTrack
        ? frame.tickForeground(start, delta, p.motion)
        : frame.tick(delta, p.construction ? { structure: 0.17, crowd: 0.4 } : p.motion)
    if (frame.collapse < 1) {
      frame.advanceDeparture(delta)
      if (frame.collapse === 1) floorKey = ''
    }
    const { leaving: old, collapse: retract } = frame
    const targets = old.length
      ? [
          ...frame.rows,
          ...old.map((t) => ({ ...t, height: Math.max(0.01, t.height * (1 - retract ** 2)) })),
        ]
      : frame.rows
    const state = copy(p, targets)
    if (p.benchmark) nav.eye.yaw += delta * 0.25
    if (p.rememberView && !p.photo) {
      const key = p.viewKey ?? p.scene
      if (cameras.size >= 32 && !cameras.has(key)) cameras.delete(cameras.keys().next().value!)
      cameras.set(key, { ...nav.eye })
    }
    signature = Object.values(nav.eye).map(num).join(',')
    const interacting = nav.consumeMotion(now) || p.benchmark
    const quick = !!interacting && !!p.adaptive && !p.photo
    // A quote tween can outlast the pointer gesture. Keep the refinement
    // request until both motion sources have stopped or a capture takes over.
    if (quick || moving) primer.stop()
    if (quick || (moving && targets.length > 96 && p.adaptive)) refine = true
    if (!p.adaptive || p.photo || p.capture || p.dividend) refine = false
    // High quality also benefits from the first dense draw. Cap its final
    // reduction at 520 only while more than 96 buildings are on screen.
    const district = targets.length > 96 && !!p.adaptive && !state.photo
    const allowSmallBuffer = district && (!p.high || nav.rows.length > 96)
    const limit = quick ? budget.movingWidth(allowSmallBuffer, p.high) : 1580
    const ratio = Math.min(
      drawingScale(p, targets.length, quick, width * height, devicePixelRatio),
      limit / Math.max(width, height),
      Math.sqrt((quick ? 580000 : 1600000) / (width * height)),
    )
    let w = Math.max(1, Math.round(width * ratio)),
      h = Math.max(1, Math.round(height * ratio))
    // On a slow CPU, hundreds of high-detail facades can monopolise the
    // main thread after pointer-up. Refine them offscreen, in depth order,
    // leaving live motion and picking on the previous scale until ready.
    if (
      !quick &&
      refine &&
      (budget.economy || targets.length > 96) &&
      !moving &&
      !p.photo &&
      !p.capture &&
      !p.dividend &&
      retract === 1 &&
      p.adaptive
    ) {
      const full = projection(w, h, state, nav.eye, false, width)
      const fk = [signature, w, h, false, state.panel, full.radius].join('/')
      const sk = [fk, frame.appearanceVersion, retract].join('/')
      if (!recovery || recovery.key !== sk) {
        recovery = { key: sk, rows: visible(full), cursor: 0 }
        prepare(skyline, w, h)
        liveLights = undefined
        ground(prepare(base, w, h), full, rim)
        drawRim(skyline.ctx, full, rim)
        floorKey = frontKey = ''
      } else {
        const { rows } = recovery
        const initial = recovery.cursor
        while (
          recovery.cursor < rows.length &&
          (recovery.cursor === initial || performance.now() - start < 15)
        ) {
          const end = Math.min(rows.length, recovery.cursor + 5)
          paintTowers(
            skyline.ctx,
            full,
            rows.slice(recovery.cursor, end),
            recovery.cursor === 0,
            end === rows.length,
            rows,
          )
          recovery.cursor = end
          // Canvas may defer rasterisation until drawImage. Flush just this
          // batch on the software layer so the final swap stays bounded.
          skyline.ctx.getImageData(0, 0, 1, 1)
        }
        if (recovery.cursor === rows.length) {
          crane(skyline.ctx, full)
          nav.rows = rows
          floorKey = fk
          frontKey = sk
          recovery = undefined
        } else if (district && !running && !invalidate && !nav.drop && !repaintView && number) {
          // Only this offscreen batch changed. Keep the previous *visible*
          // draw and its matching hit regions until the final swap. Input,
          // quotes, layout and context restoration all request a fresh draw.
          schedule()
          return
        }
      }
      if (recovery) {
        w = canvas.width
        h = canvas.height
      }
    } else recovery = undefined
    if (!quick && !recovery && !moving && retract === 1) refine = false
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      labelsKey = ''
    }
    let stats: ReturnType<typeof traffic> | undefined, progress: number | undefined
    {
      const brief = quick || !!recovery || (moving && targets.length > 96)
      const f = projection(w, h, state, nav.eye, brief, width)
      f.orbiting = !!p.benchmark || (!!(quick || recovery) && nav.orbiting)
      f.economy = brief && budget.economy && !state.photo && !!p.adaptive
      f.districtMotion = district && !!(quick || recovery)
      const fk = [signature, w, h, brief, state.panel, f.radius].join('/')
      const sk = [fk, frame.appearanceVersion, retract].join('/')
      nav.view = f
      if (p.plain) {
        ctx.fillStyle = p.day ? '#d3dfe8' : '#152537'
        ctx.fillRect(0, 0, w, h)
        ctx.strokeStyle = p.day ? '#c8d6e2' : '#1d3042'
        ctx.beginPath()
        for (let i = -40; i <= 40; i++) {
          const a = f.project(i, 0, -40),
            b = f.project(i, 0, 40)
          const c = f.project(-40, 0, i),
            d = f.project(40, 0, i)
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.moveTo(c.x, c.y)
          ctx.lineTo(d.x, d.y)
        }
        ctx.stroke()
        nav.rows = visible(f)
        paintTowers(ctx, f, nav.rows)
      } else if (quick || recovery) {
        // Camera changes invalidate every pixel. Draw the three layers in
        // place, keeping the full-sized buffers intact until the view rests.
        if (quick) floorKey = frontKey = ''
        movingGround(ctx, f, base.ctx)
        stats = traffic(ctx, f, streetTime)
        nav.rows = visible(f)
        paintTowers(ctx, f, nav.rows)
        crane(ctx, f)
      } else {
        if (fk !== floorKey) {
          floorKey = fk
          const pavement = prepare(base, w, h)
          stage?.('layout')
          liveLights = ground(pavement, f, rim, moving || retract < 1, stage)
        }
        // While prices or activity are easing, relight just the occupied
        // lots. Bake the final light into the terrain once, before resting.
        if (liveLights && !moving && retract === 1) {
          liveLights(base.ctx, f)
          liveLights = undefined
        }
        stage?.('ground')
        if (timing) timing.push(Math.round(performance.now() - start))
        ctx.drawImage(base.canvas, 0, 0)
        liveLights?.(ctx, f)
        stats = traffic(ctx, f, streetTime)
        stage?.('street')
        if (timing) timing.push(Math.round(performance.now() - start))
        if (sk !== frontKey) {
          frontKey = sk
          nav.rows = visible(f)
          const layer = prepare(skyline, w, h)
          drawRim(layer, f, rim)
          paintTowers(layer, f, nav.rows)
          crane(layer, f)
        }
        ctx.drawImage(skyline.canvas, 0, 0)
        stage?.('towers')
        if (timing) timing.push(Math.round(performance.now() - start))
      }
      if (old.length) nav.rows = nav.rows.filter(({ t }) => frame.byId.has(t.id))
      if (!p.plain) atmosphere(ctx, f, seconds)
      progress = overlays(ctx, f, frame, seconds, now)
      if (p.overlay?.vwapHeight !== undefined && p.labels && !p.photo) {
        const tag = root.querySelector<HTMLElement>('.vwap-flag'),
          t = frame.byId.get(p.overlay.id)
        if (tag && t) {
          const a = f.project(t.x * pitch, p.overlay.vwapHeight, t.z * pitch)
          positionFlag(
            tag,
            (a.x * width) / w,
            (a.y * height) / h,
            (t.width * 0.71 * f.scale * width) / w,
            width,
            height,
            p.soloPortrait ?? p.deskFrame,
          )
        }
      }
      dropZone(ctx, f, nav)
      stage?.('effects')
      if (p.labels && !p.photo && !p.dividend && sk !== labelsKey) {
        labelsKey = sk
        // Labels follow the projected roof on every frame. During a gesture
        // only the fixed DOM controls can share their last measurement.
        if (!quick) controls = undefined
        else if (!controls || now - measuredAt >= 100) {
          controls = measureControls(root)
          measuredAt = now
        }
        arrange(
          root,
          p,
          priority,
          frame,
          { width, height },
          (t, level) => {
            const at = f.project(
              t.x * pitch,
              level + (t.id === p.selected ? 1.52 : 0.68),
              t.z * pitch,
            )
            return { anchorX: (at.x * width) / w, anchorY: (at.y * height) / h }
          },
          controls,
          nav.eye.zoom,
        )
      }
    }
    if (p.capture && p.capture !== captured) {
      captured = p.capture
      shot(p.capture, state)
    }
    const row = frame.byId.get(p.selected)
    const info = root.dataset
    if (p.ensureFirstPaint && !number) {
      // Give the compositor a turn before reading the first pixels. A
      // synchronous read inside the draw can stall the very presentation we
      // are checking. Leave the ready marker unset until the read succeeds.
      const submitted = p
      const queuedAt = performance.now()
      info.surface = 'pending'
      backingTask = window.setTimeout(
        () => {
          backingTask = undefined
          if (disposed || document.hidden || lost.size) return
          const readAt = performance.now()
          const surface = firstSurface(ctx, (reason) => {
            info.surfaceIssue = reason
          })
          info.surfaceQueueMs = String(Math.round(readAt - queuedAt))
          info.surfaceReadMs = String(Math.round(performance.now() - readAt))
          info.surface = surface
          if (surface === 'waiting') {
            // No ready signal, storage notification or accepted frame for a
            // black first paint. Rebuild both cached layers before trying again.
            info.ready = info.settled = 'false'
            root.setAttribute('aria-busy', 'true')
            cancelLaunch()
            cancelAnimationFrame(ticket)
            ticket = last = 0
            frame.resetClock()
            clear()
            const wait = delays[backingMisses++]
            if (wait === undefined) {
              info.surface = 'unavailable'
              root.removeAttribute('aria-busy')
              return
            }
            info.repaintAttempts = String(backingMisses)
            backingTask = window.setTimeout(() => {
              backingTask = undefined
              if (disposed || document.hidden || lost.size) return
              // A WebView can discard a canvas permanently without notifying
              // its contextlost listener. After a size reset has failed, give
              // React one opportunity to renew the backing objects. Continue
              // with the same retry budget. Never reload the page or ledger.
              if (!replacement && replaceCanvas && backingMisses === 2) {
                replaceCanvas({
                  attempts: backingMisses,
                  scene: p.scene,
                  view: p.viewKey,
                  action: p.cameraAction,
                  eye: { ...nav.eye },
                })
                return
              }
              for (const layer of layers) layer.width = 1
              redraw()
            }, wait)
            return
          }
          if (info.repaintAttempts) root.removeAttribute('aria-busy')
          resumeBacking()

          // A move, resize, or quote may have arrived while this frame was
          // pending. A market change cancels the task in update().
          if (
            submitted.towers !== p.towers ||
            submitted.reduced !== p.reduced ||
            departureTrack(submitted) !== departureTrack(p)
          ) {
            frame.retarget(p.scene, p.towers, !!p.personal, p.reduced, departureTrack(p))
          }
          acceptFrame()
          if (force) redraw()
        },
        fallback ? 16 : 0,
      )
      return
    }
    acceptFrame()
    function acceptFrame() {
      root.toggleAttribute('data-moving', !!interacting && !p.benchmark)
      if (p.ensureFirstPaint && (!number || repaintView)) {
        // Only bounded local diagnostics. No stock, account, or opaque view IDs.
        info.paintedMarket = ['US', 'HK', 'CN', 'CRYPTO'].includes(p.scene) ? p.scene : 'other'
        info.marketDrawMs = String(Math.round(performance.now() - start))
        info.marketDrawPath = fallback ? 'timer' : 'frame'
        if (timing?.length === 3) info.marketDrawStages = timing.join(',')
        else delete info.marketDrawStages
      }
      if (repaintView) {
        root.removeAttribute('aria-busy')
        repaintView = false
      }
      info.ready = 'true'
      info.camera = signature
      const settled = !moving && !interacting && !recovery && retract === 1
      info.settled = String(settled)
      if (settled) p.settlement?.current?.()
      if (
        settled &&
        district &&
        p.capView &&
        !p.capture &&
        !p.dividend &&
        !p.construction &&
        nav.view &&
        nav.view.scale < 33 &&
        nav.rows.length > 96
      ) {
        const rows = nav.rows
        const view = { ...nav.view, quick: true, districtMotion: true, orbiting: false }
        const revision = frame.appearanceVersion
        primer.prime(
          p.towers,
          rows.length,
          () =>
            !disposed &&
            !document.hidden &&
            !lost.size &&
            !force &&
            nav.rows === rows &&
            frame.appearanceVersion === revision,
          (i) => facades.prepareDistrict(view, rows[i]),
        )
      }
      if (old.length) info.departingHeight = targets[frame.rows.length].height.toFixed(5)
      else if (info.departingHeight) delete info.departingHeight
      info.drawnHeight = row?.height.toFixed(5) ?? ''
      info.drawnBusy = row?.busy?.toFixed(5) ?? ''
      info.drawnLuxury = row?.luxury?.toFixed(5) ?? ''
      info.drawnGrade = row?.grade?.toFixed(5) ?? ''
      info.clock = seconds.toFixed(3)
      info.vehicles = String(stats?.vehicles ?? 0)
      info.pedestrians = String(stats?.pedestrians ?? 0)
      info.entrances = String(stats?.entrances ?? 0)
      info.dividend = progress === undefined ? 'idle' : 'playing'
      if (progress !== undefined) info.progress = progress.toFixed(4)
      else if (info.progress) delete info.progress
      info.frames = String(++number)
      budget.sample(quick && lastQuick, elapsed, performance.now() - start, allowSmallBuffer)
      lastQuick = quick
      if (
        running &&
        settled &&
        !nav.drop &&
        stats &&
        !stats.vehicles &&
        !stats.pedestrians &&
        nav.view &&
        canRest(nav.view)
      ) {
        rest.wait(now, seconds, nav.view.scale, redraw)
        return
      }
      if (running || interacting || moving || recovery || retract < 1 || progress !== undefined)
        schedule()
    }
  }
  const census = () => {
    root.dataset.inView = String(nav.rows.length)
  }
  if (process.env.NODE_ENV !== 'production') root.addEventListener('city-census', census)
  redraw()
  return {
    update,
    dispose() {
      if (process.env.NODE_ENV !== 'production') root.removeEventListener('city-census', census)
      disposed = true
      if (process.env.NODE_ENV !== 'production') delete root.dataset.exterior
      resumeBacking()
      for (const layer of layers) {
        layer.removeEventListener('contextlost', unavailable)
        layer.removeEventListener('contextrestored', restored)
      }
      lost.clear()
      root.removeAttribute('aria-busy')
      rest.cancel()
      cancelLaunch()
      cancelAnimationFrame(ticket)
      resize.disconnect()
      stopWatchingPanel?.()
      actions()
      document.removeEventListener('visibilitychange', visibility)
      primer.clear()
      facades.dispose()
      for (const layer of [neighbourhood, refining])
        if (layer) layer.canvas.width = layer.canvas.height = 1
      base.canvas.width = skyline.canvas.width = 1
      if (!canvas.isConnected && first.ensureFirstPaint) canvas.width = 1
    },
  }
}
