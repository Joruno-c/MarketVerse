// One isolated lot has no neighbours to occlude the facade. Show more of the
// street elevation and keep the logo and base inside the camera on both engines.
export function landmarkView(height: number) {
  return {
    tilt: 0.46,
    zoom: Math.min(2.4, 16 / (height + 1.6)),
    aim: height * 0.36,
  }
}
