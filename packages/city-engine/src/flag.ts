import type { PortraitFrame } from './landmarkView'

// Use the same canvas-relative rectangle as the camera. Measuring DOM nodes
// here would trigger synchronous layout during every pan and quote update.
export function flagLayout(
  center: number,
  top: number,
  radius: number,
  width: number,
  w: number,
  h: number,
  frame?: PortraitFrame,
) {
  const left = frame ? Math.max(0, (frame.x - frame.width / 2) * w) : 0
  const right = frame ? Math.min(w, (frame.x + frame.width / 2) * w) : w
  const minY = frame ? Math.max(10, (frame.y - frame.height / 2) * h + 10) : 30
  const maxY = frame ? Math.min(h - 10, (frame.y + frame.height / 2) * h - 10) : h - 42
  if (!(center >= left && center <= right && top >= minY && top < maxY)) return
  const spaceRight = right - center - width - 6
  const spaceLeft = center - left - width - 6
  const preferred = Math.max(68, radius)
  // Round-off in a projection should not move a centered label to the
  // opposite side between the two renderers or adjacent motion frames.
  const minimum = frame ? Math.max(26, radius) : preferred
  const flip = spaceRight < preferred && (spaceRight < minimum || spaceLeft > spaceRight + 0.5)
  const room = flip ? spaceLeft : spaceRight
  // Preserve the leader line and a little breathing room beside the tower.
  // If neither side fits, the gold band and full panel remain available.
  const offset = frame ? Math.min(preferred, room) : preferred
  if (room < offset || offset < Math.max(26, radius)) return
  return { flip, edge: Math.round(center + (flip ? -offset : offset)) }
}

export function positionFlag(
  tag: HTMLElement,
  center: number,
  top: number,
  radius: number,
  w: number,
  h: number,
  frame?: PortraitFrame,
) {
  const width = (tag.textContent?.length ?? 0) > 7 ? 104 : 62
  const layout = flagLayout(center, top, radius, width, w, h, frame)
  const visibility = layout ? 'visible' : 'hidden'
  if (tag.style.visibility !== visibility) tag.style.visibility = visibility
  if (layout) {
    const { flip, edge } = layout
    tag.classList.toggle('flipped', flip)
    tag.style.transform =
      'translate(' +
      edge +
      'px,' +
      Math.round(top) +
      'px) translate(' +
      (flip ? '-100%' : '0') +
      ',-50%)'
  }
}
