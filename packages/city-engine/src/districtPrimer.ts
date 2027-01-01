// Ranks remain useful even when the browser has no spare time. Never
// delay first paint or use a timer to force work on a busy device.
type Idle = (callback: IdleRequestCallback) => number
export class DistrictPrimer {
  private ticket?: number
  private source?: object
  private generation = 0
  constructor(
    private readonly idle: Idle | undefined = typeof requestIdleCallback === 'function'
      ? (start) => requestIdleCallback(start)
      : undefined,
    private readonly cancel = (id: number) => cancelIdleCallback(id),
    private readonly now = () => performance.now(),
  ) {}

  // At most one pass per group. After an input the interactive path takes
  // over and fills missing entries with the camera's new angle.
  prime(source: object, count: number, active: () => boolean, tile: (i: number) => void) {
    if (!this.idle || this.source === source || count <= 96 || count > 500) return
    this.stop()
    const generation = this.generation
    this.source = source
    const queue = this.idle
    let index = 0,
      empty = 0
    const run: IdleRequestCallback = (budget) => {
      if (generation !== this.generation) return
      this.ticket = undefined
      if (!active()) return
      const start = this.now()
      const first = index
      while (
        index < count &&
        index - first < 18 &&
        budget.timeRemaining() > 1.5 &&
        this.now() - start < 5
      )
        tile(index++)
      empty = index === first ? empty + 1 : 0
      if (index < count && empty < 6 && generation === this.generation) this.ticket = queue(run)
    }
    this.ticket = queue(run)
  }
  stop() {
    if (this.ticket !== undefined || this.source !== undefined) this.generation++
    if (this.ticket !== undefined) this.cancel(this.ticket)
    this.ticket = undefined
  }
  clear() {
    this.stop()
    this.source = undefined
  }
}
