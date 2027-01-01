export const landmarkZoomLimit = 3.75

// On small phones the street leaves a strip at the bottom for touch
// controls. Raise the point of interest as that strip takes up more of
// the canvas. Both renderers use CSS pixels, irrespective of pixel ratio.
export function streetOffset(cssHeight: number) {
  return 0.065 * Math.max(0, Math.min(1, (cssHeight - 220) / 130))
}

// One isolated lot has no neighbours to occlude the facade. Show more of the
// street elevation and keep the logo and base inside the camera on both engines.
export function landmarkView(height: number, centered = false) {
  return {
    tilt: 0.46,
    // The dedicated landmarks street has room to examine short buildings.
    // Preserve the tighter phone quote slot with its chart and controls.
    zoom: Math.min(centered ? 2.4 : 3.25, 16 / (height + 1.6)),
    aim: height * (centered ? 0.5 : 0.36),
  }
}
// On a short desk the selected tower shares a street with neighbours.
// Leave the roof, entrance and a small strip of pavement in view without
// taking control again when a quote changes the building's height.
export function streetFocus(height: number) {
  return {
    tilt: 0.68,
    aim: height * 0.5,
    zoom: Math.min(2.65, 17.4 / (Math.max(0, height) + 1.8)),
  }
}
export type PortraitFrame = { x: number; y: number; width: number; height: number }
export function portraitProjection(frame: PortraitFrame | undefined, w: number, h: number) {
  if (!frame) return
  if (!(
    frame.width > 0 &&
    frame.width <= 1 &&
    frame.height > 0 &&
    frame.height <= 1 &&
    frame.x >= 0 &&
    frame.x <= 1 &&
    frame.y >= 0 &&
    frame.y <= 1
  ))
    return
  return {
    cx: w * frame.x,
    cy: h * frame.y,
    baseline: Math.min((w * frame.width) / 9, (h * frame.height) / 17.8),
  }
}
