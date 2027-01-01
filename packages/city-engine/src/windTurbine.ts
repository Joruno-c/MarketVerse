import type { SiteParts } from './siteParts'
import type { Finish } from './architecture'

// Three tapered blades in a vertical plane, a nacelle and a hub. Both
// neighbouring towers retain their original price-controlled peak. In
// distant districts the mast and nacelle alone stay inside six pieces.
export function windTurbine(
  model: SiteParts,
  x: number,
  z: number,
  base: number,
  peak: number,
  radius: number,
  phase: number,
  yaw: number,
  body: Finish,
  cap: Finish,
  diameter = 0.09,
) {
  const { at, part, ivory, taper, flare, simple } = model
  const height = radius * 0.66
  const hub = simple ? peak - 0.039 : peak - height * Math.cos(phase)
  const center = at(x, z)
  part(base, hub, 0.99 * diameter, diameter, {
    ...center,
    ...ivory,
    round: true,
    profile: taper(0.46),
  })
  part(hub - 0.038, hub + 0.039, 0.09, 0.181, { ...center, ...body, yaw })
  if (simple) return
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const place = (u: number, w: number, tier: number) =>
    at(x + u * c + w * s, z + w * c - u * s, tier)
  for (let j = 0; j < 3; j++) {
    const angle = phase + (j * Math.PI * 2) / 3
    const dx = radius * Math.sin(angle),
      dy = height * Math.cos(angle)
    const chord = 0.041 / Math.max(0.46, Math.abs(Math.cos(angle)))
    // A blade with a low tip grows wider towards its *upper* end.
    part(hub + Math.min(0, dy), j === 0 ? peak : hub + Math.max(0, dy), chord, 0.026, {
      ...place(dx * 0.5, 0.092, 2),
      ...ivory,
      yaw,
      leanX: dy > 0 ? dx : -dx,
      profile: dy > 0 ? taper(0.34, 0.64) : flare(0.34, 0.64),
    })
  }
  part(hub - 0.021, hub + 0.021, 0.061, 0.046, {
    ...place(0, 0.113, 3),
    ...cap,
    yaw,
    profile: taper(0.81, 0.98),
  })
}
