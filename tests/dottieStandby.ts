// Experimental one-turn process, only reachable from the opt-in native CI study.
// No listening socket, transcript or client-supplied command line. The child
// receives no stdin until it has been claimed for a compatible request.
import { spawn } from 'node:child_process'
import { isDeepStrictEqual } from 'node:util'
import { lstat } from 'node:fs/promises'
import { dirname } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export interface Spec {
  engine: string
  model: string
  revision: readonly string[]
  args: string[]
  env: NodeJS.ProcessEnv
}
export function compatible(a: Spec, b: Spec) {
  return (
    a.engine === b.engine &&
    a.model === b.model &&
    isDeepStrictEqual(a.revision, b.revision) &&
    isDeepStrictEqual(a.args, b.args) &&
    isDeepStrictEqual(a.env, b.env)
  )
}

export async function revisionOf(files: { engine: string; model: string }) {
  return Promise.all(
    [files.engine, files.model].map(async (file) => {
      const stat = await lstat(file, { bigint: true })
      if (!stat.isFile() || stat.nlink !== 1n || !stat.size) throw Error('file')
      return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join('/')
    }),
  )
}

export function openStandby(spec: Spec, signal: AbortSignal, limitMs = 30000) {
  signal.throwIfAborted()
  if (!Number.isSafeInteger(limitMs) || limitMs <= 0 || limitMs > 30000) throw Error('idle')
  const original: Spec = {
    ...spec,
    revision: [...spec.revision],
    args: [...spec.args],
    env: { ...spec.env },
  }
  const proc = spawn(original.engine, original.args, {
    cwd: dirname(original.engine),
    env: original.env,
    stdio: ['pipe', 'pipe', 'ignore'],
    windowsHide: true,
  })
  let state: 'waiting' | 'claimed' | 'stopped' = 'waiting'
  let output = ''
  let closed = false
  let firstOutput: number | undefined
  let hardStop: NodeJS.Timeout | undefined
  const kill = () => {
    if (closed || state === 'stopped') return
    state = 'stopped'
    proc.stdin.destroy()
    if (proc.exitCode === null && proc.signalCode === null) {
      proc.kill()
      hardStop = setTimeout(() => {
        if (!closed) proc.kill('SIGKILL')
      }, 1000)
      hardStop.unref()
    }
  }
  const exiting = () => {
    if (!closed) proc.kill('SIGKILL')
  }
  process.once('exit', exiting)
  const idle = setTimeout(kill, limitMs)
  idle.unref()
  // Settle to a status rather than leaking a rejection if a child fails
  // before a request arrives. Suppress both stderr and any unexpected output.
  const done = new Promise<boolean>((resolve) => {
    proc.on('error', kill)
    proc.stdin.on('error', kill)
    proc.stdout.on('error', kill)
    proc.stdout.setEncoding('utf8').on('data', (data: string) => {
      firstOutput ??= performance.now()
      if (state === 'stopped') return
      if (output.length + data.length > 512) {
        kill()
        return
      }
      output += data
      if (state === 'waiting' && !/^\s*>?\s*$/.test(output)) kill()
    })
    proc.once('close', (code) => {
      closed = true
      clearTimeout(idle)
      clearTimeout(hardStop)
      signal.removeEventListener('abort', kill)
      process.off('exit', exiting)
      const ok = state === 'claimed' && code === 0
      state = 'stopped'
      resolve(ok)
    })
  })
  signal.addEventListener('abort', kill, { once: true })
  if (signal.aborted) kill()
  async function close() {
    clearTimeout(idle)
    kill()
    // Never run the unprepared fallback in parallel with a discarded child.
    const timeout = new AbortController()
    try {
      await Promise.race([done, delay(3000, false, { signal: timeout.signal, ref: false })])
      if (!closed) throw Error('exit')
    } finally {
      timeout.abort()
    }
  }
  return {
    close,
    get waiting() {
      return state === 'waiting'
    },
    get firstOutput() {
      return firstOutput
    },
    async take(actual: Spec, stdin: string) {
      if (state !== 'waiting') return
      if (!compatible(original, actual) || !/^[^\r\n\u2028\u2029]+\n$/.test(stdin)) {
        await close()
        return
      }
      // From this instruction to end() there is no suspension point.
      signal.throwIfAborted()
      clearTimeout(idle)
      state = 'claimed'
      proc.stdin.end(stdin, 'utf8')
      const success = await done
      signal.throwIfAborted()
      if (!success) throw Error('inference')
      return output
    },
  }
}
