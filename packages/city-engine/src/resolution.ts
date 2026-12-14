// Ignore occasional slow frames (loading textures or waking an idle canvas).
// A lower tier is sticky until the gesture ends so the buffer won't thrash.
export class MotionResolution {
  private moving = -Infinity
  private samples = 0
  private slow = 0
  private tier = 0
  private signature = ''

  update(now: number, delta: number, signature: string, enabled: boolean) {
    const changed = this.signature !== signature
    this.signature = signature
    const gap = now - this.moving
    if (!enabled || (gap > 380 && !changed)) {
      this.tier = this.samples = this.slow = 0
      this.moving = -Infinity
      return this.tier
    }
    if (!changed) return this.tier
    this.moving = now
    if (gap > 380) this.samples = this.slow = 0
    else if (this.tier < 2) {
      this.samples++
      if (delta > (this.tier === 0 ? 0.045 : 0.075)) this.slow++
      if (this.samples >= 4) {
        if (this.slow >= 3) this.tier++
        this.samples = this.slow = 0
      }
    }
    return this.tier
  }
}
export function motionDensity(tier: number, high: boolean, native: number, shortSide: number) {
  const base = high ? Math.min(1.65, Math.max(1, native)) : 0.72
  if (!tier) return base
  const preferred = high ? (tier === 1 ? 0.78 : 0.56) : tier === 1 ? 0.57 : 0.46
  return Math.min(base, Math.max(preferred, 360 / Math.max(shortSide, 1)))
}
