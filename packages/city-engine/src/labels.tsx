import { useMemo } from 'react'
import { drawMark } from './marks'
import type { CityProps } from './City'
import type { Tower } from './layout'
import type { TowerMotion } from './towerMotion'

// Paint only visible close-ups. Keep no per-company canvas or remote image
// request when a market has hundreds of offscreen listings.
function markLabel(button: HTMLElement, t: Tower) {
  const mark = button.querySelector<HTMLElement>('.label-mark')
  if (!mark || mark.style.backgroundImage) return
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 40
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  drawMark(ctx, t.symbol, t.name ?? t.symbol, 0, 0, 40, t.kind, t.id, t.market)
  mark.style.backgroundImage = 'url(' + canvas.toDataURL() + ')'
}
export function labelOrder(towers: Tower[], selected: string, watchIds?: readonly string[]) {
  // Prefer central blocks, even if a distant tower has a higher nominal price.
  const stars = new Set(watchIds)
  const score = (t: Tower) => (stars.has(t.id) ? 1000 : 0) - Math.hypot(t.x, t.z)
  return [...towers].sort((a, b) =>
    a.id === selected ? -1 : b.id === selected ? 1 : score(b) - score(a),
  )
}

function readout(t: Tower) {
  return (
    '高 ' +
    t.height.toFixed(2) +
    ' · 活动 ' +
    (t.busy === undefined ? '—' : Math.round(t.busy * 100) + '%')
  )
}

export function measureControls(root: HTMLElement) {
  // Reserve only the actual screen area occupied by floating controls.
  const bounds = root.getBoundingClientRect()
  const boxes = Array.from(
    root.parentElement?.querySelectorAll(
      '.city-title,.stress,.legend,.detail,.camera,.time-dock,.replay-heading,.drawer-btn,.lab-heading,.lab-panel,.lab-strip,.at-tools,.at-zone,.lm-heading,.lm-toggle,.lm-dock',
    ) ?? [],
    (node) => node.getBoundingClientRect(),
  )
  const flag = root.querySelector<HTMLElement>('.vwap-flag')
  if (flag?.style.visibility === 'visible') boxes.push(flag.getBoundingClientRect())
  return { bounds, boxes }
}

// Floating controls can change size without moving the camera or resizing
// the city. Wake even a reduced-motion view.
export function watchLabelPanel(root: HTMLElement, refresh: () => void) {
  const panels = root.parentElement?.querySelectorAll(
    '.city-title,.detail,.camera,.lab-panel,.lm-heading,.lm-toggle,.lm-dock',
  )
  if (!panels?.length) return
  const observer = new ResizeObserver(refresh)
  panels.forEach((panel) => observer.observe(panel))
  return () => observer.disconnect()
}

// Labels start hidden in CSS. Only buttons displayed on the preceding frame
// can need hiding. Track elements, not slots, since selection reorders them.
const visibleLabels = new WeakMap<Element, Set<HTMLElement>>()

