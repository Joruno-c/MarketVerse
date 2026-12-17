import { randomBytes, createHash } from 'node:crypto'
import { spawn, type ChildProcess } from 'node:child_process'
import { constants, createReadStream } from 'node:fs'
import { access, lstat, realpath } from 'node:fs/promises'
import { createServer } from 'node:net'
import { Agent, request as localRequest } from 'node:http'
import { once } from 'node:events'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const modelHash = 'd98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785'
const modelBytes = 5027783488

export interface LocalModel {
  installed(): Promise<boolean>
  complete(input: object, signal: AbortSignal): Promise<string>
  close(): void
}

// No host/port, binary paths or provider credentials are accepted from the client.
// The child gets a dedicated random identity and secret on a private loopback port.
export function runnerEnv(key: string) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) =>
      /^(?:Path|SystemRoot|WINDIR|TEMP|TMP|USERPROFILE|APPDATA|LOCALAPPDATA|HOME|LANG|XDG_RUNTIME_DIR)$/i.test(
        name,
      ),
    ),
  )
  return { ...env, LLAMA_API_KEY: key }
}

// Match the installer: resolve the home directory itself, but never follow
// links under it. A missing HOME must not break offline startup or select cwd.
async function installation() {
  if (process.env.MARKETVERSE_TEST === '1') return
  try {
    const home = homedir()
    if (!isAbsolute(home)) return
    const parent = join(await realpath(home), '.marketverse')
    const directory = join(parent, 'dottie')
    const model = join(directory, 'Qwen3-8B-Q4_K_M.gguf')
    const engine = join(
      directory,
      'b13410',
      process.platform === 'win32' ? 'llama-server.exe' : 'llama-server',
    )
    for (const folder of [parent, directory, dirname(engine)]) {
      if (!(await lstat(folder)).isDirectory()) return
    }
    for (const file of [engine, model]) {
      const stat = await lstat(file)
      if (
        !stat.isFile() ||
        stat.isSymbolicLink() ||
        stat.nlink !== 1 ||
        !stat.size ||
        resolve(await realpath(file)) !== resolve(file) ||
        (file === model && stat.size !== modelBytes)
      )
        return
    }
    await access(engine, constants.X_OK)
    await access(model, constants.R_OK)
    return { engine, model }
  } catch {
    return
  }
}

async function reservePort() {
  const probe = createServer()
  probe.listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const address = probe.address()
  await new Promise<void>((done) => probe.close(() => done()))
  if (!address || typeof address === 'string') throw Error('port')
  return address.port
}

type Instance = { proc: ChildProcess; port: number; key: string; alias: string }
function alive(child: ChildProcess) {
  return child.exitCode === null && child.signalCode === null && !child.killed
}

// Use a dedicated agent without environment proxies even with --use-env-proxy.
const direct = new Agent({ keepAlive: false })
type Reply = {
  data?: { id?: string }[]
  choices?: { finish_reason?: string; message?: { content?: string } }[]
}
async function request(
  instance: Instance,
  path: string,
  signal: AbortSignal,
  body?: object,
): Promise<Reply> {
  if (!alive(instance.proc)) throw Error('stopped')
  const data = body ? JSON.stringify(body) : undefined
  return new Promise((resolve, reject) => {
    const req = localRequest(
      {
        agent: direct,
        hostname: '127.0.0.1',
        port: instance.port,
        path,
        signal,
        method: data ? 'POST' : 'GET',
        headers: {
          authorization: 'Bearer ' + instance.key,
          'content-type': 'application/json',
          ...(data ? { 'content-length': Buffer.byteLength(data) } : {}),
        },
      },
      (res) => {
        const chunks: Buffer[] = []
        let size = 0
        res.on('error', reject)
        if (res.statusCode !== 200) {
          res.destroy()
          reject(Error('unavailable'))
          return
        }
        res.on('data', (chunk: Buffer) => {
          size += chunk.length
          if (size > 65536) {
            res.destroy()
            reject(Error('size'))
          } else chunks.push(chunk)
        })
        res.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
          } catch {
            reject(Error('invalid'))
          }
        })
      },
    )
    req.on('error', reject)
    req.end(data)
  })
}

export class LocalRuntime implements LocalModel {
  private verified = ''
  private instance?: Instance
  private idle?: NodeJS.Timeout

  async installed() {
    return !!(await installation())
  }
  private async verify(model: string, signal: AbortSignal) {
    const stat = await lstat(model, { bigint: true })
    const fingerprint = [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join('/')
    if (this.verified === fingerprint) return
    const hash = createHash('sha256')
    for await (const part of createReadStream(model, { signal, highWaterMark: 4 * 1024 * 1024 }))
      hash.update(part)
    if (hash.digest('hex') !== modelHash) throw Error('weights')
    this.verified = fingerprint
  }
  private async connect(signal: AbortSignal) {
    if (this.instance && alive(this.instance.proc)) return this.instance
    const files = await installation()
    if (!files) throw Error('missing')
    const { engine, model } = files
    await this.verify(model, signal)
    const port = await reservePort()
    const alias = 'dottie-' + randomBytes(16).toString('hex')
    const key = randomBytes(32).toString('hex')
    signal.throwIfAborted()
    const proc = spawn(
      engine,
      [
        '--model',
        model,
        '--alias',
        alias,
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--ctx-size',
        '8192',
        '--parallel',
        '1',
        '--reasoning',
        'off',
        '--offline',
        '--no-webui',
        '--no-slots',
        '--no-cache-prompt',
        '--no-mmproj',
        '--no-warmup',
        '--sleep-idle-seconds',
        '180',
        '--log-disable',
      ],
      { cwd: dirname(engine), stdio: 'ignore', windowsHide: true, env: runnerEnv(key) },
    )
    const instance = { proc, port, key, alias }
    this.instance = instance
    const done = () => {
      if (this.instance !== instance) return
      this.instance = undefined
      process.off('exit', this.close)
    }
    proc.once('error', done)
    proc.once('exit', done)
    process.once('exit', this.close)
    proc.unref()
    for (let i = 0; i < 300; i++) {
      signal.throwIfAborted()
      if (this.instance !== instance || !alive(proc)) break
      const data = await request(
        instance,
        '/v1/models',
        AbortSignal.any([signal, AbortSignal.timeout(2000)]),
      ).catch(() => null)
      if (data?.data?.some((m: { id?: string }) => m.id === alias)) return instance
      await delay(250, undefined, { signal })
    }
    throw Error('start')
  }

  async complete(input: object, signal: AbortSignal) {
    clearTimeout(this.idle)
    try {
      const runner = await this.connect(signal)
      const result = await request(runner, '/v1/chat/completions', signal, {
        ...input,
        model: runner.alias,
      })
      const item = result?.choices?.[0]
      const text = item?.message?.content
      if (item?.finish_reason !== 'stop' || typeof text !== 'string' || !text || text.length > 6000)
        throw Error('invalid')
      this.idle = setTimeout(this.close, 120000)
      this.idle.unref()
      return text
    } catch (error) {
      this.close()
      throw error
    }
  }

  close = () => {
    clearTimeout(this.idle)
    const proc = this.instance?.proc
    this.instance = undefined
    if (proc && alive(proc)) proc.kill()
    process.off('exit', this.close)
  }
}
