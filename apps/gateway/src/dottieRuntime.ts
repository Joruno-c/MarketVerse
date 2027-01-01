import { randomBytes, createHash } from 'node:crypto'
import { spawn, type ChildProcess } from 'node:child_process'
import { constants } from 'node:fs'
import { access, lstat, open, realpath } from 'node:fs/promises'
import { createServer } from 'node:net'
import { Agent, request as localRequest } from 'node:http'
import { once } from 'node:events'
import { availableParallelism, homedir, totalmem } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

import { VerifiedWeights } from './dottieWeights'
import { selectedModel } from '../../../tools/dottie.mjs'
import { digestOnWorker } from '../../../tools/dottie-reader.mjs'
const { sha: modelHash, bytes: modelBytes } = selectedModel
function buildFor(platform: string, arch: string) {
  return platform === 'darwin' && arch === 'x64' ? 'b13000' : 'b13410'
}
export const engineVersion = buildFor(process.platform, process.arch)
export const classificationInstruction = '把问句分到以下类别，返回最匹配的类别编号 id。'

// Internal metadata only. Symbols never enter JSON sent to the local server.
export const fixedFocus = Symbol('fixedFocus')
export const candleFocus = Symbol('candleFocus')
export type LocalPrompt = {
  [fixedFocus]?: boolean
  [candleFocus]?: boolean
  messages: { role: string; content: string }[]
  temperature: number
  top_p: number
  max_tokens: number
  response_format: { json_schema: { schema: object } }
}

export type CliAttempt = {
  verifyMs: number
  spawnMs: number
  firstOutputMs: number
  finishMs: number
}
export type StartupTiming = { verifyMs: number; loadMs: number; cliAttempts?: CliAttempt[] }
export interface LocalModel {
  installed(detail?: { prepared: boolean }): Promise<boolean>
  prepare?: (signal: AbortSignal) => Promise<void>
  complete(input: LocalPrompt, signal: AbortSignal, timing?: StartupTiming): Promise<string>
  close(): void
}

