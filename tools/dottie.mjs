// A standalone, opt-in installer. The app and its HTTP handlers never run this script.
import { execFileSync } from 'node:child_process'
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
  rmSync,
  unlinkSync,
} from 'node:fs'
import { open } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import process from 'node:process'
import { createInterface } from 'node:readline/promises'
import { pipeline } from 'node:stream/promises'
import { clearTimeout, setTimeout } from 'node:timers'
import { URL } from 'node:url'

const build = 'b13410'
const model = {
  name: 'Qwen3-8B-Q4_K_M.gguf',
  url: 'https://huggingface.co/Qwen/Qwen3-8B-GGUF/resolve/7c41481f57cb95916b40956ab2f0b139b296d974/Qwen3-8B-Q4_K_M.gguf',
  bytes: 5027783488,
  sha: 'd98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785',
}

// GitHub release assets, pinned to the digest for each whole archive.
function engine(variant, bytes, sha) {
  const name = 'llama-' + build + '-bin-' + variant
  const url = 'https://github.com/ggml-org/llama.cpp/releases/download/' + build + '/' + name
  return { name, bytes, sha, url }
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
}
const windows = process.platform === 'win32'
const server = windows ? 'llama-server.exe' : 'llama-server'
const location = '~/.marketverse/dottie/'
const installed =
  '本机引擎文件存在，Qwen3 8B 模型 SHA-256 校验通过。请在 MarketVerse 中打开 Dottie。'

class SetupError extends Error {}
const stat = (path) => lstatSync(path, { throwIfNoEntry: false })

