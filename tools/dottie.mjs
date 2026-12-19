// Shared by the local gateway after explicit consent and by the interactive CLI.
import { execFile } from 'node:child_process'
import { error, log } from 'node:console'
import { createHash } from 'node:crypto'
import {
  accessSync,
  constants,
  createReadStream,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  statfsSync,
  unlinkSync,
} from 'node:fs'
import { open } from 'node:fs/promises'
import { get } from 'node:https'
import { getCACertificates } from 'node:tls'
import { homedir, totalmem } from 'node:os'
import { basename, dirname, isAbsolute, join } from 'node:path'
import process from 'node:process'
import { createInterface } from 'node:readline/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { clearTimeout, setTimeout } from 'node:timers'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, URL } from 'node:url'
import { promisify } from 'node:util'

const defaultBuild = 'b13410'
const fastModel = Object.freeze({
  name: 'Qwen3-0.6B-Q8_0.gguf',
  url: 'https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/Qwen3-0.6B-Q8_0.gguf',
  bytes: 639446688,
  sha: '9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031',
  label: 'Qwen3 0.6B · Q8_0',
})
const model4B = Object.freeze({
  name: 'Qwen3-4B-Q4_K_M.gguf',
  url: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf',
  bytes: 2497280256,
  sha: '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5',
  label: 'Qwen3 4B · Q4_K_M',
})
const model8B = Object.freeze({
  name: 'Qwen3-8B-Q4_K_M.gguf',
  url: 'https://huggingface.co/Qwen/Qwen3-8B-GGUF/resolve/7c41481f57cb95916b40956ab2f0b139b296d974/Qwen3-8B-Q4_K_M.gguf',
  bytes: 5027783488,
  sha: 'd98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785',
  label: 'Qwen3 8B · Q4_K_M',
})

// GitHub release assets, pinned to the digest for each whole archive.
function engine(variant, bytes, sha, build = defaultBuild) {
  const name = 'llama-' + build + '-bin-' + variant
  const url = 'https://github.com/ggml-org/llama.cpp/releases/download/' + build + '/' + name
  return { name, bytes, sha, url, build }
}
const engines = {
  'win32-x64': engine(
    'win-vulkan-x64.zip',
    30859044,
    '8161c0fdec6f18035ef1972a91db014126a22e99d45df7383393279647314507',
  ),
  'linux-x64': engine(
    'ubuntu-x64.tar.gz',
    24616693,
    '348834bf57fa157ce90e2e9954466222961b827b881071cec9117974dcdd55c4',
  ),
  'darwin-arm64': engine(
    'macos-arm64.tar.gz',
    17717637,
    '1a1572312d5a2adcda7b51eecc0c61724e9a73cf8d77f07f68a44685e5f9f210',
  ),
  // b13410 ships macOS arm64 only. Pin Intel to its own official archive.
  'darwin-x64': engine(
    'macos-x64.tar.gz',
    12796715,
    'bfb6da6661087f965e53f23b3de8819f4a0bc64e4181c18da30160a2cad8af6e',
    'b13000',
  ),
}
const windows = process.platform === 'win32'
const engineEntry = windows
  ? 'llama-completion.exe'
  : process.platform === 'darwin'
    ? 'llama-completion'
    : 'llama-server'
// b13410 includes unrelated tools and network backends. Extract only the CLI
// and its libraries, including the CPU dispatch variants and OpenMP license.
const windowsFiles = [
  'llama-completion.exe',
  'llama-completion-impl.dll',
  'llama-common.dll',
  'llama.dll',
  'ggml.dll',
  'ggml-base.dll',
  'ggml-vulkan.dll',
  'ggml-cpu-alderlake.dll',
  'ggml-cpu-cannonlake.dll',
  'ggml-cpu-cascadelake.dll',
  'ggml-cpu-cooperlake.dll',
  'ggml-cpu-haswell.dll',
  'ggml-cpu-icelake.dll',
  'ggml-cpu-ivybridge.dll',
  'ggml-cpu-piledriver.dll',
  'ggml-cpu-sandybridge.dll',
  'ggml-cpu-sapphirerapids.dll',
  'ggml-cpu-skylakex.dll',
  'ggml-cpu-sse42.dll',
  'ggml-cpu-x64.dll',
  'ggml-cpu-zen4.dll',
  'libomp.dll',
  'LICENSE-LLVM-OpenMP',
]
const location = '~/.marketverse/dottie/'

