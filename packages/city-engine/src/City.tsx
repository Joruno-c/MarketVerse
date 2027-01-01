import { districtFor } from './streetLife'
import { arrange, Labels, labelOrder, watchLabelPanel } from './labels'
import { createFinancialFX } from './FinancialFX'
import type { DividendFlight, MetricOverlay } from './financeLayers'
import type { Market, Quote } from '@marketverse/shared'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
// Only load the camera controller, not the entire collection of Drei helpers.
import { OrbitControls } from '@react-three/drei/core/OrbitControls.js'
import { bindCameraKeys, cameraHint } from './cameraKeys'
import {
  landmarkView,
  landmarkZoomLimit,
  portraitProjection,
  streetFocus,
  streetOffset,
  type PortraitFrame,
} from './landmarkView'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react'
import * as T from 'three'
import { cityBackground, createTowers } from './buildings'
import { pickedTower } from './instancePicker'
import { departureTrack, modelKey, TowerMotion } from './towerMotion'
import { peakLines } from './silhouette'
import { pitch, type Tower, type Grid } from './layout'
import { createStreets } from './streets'
import { createConstruction } from './construction'
import { buildSigns } from './signs'
import { createWeather, type Weather } from './weather'
import { MotionResolution, motionDensity } from './resolution'
import { photograph, type PhotoRequest } from './photograph'

export type CameraAction = 'in' | 'out' | 'rotate' | 'reset' | 'focus' | 'inspect'
export interface CityProps {
  focusSelected?: boolean
  onClearFocus?: () => void
  roam?: boolean
  watchIds?: readonly string[]
  quotes?: readonly Quote[]
  rememberView?: boolean
  /** A single diagnostic callback, only when an observation is pending. */
  settlement?: { current: (() => void) | undefined }
  /** Visible native WebViews may wait a long time for the first animation callback. */
  ensureFirstPaint?: boolean
  /** Local first-frame diagnostic, never called on subsequent draws. */
  firstLayer?: (
    name:
      | 'start'
      | 'layout'
      | 'blocks'
      | 'brushes'
      | 'coast'
      | 'pavedView'
      | 'asphalt'
      | 'paving'
      | 'gardens'
      | 'plots'
      | 'trees'
      | 'ground'
      | 'street'
      | 'towers'
      | 'effects'
      | 'fallback',
  ) => void
  viewKey?: string
  /** In the standalone architectural viewer, use the full available height. */
  study?: number
  plain?: boolean
  onTowerHover?: (id?: string, x?: number, y?: number) => void
  towers: Tower[]
  selected: string
  onSelect: (id: string) => void
  scene: string
  day: boolean
  reverse: boolean
  high: boolean
  reduced: boolean
  labels: boolean
  /** Combine the facade sign and active rank in a single label during inspection. */
  rooftopMark?: boolean
  /** Brief, optional line over the selected tower. Never included in photographs. */
  labelNews?: string
  cameraAction?: { action: CameraAction; modelView?: 'open' | 'close' | 'reset' }
  panel: boolean
  follow?: Grid & { height: number }
  construction?: { sites: Grid[]; crane?: Grid & { height: number } }
  /** Only animate removals between complete views of the same portfolio or replay track. */
  departureTrack?: string
  benchmark?: boolean
  weather?: Weather
  animated?: boolean
  photo?: boolean
  hideMarks?: boolean
  capture?: PhotoRequest
  adaptive?: boolean
  personal?: boolean
  motion?: { structure: number; crowd: number }
  labelLimit?: number
  showGrowth?: boolean
  /** Leave room above the tallest market-cap towers without resetting the orbit. */
  capView?: boolean
  /** Frame an explicitly focused solitary tower without changing its dimensions. */
  soloPortrait?: PortraitFrame
  /** Available street area between the quotation card and camera controls. */
  deskFrame?: PortraitFrame
  dividend?: DividendFlight
  overlay?: MetricOverlay
  onMove?: (id: string, to: Grid) => void
}
type Controls = ComponentRef<typeof OrbitControls>
const cameras = new Map<string, { eye: T.Vector3; to: T.Vector3; zoom: number }>()
const home = new T.Vector3(28, 37, 40)
const look = new T.Vector3(0, 3.9, 0)
const squareView = new T.Vector3(18, 35, 44)
const squareCenter = new T.Vector3(-pitch * 0.5, 4, -pitch * 0.5)
const studioCenter = new T.Vector3(-pitch * 0.5, 2.6, -pitch * 0.5)
const replayMotion = { structure: 0.17, crowd: 0.4 }
function Peak({ tower }: { tower: Tower }) {
  const key = modelKey([tower])
  const height = tower.peak!
  const points = useMemo(() => peakLines({ ...JSON.parse(key)[0], height }), [key, height])
  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <lineBasicMaterial transparent opacity={0.58} color="#b5dfff" depthWrite={false} />
    </lineSegments>
  )
}
function useRelease(group: T.Group) {
  useEffect(
    () => () => {
      group.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose()
          if (obj instanceof T.InstancedMesh) obj.dispose()
          for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
            material.map?.dispose()
            material.dispose()
          }
        }
      })
    },
    [group],
  )
}
function Ground({
  cells,
  radius,
  day,
  high,
  personal,
  theme,
  roadRef,
  climate,
}: {
  climate: ReturnType<typeof createWeather>
  roadRef: { current: T.Group | null }
  theme: Market | 'empire'
  cells: string
  radius: number
  day: boolean
  high: boolean
  personal: boolean
}) {
  const { group, parks } = useMemo(
    () => cityBackground(JSON.parse(cells), radius, day, personal, high, theme === 'HK'),
    [cells, radius, day, high, personal, theme],
  )
  const roads = useMemo(
    () => createStreets(radius, parks, day, high, theme),
    [parks, radius, day, high, theme],
  )
  useLayoutEffect(() => {
    roadRef.current = roads
    return () => {
      roadRef.current = null
    }
  }, [roads, roadRef])
  useLayoutEffect(() => climate.shade(roads), [climate, roads])
  useRelease(group)
  useRelease(roads)
  return (
    <>
      <primitive object={group} />
      <primitive object={roads} />
    </>
  )
}
function Marker({ t, valid = true }: { t: Grid; valid?: boolean }) {
  return (
    <group position={[t.x * pitch, 0.06, t.z * pitch]}>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation-y={(i * Math.PI) / 2}>
          <mesh position={[0, 0, 1.6]}>
            <boxGeometry args={[3.25, 0.05, 0.06]} />
            <meshBasicMaterial color={valid ? '#A7D7FF' : '#ff3344'} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 1.6]}>
            <boxGeometry args={[3.3, 0.04, 0.25]} />
            <meshBasicMaterial
              color={valid ? '#399eff' : 'red'}
              transparent
              opacity={0.45}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