// No host/port, binary paths or provider credentials are accepted from the client.
// The child gets a dedicated random identity and secret on a private loopback port.
export function runnerEnv(key?: string) {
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
export async function installation() {
  if (process.env.MARKETVERSE_TEST === '1') return
  try {
    const home = homedir()
    if (!isAbsolute(home)) return
    const parent = join(await realpath(home), '.marketverse')
    const directory = join(parent, 'dottie')
    const model = join(directory, selectedModel.name)
    const engine = join(
      directory,
      engineVersion,
      process.platform === 'win32'
        ? 'llama-completion.exe'
        : process.platform === 'darwin'
          ? 'llama-completion'
          : 'llama-server',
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

// Use one local process per question on Windows and macOS. No listener, transcript file
// or private context in the command line. Only a small integer range
// appears in the output schema.
export function completionJob(
  model: string,
  input: LocalPrompt,
  smallMac = process.platform === 'darwin' && totalmem() <= 8 * 1024 ** 3,
  compactArm = false,
  lightArm = false,
) {
  // Preserve open-ended ranking. Only shorten a known instruction when the
  // reading has already fixed the primary topic. Retries and unfamiliar
  // message layouts retain the full prompt and the original engine options.
  const singleInstruction =
    lightArm &&
    input[fixedFocus] === true &&
    input.messages.length === 2 &&
    input.messages[0].role === 'system' &&
    input.messages[0].content === classificationInstruction &&
    input.messages[1].role === 'user'
  // Keep the user message (all candidates, context and question) on stdin.
  // Never substitute any message text into the process arguments.
  const messages = singleInstruction ? input.messages.slice(1) : input.messages
  // The CLI's context also holds the input. Budget against the UTF-8 byte
  // count (including long pasted questions) and leave room for the template.
  const text = messages.map((m) => m.content.replace(/[\r\n\u2028\u2029]+/g, '  ')).join('  ')
  // Each response is a single digit. Bound by UTF-8 bytes even on all-CJK
  // input, with room for the control tokens and the end marker.
  const context = Math.max(512, Math.ceil((Buffer.byteLength(text) + 192) / 256) * 256)
  // Keep small unified-memory systems within budget, including headless Macs
  // without Metal. Avoid creating an independent GPU copy of the weights.
  const args = [
    '--model',
    model,
    '--ctx-size',
    String(context),
    '--batch-size',
    smallMac ? '256' : '512',
    '--ubatch-size',
    smallMac ? '64' : '128',
    ...(smallMac ? ['--device', 'none', '--gpu-layers', '0', '--cache-type-k', 'q8_0'] : []),
    // No GPU memory budget needs to be estimated for a CPU-only model.
    // Keep the same micro-batch and cache precision for answer parity.
    ...(compactArm ? ['--fit', 'off'] : []),
    '--offline',
    '--no-warmup',
    '--conversation',
    '--single-turn',
    '--simple-io',
    '--no-escape',
    '--no-display-prompt',
    '--no-perf',
    '--reasoning',
    'off',
    '--color',
    'off',
    // In interactive-first mode llama-completion subtracts stdin tokens from
    // -n. Stop at the context boundary instead. The deadline and output
    // size checks below still apply, even when generation fails to end.
    '-n',
    '-2',
    '--temp',
    String(input.temperature),
    '--top-p',
    String(input.top_p),
    '--system-prompt',
    singleInstruction ? '按问句选最匹配的类别编号 id，返回 JSON。' : '根据问题分类，返回 JSON。',
    '--json-schema',
    JSON.stringify(input.response_format.json_schema.schema),
  ]
  // Single-turn mode reads one line. Do not let pasted newlines delimit it.
  // In b13410, --device none keeps tensors on CPU but Metal registers devices
  // before the model is loaded. Disable that registration in this child only.
  const env: NodeJS.ProcessEnv = compactArm ? { GGML_METAL_DEVICES: '0' } : {}
  if (singleInstruction) args.push('--no-repack')
  return { args, stdin: text + '\n', env }
}

export function lightIntelMac(
  platform = process.platform,
  arch = process.arch,
  label = selectedModel.label,
) {
  return platform === 'darwin' && arch === 'x64' && label === 'Qwen3 0.6B · Q8_0'
}

export function nativeCompletionJob(
  model: string,
  input: LocalPrompt,
  platform = process.platform,
  arch = process.arch,
  memory = totalmem(),
  label = selectedModel.label,
  cpuSlots?: number,
) {
  const smallMac = platform === 'darwin' && memory <= 8 * 1024 ** 3
  const lightArm = platform === 'darwin' && arch === 'arm64' && label === 'Qwen3 0.6B · Q8_0'
  const job = completionJob(model, input, smallMac, smallMac && lightArm, lightArm)
  if (!lightIntelMac(platform, arch, label)) return job

  // b13000 for Intel has CPU/Accelerate backends. These small, single-turn
  // jobs share the machine with the renderer. Leave a slot free when possible,
  // avoid workers spinning at barriers, and skip auto-fitting this CPU model.
  // Keep both phases on the same thread budget, without changing prompt bytes,
  // batch boundaries, cache precision, context or the weight layout.
  const slots = cpuSlots ?? availableParallelism()
  const threads = String(Number.isSafeInteger(slots) ? Math.max(1, Math.min(4, slots - 1)) : 1)
  job.args.push(
    '--threads',
    threads,
    '--threads-batch',
    threads,
    '--poll',
    '0',
    '--poll-batch',
    '0',
    '--fit',
    'off',
  )
  // b13000 resolves a zero temperature by choosing the top allowed token.
  // Keep the original JSON grammar and the entire question. No non-zero
  // temperature or nucleus-sampling request can take this shortcut.
  if (input.temperature === 0 && input.top_p === 1) job.args.push('--samplers', 'temperature')
  job.env.VECLIB_MAXIMUM_THREADS = threads
  return job
}

// b13000 on Intel macOS accepts its prefilled prompt through a fixed
// descriptor alias. Do not change how the question reaches the child:
// the sole input remains a single UTF-8 line on the existing private pipe.
// Keep the interactive fallback for retries, unexpected shapes, the
// small-memory profile and platforms outside the measured configuration.
export function installedCompletionJob(
  model: string,
  input: LocalPrompt,
  platform = process.platform,
  arch = process.arch,
  memory = totalmem(),
  label = selectedModel.label,
  cpuSlots?: number,
  revision: string = buildFor(platform, arch),
) {
  const job = nativeCompletionJob(model, input, platform, arch, memory, label, cpuSlots)
  if (
    revision === 'b13000' &&
    lightIntelMac(platform, arch, label) &&
    Number.isSafeInteger(memory) &&
    memory > 8 * 1024 ** 3 &&
    input.temperature === 0 &&
    input.top_p === 1 &&
    input.max_tokens === 24 &&
    typeof input[fixedFocus] === 'boolean' &&
    input.messages.length === 2 &&
    input.messages[0].role === 'system' &&
    input.messages[0].content === classificationInstruction &&
    input.messages[1].role === 'user' &&
    input.messages[1].content.endsWith(' /no_think') &&
    !job.stdin.includes('\0') &&
    /^[^\r\n\u2028\u2029]+\n$/u.test(job.stdin)
  )
    job.args.push('--file', '/dev/fd/0')
  return job
}

export function completionText(raw: string) {
  const text = raw
    .trim()
    .replace(/^>\s*/, '')
    .replace(/\s*\[end of text\]$/, '')
    .trim()
  if (!text.startsWith('{') || !text.endsWith('}') || text.length > 128) throw Error('invalid')
  return text
}

// Hashing in the Intel Mac gateway can delay quotes. Each worker performs
// one full-file check. Larger models keep the stream policy on Intel Macs.
// The prefetch policy stays unchanged everywhere else.
export function installedReader(
  platform = process.platform,
  arch = process.arch,
  label = selectedModel.label,
) {
  if (lightIntelMac(platform, arch, label)) return 'worker' as const
  return platform === 'darwin' && arch === 'x64' ? ('stream' as const) : ('prefetch' as const)
}

// Never start the engine before checking the entire digest. The third and
// fourth arguments are only set by isolated benchmarks and unit tests.
export async function modelDigest(
  path: string,
  signal: AbortSignal,
  reader: 'stream' | 'prefetch' | 'single' | 'worker' = installedReader(),
  blockKiB: 256 | 1024 | 4096 = 1024,
) {
  signal.throwIfAborted()
  if (reader === 'worker') return digestOnWorker(path, signal)
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    signal.throwIfAborted()
    const hash = createHash('sha256')
    // Match v2.2.1 on Intel Macs. Two independent runs showed no benefit
    // from the combined read-ahead and abbreviated prompt there.
    if (reader === 'stream') {
      for await (const part of file.createReadStream({
        signal,
        highWaterMark: 4 * 1024 * 1024,
        autoClose: false,
      }))
        hash.update(part)
      return hash.digest('hex')
    }
    const size = blockKiB * 1024
    if (reader === 'single') {
      // Reuse only after the synchronous hash update, including for a short read.
      const block = Buffer.allocUnsafe(size)
      for (;;) {
        const { bytesRead } = await file.read(block)
        signal.throwIfAborted()
        if (!bytesRead) break
        hash.update(block.subarray(0, bytesRead))
      }
      return hash.digest('hex')
    }
    // The other platforms keep one outstanding read while hashing.
    const blocks = [Buffer.allocUnsafe(size), Buffer.allocUnsafe(size)]
    let index = 0
    let reading = file.read(blocks[index])
    for (;;) {
      const { bytesRead, buffer } = await reading
      signal.throwIfAborted()
      if (!bytesRead) break
      index = 1 - index
      reading = file.read(blocks[index])
      hash.update(buffer.subarray(0, bytesRead))
    }
    return hash.digest('hex')
  } finally {
    await file.close()
  }
}

// The CI comparison substitutes the previous startup policy. Neither
// configuration can be selected by an HTTP client or a settings file.
export const modelStartup = {
  digest: modelDigest,
  completion: installedCompletionJob,
  serverArgs:
    selectedModel.label === 'Qwen3 0.6B · Q8_0' ? ['--fit', 'off', '--threads-http', '2'] : [],
  probeDelay: (attempt: number) =>
    attempt < 48 ? 15 : attempt < 70 ? 40 : attempt < 88 ? 100 : 250,
}

export class LocalRuntime implements LocalModel {
  private readonly weights: VerifiedWeights
  private completion?: ChildProcess
  private instance?: Instance
  private idle?: NodeJS.Timeout

  constructor(private readonly startup = modelStartup) {
    this.weights = new VerifiedWeights(startup.digest, modelHash)
  }

  // The Intel Mac panel and the opt-in first-frame check share a process.
  // Neither one sends a prompt, starts the model or begins a download.
  readonly prepare = lightIntelMac()
    ? async (signal: AbortSignal) => {
        signal.throwIfAborted()
        const files = await installation()
        if (!files) throw Error('missing')
        await this.weights.verify(files.model, signal)
      }
    : undefined

  async installed(detail?: { prepared: boolean }) {
    // Keep installation failures on the same path on every architecture.
    // Only the status endpoint needs the additional in-process observation.
    const files = await installation()
    if (detail)
      detail.prepared = !!this.prepare && !!files && (await this.weights.current(files.model))
    return !!files
  }
  private async connect(signal: AbortSignal, timing: StartupTiming) {
    if (this.instance && alive(this.instance.proc)) return this.instance
    const files = await installation()
    if (!files) throw Error('missing')
    const { engine, model } = files
    await this.weights.verify(model, signal, timing)
    const started = performance.now()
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
        // Enough for two maximum-length questions and the short topic list.
        '4096',
        // Small batches keep prompt processing within the memory of CPU-only hosts.
        '--batch-size',
        '512',
        '--ubatch-size',
        '128',
        '--parallel',
        '1',
        ...this.startup.serverArgs,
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
    // Probe quickly while a small model starts, then back off for slower disks.
    for (let i = 0; i < 400; i++) {
      signal.throwIfAborted()
      if (this.instance !== instance || !alive(proc)) break
      const data = await request(
        instance,
        '/v1/models',
        AbortSignal.any([signal, AbortSignal.timeout(2000)]),
      ).catch(() => null)
      if (data?.data?.some((m: { id?: string }) => m.id === alias)) {
        timing.loadMs += performance.now() - started
        return instance
      }
      await delay(this.startup.probeDelay(i), undefined, { signal })
    }
    throw Error('start')
  }

  private async singleTurn(input: LocalPrompt, signal: AbortSignal, timing: StartupTiming) {
    const files = await installation()
    if (!files) throw Error('missing')
    const { engine, model } = files
    const verifiedBefore = timing.verifyMs
    await this.weights.verify(model, signal, timing)
    signal.throwIfAborted()
    const { args, stdin, env } = this.startup.completion(model, input)
    const attempts = timing.cliAttempts
    const started = attempts ? performance.now() : 0
    const proc = spawn(engine, args, {
      cwd: dirname(engine),
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
      env: { ...runnerEnv(), ...env },
      signal,
    })
    let spawned: number | undefined
    let firstOutput: number | undefined
    if (attempts)
      proc.once('spawn', () => {
        spawned = performance.now()
      })
    this.completion = proc
    process.once('exit', this.close)
    try {
      const raw = await new Promise<string>((resolve, reject) => {
        let out = ''
        proc.once('error', reject)
        proc.stdin.on('error', reject)
        proc.stdout.on('error', reject)
        proc.stdout.setEncoding('utf8').on('data', (part: string) => {
          if (attempts) firstOutput ??= performance.now()
          out += part
          if (out.length > 512) reject(Error('oversize'))
        })
        proc.once('close', (code) => {
          if (code === 0) return resolve(out)
          // A refused input descriptor can exit before producing anything.
          // Route only this empty failure to the existing one-retry path,
          // which uses ordinary stdin. Never accept output from a failed run.
          if (code === 1 && !out && args.at(-2) === '--file' && args.at(-1) === '/dev/fd/0')
            return resolve('')
          reject(Error('engine'))
        })
        proc.stdin.end(stdin, 'utf8')
      })
      signal.throwIfAborted()
      // An incomplete reply should follow the same validation and one-retry
      // path as malformed JSON from the server. Never expose its raw output.
      try {
        return completionText(raw)
      } catch {
        return ''
      }
    } finally {
      if (attempts && spawned !== undefined) {
        // stdout can start with a CLI prompt. Its first chunk is an observable
        // boundary, not a claim about when loading or token generation ended.
        const ended = performance.now()
        const first = firstOutput ?? spawned
        attempts.push({
          verifyMs: Math.round(timing.verifyMs - verifiedBefore),
          spawnMs: Math.round(spawned - started),
          firstOutputMs: Math.round(first - spawned),
          finishMs: Math.round(ended - first),
        })
      }
      if (alive(proc)) proc.kill()
      if (this.completion === proc) this.completion = undefined
      process.off('exit', this.close)
    }
  }

  async complete(
    input: LocalPrompt,
    signal: AbortSignal,
    timing: StartupTiming = { verifyMs: 0, loadMs: 0 },
  ) {
    clearTimeout(this.idle)
    try {
      if (process.platform === 'win32' || process.platform === 'darwin')
        return await this.singleTurn(input, signal, timing)
      const runner = await this.connect(signal, timing)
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
    this.weights.cancel()
    clearTimeout(this.idle)
    if (this.completion && alive(this.completion)) this.completion.kill()
    this.completion = undefined
    const proc = this.instance?.proc
    this.instance = undefined
    if (proc && alive(proc)) proc.kill()
    process.off('exit', this.close)
  }
}
