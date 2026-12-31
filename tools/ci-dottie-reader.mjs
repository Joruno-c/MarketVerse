// Standalone CI experiment. The app and the installed gateway do not load
// this module. Every trial still passes the product's VerifiedWeights guard.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { openSync, closeSync, readSync, fstatSync, constants } from 'node:fs'
import { createHash } from 'node:crypto'
import { Buffer } from 'node:buffer'

function readDigest(file) {
  const fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    if (!fstatSync(fd).isFile()) throw Error('invalid')
    const hash = createHash('sha256')
    const buffer = Buffer.allocUnsafe(4 * 1024 * 1024)
    for (;;) {
      const n = readSync(fd, buffer, 0, buffer.length, null)
      if (!n) break
      hash.update(buffer.subarray(0, n))
    }
    return hash.digest('hex')
  } finally {
    closeSync(fd)
  }
}

if (!isMainThread && workerData?.study === 'dottie-file') {
  try {
    parentPort.postMessage(readDigest(workerData.file))
  } catch {
    // Do not send the original error (which can include a path) to CI.
    parentPort.postMessage(null)
  }
}

export async function digestOnWorker(file, signal) {
  signal.throwIfAborted()
  const worker = new Worker(import.meta.filename, {
    workerData: { study: 'dottie-file', file },
    env: {},
    execArgv: [],
    trackUnmanagedFds: true,
  })
  let result,
    failed = false
  const stop = () => {
    void worker.terminate()
  }
  try {
    await new Promise((resolve) => {
      worker.on('message', (value) => {
        if (result !== undefined || typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value))
          failed = true
        else result = value
      })
      worker.once('error', () => {
        failed = true
      })
      worker.once('exit', (code) => {
        if (code !== 0) failed = true
        resolve()
      })
      signal.addEventListener('abort', stop, { once: true })
      if (signal.aborted) stop()
    })
    signal.throwIfAborted()
    if (failed || !result) throw Error('模型校验未完成')
    return result
  } finally {
    signal.removeEventListener('abort', stop)
  }
}
