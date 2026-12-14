import { pitch } from './layout'
import { roadY, stream, vehicle, type District } from './streetLife'

// A row advances by one block per cycle. Traffic uses an analytical position,
// not accumulated frame deltas: pausing or seeking never changes lane spacing.
export const cycle = 20
const amberAt = 7.6,
  redAt = 9
export const pavementLine = 1.62
const positive = (value: number, modulus: number) => value - modulus * Math.floor(value / modulus)
export function phase(seconds: number, alongX: boolean) {
  return seconds + (alongX ? 4.16 : 4.16 + cycle / 2)
}
export function signal(seconds: number, alongX: boolean) {
  const time = positive(phase(seconds, alongX), cycle)
  return time < amberAt ? 'green' : time < redAt ? 'amber' : 'red'
}

// Seconds until either direction changes. Use the same offsets and clock
// as the visible lamps, including when a camera starts halfway into a phase.
export function nextSignalChange(seconds: number) {
  let delay = cycle
  for (const alongX of [true, false]) {
    const time = positive(phase(seconds, alongX), cycle)
    const end = time < amberAt ? amberAt : time < redAt ? redAt : cycle
    delay = Math.min(delay, end - time)
  }
  return delay
}

export interface Route {
  reserve?: boolean
  alongX: boolean
  direction: number
  slot: number
  track: number
  atRest: number
  delay: number
  duration: number
  kind: 'car' | 'bus' | 'taxi' | 'pedestrian'
  tint: number
  variation: number
}
const colors = [
  0x5e82a4, 0xebe0d8, 0x657180, 0x91b7c2, 0xb95548, 0xb8bbbe, 0x416b82, 0x3e668c, 0xe8eff6,
  0x253148,
]
const coats = [
  0x2cb3ce, 0xee7446, 0xedba55, 0x444965, 0xe1c2a5, 0x887fc4, 0x4d7c8e, 0xb73657, 0xd5dbea,
  0x225168, 0x527695,
]
export function spanFor(radius: number) {
  // Keep stable IDs and routes when a personal city expands during replay.
  return 2 * Math.max(15, radius) + 1
}
export function routes(radius: number, district: District, reserve = false) {
  const rows: Route[] = []
  const width = (spanFor(radius) - 1) / 2
  for (const alongX of [true, false]) {
    for (let n = -radius; n < radius; n++) {
      // Only through-routes are simulated. Bridges are vehicles-only.
      const harbour = district === 'HK'
      const hasRoad = !harbour || (alongX ? n % 4 === 0 : n !== 0 && n !== 1)
      for (let slot = -width; slot <= width; slot++) {
        const i = alongX ? slot : n
        const j = alongX ? n : slot
        const car = hasRoad && vehicle(i, j, alongX, district)
        if (car) {
          const random = stream(alongX ? 'east-driver' : 'south-driver', i, j)
          const tint =
            car.kind === 'taxi'
              ? harbour
                ? 0xcf443e
                : district === 'CN'
                  ? 0x3ba59a
                  : 0xf4b832
              : car.kind === 'bus'
                ? harbour
                  ? 0xcb3b2e
                  : 0x4199bd
                : colors[Math.floor(random() * colors.length)]
          rows.push({
            alongX,
            direction: car.direction,
            slot,
            track: (n + 0.5) * pitch + car.offset,
            atRest: Math.abs(car.center),
            delay: 0.08 + random() * 2.8,
            duration: 6.35 + random() * 1.85,
            kind: car.kind,
            tint,
            variation: random(),
          })
        }
        // One slot per lane and block. Extra slots run on the same clock,
        // phase and speed profile as the ordinary vehicles.
        if (reserve && hasRoad) {
          for (const offset of [-0.395, -0.157, 0.157, 0.395]) {
            if (car && car.offset === offset) continue
            const random = stream('rush/' + offset + '/' + Number(alongX), i, j)
            const direction = Math.sign(offset) * (alongX ? 1 : -1) * (harbour ? -1 : 1)
            const taxi = random() < 0.23
            rows.push({
              reserve: true,
              alongX,
              direction,
              slot,
              track: (n + 0.5) * pitch + offset,
              atRest: 1.01 - random() * 0.147,
              delay: 0.08 + random() * 2.8,
              duration: 6.35 + random() * 1.85,
              kind: taxi ? 'taxi' : 'car',
              tint: taxi
                ? harbour
                  ? 0xcf443e
                  : district === 'CN'
                    ? 0x3ba59a
                    : 0xf4b832
                : colors[Math.floor(random() * colors.length)],
              variation: random(),
            })
          }
        }
        if (harbour && alongX) continue
        for (const side of [-1, 1]) {
          const parcel = side > 0 ? n : n + 1
          if (harbour && parcel === 1) continue
          const random = stream('commute' + Number(alongX) + side, i, j)
          const extra = random() > 0.51
          if (extra && !reserve) continue
          rows.push({
            reserve: extra,
            alongX,
            direction: side * (alongX ? 1 : -1),
            slot,
            track: parcel * pitch + side * pavementLine,
            atRest: 1.294 + random() * 0.048,
            delay: 0.09 + random() * 0.43,
            duration: 18.72 + random() * 0.72,
            kind: 'pedestrian',
            tint: coats[Math.floor(random() * coats.length)],
            variation: random(),
          })
        }
      }
    }
  }
  return rows
}