export function arrange(
  root: HTMLElement,
  props: CityProps,
  priority: Tower[],
  frame: TowerMotion,
  size: { width: number; height: number },
  project: (t: Tower, height: number) => { anchorX: number; anchorY: number },
  controls?: ReturnType<typeof measureControls>,
  zoom = 1,
) {
  const { personal, labelLimit, showGrowth, selected } = props
  const square = showGrowth && priority.length === 4
  const compactStudy = square && props.panel && size.width <= 800 && size.height > 500
  const layer = root.querySelector('.city-labels')
  if (!layer) return
  const { bounds, boxes } = controls ?? measureControls(root)
  const level = !showGrowth && !personal && props.quotes?.length ? labelTier(zoom) : 'market'
  if (typeof HTMLElement !== 'undefined' && layer instanceof HTMLElement) layer.dataset.zoom = level
  const districts = new Set<string>()
  const used: { x: number; y: number; half: number }[] = []
  const limit = labelLimit ?? (size.width > 1080 ? 10 : 5)
  const previous = visibleLabels.get(layer)
  const current = new Set<HTMLElement>()
  // Protect the full selected silhouette, including when its rooftop label
  // itself was clipped out of view. Both cameras use the same label offset.
  // Give an automatically framed single quote the same label clearance,
  // without fading the street or pretending the user selected a tower.
  const focus = props.focusSelected || props.soloPortrait ? frame.byId.get(selected) : undefined
  const roof = focus && project(focus, focus.height)
  const base = focus && project(focus, -1.52)
  if (root.dataset) {
    const center =
      roof && base
        ? [(roof.anchorX + base.anchorX) / 2, (roof.anchorY + base.anchorY) / 2]
            .map((n) => n.toFixed(2))
            .join(',')
        : ''
    if (root.dataset.focusCenter !== center) root.dataset.focusCenter = center
  }
  const guard =
    focus && roof && base
      ? Math.max(30, ((base.anchorY - roof.anchorY) / (focus.height + 1.52)) * focus.width)
      : 0
  for (let i = 0; i < priority.length && used.length < limit; i++) {
    const t = priority[i]
    if (props.roam && t.id !== selected) continue
    if (level === 'district' && districts.has(t.sector)) continue
    const drawn = frame.byId.get(t.id) ?? t
    const height = drawn.height
    const { anchorX, anchorY } = project(t, height)
    const half =
      level === 'district'
        ? Math.min(90, 24 + t.sector.length * 7)
        : level === 'symbol'
          ? 26 + t.symbol.length * 4.25
          : level === 'quote'
            ? 94 + t.symbol.length * 4.25
            : showGrowth
              ? compactStudy
                ? 58
                : t.id === selected
                  ? 68
                  : 61
              : 30 +
                t.symbol.length * 4.25 +
                (t.id === selected ? (props.rooftopMark ? 29 : 15) : 5)
    const news = t.id === selected && !!props.labelNews
    const fits = (px: number, py: number, extra = false) => {
      const radius = extra ? Math.max(half, 80) : half
      if (
        roof &&
        base &&
        t.id !== selected &&
        Math.abs(px - roof.anchorX) < guard + radius &&
        py + 15 > roof.anchorY &&
        py - 40 < base.anchorY + guard * 0.4
      )
        return false
      if (!(
        px > radius &&
        px < size.width - radius &&
        py > (extra ? 70 : 52) &&
        py < size.height - 26
      ))
        return false
      const xView = px + bounds.left,
        yView = py + bounds.top
      const covered = boxes.some(
        (box) =>
          box.width > 0 &&
          xView + radius > box.left - 5 &&
          xView - radius < box.right + 5 &&
          yView + 11 > box.top &&
          yView - (extra ? 68 : compactStudy ? 44 : showGrowth ? 52 : 38) < box.bottom,
      )
      return (
        !covered &&
        !used.some(
          (p) =>
            Math.abs(p.x - px) < p.half + radius + (personal ? 4 : 6) &&
            Math.abs(p.y - py) < (square ? 59 : 70),
        )
      )
    }
    let px = anchorX,
      py = anchorY
    let show = fits(px, py)
    let side = 0
    let distance = 0
    // The default market roof can sit behind the filters. Keep its price
    // next to the same visible facade, never pinned to an edge of the page.
    // The search is bounded and runs only for the selected quote.
    if (
      !show &&
      !showGrowth &&
      props.quotes?.length &&
      t.id === selected &&
      level !== 'district' &&
      anchorX > 0 &&
      anchorX < size.width &&
      height > 0
    ) {
      const top = project(t, height - 1.52).anchorY
      const bottom = (base ?? project(t, -1.52)).anchorY
      const width = Math.min(126, ((bottom - top) / height) * t.width)
      const gap = Math.max(40, width * 0.71 + 14)
      const inset = Math.max(4, width * 0.34)
      const direction = anchorX <= size.width / 2 ? -1 : 1
      // The endpoint must hit a visible part of the building. If the whole
      // facade is covered or clipped, omit the label instead of guessing.
      outer: for (const y of [top + 10, top + 40, top + 70, top + 100]) {
        if (y >= bottom || y < 25 || y > size.height - 34) continue
        for (const sign of [direction, -direction]) {
          const x = anchorX + sign * (half + gap)
          const anchor = anchorX + sign * inset + bounds.left
          const center = y + bounds.top
          if (!fits(x, y + 16)) continue
          if (
            boxes.some(
              (b) =>
                b.width > 0 &&
                center >= b.top - 4 &&
                center <= b.bottom + 4 &&
                Math.min(anchor, x + bounds.left) <= b.right + 4 &&
                Math.max(anchor, x + bounds.left) >= b.left - 4,
            )
          )
            continue
          px = x
          py = y + 16
          side = sign
          distance = Math.round(half + gap - inset)
          show = true
          break outer
        }
      }
    }
    // A short leader lets the two rear callouts remain legible even when
    // the front pair have just grown taller in the four-building study.
    if (!show && square && px > 0 && px < size.width && py > 0 && py < size.height) {
      const sign = px < size.width * 0.5 ? -1 : 1
      const offsets = [0, sign * 30, -sign * 30, sign * 78, -sign * 78, sign * 156, -sign * 156]
      outer: for (const dy of [0, -60, -120, -180, 55, 115]) {
        for (const dx of offsets) {
          if (!fits(anchorX + dx, anchorY + dy)) continue
          px = anchorX + dx
          py = anchorY + dy
          show = true
          break outer
        }
      }
    }
    if (show) {
      const button = layer.children[i] as HTMLElement
      if (!button) continue
      if (!previous?.delete(button)) button.style.display = 'flex'
      if (side) {
        const edge = side > 0 ? 'left' : 'right'
        if (button.dataset.edge !== edge) button.dataset.edge = edge
        const value = distance + 'px'
        if (button.style.getPropertyValue('--facade') !== value)
          button.style.setProperty('--facade', value)
      } else if (button.dataset?.edge) {
        delete button.dataset.edge
        button.style.removeProperty('--facade')
      }
      if (level === 'quote' || (props.rooftopMark && t.id === selected)) markLabel(button, t)
      current.add(button)
      if (level === 'district') districts.add(t.sector)
      if (showGrowth) {
        const text = button.querySelector('[data-current]')
        const value = readout(drawn)
        if (text && text.textContent !== value) text.textContent = value
        const lead = button.querySelector<HTMLElement>('[data-leader]')
        if (lead) {
          lead.style.height = Math.hypot(anchorX - px, anchorY - py) + 'px'
          lead.style.transform = 'rotate(' + Math.atan2(px - anchorX, anchorY - py) + 'rad)'
        }
      }
      // Retain the original quote even when only the additional line is obstructed.
      const showNews = news && fits(px, py, true)
      if (news) button.toggleAttribute('data-show-news', showNews)
      used.push({ x: px, y: py, half: showNews ? Math.max(half, 80) : half })
      button.style.transform =
        'translate(' + Math.round(px) + 'px,' + Math.round(py) + 'px) translate(-50%,-100%)'
    }
  }
  previous?.forEach((button) => {
    button.style.display = 'none'
  })
  visibleLabels.set(layer, current)
}
export function labelTier(zoom: number) {
  if (zoom < 0.67) return 'district'
  if (zoom < 0.89) return 'symbol'
  if (zoom >= 1.42) return 'quote'
  return 'market'
}
export function Labels({ props, priority }: { props: CityProps; priority: Tower[] }) {
  const { selected, towers, labels, onSelect } = props
  const prices = useMemo(() => new Map(props.quotes?.map((q) => [q.id, q.price])), [props.quotes])
  return (
    <div className="city-labels" data-focus={props.focusSelected || undefined}>
      {labels &&
        !props.dividend &&
        !props.photo &&
        priority.map((t) => (
          <button
            key={t.id}
            data-grid={t.x + ',' + t.z}
            data-height={t.height}
            data-site-study={t.siteStudy || undefined}
            data-busy={t.busy}
            data-grade={t.grade}
            data-luxury={t.luxury}
            data-testid={'label-' + t.symbol}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') props.onTowerHover?.(t.id, e.clientX, e.clientY)
            }}
            onPointerLeave={() => props.onTowerHover?.()}
            onClick={() => {
              props.onTowerHover?.()
              onSelect(t.id)
            }}
            className={'tower-label ' + (t.id === selected ? 'chosen' : '')}
          >
            {props.showGrowth ? (
              <span style={{ display: 'grid', gap: 3, textAlign: 'left' }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 7 }}>
                  <b>{t.symbol}</b>
                  <span
                    className={
                      t.growthLabel?.startsWith('-')
                        ? 'down'
                        : t.growthLabel?.startsWith('+')
                          ? 'up'
                          : ''
                    }
                  >
                    {t.growthLabel}
                  </span>
                </span>
                <span data-current="" style={{ fontSize: 11, fontWeight: 500, color: '#c7dbf5' }}>
                  {readout(t)}
                </span>
                {towers.length === 4 && (
                  <i
                    data-leader=""
                    aria-hidden
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: 'calc(100% + 12px)',
                      width: 1,
                      background: '#c2e1ffac',
                      transformOrigin: 'top',
                      pointerEvents: 'none',
                    }}
                  />
                )}
              </span>
            ) : (
              <>
                {props.quotes && <em className="district-name">{t.sector}</em>}
                {props.rooftopMark && t.id === selected ? (
                  <i className="label-mark rooftop-mark" aria-hidden />
                ) : props.quotes ? (
                  <i className="label-mark" aria-hidden />
                ) : null}
                <b>{t.symbol}</b>
                {Number.isFinite(prices.get(t.id)) && (
                  <em className="label-price">
                    {prices.get(t.id)?.toLocaleString('zh-CN', { maximumSignificantDigits: 7 })}
                  </em>
                )}
                <span className={t.change === 0 ? '' : t.change > 0 ? 'up' : 'down'}>
                  {t.rank
                    ? '#' + t.rank
                    : t.level
                      ? '持仓 Lv.' + t.level
                      : t.changeMissing
                        ? '—'
                        : (t.change > 0 ? '+' : '') + t.change.toFixed(2) + '%'}
                </span>
                {t.id === selected && props.labelNews && (
                  <small
                    className="tower-news"
                    data-light={(!props.reduced && props.animated !== false) || undefined}
                  >
                    {props.labelNews}
                  </small>
                )}
              </>
            )}
          </button>
        ))}
    </div>
  )
}
