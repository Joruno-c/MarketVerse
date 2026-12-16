import type { CityProps } from './City'
import type { Tower } from './layout'
import type { TowerMotion } from './towerMotion'
export function labelOrder(towers: Tower[], selected: string) {
  // Prefer central blocks, even if a distant tower has a higher nominal price.
  const score = (t: Tower) => -Math.hypot(t.x, t.z)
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
  return { bounds, boxes }
}

// Floating controls can change size without moving the camera or resizing
// the city. Wake even a reduced-motion view.
export function watchLabelPanel(root: HTMLElement, refresh: () => void) {
  const panels = root.parentElement?.querySelectorAll('.lab-panel,.lm-heading,.lm-toggle,.lm-dock')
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
) {
  const { personal, labelLimit, showGrowth, selected } = props
  const square = showGrowth && priority.length === 4
  const compactStudy = square && props.panel && size.width <= 800 && size.height > 500
  const layer = root.querySelector('.city-labels')
  if (!layer) return
  const { bounds, boxes } = controls ?? measureControls(root)
  const used: { x: number; y: number; half: number }[] = []
  const limit = labelLimit ?? (size.width > 1080 ? 10 : 5)
  const previous = visibleLabels.get(layer)
  const current = new Set<HTMLElement>()
  for (let i = 0; i < priority.length && used.length < limit; i++) {
    const t = priority[i]
    const drawn = frame.byId.get(t.id) ?? t
    const height = drawn.height
    const { anchorX, anchorY } = project(t, height)
    const half = showGrowth
      ? compactStudy
        ? 58
        : t.id === selected
          ? 68
          : 61
      : 30 + t.symbol.length * 4.25 + (t.id === selected ? 15 : 5)
    const fits = (px: number, py: number) => {
      if (!(px > half && px < size.width - half && py > 52 && py < size.height - 26)) return false
      const xView = px + bounds.left,
        yView = py + bounds.top
      const covered = boxes.some(
        (box) =>
          box.width > 0 &&
          xView + half > box.left - 5 &&
          xView - half < box.right + 5 &&
          yView + 11 > box.top &&
          yView - (compactStudy ? 44 : showGrowth ? 52 : 38) < box.bottom,
      )
      return (
        !covered &&
        !used.some(
          (p) =>
            Math.abs(p.x - px) < p.half + half + (personal ? 4 : 6) &&
            Math.abs(p.y - py) < (square ? 59 : 70),
        )
      )
    }
    let px = anchorX,
      py = anchorY
    let show = fits(px, py)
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
      current.add(button)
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
      used.push({ x: px, y: py, half })
      button.style.transform =
        'translate(' + Math.round(px) + 'px,' + Math.round(py) + 'px) translate(-50%,-100%)'
    }
  }
  previous?.forEach((button) => {
    button.style.display = 'none'
  })
  visibleLabels.set(layer, current)
}
export function Labels({ props, priority }: { props: CityProps; priority: Tower[] }) {
  const { selected, towers, labels, onSelect } = props
  return (
    <div className="city-labels">
      {labels &&
        !props.dividend &&
        !props.photo &&
        priority.map((t) => (
          <button
            key={t.id}
            data-grid={t.x + ',' + t.z}
            data-height={t.height}
            data-busy={t.busy}
            data-grade={t.grade}
            data-luxury={t.luxury}
            data-testid={'label-' + t.symbol}
            onClick={() => onSelect(t.id)}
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
                <b>{t.symbol}</b>
                <span className={t.change === 0 ? '' : t.change > 0 ? 'up' : 'down'}>
                  {t.rank
                    ? '#' + t.rank
                    : t.level
                      ? 'Lv.' + t.level
                      : t.changeMissing
                        ? '—'
                        : (t.change > 0 ? '+' : '') + t.change.toFixed(2) + '%'}
                </span>
              </>
            )}
          </button>
        ))}
    </div>
  )
}
