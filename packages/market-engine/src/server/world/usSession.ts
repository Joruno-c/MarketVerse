import { marketSession } from '../../session'

const HOUR = 3600_000
/** UTC midnight of a New York trading date, respecting DST and half sessions. */
export function usCloseTime(day: number) {
  if (marketSession('US', day + 15 * HOUR) !== 'Open') return
  const open = day + (marketSession('US', day + 13.5 * HOUR) === 'Open' ? 13.5 : 14.5) * HOUR
  return open + (marketSession('US', open + 4 * HOUR) === 'Open' ? 6.5 : 3.5) * HOUR
}
