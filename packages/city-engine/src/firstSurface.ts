// A newly allocated software canvas can exist while the WebView has
// discarded the backing store. Read one small, unscaled strip on the first
// phone scene only. This is deliberately separate from simulator acceptance,
// which independently checks the final canvas across the entire viewport.
export type SurfaceIssue = 'size' | 'lost' | 'blank' | 'uniform' | 'read'
export function firstSurface(ctx: CanvasRenderingContext2D, note?: (reason: SurfaceIssue) => void) {
  const waiting = (reason: SurfaceIssue) => {
    note?.(reason)
    return 'waiting' as const
  }
  const { width, height } = ctx.canvas
  if (width < 2 || height < 2) return waiting('size')
  try {
    if (ctx.isContextLost?.()) return waiting('lost')
    const size = Math.min(128, width)
    const values = ctx.getImageData(
      Math.floor((width - size) / 2),
      Math.floor(height / 2),
      size,
      1,
    ).data
    const colors = new Set<number>()
    for (let i = 0; i < values.length; i += 4) {
      if (values[i + 3] < 128) continue
      colors.add((values[i] << 16) | (values[i + 1] << 8) | values[i + 2])
      if (colors.size >= 3) return 'drawn'
    }
    return waiting(colors.size ? 'uniform' : 'blank')
  } catch (error) {
    // Respect a WebView that prohibits access to pixels. Don't keep
    // probing or suppress a potentially useful display in that case.
    if (error instanceof Error && error.name === 'SecurityError') return 'restricted'
    return waiting('read')
  }
}