function directory(path, create = false) {
  if (!stat(path)) {
    if (!create) return false
    mkdirSync(path, { mode: 0o700 })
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

async function verify(path, asset) {
  if (file(path)?.size !== asset.bytes)
    throw new SetupError(basename(path) + ' 长度不正确，请检查后移走该文件，再重试。')
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path, { highWaterMark: 1024 * 1024 }))
    hash.update(chunk)
  if (hash.digest('hex') !== asset.sha)
    throw new SetupError(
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

// Signed CDN redirect URLs must never reach the console or local files.
async function responseFor(asset, offset, signal, request) {
  let url = new URL(asset.url)
  const origin = url.hostname
  const headers = { 'Accept-Encoding': 'identity' }
  if (offset) headers.Range = 'bytes=' + offset + '-'
  for (let n = 0; n < 6; n++) {
    if (!trusted(url, origin)) throw new SetupError('下载源跳转到了未批准的地址。')
    const response = await request(url, { redirect: 'manual', signal, headers })
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel()
      const next = response.headers.get('location')
      if (!next) break
      url = new URL(next, url)
      continue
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
export async function download(root, asset, report = log, request = globalThis.fetch) {
  if (basename(asset.name) !== asset.name || !/^[a-z0-9][a-z0-9._-]+$/i.test(asset.name))
    throw new SetupError('安装文件名无效。')
  const path = join(root, asset.name + '.part')
  const original = file(path)
  let downloaded = original?.size ?? 0
  if (downloaded < asset.bytes) {
    const controller = new globalThis.AbortController()
    const timer = setTimeout(() => controller.abort(), 120000)
    try {
      report((downloaded ? '续传 ' : '下载 ') + asset.name + ' …')
      const body = await responseFor(asset, downloaded, controller.signal, request)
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
        let last = -1
        await pipeline(
          body,
          async function* track(input) {
            for await (const chunk of input) {
              timer.refresh()
              downloaded += chunk.byteLength
              if (downloaded > asset.bytes) throw new SetupError('下载超过预期长度。')
              const pct = Math.floor((100 * downloaded) / asset.bytes)
              if (pct >= last + 2 || pct === 100) {
                report(asset.name + ' ' + pct + '%')
                last = pct
              }
              yield chunk
            }
          },
          handle.createWriteStream(),
        )
      } finally {
        await handle.close()
      }
      if (downloaded < asset.bytes) throw new SetupError('下载中断，下次运行可继续下载。')
    } finally {
      clearTimeout(timer)
      controller.abort()
    }
  }
  report('正在核对 ' + asset.name + ' 的 SHA-256…')
  await verify(path, asset)
  return path
}

function hasEngine(path) {
  if (!directory(path)) return false
  const binary = join(path, server)
  if (!file(binary)?.size)
    throw new SetupError('引擎目录已存在但缺少启动文件。请核对原目录，安装器不会覆盖它。')
  accessSync(binary, constants.X_OK)
  return true
}

function unpack(root, archive) {
  const tar = windows ? join(process.env.SystemRoot, 'System32', 'tar.exe') : '/usr/bin/tar'
  const run = (args) =>
    execFileSync(tar, args, {
      cwd: root,
      windowsHide: true,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, COPYFILE_DISABLE: '1' },
    })
  const name = basename(archive)
  const names = run(['-tf', name]).trimEnd().split(/\r?\n/)
  // Unix releases contain one wrapper directory. Windows ZIPs are flat.
  const prefix = 'llama-' + build + '/'
  const wrapped = names.every((n) => n.startsWith(prefix))
  for (const n of names) {
    if (wrapped && n === prefix) continue
    const leaf = wrapped ? n.slice(prefix.length) : n
    if (!/^[a-z0-9._+-]+$/i.test(leaf) || leaf === '.' || leaf === '..')
      throw new SetupError('安装包文件路径异常，已停止解压。')
  }
  const target = join(root, build)
  const stage = mkdtempSync(join(root, '.unpack-'))
  try {
    run(['-xf', name, '-C', basename(stage), ...(wrapped ? ['--strip-components=1'] : [])])
    for (const item of readdirSync(stage)) {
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
    if (!hasEngine(stage) || stat(target)) throw new SetupError('引擎目录已存在，已停止安装。')
    renameSync(stage, target)
    unlinkSync(archive)
  } finally {
    if (stat(stage)) rmSync(stage, { recursive: true, force: true })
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

export async function setup({
  home = homedir(),
  check = false,
  platform = process.platform + '-' + process.arch,
  confirm = ask,
  report = log,
  request = globalThis.fetch,
  weights = model,
  runtime = engines[platform],
} = {}) {
  const parent = join(realpathSync(home), '.marketverse')
  const root = join(parent, 'dottie')
  const modelPath = join(root, weights.name)
  const exists = directory(parent) && directory(root)
  const ready = exists && hasEngine(join(root, build))
  const present = exists && file(modelPath)
  if (present) {
    report('正在核对已下载的模型…')
    await verify(modelPath, weights)
  }
  if (present && ready) {
    report(installed)
    return
  }
  if (!ready && !runtime)
    throw new SetupError(
      '此平台没有预设的推理引擎包。请手动安装 llama.cpp ' +
        build +
        '，将 ' +
        server +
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
  report('完整安装约下载 5.1 GB，建议至少预留 6 GB 磁盘空间。已就绪的文件将跳过。')
  if (!ready) report('推理引擎来自 GitHub 的 ggml-org/llama.cpp ' + build + '。')
  if (!present) report('模型来自 Hugging Face 的 Qwen/Qwen3-8B-GGUF。')
  if (!(await confirm())) {
    report('已取消，未开始下载。')
    return
  }
  directory(parent, true)
  directory(root, true)
  if (!ready) {
    const archive = await download(root, runtime, report, request)
    unpack(root, archive)
  }
  if (!present) {
    const part = await download(root, weights, report, request)
    // link() fails if another process has installed the model in the meantime.
    linkSync(part, modelPath)
    unlinkSync(part)
  }
  report(installed)
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  try {
    if (args.length > 1 || (args.length === 1 && args[0] !== '--check'))
      throw new SetupError('用法为 node tools/dottie.mjs [--check]。')
    await setup({ check: args[0] === '--check' })
  } catch (e) {
    error(
      e instanceof SetupError
        ? e.message
        : '配置未完成。请检查网络、剩余磁盘、目录权限和系统 tar 工具，随后重试。',
    )
    process.exitCode = 1
  }
}