type ViewProps = CityProps & { el: RefObject<HTMLDivElement | null>; priority: Tower[] }
function Scene(props: ViewProps) {
  const {
    towers,
    selected,
    scene,
    panel,
    day,
    high,
    reverse,
    reduced,
    el,
    onSelect,
    onMove,
    onTowerHover,
    onClearFocus,
    cameraAction,
    personal,
    benchmark,
    labels,
  } = props
  const {
    photo,
    weather = 'clear',
    animated = true,
    hideMarks = false,
    adaptive = true,
    capture,
    motion,
    labelLimit,
    showGrowth,
  } = props
  const { camera, size, gl, invalidate, setDpr } = useThree()
  const roads = useRef<T.Group | null>(null)
  const effects = useMemo(() => createFinancialFX(), [])
  useRelease(effects.group)
  const climate = useMemo(() => createWeather(weather, day, high), [weather, day, high])
  useEffect(() => climate.dispose, [climate])
  const running = animated && !reduced && !benchmark
  const seconds = useRef(0)
  const streetTime = useRef(0)
  const captured = useRef<PhotoRequest | undefined>(undefined)
  const lastLabel = useRef('')
  useLayoutEffect(() => {
    if (!el.current || !labels || photo) return
    return watchLabelPanel(el.current, () => {
      lastLabel.current = ''
      invalidate()
    })
  }, [el, showGrowth, panel, props.capView, labels, photo, invalidate])
  const quality = useMemo(() => new MotionResolution(), [])
  useEffect(() => {
    if (!running) return
    // Ambient motion has a finite refresh budget. Camera input always wakes the canvas.
    const timer = setInterval(
      () => {
        if (!document.hidden) invalidate()
      },
      1000 / (high ? 24 : 18),
    )
    return () => clearInterval(timer)
  }, [running, invalidate, high])
  useLayoutEffect(() => {
    lastLabel.current = ''
    invalidate()
  }, [
    labels,
    labelLimit,
    props.labelNews,
    showGrowth,
    props.watchIds,
    props.roam,
    props.focusSelected,
    props.dividend,
    props.overlay,
    towers,
    selected,
    capture,
    photo,
    climate,
    high,
    invalidate,
  ])
  const cam = camera as T.OrthographicCamera
  const controls = useRef<Controls>(null)
  const [focus, setFocus] = useState({ x: 0, z: 0, far: false })
  const [drop, setDrop] = useState<(Grid & { valid: boolean }) | null>(null)
  const model = modelKey(towers)
  const picked = high && selected ? towers.find((t) => t.id === selected) : undefined
  const facadeKey =
    picked?.kind === 'stock' && (props.capView || picked.siteStudy) ? modelKey([picked]) : ''
  // Follow the selected *rest* model, not quotes, rotation or the frustum.
  // Reuse the sheet when the chunk set changes. A late import can never
  // install one company's surface on its successor.
  const sheet = useRef<
    { key: string; day: boolean; reverse: boolean; texture: T.CanvasTexture } | undefined
  >(undefined)
  useEffect(() => {
    if (!facadeKey) return
    let active = true
    void import('./streetSheet')
      .then(({ streetSheet }) => {
        if (!active) return
        const texture = streetSheet(facadeKey, day, reverse)
        if (texture) {
          sheet.current = { key: facadeKey, day, reverse, texture }
          invalidate()
        }
      })
      .catch(() => {
        // A blocked optional chunk still leaves the original materials usable.
        if (active) invalidate()
      })
    return () => {
      active = false
      sheet.current?.texture.dispose()
      sheet.current = undefined
    }
  }, [facadeKey, day, reverse, invalidate])
  const decorate = !!facadeKey
  const geometry = useMemo(
    () =>
      createTowers(
        JSON.parse(model),
        selected,
        day,
        reverse,
        high,
        focus,
        focus.far,
        props.focusSelected,
        decorate,
      ),
    [model, selected, day, reverse, high, focus, props.focusSelected, decorate],
  )
  useRelease(geometry)
  useEffect(() => {
    const root = el.current
    if (process.env.NODE_ENV === 'production' || !root) return
    const census = () => {
      root.dataset.inView = String(geometry.userData.inView())
    }
    root.addEventListener('city-census', census)
    return () => root.removeEventListener('city-census', census)
  }, [el, geometry])
  const badges = JSON.stringify(
    towers.map((t) => [t.symbol, t.name ?? t.symbol, t.kind, t.id, t.market]),
  )
  const signs = useMemo(() => buildSigns(JSON.parse(badges)), [badges])
  useEffect(() => signs.dispose, [signs])
  // Keep outgoing geometry out of hit testing and labels. A newly occupied plot
  // must never contain both the previous building and its replacement.
  const frame = useMemo(() => new TowerMotion(), [])
  const [leaving, setLeaving] = useState(frame.leaving)
  const departing = useMemo(() => {
    const rows = new TowerMotion()
    rows.retarget('departure', leaving, false, true)
    return rows
  }, [leaving])
  const departures = useMemo(
    () =>
      leaving.length
        ? createTowers(JSON.parse(modelKey(leaving)), '', day, reverse, high, { x: 0, z: 0 }, false)
        : new T.Group(),
    [leaving, day, reverse, high],
  )
  useRelease(departures)
  const staging = props.construction
  const building = Boolean(staging)
  const track = departureTrack(props)
  useLayoutEffect(() => {
    frame.retarget(scene, towers, !!personal, reduced, track)
    setLeaving(frame.leaving)
    invalidate()
  }, [frame, towers, scene, reduced, personal, track, invalidate])
  const target = towers.find((t) => t.id === selected)
  const worksite = useMemo(
    () => (staging ? createConstruction(staging.sites, towers, staging.crane, day) : new T.Group()),
    [staging, towers, day],
  )
  useRelease(worksite)
  const district = staging?.sites ?? towers
  const radius = Math.max(
    8,
    Math.max(0, ...district.map((t) => Math.max(Math.abs(t.x), Math.abs(t.z)))) + 2,
  )
  const cells = JSON.stringify(district.map(({ x, z }) => ({ x, z })))
  const square = showGrowth && towers.length === 4
  const compactStudy = square && panel && size.width <= 800 && size.height > 500
  const aim = square ? (props.plain ? studioCenter : squareCenter) : look
  const eyeHome = square ? squareView : home
  const marketSpan = props.study || (props.capView ? (size.height < 500 ? 34 : 26) : 24.5)
  const freeStreet = props.capView && !panel
  const capOffset = props.capView
    ? size.height * (freeStreet ? streetOffset(size.height) : 0.065)
    : 0
  const slot = useMemo(
    () => portraitProjection(props.soloPortrait ?? props.deskFrame, size.width, size.height),
    [props.soloPortrait, props.deskFrame, size.width, size.height],
  )
  const baseline =
    slot?.baseline ??
    Math.max(
      freeStreet ? 1 : 10,
      Math.min(
        compactStudy
          ? (size.height - 350) / 14
          : size.height /
              (square ? (props.plain ? 13.9 : 18.75) : building ? 22 : personal ? 19 : marketSpan),
        (size.width - (panel && size.width > 800 ? 300 : 0)) /
          (props.study ? 6.5 : square ? 12.5 : 18),
      ),
    )
  const maxZoom =
    baseline *
    (props.capView && props.towers.length === 1 && !props.soloPortrait ? landmarkZoomLimit : 2.8)
  const tween = useRef<{ to: T.Vector3; eye: T.Vector3; zoom: number } | null>(null)
  const start = useRef(true)
  useLayoutEffect(() => {
    cam.setViewOffset(
      size.width,
      size.height,
      slot
        ? size.width * 0.5 - slot.cx
        : panel && size.width > 800
          ? Math.min(170, size.width * 0.14)
          : 0,
      slot
        ? size.height * 0.5 - slot.cy
        : compactStudy
          ? 8
          : building
            ? size.height * (size.width <= 800 ? 0.104 : 0.056)
            : size.width <= 800 && panel
              ? size.height * (personal ? 0.141 : 0.08) - capOffset
              : -capOffset,
      size.width,
      size.height,
    )
    cam.updateProjectionMatrix()
    invalidate()
  }, [cam, size, panel, invalidate, personal, building, compactStudy, capOffset, slot])
  const lastView = useRef<{ scene: string; baseline: number; aim: T.Vector3 } | undefined>(
    undefined,
  )
  const lastCommand = useRef(cameraAction)
  // A temporary, equal-height model may occupy the same canvas. Keep the
  // street framing in memory only, with zoom relative to the viewport.
  const streetCamera = useRef<
    { key: string; id: string; to: T.Vector3; eye: T.Vector3; zoom: number } | undefined
  >(undefined)
  useLayoutEffect(() => {
    const c = controls.current
    if (!c) return
    const newScene = start.current
    const act = newScene ? 'reset' : cameraAction?.action
    if (!newScene && lastCommand.current === cameraAction) return
    start.current = false
    lastCommand.current = cameraAction
    // Flush residual orbit inertia before starting an explicit camera command.
    c.enableDamping = false
    c.update()
    c.enableDamping = !reduced
    const eye = cam.position.clone().sub(c.target)
    const to = c.target.clone()
    let zoom = cam.zoom
    const model = props.capView && !newScene ? cameraAction?.modelView : undefined
    if (model === 'open' && props.selected) {
      streetCamera.current = {
        key: props.viewKey ?? scene,
        id: props.selected,
        to: to.clone(),
        eye: eye.clone(),
        zoom: zoom / baseline,
      }
    }
    if (model === 'reset') eye.copy(eyeHome)
    if (act === 'reset') {
      eye.copy(eyeHome)
      to.copy(aim)
      if (props.study) to.y = (props.study - 3) * 0.45
      zoom = baseline
    }
    if (act === 'focus' && target) to.set(target.x * pitch, target.height * 0.41, target.z * pitch)
    if (
      target &&
      ((towers.length === 1 &&
        ((act === 'inspect' && props.capView) || (act === 'focus' && props.soloPortrait))) ||
        (act === 'focus' && props.deskFrame))
    ) {
      const portrait = props.deskFrame
        ? streetFocus(target.height)
        : landmarkView(target.height, !!props.soloPortrait)
      const angle = Math.atan2(eye.x, eye.z)
      const run = eye.length() * Math.cos(portrait.tilt)
      eye.set(run * Math.sin(angle), run * Math.tan(portrait.tilt), run * Math.cos(angle))
      to.set(target.x * pitch, portrait.aim, target.z * pitch)
      zoom = baseline * portrait.zoom
    } else if (act === 'inspect' && target) {
      // Look down the street diagonal to expose the base without moving the lot.
      const angle = Math.atan2(eye.x, eye.z)
      const lateral = eye.length() * 0.34
      eye.set(lateral * Math.sin(angle), lateral * 2.765, lateral * Math.cos(angle))
      to.set(target.x * pitch, target.height * 0.41, target.z * pitch)
      zoom = Math.min(
        baseline * 2.4,
        Math.max(baseline, (size.height * 0.72) / (5.8 + target.height * 0.33)),
      )
    }
    if (act === 'rotate') eye.applyAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 4)
    if (act === 'in' || act === 'out')
      zoom = T.MathUtils.clamp(zoom * (act === 'in' ? 1.28 : 1 / 1.28), baseline * 0.58, maxZoom)
    if (model === 'close') {
      const stored = streetCamera.current
      if (stored && stored.key === (props.viewKey ?? scene) && stored.id === props.selected) {
        to.copy(stored.to)
        eye.copy(stored.eye)
        zoom = stored.zoom * baseline
      }
      streetCamera.current = undefined
    }
    if (newScene || reduced) {
      cam.position.copy(eye).add(to)
      c.target.copy(to)
      cam.zoom = zoom
      cam.updateProjectionMatrix()
      c.update()
      tween.current = null
    } else tween.current = { to, eye, zoom }
    invalidate()
  }, [
    cameraAction,
    cam,
    baseline,
    maxZoom,
    target,
    reduced,
    invalidate,
    aim,
    eyeHome,
    size.height,
    props.study,
    props.capView,
    props.soloPortrait,
    props.deskFrame,
    props.selected,
    props.viewKey,
    scene,
    towers.length,
  ])
  useLayoutEffect(() => {
    const c = controls.current
    if (!c) return
    // Keep the existing composition when the HUD goes away or the screen rotates.
    // Only changing city should reset the orbit and the point of interest.
    const previous = lastView.current
    lastView.current = { scene, baseline, aim }
    if (previous?.scene === scene && previous.aim === aim) {
      if (previous.baseline === baseline) return
      const factor = baseline / previous.baseline
      cam.zoom *= factor
      if (tween.current) tween.current.zoom *= factor
      cam.updateProjectionMatrix()
      invalidate()
      return
    }
    const remembered =
      !previous && props.rememberView && !cameraAction
        ? cameras.get(props.viewKey ?? scene)
        : undefined
    if (remembered) {
      c.target.copy(remembered.to)
      cam.position.copy(remembered.eye).add(c.target)
      cam.zoom = baseline * remembered.zoom
      cam.updateProjectionMatrix()
      tween.current = null
      c.update()
      invalidate()
      return
    }
    const to = aim.clone()
    let opening = eyeHome
    let initialZoom = baseline
    if (props.study) to.y = (props.study - 3) * 0.45
    if (cameraAction?.action === 'focus' && target) {
      if (slot) {
        const portrait = props.deskFrame
          ? streetFocus(target.height)
          : landmarkView(target.height, true)
        const angle = Math.atan2(eyeHome.x, eyeHome.z)
        const run = eyeHome.length() * Math.cos(portrait.tilt)
        opening = new T.Vector3(
          run * Math.sin(angle),
          run * Math.tan(portrait.tilt),
          run * Math.cos(angle),
        )
        to.set(target.x * pitch, portrait.aim, target.z * pitch)
        initialZoom *= portrait.zoom
      } else to.set(target.x * pitch, target.height * 0.41, target.z * pitch)
    }
    if (el.current) el.current.dataset.ready = 'false'
    if (reduced || benchmark || !el.current?.dataset.camera) {
      c.target.copy(to)
      cam.position.copy(opening).add(to)
      cam.zoom = initialZoom
      cam.updateProjectionMatrix()
      c.update()
      tween.current = null
    } else tween.current = { to, eye: opening, zoom: initialZoom }
    invalidate()
  }, [
    scene,
    baseline,
    cam,
    invalidate,
    el,
    reduced,
    benchmark,
    target,
    cameraAction,
    aim,
    eyeHome,
    props.rememberView,
    props.viewKey,
    props.study,
    props.deskFrame,
    slot,
  ])

  const anchor = props.follow
  useLayoutEffect(() => {
    const c = controls.current
    if (!anchor || !c) return
    const to = new T.Vector3(anchor.x * pitch, Math.max(2, anchor.height * 0.44), anchor.z * pitch)
    const eye = cam.position.clone().sub(c.target)
    if (reduced) {
      c.target.copy(to)
      cam.position.copy(eye).add(to)
      c.update()
      tween.current = null
    } else tween.current = { to, eye, zoom: cam.zoom }
    invalidate()
  }, [anchor, cam, invalidate, reduced])
  const pointer = useRef<
    { x: number; y: number; id?: string; pointerId: number; moved: boolean } | undefined
  >(undefined)
  useEffect(() => {
    const canvas = gl.domElement
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', cameraHint)
    return bindCameraKeys(canvas, (dx, dy) => {
      const c = controls.current
      if (!c?.enabled || pointer.current) return
      tween.current = null
      const eye = cam.position.clone().sub(c.target)
      const yaw = Math.atan2(eye.x, eye.z)
      const vertical = Math.max(0.15, eye.y / eye.length())
      const u = dx / cam.zoom,
        v = dy / (cam.zoom * vertical)
      const shift = new T.Vector3(
        u * Math.cos(yaw) + v * Math.sin(yaw),
        0,
        -u * Math.sin(yaw) + v * Math.cos(yaw),
      )
      cam.position.add(shift)
      c.target.add(shift)
      c.update()
      invalidate()
    })
  }, [gl, cam, invalidate, scene])
  useEffect(() => {
    pointer.current = undefined
    setDrop(null)
  }, [scene])
  useEffect(() => {
    const canvas = gl.domElement,
      c = controls.current!
    if (photo) {
      c.enabled = true
      canvas.style.cursor = 'move'
      return () => {
        c.enabled = true
        canvas.style.cursor = ''
      }
    }
    const ray = new T.Raycaster()
    const cursor = new T.Vector2()
    const ground = new T.Vector3()
    const plane = new T.Plane(new T.Vector3(0, 1, 0), 0)
    const pick = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      ray.setFromCamera(
        cursor.set(
          ((ev.clientX - r.left) / r.width) * 2 - 1,
          1 - 2 * ((ev.clientY - r.top) / r.height),
        ),
        cam,
      )
      const hits = ray.intersectObjects(
        hideMarks ? geometry.children : [...geometry.children, signs.mesh],
        false,
      )
      return pickedTower(hits, props.focusSelected ? selected : undefined)
    }
    let down = pointer.current
    if (onMove && down?.id) c.enabled = false
    const begin = (ev: PointerEvent) => {
      if (ev.button !== 0 || ev.shiftKey || ev.ctrlKey || ev.metaKey) return
      if (!ev.isPrimary) {
        if (down) down.moved = true
        return
      }
      onTowerHover?.()
      pointer.current = down = {
        x: ev.clientX,
        y: ev.clientY,
        id: pick(ev),
        pointerId: ev.pointerId,
        moved: false,
      }
      // A pan can end over a toolbar or outside the canvas. Always receive
      // its release, otherwise the stale pointer blocks subsequent key pans.
      canvas.setPointerCapture(ev.pointerId)
      if (onMove && down.id) c.enabled = false
    }
    const place = () => {
      const pos = ray.ray.intersectPlane(plane, ground)
      if (!pos) return
      const x = Math.round(pos.x / pitch),
        z = Math.round(pos.z / pitch)
      return {
        x,
        z,
        valid:
          Math.max(Math.abs(x), Math.abs(z)) <= radius - 2 &&
          !towers.some((t) => t.id !== down?.id && t.x === x && t.z === z),
      }
    }
    const move = (ev: PointerEvent) => {
      if (down) {
        if (ev.pointerId !== down.pointerId) return
        if (Math.hypot(down.x - ev.clientX, down.y - ev.clientY) >= 6) down.moved = true
      }
      if (ev.buttons && !(onMove && down?.id)) return
      const id = pick(ev)
      if (ev.pointerType === 'mouse' && !down) onTowerHover?.(id, ev.clientX, ev.clientY)
      canvas.style.cursor = id ? (onMove ? 'move' : 'pointer') : 'grab'
      if (onMove && down?.id) {
        // Pointer samples can stay on one plot for many frames. Keep the
        // preview stable until the target cell or its occupancy changes.
        const next = place() ?? null
        setDrop((last) =>
          last?.x === next?.x && last?.z === next?.z && last?.valid === next?.valid ? last : next,
        )
      }
    }
    const end = (ev: PointerEvent) => {
      if (!down || ev.pointerId !== down.pointerId) return
      c.enabled = true
      setDrop(null)
      const id = pick(ev)
      if (ev.type === 'pointerup') {
        if (!down.moved && Math.hypot(down.x - ev.clientX, down.y - ev.clientY) < 6) {
          if (id && id === down.id) onSelect(id)
          else if (!id && !down.id) onClearFocus?.()
        } else if (down.id && onMove) {
          const p = place()
          if (p?.valid) onMove(down.id, { x: p.x, z: p.z })
        }
      }
      pointer.current = down = undefined
    }
    canvas.addEventListener('pointerdown', begin, true)
    const leaveTower = () => onTowerHover?.()
    canvas.addEventListener('pointerleave', leaveTower)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
    canvas.addEventListener('lostpointercapture', end)
    return () => {
      c.enabled = true
      canvas.removeEventListener('pointerdown', begin, true)
      canvas.removeEventListener('pointerleave', leaveTower)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', end)
      canvas.removeEventListener('pointercancel', end)
      canvas.removeEventListener('lostpointercapture', end)
    }
  }, [
    gl,
    cam,
    geometry,
    props.focusSelected,
    selected,
    onSelect,
    onMove,
    towers,
    radius,
    signs,
    photo,
    hideMarks,
    onClearFocus,
    onTowerHover,
  ])
  useFrame((state, delta) => {
    const c = controls.current,
      root = el.current
    if (!c || !root) return
    const move = tween.current
    if (move) {
      const a = 1 - Math.exp(-Math.min(0.12, delta) * 12)
      const to = move.eye.clone().add(move.to)
      cam.position.lerp(to, a)
      c.target.lerp(move.to, a)
      cam.zoom += (move.zoom - cam.zoom) * a
      if (cam.position.distanceTo(to) + Math.abs(cam.zoom - move.zoom) < 0.015) {
        cam.position.copy(to)
        c.target.copy(move.to)
        cam.zoom = move.zoom
        tween.current = null
      }
      cam.updateProjectionMatrix()
      c.update()
      invalidate()
    }
    const limitPan = pitch * (radius - 1)
    const bounded = c.target.clone().clampScalar(-limitPan, limitPan)
    if (!bounded.equals(c.target)) {
      cam.position.add(bounded.clone().sub(c.target))
      c.target.copy(bounded)
    }
    if (props.rememberView && !photo && !tween.current) {
      const saved = cameras.get(props.viewKey ?? scene) ?? {
        eye: new T.Vector3(),
        to: new T.Vector3(),
        zoom: 1,
      }
      saved.to.copy(c.target)
      saved.eye.copy(cam.position).sub(c.target)
      saved.zoom = cam.zoom / baseline
      const key = props.viewKey ?? scene
      if (cameras.size >= 32 && !cameras.has(key)) cameras.delete(cameras.keys().next().value!)
      cameras.set(key, saved)
    }
    const view = cam
    const center = c.target
    const x = Math.round(center.x / (pitch * 3)) * 3,
      z = Math.round(center.z / (pitch * 3)) * 3,
      far = cam.zoom < baseline * 0.69
    if (x !== focus.x || z !== focus.z || far !== focus.far) setFocus({ x, z, far })
    view.updateMatrixWorld()
    if (running && !document.hidden) {
      const elapsed = Math.min(delta, 0.125)
      seconds.current += elapsed
      streetTime.current += elapsed * (props.roam === false && !photo ? 0.78 : 1)
    }
    climate.update(view, seconds.current)
    const moving = frame.tick(
      Math.min(delta, 0.25),
      motion ?? (building ? replayMotion : undefined),
    )
    roads.current?.userData.update?.(streetTime.current, view, running, frame)
    if (frame.collapse < 1 && departures.userData.load) {
      frame.advanceDeparture(Math.min(0.085, delta))
      departing.retract(leaving, frame.collapse)
      departures.userData.load(view, departing)
      if (frame.collapse === 1) setLeaving(frame.leaving)
      invalidate()
    }
    geometry.userData.load(view, frame)
    const ink = sheet.current
    const activeSheet =
      ink && ink.key === facadeKey && ink.day === day && ink.reverse === reverse
        ? ink.texture
        : null
    geometry.userData.paint?.(activeSheet)
    if (process.env.NODE_ENV !== 'production') {
      if (activeSheet && root.dataset.exterior !== selected) root.dataset.exterior = selected
      else if (!activeSheet && root.dataset.exterior) delete root.dataset.exterior
    }
    const overlay = photo || building ? undefined : props.overlay
    const ad = frame.byId.get(selected)
    effects.update(
      ad,
      overlay,
      seconds.current,
      day,
      root.querySelector<HTMLElement>('.vwap-flag'),
      view,
      size.width,
      size.height,
      props.soloPortrait ?? props.deskFrame,
    )
    const t = effects.payment(!photo && running ? props.dividend : undefined, frame.byId, view)
    if (t !== undefined) invalidate()
    const stage = t === undefined ? 'idle' : 'playing'
    if (root.dataset.dividend !== stage) root.dataset.dividend = stage
    if (t !== undefined) root.dataset.progress = t.toFixed(4)
    else if (root.dataset.progress) delete root.dataset.progress
    if (moving) invalidate()
    if (!hideMarks)
      signs.place(
        view,
        frame.rows,
        selected,
        frame.version,
        props.focusSelected || props.roam,
        cam.zoom < baseline * 0.83,
      )
    const signature = [...view.position.toArray(), cam.zoom].map((n) => n.toFixed(4)).join(',')
    // Don't adapt the reference benchmark or a photographer's viewfinder.
    const tier = quality.update(
      performance.now(),
      delta,
      signature,
      !benchmark && adaptive && !photo,
    )
    const density = motionDensity(
      tier,
      high,
      window.devicePixelRatio,
      Math.min(size.width, size.height),
    )
    if (gl.getPixelRatio() !== density) setDpr(density)
    if (tier) invalidate()
    if (capture && captured.current !== capture) {
      const ready =
        Math.abs(root.clientWidth - size.width) < 1 &&
        Math.abs(root.clientHeight - size.height) < 1 &&
        !tween.current
      if (!ready) invalidate()
      else {
        captured.current = capture
        photograph(gl, state.scene, view, size, capture)
      }
    }
    gl.render(state.scene, view)
    root.toggleAttribute('data-moving', !!(tier || move) && !benchmark)
    root.dataset.camera = signature
    root.dataset.calls = String(gl.info.render.calls)
    root.dataset.triangles = String(gl.info.render.triangles)
    root.dataset.ready = 'true'
    const settled = !tier && !moving && frame.collapse === 1 && !tween.current
    root.dataset.settled = String(settled)
    if (settled) props.settlement?.current?.()
    if (frame.collapse < 1 && departing.rows.length)
      root.dataset.departingHeight = departing.rows[0].height.toFixed(5)
    else if (root.dataset.departingHeight) delete root.dataset.departingHeight
    const row = frame.byId.get(selected)
    root.dataset.drawnHeight = row?.height.toFixed(5) ?? ''
    root.dataset.drawnBusy = row?.busy?.toFixed(5) ?? ''
    root.dataset.drawnLuxury = row?.luxury?.toFixed(5) ?? ''
    root.dataset.drawnGrade = row?.grade?.toFixed(5) ?? ''
    const traffic = roads.current?.userData.traffic
    root.dataset.vehicles = String(traffic?.vehicles ?? 0)
    root.dataset.pedestrians = String(traffic?.pedestrians ?? 0)
    root.dataset.entrances = String(traffic?.entrances ?? 0)
    root.dataset.clock = seconds.current.toFixed(3)
    if (!labels || photo || props.dividend) return
    const labelKey =
      signature +
      '_' +
      size.width +
      '_' +
      size.height +
      '_' +
      frame.version +
      '_' +
      panel +
      '_' +
      capOffset +
      (showGrowth ? '_' + frame.busyVersion : '')
    if (lastLabel.current === labelKey) return
    lastLabel.current = labelKey
    const v = new T.Vector3()
    arrange(
      root,
      props,
      props.priority,
      frame,
      size,
      (t, height) => {
        v.set(t.x * pitch, height + (t.id === selected ? 1.52 : 0.68), t.z * pitch).project(cam)
        return { anchorX: ((v.x + 1) * size.width) / 2, anchorY: ((1 - v.y) * size.height) / 2 }
      },
      undefined,
      cam.zoom / baseline,
    )
  }, 1)
  return (
    <>
      <primitive object={climate.fog} attach="fog" />
      <primitive object={climate.group} />
      <color
        attach="background"
        args={[props.plain ? (day ? '#d3dfe8' : '#152537') : climate.fog.color]}
      />
      {props.plain ? (
        <gridHelper args={[80, 80, day ? '#bccad6' : '#24364b', day ? '#c8d6e2' : '#1d3042']} />
      ) : (
        <Ground
          roadRef={roads}
          climate={climate}
          theme={districtFor(scene, personal)}
          cells={cells}
          radius={radius}
          day={day}
          high={high}
          personal={!!personal}
        />
      )}
      <primitive object={geometry} />
      <primitive object={effects.group} />
      {!photo && target && target.peak !== undefined && target.peak > target.height && (
        <Peak tower={target} />
      )}
      {building && <primitive object={worksite} />}
      {!!leaving.length && <primitive object={departures} />}
      <primitive object={signs.mesh} visible={!hideMarks} />
      {!photo &&
        target &&
        props.overlay?.volatility === undefined &&
        props.overlay?.turnover === undefined && <Marker t={target} />}
      {drop && <Marker t={drop} valid={drop.valid} />}
      <OrbitControls
        ref={controls}
        mouseButtons={{ LEFT: T.MOUSE.PAN, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.PAN }}
        enableDamping={!reduced}
        dampingFactor={0.16}
        zoomSpeed={0.85}
        maxZoom={maxZoom}
        minZoom={baseline * 0.58}
        screenSpacePanning={false}
        minPolarAngle={0.25}
        maxPolarAngle={1.35}
        onStart={() => {
          tween.current = null
        }}
        autoRotate={benchmark}
        autoRotateSpeed={1.3}
      />
    </>
  )
}

