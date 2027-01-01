import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { log } from 'node:console'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { unzipSync } from 'fflate'
import { windowsZip } from '../pack.mjs'
import { checkedPath } from '../source.mjs'
import { appIcon } from './icon.mjs'

const root = resolve(import.meta.dirname, '../..')
const cache = join(root, '.cache')
const artifacts = join(root, 'artifacts')
const nodeSha = '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const quote = (value) => JSON.stringify(value)
const versionPattern = /^(\d{1,5})\.(\d{1,5})\.(\d{1,5})(?:-[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)?$/
const inputs = ['Shared.cs', 'Desktop.cs', 'Setup.cs', 'application.manifest']

// The Framework compiler emits a fresh timestamp and module ID on every build.
// Preserve the verified original and its inputs instead of rewriting the PE.
export function installerRecord(version, zip, exe) {
  if (exe.toString('ascii', 0, 2) !== 'MZ' || !zip.length || !exe.includes(zip))
    throw Error('安装程序缺少本次完整的 Windows ZIP。')
  const sources = Object.fromEntries(
    [...inputs, 'icon.mjs', 'build.mjs'].map((file) => [
      file,
      sha(readFileSync(checkedPath(import.meta.dirname, file))),
    ]),
  )
  return Buffer.from(
    JSON.stringify({ version, sources, payload: sha(zip), setup: sha(exe) }) + '\n',
  )
}

export function targetVersion(args) {
  if (!args.length) return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
  if (args.length !== 2 || args[0] !== '--version')
    throw Error('用法：node tools/windows/build.mjs [--version 0.8.11]')
  return args[1]
}

export function validateName(name) {
  const prefix = 'MarketVerse/'
  if (!name.startsWith(prefix)) throw Error('压缩包根目录须为 MarketVerse。')
  const relative = name.slice(prefix.length)
  for (const part of relative.split('/')) {
    const reserved = /^(?:com[1-9¹²³]|lpt[1-9¹²³]|aux|prn|nul|con|conin\$|conout\$)(?:\..*)?$/i
    if (
      !part ||
      /[<>:"\\|?*]|[. ]$/u.test(part) ||
      [...part].some((c) => c.charCodeAt(0) < 32) ||
      reserved.test(part) ||
      part.includes('~')
    )
      throw Error('压缩包路径无效：' + name)
  }
  if (
    /^(?:MarketVerse\.exe)(?:$|\/)/i.test(relative) ||
    (relative !== '.env.example' && relative.split('/').some((part) => part.startsWith('.')))
  )
    throw Error('压缩包与本机保留路径重名。')
  return relative
}

export function inventory(bytes, version) {
  const entries = new Map()
  let size = 0
  const files = unzipSync(bytes, {
    filter: (entry) => {
      const path = validateName(entry.name)
      const key = path.toUpperCase()
      if (entries.has(key)) throw Error('压缩包包含重复路径：' + path)
      entries.set(key, path)
      size += entry.originalSize
      if (size > 512 * 1024 * 1024 || entries.size > 4096) throw Error('压缩包展开后超过上限。')
      return true
    },
  })
  for (const key of entries.keys()) {
    let parent = key
    while (parent.includes('/')) {
      parent = parent.slice(0, parent.lastIndexOf('/'))
      if (entries.has(parent)) throw Error('文件与目录不能重名。')
    }
  }
  const required = [
    'runtime/node.exe',
    'runtime/LICENSE',
    'LICENSE',
    'dist/THIRD_PARTY_NOTICES.txt',
    'tools/launcher.mjs',
    'tools/dottie.mjs',
    'tools/dottie-reader.mjs',
    '安装 Dottie.cmd',
    'docs/DOTTIE.md',
    'dist/MarketVerse.mjs',
    'dist/Community.mjs',
    'dist/Feeds.mjs',
    'dist/web/index.html',
    '.env.example',
    'docs/START.md',
  ]
  for (const path of required) {
    if (!files['MarketVerse/' + path]?.length) throw Error('缺少必需文件：' + path)
  }
  const launcher = Buffer.from(files['MarketVerse/tools/launcher.mjs']).toString('utf8')
  if (launcher.match(/export const version\s*=\s*['"]([^'"]+)['"]/)?.[1] !== version)
    throw Error('启动器版本与指定版本不符。')
  if (sha(files['MarketVerse/runtime/node.exe']) !== nodeSha)
    throw Error('内置 Node 校验失败，请核对 tools/pack.mjs 的运行时版本。')
  return [...entries.values()].map((path) => {
    const data = files['MarketVerse/' + path]
    return { path, hash: sha(data), size: data.length }
  })
}

export function buildWindows({ version, sandbox, verifiedZip }) {
  if (process.platform !== 'win32' || process.arch !== 'x64')
    throw Error('请在 Windows x64 下构建安装程序。')
  const match = typeof version === 'string' && versionPattern.exec(version)
  if (!match || version.length > 48 || match.slice(1, 4).some((n) => +n > 65534))
    throw Error('版本号格式不正确。')
  const compiler = join(
    process.env.SystemRoot || 'C:\\Windows',
    'Microsoft.NET',
    'Framework64',
    'v4.0.30319',
    'csc.exe',
  )
  const base = 'MarketVerse-v' + version
  const portable = join(artifacts, base + '-win-x64.zip')
  const stat = lstatSync(portable)
  if (
    !stat.isFile() ||
    stat.nlink !== 1 ||
    stat.size > 192 << 20 ||
    realpathSync(portable) !== portable
  )
    throw Error('请先在当前工作区生成完整 Windows ZIP。')
  if (!sandbox && lstatSync(join(artifacts, base), { throwIfNoEntry: false }))
    throw Error('已存在同版本的交付目录，保留原始安装程序。请使用 pnpm verify:release。')
  const bytes = readFileSync(portable)
  if (!bytes.equals(verifiedZip ?? windowsZip(root)))
    throw Error('Windows ZIP 与本次构建或官方运行时不一致。')
  const files = inventory(bytes, version)
  mkdirSync(cache, { recursive: true })
  if (realpathSync(cache) !== cache) throw Error('拒绝使用重定向缓存目录。')
  if (
    sandbox &&
    (realpathSync(sandbox) !== sandbox || !sandbox.startsWith(join(cache, 'win-install-')))
  )
    throw Error('必须使用工作区内的隔离测试目录。')
  const temp = mkdtempSync(join(cache, 'win-build-'))
  const target = join(sandbox || artifacts, base + '-setup-win-x64.exe')
  try {
    const compile = (setup, isolated = Boolean(sandbox)) => {
      const exe = setup ? 'Setup.exe' : 'MarketVerse.exe'
      const args = [
        '/nologo',
        '/target:winexe',
        '/platform:x64',
        '/optimize+',
        '/warnaserror+',
        '/codepage:65001',
        '/win32icon:MarketVerse.ico',
        '/win32manifest:application.manifest',
        '/reference:System.Windows.Forms.dll',
        '/reference:System.Drawing.dll',
        '/reference:System.IO.Compression.dll',
        '/reference:Microsoft.CSharp.dll',
        '/out:' + exe,
        'Shared.cs',
        'Release.cs',
      ]
      if (isolated) args.push('/define:SANDBOX')
      if (setup)
        args.push(
          '/define:SETUP',
          '/resource:payload.zip,payload',
          '/resource:MarketVerse.exe,desktop',
          'Setup.cs',
        )
      else args.push('Desktop.cs')
      try {
        execFileSync(compiler, args, {
          cwd: temp,
          windowsHide: true,
          env: { ...process.env, TEMP: temp, TMP: temp },
          encoding: 'utf8',
        })
      } catch (err) {
        throw Error('无法编译 Windows 安装包：' + (err.stdout || err.message))
      }
      return join(temp, exe)
    }
    const metadata = [
      'using System.Reflection;',
      '[assembly: AssemblyTitle("MarketVerse")]',
      '[assembly: AssemblyProduct("MarketVerse")]',
      '[assembly: AssemblyCompany("MarketVerse")]',
      '[assembly: AssemblyVersion("' + match.slice(1, 4).join('.') + '.0")]',
      '[assembly: AssemblyInformationalVersion(' + quote(version) + ')]',
      'internal static class Release {',
      'public const string Version = ' + quote(version) + ';',
      'public const string Digest = ' + quote(sha(bytes)) + ';',
      'public const long Bytes = ' + files.reduce((a, f) => a + f.size, 0) + 'L;',
      sandbox ? 'public const string TestRoot = ' + quote(sandbox) + ';' : '',
      'public static readonly Entry[] Files = new Entry[] {',
      ...files.map(
        (f) => 'new Entry(' + quote(f.path) + ', ' + quote(f.hash) + ', ' + f.size + 'L),',
      ),
      '};',
    ]
    for (const file of inputs)
      copyFileSync(checkedPath(import.meta.dirname, file), join(temp, file))
    writeFileSync(join(temp, 'payload.zip'), bytes)
    writeFileSync(join(temp, 'MarketVerse.ico'), appIcon())
    const release = join(temp, 'Release.cs')
    writeFileSync(release, metadata.join('\n') + '\n}')
    // Check the actual shell integration at compile time without running production
    // code or giving the isolated executables a route out of their test profile.
    if (sandbox) compile(false, false)
    const worker = readFileSync(compile(false))
    writeFileSync(
      release,
      metadata.join('\n') +
        '\npublic static readonly Entry Desktop = new Entry("MarketVerse.exe","' +
        sha(worker) +
        '",' +
        worker.length +
        'L);\n}',
    )
    if (sandbox) compile(true, false)
    const exe = compile(true)
    execFileSync(exe, ['--verify', '--quiet'], {
      cwd: temp,
      windowsHide: true,
      timeout: 90000,
      env: { ...process.env, TEMP: temp, TMP: temp },
    })
    const setup = readFileSync(exe)
    const hash = sha(setup)
    const record = installerRecord(version, bytes, setup)
    const previous = lstatSync(target, { throwIfNoEntry: false })
    if (previous && (!previous.isFile() || previous.nlink !== 1 || realpathSync(target) !== target))
      throw Error('安装程序输出文件异常。')
    renameSync(exe, target)
    log(target + '  SHA-256 ' + hash)
    return { target, files, record, setup }
  } finally {
    // This is a private, freshly-created build tree, never an installation.
    if (realpathSync(temp) === temp && temp.startsWith(join(cache, 'win-build-')))
      rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
  }
}
if (import.meta.main) buildWindows({ version: targetVersion(process.argv.slice(2)) })