// Integrate constant acceleration, cruise, then constant braking. The result
// and its first derivative agree at all four boundaries.
function progress(t: number, duration: number, ramp: number) {
  if (t <= 0) return 0
  if (t >= duration) return 1
  const distance = duration - ramp
  if (t < ramp) return (t * t) / (2 * ramp * distance)
  if (t > duration - ramp) return 1 - (duration - t) ** 2 / (2 * ramp * distance)
  return (t - ramp * 0.5) / distance
}

export interface Pose {
  x: number
  z: number
  ground: number
  braking: boolean
  stride: number
  step: number
}
export const activityCell = (x: number, z: number) => x * 65536 + z

// Lane ownership is spatial: the two lanes on each side of a road belong
// to that side's plot. Transfer smoothly while crossing an intersection.
// Empty or unreported plots retain a small ordinary background population.
export function admits(actor: Route, pose: Pose, values: Map<number, number>) {
  if (!values.size) return !actor.reserve
  const along = (actor.alongX ? pose.x : pose.z) / pitch
  const track = Math.round(actor.track / pitch)
  const cell = Math.floor(along)
  const from = values.get(actor.alongX ? activityCell(cell, track) : activityCell(track, cell))
  const to = values.get(
    actor.alongX ? activityCell(cell + 1, track) : activityCell(track, cell + 1),
  )
  if (from === undefined && to === undefined) return !actor.reserve
  const t = Math.max(0, Math.min(1, (along - cell - 0.32) / 0.36))
  const amount = (from ?? 0.36) * (1 - t) + (to ?? 0.36) * t
  const gate = actor.reserve ? 0.37 + actor.variation * 0.53 : 0.039 + actor.variation * 0.32
  return amount >= gate
}

export function poseAt(actor: Route, seconds: number, span: number, out: Pose) {
  const t = phase(seconds, actor.alongX)
  const lap = Math.floor(t / cycle)
  const age = t - lap * cycle - actor.delay
  const pedestrian = actor.kind === 'pedestrian'
  const ramp = pedestrian ? 0.35 : 1.05
  const progressNow = progress(age, actor.duration, ramp)
  const cell = actor.slot + actor.direction * lap
  const offset = actor.direction * (actor.atRest + progressNow * pitch)
  const width = span * pitch
  const position = positive(cell * pitch + offset + width / 2, width) - width / 2
  out.x = actor.alongX ? position : actor.track
  out.z = actor.alongX ? actor.track : position
  out.ground = roadY
  out.braking = age <= 0 || age > actor.duration - ramp
  out.step = out.stride = 0
  if (pedestrian) {
    // The curb has a sloping lip; ease ankles to the next surface at a crossing.
    const edge = Math.abs(position - pitch * Math.round(position / pitch))
    out.ground = roadY * Math.max(0, Math.min(1, (edge - 1.683) / 0.071))
    out.stride = Math.max(0, Math.min(1, age / ramp, (actor.duration - age) / ramp))
    // One complete stride moves the pelvis four times the foot excursion.
    // This lets the supporting foot stay planted through the contact phase.
    const excursion = 0.039 + actor.variation * 0.003
    out.step = ((lap + progressNow) * pitch) / (4 * excursion) + actor.variation
  }
  return out
}
