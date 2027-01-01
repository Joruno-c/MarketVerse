// This module is shipped beside the model installer. The gateway in dist/
// and the source module in tools/ resolve the same fixed relative URL.
// Only a fixed read size and the resolved local model path cross the boundary.
// The parent verifies the complete digest and rechecks identity before use.
import { URL } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { openSync, closeSync, readSync, fstatSync, constants } from 'node:fs'
import { createHash } from 'node:crypto'
import { Buffer } from 'node:buffer'

// Only the isolated Intel comparison supplies an explicit size. The installed
// gateway does not accept a size from a request, configuration or environment.
const sizes = [64, 256, 1024, 4096]

function readDigest(file, blockKiB) {
  if (!sizes.includes(blockKiB)) throw Error('invalid')
  const fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.nlink !== 1) throw Error('invalid')
    const hash = createHash('sha256')
    const buffer = Buffer.allocUnsafe(blockKiB * 1024)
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

if (!isMainThread && workerData?.purpose === 'weights') {
  try {
    parentPort.postMessage(readDigest(workerData.file, workerData.blockKiB))
  } catch {
    // Do not send the original error (which can include a path) to the gateway.
    parentPort.postMessage(null)
  }
}

export async function digestOnWorker(file, signal, blockKiB = 4096) {
  signal.throwIfAborted()
  if (!sizes.includes(blockKiB)) throw Error('模型读取块大小无效')
  const worker = new Worker(new URL('../tools/dottie-reader.mjs', import.meta.url), {
    workerData: { purpose: 'weights', file, blockKiB },
    env: {},
    execArgv: [],
    trackUnmanagedFds: true,
    name: 'DottieWeights',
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