export class SetupError extends Error {}
class Interrupted extends SetupError {}
class DigestError extends SetupError {}

function publicError(err, signal) {
  if (signal?.aborted) {
    const aborted = new SetupError('已取消安装，保留已下载的内容供下次继续。')
    aborted.name = 'AbortError'
    return aborted
  }
  if (err instanceof SetupError) return err
  if (err?.code === 'ENOSPC' || err?.code === 'EDQUOT')
    return new SetupError('磁盘空间不足，请释放空间后重试。')
  if (err?.code === 'EACCES' || err?.code === 'EPERM' || err?.code === 'EROFS')
    return new SetupError('没有安装目录的读写或执行权限，请检查本机权限后重试。')
  return new SetupError('配置未完成。请检查网络、剩余磁盘、目录权限和系统 tar 工具，随后重试。')
}

const stat = (path) => lstatSync(path, { throwIfNoEntry: false })

function directory(path, create = false) {
  if (!stat(path)) {
    if (!create) return false
    try {
      mkdirSync(path, { mode: 0o700 })
    } catch (err) {
      if (err.code !== 'EEXIST') throw err
    }
  }
  if (!stat(path).isDirectory() || realpathSync(path) !== path)
    throw new SetupError('安装目录必须是本机普通目录，不能使用链接。')
  return true
}

function file(path) {
  const s = stat(path)
  if (s && (!s.isFile() || s.nlink !== 1 || realpathSync(path) !== path))
    throw new SetupError('拒绝读取或修改链接及特殊文件。')
  return s
}

const host = process.platform + '-' + process.arch
const fastHosts = new Set(['darwin-arm64', 'darwin-x64', 'linux-x64'])

// The new file takes precedence even if damaged. Verification then fails
// visibly instead of silently reverting to a different model. A .part file
// alone never changes the selection. The installer and runtime verify SHA-256
// before use, so choosing a profile requires only file metadata at startup.
export function modelFor(platform, memory, home, arch = process.arch) {
  if (!fastHosts.has(platform + '-' + arch)) return model8B
  if (typeof home !== 'string' || !isAbsolute(home)) return fastModel
  // Only earlier Mac packages used 4B, based on installed physical memory.
  const legacy = platform === 'darwin' && memory < 16 * 1024 ** 3 ? model4B : model8B
  try {
    const parent = join(realpathSync(home), '.marketverse')
    const root = join(parent, 'dottie')
    if (
      directory(parent) &&
      directory(root) &&
      !file(join(root, fastModel.name)) &&
      file(join(root, legacy.name))?.size === legacy.bytes
    )
      return legacy
  } catch {
    // Unreadable or linked paths must not block offline startup. Installation
    // and model loading independently reject unsafe paths.
  }
  return fastModel
}

// Keep the runtime, installer, progress totals and status label in sync until
// restart, including while a separate --fast process installs new weights.
function startupHome() {
  if (!fastHosts.has(host) || process.env.MARKETVERSE_TEST === '1') return
  try {
    return homedir()
  } catch {
    // The offline city still works without a usable home directory.
  }
}
export const selectedModel = modelFor(process.platform, totalmem(), startupHome())