export default function WebCity(props: CityProps & { onLost: () => void }) {
  const { selected, towers, benchmark } = props
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = el.current!
    root.addEventListener('webglcontextlost', props.onLost, true)
    return () => root.removeEventListener('webglcontextlost', props.onLost, true)
  }, [props.onLost])
  const priority = useMemo(
    () => labelOrder(towers, selected, props.watchIds),
    [towers, selected, props.watchIds],
  )
  return (
    <div
      className="city"
      ref={el}
      data-testid="city"
      data-renderer="webgl"
      data-other-opacity={props.focusSelected ? 0.5 : 1}
      data-volatility={props.photo ? undefined : props.overlay?.volatility}
      data-vwap={props.photo ? undefined : props.overlay?.vwapHeight}
      data-turnover={props.photo ? undefined : props.overlay?.turnover}
      data-count={towers.length}
      data-view="city"
      data-weather={props.weather ?? 'clear'}
    >
      <Canvas
        orthographic
        resize={{ debounce: 0 }}
        camera={{ near: 0.1, far: 180, position: [28, 35.45, 40] }}
        key={props.high ? 'quality' : 'performance'}
        dpr={props.high ? [1, 1.65] : 0.72}
        gl={{ antialias: props.high, alpha: false }}
        flat
        frameloop={benchmark ? 'always' : 'demand'}
      >
        <Scene {...props} el={el} priority={priority} />
      </Canvas>
      {props.overlay?.vwapLabel && !props.photo && props.labels && (
        <div aria-hidden="true" className="vwap-flag">
          {props.overlay.vwapLabel}
        </div>
      )}
      <Labels props={props} priority={priority} />
    </div>
  )
}
