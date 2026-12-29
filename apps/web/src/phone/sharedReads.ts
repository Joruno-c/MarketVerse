type Pending<T> = {
  controller: AbortController
  result: Promise<T>
  readers: number
}

// A chart and the quote list can ask for the same public counter together.
// Cancel each view independently. A final cancellation releases the key
// synchronously, even if the platform's HTTP task is slow to acknowledge it.
export class SharedReads<T> {
  private readonly pending = new Map<string, Pending<T>>()

  async read(
    key: string,
    signal: AbortSignal,
    load: (shared: AbortSignal) => Promise<T>,
  ): Promise<T> {
    signal.throwIfAborted()
    let task = this.pending.get(key)
    if (!task) {
      const controller = new AbortController()
      const result = Promise.resolve()
        .then(() => {
          controller.signal.throwIfAborted()
          return load(controller.signal)
        })
        .finally(() => {
          if (this.pending.get(key)?.controller === controller) this.pending.delete(key)
        })
      task = { controller, result, readers: 0 }
      this.pending.set(key, task)
    }
    const current = task
    current.readers++
    return new Promise<T>((resolve, reject) => {
      const abort = () => {
        if (--current.readers === 0 && this.pending.get(key) === current) {
          this.pending.delete(key)
          current.controller.abort()
        }
        reject(signal.reason)
      }
      signal.addEventListener('abort', abort, { once: true })
      current.result.then(
        (value) => {
          signal.removeEventListener('abort', abort)
          resolve(value)
        },
        (error) => {
          signal.removeEventListener('abort', abort)
          reject(error)
        },
      )
    })
  }
}