// Publish a nonempty directory atomically. A dead owner's unique marker can be
// removed without deleting a newer owner's marker, even after a process crash.
function acquire(root) {
  const lock = join(root, '.install.lock')
  const busy = new SetupError('另一个窗口或进程正在安装 Dottie，请稍后重试。')
  const release = (owner) => {
    if (owner) rmdirSync(join(lock, owner))
    try {
      rmdirSync(lock)
    } catch (err) {
      if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(err.code)) throw err
    }
  }
  if (directory(lock)) {
    const entries = readdirSync(lock)
    const owner = entries[0]
    // A crash between the two rmdir calls can leave an empty lock. New
    // owners always publish nonempty directories, so rmdir cannot evict one.
    if (entries.length) {
      if (entries.length !== 1 || !/^[1-9]\d{0,9}-[a-zA-Z0-9]{6}$/.test(owner)) throw busy
      const pid = Number(owner.split('-')[0])
      try {
        process.kill(pid, 0)
        throw busy
      } catch (err) {
        if (err.code !== 'ESRCH') throw busy
      }
      if (!directory(join(lock, owner))) throw busy
    }
    release(owner)
  }
  const temp = mkdtempSync(join(root, '.lock-'))
  const owner = process.pid + '-' + temp.slice(-6)
  try {
    mkdirSync(join(temp, owner), { mode: 0o700 })
    renameSync(temp, lock)
  } catch (err) {
    rmSync(temp, { recursive: true, force: true })
    if (stat(lock)) throw busy
    throw err
  }
  return () => release(owner)
}

function available(path) {
  const { bavail, bsize } = statfsSync(path, { bigint: true })
  return Number(bavail * bsize)
}

async function verify(path, asset, signal) {
  signal?.throwIfAborted()
  if (file(path)?.size !== asset.bytes)
    throw new SetupError(basename(path) + ' 长度不正确，请检查后移走该文件，再重试。')
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path, { signal, highWaterMark: 1024 * 1024 }))
    hash.update(chunk)
  if (hash.digest('hex') !== asset.sha)
    throw new DigestError(
      basename(path) + ' 的 SHA-256 不匹配，已停止安装。请核对后移走该文件，再重试。',
    )
}

function trusted(url, origin) {
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false
  const h = url.hostname
  if (origin === 'github.com')
    return [
      'github.com',
      'release-assets.githubusercontent.com',
      'objects.githubusercontent.com',
    ].includes(h)
  return (
    origin === 'huggingface.co' &&
    (['huggingface.co', 'cas-bridge.xethub.hf.co'].includes(h) || h.endsWith('.cdn.hf.co'))
  )
}

// Trust the OS certificate store for this download only. Do not change TLS
// settings for the gateway, market feeds, or other users of the default agent.
// https.get never follows redirects. responseFor validates each new host.
function requestAsset(url, { headers, signal }) {
  return new Promise((resolve, reject) => {
    const ca = [...new Set([...getCACertificates('default'), ...getCACertificates('system')])]
    const request = get(
      url,
      { headers, signal, ca, agent: false, rejectUnauthorized: true },
      (res) => {
        resolve({
          status: res.statusCode,
          headers: { get: (name) => res.headers[name] ?? null },
          body: Readable.toWeb(res),
        })
      },
    )
    request.on('error', reject)
  })
}

// Signed CDN redirect URLs must never reach the console or local files.
async function responseFor(asset, offset, signal, request) {
  let url = new URL(asset.url)
  const origin = url.hostname
  const headers = { 'Accept-Encoding': 'identity' }
  if (offset) headers.Range = 'bytes=' + offset + '-'
  for (let n = 0; n < 6; n++) {
    signal.throwIfAborted()
    if (!trusted(url, origin)) throw new SetupError('下载源跳转到了未批准的地址。')
    const response = await request(url, {
      redirect: 'manual',
      signal,
      headers,
      credentials: 'omit',
    })
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel()
      const next = response.headers.get('location')
      if (!next) break
      if (!URL.canParse(next, url)) break
      url = new URL(next, url)
      continue
    }
    if ([408, 429, 500, 502, 503, 504].includes(response.status)) {
      await response.body?.cancel()
      throw new Interrupted('下载源暂时不可用，请稍后重试。')
    }
    const size = response.headers.get('content-length')
    const expected = 'bytes ' + offset + '-' + (asset.bytes - 1) + '/' + asset.bytes
    if (
      !response.body ||
      (offset
        ? response.status !== 206 || response.headers.get('content-range') !== expected
        : response.status !== 200) ||
      (size !== null && size !== String(asset.bytes - offset)) ||
      (response.headers.get('content-encoding') ?? 'identity') !== 'identity'
    ) {
      await response.body?.cancel()
      throw new SetupError('下载响应无效或服务端不支持本次续传，请检查网络后重试。')
    }
    return response.body
  }
  throw new SetupError('下载源重定向异常。')
}

