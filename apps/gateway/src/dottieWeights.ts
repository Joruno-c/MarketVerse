import { lstat } from 'node:fs/promises'

type Digest = (path: string, signal: AbortSignal) => Promise<string>
type Check = {
  key: string
  controller: AbortController
  done: Promise<void>
  clients: number
}

async function identity(path: string) {
  const s = await lstat(path, { bigint: true })
  if (!s.isFile() || s.isSymbolicLink() || Number(s.nlink) !== 1) throw Error('weights')
  return [path, s.dev, s.ino, s.size, s.mtimeNs, s.ctimeNs, s.mtimeMs, s.ctimeMs].join('/')
}

// One process-local cache. Finish a complete checksum before any engine starts.
// A question submitted during an early check joins that file read. Cancelling one
// tab never invalidates another consumer's request for the same immutable file.
export class VerifiedWeights {
  private ready?: string
  private checking?: Check
  constructor(
    private readonly digest: Digest,
    private readonly expected: string,
  ) {}

  private async read(key: string, path: string, signal: AbortSignal) {
    const hash = await this.digest(path, signal)
    if (hash !== this.expected || key !== (await identity(path))) throw Error('weights')
    signal.throwIfAborted()
    this.ready = key
  }

  // Read-only status for a desktop panel. Never initiate a digest or
  // accept a path from the browser. Dispatch still calls verify independently.
  async current(path: string) {
    const ready = this.ready
    if (!ready) return false
    try {
      const key = await identity(path)
      return ready === key && this.ready === key
    } catch {
      return false
    }
  }

  async verify(path: string, signal: AbortSignal, timing?: { verifyMs: number }) {
    signal.throwIfAborted()
    const key = await identity(path)
    signal.throwIfAborted()
    if (this.ready === key) return
    const start = performance.now()
    let check = this.checking
    if (!check || check.key !== key || check.controller.signal.aborted) {
      this.cancel()
      this.ready = undefined
      const controller = new AbortController()
      check = { controller, key, clients: 0, done: this.read(key, path, controller.signal) }
      this.checking = check
    }
    const current = check
    current.clients++
    // Check the caller's own deadline even if a different client still needs the read.
    let stop!: () => void
    const ended = new Promise<never>((_, reject) => {
      stop = () => reject(signal.reason)
      signal.addEventListener('abort', stop, { once: true })
    })
    try {
      await Promise.race([current.done, ended])
      signal.throwIfAborted()
      // An installer or file replacement may have invalidated the check as it settled.
      if (this.ready !== key || current.controller.signal.aborted) throw Error('weights')
      if (timing) timing.verifyMs += performance.now() - start
    } finally {
      signal.removeEventListener('abort', stop)
      if (--current.clients === 0 && current === this.checking) {
        this.checking = undefined
        if (this.ready !== key) current.controller.abort()
      }
    }
  }

  cancel() {
    this.checking?.controller.abort()
    this.checking = undefined
  }
}
