type Pending<T> = {
  controller: AbortController
  result: Promise<T>
  readers: number
  release: () => void
}

// A chart and the quote list can ask for the same public counter together.
// Cancel each view independently. A final cancellation releases the key
// synchronously, even if the platform's HTTP task is slow to acknowledge it.
export class SharedReads<T> {
  private readonly pending = new Map<string, Pending<T>>()

  has(key: string) {
    return this.pending.has(key)
  }

  async read(
    key: string,
    signal: AbortSignal,
    load: (shared: AbortSignal) => Promise<T>,
    together: readonly string[] = [],
  ): Promise<T> {
    signal.throwIfAborted()
    let task = this.pending.get(key)
    if (!task) {
      const controller = new AbortController()
      const keys = new Set([key, ...together])
      if ([...keys].some((k) => this.has(k))) throw new Error('重复的合并请求')
      const release = () => {
        for (const id of keys)
          if (this.pending.get(id)?.controller === controller) this.pending.delete(id)
      }
      const result = Promise.resolve()
        .then(() => {
          controller.signal.throwIfAborted()
          return load(controller.signal)
        })
        .finally(release)
      task = { controller, result, readers: 0, release }
      for (const id of keys) this.pending.set(id, task)
    }
    const current = task
    current.readers++
    return new Promise<T>((resolve, reject) => {
      const abort = () => {
        if (--current.readers === 0 && this.pending.get(key) === current) {
          current.release()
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