// Keep partial downloads only under the pinned filename. Resume never truncates or
// overwrites existing bytes. A full digest check covers the old and new portions.
function partial(root, asset) {
  if (basename(asset.name) !== asset.name || !/^[a-z0-9][a-z0-9._-]+$/i.test(asset.name))
    throw new SetupError('安装文件名无效。')
  return join(root, asset.name + '.part')
}

function cachedBytes(root, asset) {
  const bytes = file(partial(root, asset))?.size ?? 0
  if (bytes > asset.bytes) throw new SetupError('缓存长度异常，请核对并移走异常的 .part 文件。')
  return bytes
}

async function transfer(path, asset, report, request, signal, progress) {
  signal?.throwIfAborted()
  const original = file(path)
  let downloaded = original?.size ?? 0
  if (downloaded < asset.bytes) {
    const controller = new globalThis.AbortController()
    const active = signal
      ? globalThis.AbortSignal.any([controller.signal, signal])
      : controller.signal
    const timer = setTimeout(() => controller.abort(), 120000)
    try {
      report((downloaded ? '续传 ' : '下载 ') + asset.name + ' …')
      const body = await responseFor(asset, downloaded, active, request)
      active.throwIfAborted()
      const handle = await open(path, original ? 'a' : 'wx', 0o600)
      try {
        const current = await handle.stat()
        const visible = file(path)
        if (
          current.nlink !== 1 ||
          current.size !== downloaded ||
          current.ino !== visible?.ino ||
          current.dev !== visible.dev ||
          (original && (original.ino !== current.ino || original.dev !== current.dev))
        )
          throw new SetupError('下载文件已变化，请检查是否另有安装任务。')
        let last = -1,
          update = 0
        await pipeline(
          Readable.fromWeb(body),
          async function track(input) {
            for await (const chunk of input) {
              timer.refresh()
              downloaded += chunk.byteLength
              if (downloaded > asset.bytes) throw new SetupError('下载超过预期长度。')
              await handle.writeFile(chunk)
              if (Date.now() >= update || downloaded === asset.bytes) {
                progress(downloaded)
                update = Date.now() + 250
              }
              const pct = Math.floor((100 * downloaded) / asset.bytes)
              if (pct >= last + 2 || pct === 100) {
                report(asset.name + ' ' + pct + '%')
                last = pct
              }
            }
          },
          { signal: active },
        )
      } finally {
        await handle.close()
      }
      if (downloaded < asset.bytes) throw new Interrupted('下载中断，下次运行可继续下载。')
    } catch (err) {
      if (err instanceof SetupError || signal?.aborted) throw err
      if (err?.path || err?.syscall === 'write') throw publicError(err)
      throw new Interrupted('下载中断，请检查网络后重试。已下载的部分可继续使用。')
    } finally {
      clearTimeout(timer)
      controller.abort()
    }
  }
}

export async function download(
  root,
  asset,
  report = log,
  request = requestAsset,
  { signal, progress = () => {}, verifying = () => {}, retries = 0 } = {},
) {
  const path = partial(root, asset)
  for (let attempt = 0; ; attempt++) {
    try {
      await transfer(path, asset, report, request, signal, progress)
      break
    } catch (err) {
      if (!(err instanceof Interrupted) || attempt >= retries || signal?.aborted) throw err
      report('下载暂时中断，正在重试…')
      await delay(1000 * 2 ** attempt, undefined, { signal })
    }
  }
  signal?.throwIfAborted()
  verifying()
  report('正在核对 ' + asset.name + ' 的 SHA-256…')
  try {
    await verify(path, asset, signal)
  } catch (err) {
    if (!(err instanceof DigestError)) throw err
    // Preserve invalid cached data for diagnosis without trapping subsequent
    // retries in a checksum failure loop or replacing any working installation.
    const rejected = mkdtempSync(join(root, '.rejected-'))
    renameSync(path, join(rejected, basename(path)))
    throw new SetupError(
      '下载文件的 SHA-256 不匹配，已单独保留异常文件。请核对磁盘空间后重新下载。',
    )
  }
  return path
}

