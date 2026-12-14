export function positionFlag(
  tag: HTMLElement,
  center: number,
  top: number,
  radius: number,
  w: number,
  h: number,
) {
  const offset = Math.max(68, radius)
  const width = (tag.textContent?.length ?? 0) > 7 ? 104 : 62
  const flip = center + offset + width > w - 6
  const edge = Math.round(center + (flip ? -offset : offset))
  const show = (flip ? edge > width + 6 : edge >= 6) && top >= 30 && top < h - 42
  const visibility = show ? 'visible' : 'hidden'
  if (tag.style.visibility !== visibility) tag.style.visibility = visibility
  if (show) {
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