function hasEngine(path) {
  if (!directory(path)) return false
  const binary = join(path, engineEntry)
  if (!file(binary)?.size)
    throw new SetupError('引擎目录已存在但缺少启动文件。请核对原目录，安装器不会覆盖它。')
  accessSync(binary, constants.X_OK)
  return true
}

// Windows may briefly keep newly extracted DLLs open. Retry only file-system
// contention, never a failed validation, a missing file or another download.
export async function settleFiles(operation, signal, enabled = windows) {
  for (let i = 0; ; i++) {
    signal?.throwIfAborted()
    try {
      return operation()
    } catch (error) {
      if (!enabled || i >= 6 || !['EBUSY', 'EPERM', 'EACCES'].includes(error.code)) throw error
      await delay(100 * 2 ** i, undefined, { signal })
    }
  }
}

const exec = promisify(execFile)
async function unpack(root, archive, build, signal) {
  const tar = windows ? join(process.env.SystemRoot, 'System32', 'tar.exe') : '/usr/bin/tar'
  const run = async (args) => {
    signal?.throwIfAborted()
    try {
      const { stdout } = await exec(tar, args, {
        cwd: root,
        signal,
        timeout: 90000,
        windowsHide: true,
        encoding: 'utf8',
        env: {
          PATH: windows ? dirname(tar) : '/usr/bin:/bin',
          SystemRoot: process.env.SystemRoot,
          COPYFILE_DISABLE: '1',
        },
      })
      return stdout
    } catch {
      throw new SetupError('推理引擎解压失败，请检查系统 tar 工具和磁盘空间后重试。')
    }
  }
  const name = basename(archive)
  const names = (await run(['-tf', name])).trimEnd().split(/\r?\n/)
  // Unix releases contain one wrapper directory. Windows ZIPs are flat.
  const prefix = 'llama-' + build + '/'
  const wrapped = names.every((n) => n.startsWith(prefix))
  const listed = new Set()
  for (const n of names) {
    if (wrapped && n === prefix) continue
    const leaf = wrapped ? n.slice(prefix.length) : n
    const key = windows ? leaf.toLowerCase() : leaf
    if (!/^[a-z0-9._+-]+$/i.test(leaf) || leaf.endsWith('.') || listed.has(key))
      throw new SetupError('安装包文件路径异常，已停止解压。')
    listed.add(key)
  }
  const allowed = windows ? new Set(windowsFiles) : listed
  const selected = windows ? windowsFiles.map((item) => (wrapped ? prefix : '') + item) : []
  if (!selected.every((item) => names.includes(item)))
    throw new SetupError('安装包缺少 Windows 命令行引擎或必要文件，已停止解压。')
  const target = join(root, build)
  const stage = mkdtempSync(join(root, '.unpack-'))
  try {
    await run([
      '-xf',
      name,
      '-C',
      basename(stage),
      ...(wrapped ? ['--strip-components=1'] : []),
      ...selected,
    ])
    signal?.throwIfAborted()
    for (const item of readdirSync(stage)) {
      if (!allowed.delete(item)) throw new SetupError('引擎解压文件与清单不符。')
      const path = join(stage, item)
      // libc and ggml may use version aliases. Accept only local file aliases.
      if (!windows && stat(path).isSymbolicLink()) {
        const link = readlinkSync(path)
        const dest = realpathSync(path)
        if (basename(link) === link && dirname(dest) === stage && file(dest)) continue
        throw new SetupError('引擎库指向了安装目录之外。')
      }
      file(path)
    }
    if (allowed.size) throw new SetupError('推理引擎解压不完整，请重试。')
    await settleFiles(() => {
      if (!hasEngine(stage) || stat(target)) throw new SetupError('引擎目录已存在，已停止安装。')
      renameSync(stage, target)
    }, signal)
    await settleFiles(() => unlinkSync(archive))
  } finally {
    if (stat(stage)) rmSync(stage, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 })
  }
}

async function ask() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new SetupError('请在交互式终端运行此命令，未开始下载。')
  const reader = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (
      (await reader.question('确认下载并安装？输入 y 继续，其他输入取消。 '))
        .trim()
        .toLowerCase() === 'y'
    )
  } finally {
    reader.close()
  }
}

export function installerInfo() {
  const runtime = engines[host]
  return { supported: !!runtime, total: selectedModel.bytes + (runtime?.bytes ?? 0) }
}

// Progress hint only. Never create directories, hash 5 GB at startup or count
// files from another platform. Installation rechecks everything under its lock.
export function pendingBytes(home) {
  const runtime = engines[host]
  const model = selectedModel
  try {
    if (home === undefined) home = homedir()
    if (!runtime || !isAbsolute(home)) return 0
    const parent = join(realpathSync(home), '.marketverse')
    const root = join(parent, 'dottie')
    if (!directory(parent) || !directory(root)) return 0
    const ready = hasEngine(join(root, runtime.build))
    const present = file(join(root, model.name))
    if (present && (ready || present.size !== model.bytes)) return 0
    const engineBytes = ready ? runtime.bytes : cachedBytes(root, runtime)
    return engineBytes + (present ? model.bytes : cachedBytes(root, model))
  } catch {
    return 0
  }
}

// This is the only installation entry point for the gateway. It deliberately
// accepts neither URLs nor file paths, HTTP clients, engine IDs or credentials.
export async function installDottie({ signal, onProgress } = {}) {
  return setup({
    signal,
    onProgress,
    weights: selectedModel,
    report: () => {},
    confirm: () => true,
    retries: 2,
  })
}

export async function setup(options = {}) {
  try {
    return await runSetup(options)
  } catch (err) {
    throw publicError(err, options.signal)
  }
}

async function runSetup({
  home = homedir(),
  check = false,
  fast = false,
  platform = host,
  confirm = ask,
  report = log,
  request = requestAsset,
  weights,
  runtime = engines[platform],
  freeSpace = available,
  retries = 0,
  signal,
  onProgress = () => {},
} = {}) {
  signal?.throwIfAborted()
  if (!isAbsolute(home)) throw new SetupError('无法确定当前用户的主目录，请检查系统设置。')
  if (fast && (!fastHosts.has(platform) || check))
    throw new SetupError('--fast 仅用于 Mac 和 Linux x64 安装轻量模型，不能与 --check 同时使用。')
  const [system, arch] = platform.split('-')
  weights ??= fast ? fastModel : modelFor(system, totalmem(), home, arch)
  const parent = join(realpathSync(home), '.marketverse')
  const root = join(parent, 'dottie')
  const build = runtime?.build ?? defaultBuild
  const enginePath = join(root, build)
  const modelPath = join(root, weights.name)
  const installed =
    '本机引擎文件存在，' +
    (weights.label ?? weights.name) +
    ' 模型 SHA-256 校验通过。' +
    (fast ? '请重启 MarketVerse 以使用轻量模型。' : '请在 MarketVerse 中打开 Dottie。')
  const total = weights.bytes + (runtime?.bytes ?? 0)
  let engineBytes = 0,
    modelBytes = 0
  const emit = (stage) => {
    signal?.throwIfAborted()
    onProgress({ stage, downloaded: engineBytes + modelBytes, total })
    if (stage !== 'done') signal?.throwIfAborted()
  }
  emit('checking')
  const exists = directory(parent) && directory(root)
  let ready = exists && hasEngine(enginePath)
  let present = exists && file(modelPath)
  const checkModel = async () => {
    emit('verifying')
    report('正在核对已下载的模型…')
    await verify(modelPath, weights, signal)
  }
  if (present && (check || ready)) {
    engineBytes = ready ? (runtime?.bytes ?? 0) : 0
    modelBytes = weights.bytes
    await checkModel()
  }
  if (present && ready) {
    emit('done')
    report(installed)
    return
  }
  if (!ready && !runtime)
    throw new SetupError(
      '此平台没有预设的推理引擎包。请手动安装 llama.cpp ' +
        build +
        '，将 ' +
        engineEntry +
        ' 和所需库放入 ' +
        location +
        build +
        '/ 后重试。',
    )
  if (check)
    throw new SetupError(
      '缺少' +
        [!ready && 'llama.cpp ' + build, !present && weights.name].filter(Boolean).join('、') +
        '。检查模式不下载或启动模型。',
    )
  report('Dottie 将在当前用户的 ' + location + ' 安装本机模型。')
  if (fast) report('轻量模型单独安装，保留原模型文件。重启 MarketVerse 后优先使用轻量模型。')
  const [variant, size, space] =
    weights === fastModel
      ? ['0.6B', '660 MB', '2 GB']
      : weights === model4B
        ? ['4B', '2.6 GB', '4 GB']
        : ['8B', '5.1 GB', '6 GB']
  report('完整安装约下载 ' + size + '，建议至少预留 ' + space + ' 磁盘空间。已就绪的文件将跳过。')
  if (!ready) report('推理引擎来自 GitHub 的 ggml-org/llama.cpp ' + build + '。')
  if (!present) report('模型来自 Hugging Face 的 Qwen/Qwen3-' + variant + '-GGUF。')
  if (!(await confirm())) {
    report('已取消，未开始下载。')
    return
  }
  signal?.throwIfAborted()
  directory(parent, true)
  directory(root, true)
  const release = acquire(root)
  try {
    // Another process may have finished while the user confirmed.
    ready = hasEngine(enginePath)
    present = file(modelPath)
    engineBytes = ready ? (runtime?.bytes ?? 0) : cachedBytes(root, runtime)
    modelBytes = present ? weights.bytes : cachedBytes(root, weights)
    emit('checking')
    if (present) await checkModel()
    const required = total - engineBytes - modelBytes + (ready ? 0 : 400000000) + 64000000
    if (freeSpace(root) < required)
      throw new SetupError(
        '磁盘空间不足，请至少留出 ' +
          (Math.ceil(required / 100000000) / 10).toFixed(1) +
          ' GB 后重试。',
      )
    if (!ready) {
      emit('engine')
      const archive = await download(root, runtime, report, request, {
        signal,
        retries,
        progress(bytes) {
          engineBytes = bytes
          emit('engine')
        },
        verifying() {
          emit('verifying')
        },
      })
      emit('extracting')
      await unpack(root, archive, build, signal)
    }
    if (!present) {
      emit('model')
      const part = await download(root, weights, report, request, {
        signal,
        retries,
        progress(bytes) {
          modelBytes = bytes
          emit('model')
        },
        verifying() {
          emit('verifying')
        },
      })
      signal?.throwIfAborted()
      // link() fails if another process has installed the model in the meantime.
      linkSync(part, modelPath)
      unlinkSync(part)
    }
  } finally {
    release()
  }
  emit('done')
  report(installed)
}

if (import.meta.main && basename(fileURLToPath(import.meta.url)) === 'dottie.mjs') {
  const args = process.argv.slice(2)
  try {
    if (args.length > 1 || (args.length === 1 && !['--check', '--fast'].includes(args[0])))
      throw new SetupError('用法为 node tools/dottie.mjs [--check | --fast]。')
    await setup({ check: args[0] === '--check', fast: args[0] === '--fast', retries: 2 })
  } catch (e) {
    error(publicError(e).message)
    process.exitCode = 1
  }
}
