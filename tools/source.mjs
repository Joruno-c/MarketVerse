import { createRequire } from 'node:module'
import { log } from 'node:console'
import { randomUUID } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve, posix } from 'node:path'
import { TextDecoder } from 'node:util'
import { crc32 } from 'node:zlib'
import { archive, sha, verifyArchive } from './unix/archives.mjs'

const root = resolve(import.meta.dirname, '..')

// An extracted source archive must be able to build itself without any Git
// metadata. Enumerate only the known source folders, never walk the project.
const workspaces = [
  'apps/gateway',
  'apps/web',
  'packages/city-engine',
  'packages/market-engine',
  'packages/portfolio-engine',
  'packages/shared',
  'packages/storage',
]
const sourceDirs = new Set([
  ...workspaces.map((name) => name + '/src'),
  'apps/gateway/src/community',
  ...[
    'community',
    'corporate',
    'earnings',
    'empire',
    'explore',
    'growth',
    'insights',
    'world',
    'phone',
  ].map((path) => 'apps/web/src/' + path),
  'packages/market-engine/src/server',
  'packages/market-engine/src/server/corporate',
  'packages/market-engine/src/server/world',
])
const manuals = [
  'ACCOUNTING',
  'ACTIVITY',
  'ARCHITECTURE',
  'BACKUPS',
  'BUILDINGS',
  'CHARTS',
  'COMPARE',
  'FLOWS',
  'WATCH',
  'DOTTIE',
  'COMMUNITY',
  'COMMUNITY_SERVER',
  'CORPORATE',
  'CRYPTO_LABELS',
  'CRYPTO_REVIEW',
  'DATA_PROVIDERS',
  'EQUITIES',
  'EXPLORATION',
  'FX',
  'GROWTH',
  'HISTORY',
  'HK_LIVE_PILOT',
  'LANDMARK_STUDY',
  'SNAPSHOT_STUDY',
  'INDICATORS',
  'MARKS',
  'MOBILE',
  'PERFORMANCE',
  'PORTFOLIO_WORLD',
  'README',
  'RELEASE',
  'ROADMAP',
  'START',
  'STREETS',
  'TOP500',
  'UNIX',
  'US_COUNTERS',
  'VERIFICATION',
  'WEATHER',
  'WINDOWS',
  'WORLD',
  'WORLD_ASIA',
  'WORLD_US',
].map((name) => 'docs/' + name + '.md')
const templates = new Map([
  [
    'examples/quotes.example.csv',
    'c089d3f9b0ba7cd26b8d4432286d785fab4319888ab9319c3446322f1fd20476',
  ],
  [
    'examples/corporate.example.csv',
    'e9b53c1615f1599038db3b876a4e9b78ecd4fe938020fa1c78b7d50e16a17956',
  ],
])
const fixed = new Set([
  '.env.example',
  '.gitattributes',
  '.github/workflows/ci.yml',
  '.gitignore',
  '.prettierrc.json',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'LICENSE',
  'README.md',
  'apps/README.md',
  'examples/README.md',
  'packages/README.md',
  'tests/README.md',
  'tools/README.md',
  'eslint.config.js',
  'package.json',
  'playwright.bench.ts',
  'playwright.config.ts',
  'playwright.public.ts',
  'tests/kraken.public.ts',
  'tests/dottieNative.ts',
  'tests/dottieStandby.ts',
  'tests/helpers/frameSample.ts',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.json',
  'vitest.config.ts',
  '启动 MarketVerse.cmd',
  '启动轻量版.cmd',
  '配置与检查行情.cmd',
  '安装 Dottie.cmd',
  'tools/dottie.d.mts',
  'tools/dottie-reader.d.mts',
  'apps/web/index.html',
  'apps/web/exhibit.html',
  'apps/gateway/exhibit.sql',
  'apps/web/public/mark.svg',
  'apps/web/vite.config.ts',
  ...workspaces.map((path) => path + '/package.json'),
  ...manuals,
  ...templates.keys(),
  ...[
    'build',
    'ci-smoke',
    'ci-performance',
    'ci-districts',
    'ci-dottie',
    'ci-dottie-startup',
    'ci-dottie-reader',
    'ci-dottie-market',
    'city-review',
    'compare-city-perf',
    'compare-city-perf.test',
    'dottie',
    'dottie-reader',
    'dottie.test',
    'exhibit',
    'launcher',
    'launcher.test',
    'pack',
    'preview',
    'release',
    'release.test',
    'source',
    'source.test',
  ].map((name) => 'tools/' + name + '.mjs'),
  ...['archives', 'build', 'build.test', 'icon', 'install', 'launchers', 'runtime'].map(
    (name) => 'tools/unix/' + name + '.mjs',
  ),
  ...[
    'application.manifest',
    'build.mjs',
    'Desktop.cs',
    'icon.mjs',
    'Setup.cs',
    'Shared.cs',
    'test.mjs',
  ].map((name) => 'tools/windows/' + name),
  ...[
    'web.mjs',
    'test-web.mjs',
    'test-gallery.mjs',
    'simulator.mjs',
    'simulator.test.mjs',
    'motion.js',
    'motion-stats.js',
    'motion-server.mjs',
    'motion.test.mjs',
    'test-motion.mjs',
    'boot.js',
    'android.mjs',
    'android/AndroidManifest.xml',
    'android/res/xml/privacy.xml',
    'android/res/drawable/marketverse.xml',
    'android/CityActivity.java',
    'android/Endpoints.java',
    'android/LocalClient.java',
    'android/Feeds.java',
    'CheckManifest.xml',
    'DeviceCheck.java',
    'EndpointChecks.java',
    'ci-android.mjs',
    'CheckFrame.java',
    'ci-frame.mjs',
    'device-check.js',
    'ios.mjs',
    'ci-ios.mjs',
    'ios/Info.plist',
    'ios/project.pbxproj',
    'ios/CityApp.swift',
    'ios/Endpoints.swift',
    'ios/Resources.swift',
    'ios/main.swift',
  ].map((name) => 'tools/mobile/' + name),
])
// These four previously reviewed pictures are not linked from every version of the manuals.
const legacyPictures = ['derrick-webgl', 'facilities-cpu', 'lamps-webgl', 'pylon-cpu'].map(
  (name) => 'docs/screenshots/' + name + '-0812.png',
)

export function approved(path, pictures = new Set()) {
  if (fixed.has(path)) return true
  if (/^docs\/screenshots\/[a-z0-9][a-z0-9_-]*\.png$/.test(path)) return pictures.has(path)
  const slash = path.lastIndexOf('/')
  const dir = path.slice(0, slash),
    name = path.slice(slash + 1)
  if (
    /^(?:credentials?|secrets?|private|password|apikey|token|wallet|userdata|backup)(?:[-_.]|$)/i.test(
      name,
    )
  )
    return false
  if (dir === 'tests')
    return name === 'reitBoard.ts' || /^[A-Za-z][\w-]*\.(?:bench|spec|test)\.ts$/.test(name)
  return sourceDirs.has(dir) && /^[A-Za-z][\w-]*(?:\.test)?\.(?:tsx?|css)$/.test(name)
}

function inspectPng(name, data) {
  const error = () => {
    throw Error('截图格式不符合要求或含有额外元数据，已停止打包。' + name)
  }
  if (data.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') error()
  let at = 8,
    image = false
  while (at + 12 <= data.length) {
    const size = data.readUInt32BE(at)
    const kind = data.toString('latin1', at + 4, at + 8)
    const next = at + 12 + size
    if (
      next > data.length ||
      crc32(data.subarray(at + 4, next - 4)) !== data.readUInt32BE(next - 4)
    )
      error()
    if (at === 8) {
      if (kind !== 'IHDR' || size !== 13) error()
    } else if (kind === 'IDAT') image = true
    else if (kind === 'IEND' && image && !size && next === data.length) return
    else error()
    at = next
  }
  error()
}

const decoder = new TextDecoder('utf-8', { fatal: true })
// Exact literals used by the redaction/validation tests. An arbitrary new
// value in a test is subject to the same review as a production credential.
const fixtures = new Set([
  'fixture',
  'synthetic',
  'secret',
  'another-secret',
  'test-secret',
  'unexpected',
  'SENSITIVE-LOCAL-VALUE',
  'PRIVATE-PORTFOLIO-EXAMPLE',
])
export function inspectSource(name, bytes, directory = root) {
  if (name.endsWith('.png')) return inspectPng(name, bytes)
  const body = decoder.decode(bytes).replaceAll('\r\n', '\n')
  if (templates.has(name) && templates.get(name) !== sha(body))
    throw Error('示例文件已被更改，请复核模板。' + name)
  if (
    name === '.env.example' &&
    body
      .split('\n')
      .some(
        (line) =>
          line.trim() && !line.startsWith('#') && !/^[A-Z][A-Z0-9_]*=(?:false)?$/.test(line),
      )
  )
    throw Error('环境变量模板只能保留空值或默认关闭的开关。')
  // Do not print a match, even in a local build log or CI failure.
  const normalized = body.replace(/\\+/g, '/')
  const personal =
    /(?:^|[\s"'(<=[{])(?:file:\/{2,3})?(?:[a-z]:\/(?:Users|Documents and Settings|Desktop|桌面)\/|\/(?:home|Users)\/[^\s/]+)/im
  if (
    body.includes('\0') ||
    personal.test(normalized) ||
    normalized.includes(directory.replaceAll('\\', '/') + '/')
  )
    throw Error('文件中含本机路径或二进制内容。' + name)
  const secret =
    /(?:-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|\b(?:AKIA[A-Z0-9]{16}|gh[porsu]_[a-zA-Z0-9]{20,}|github_pat_[\w]{20,}|sk-[\w-]{20,})\b|\bBearer\s+[\w./+=-]{16,}|https?:\/\/[^/@\s:]+:[^/@\s]{4,}@|[?&](?:token|api[_-]?key|api_token|access_token)=[\w.-]{10,})/i
  const env = /^(?:export\s+)?[A-Z0-9_]*(?:API_KEY|API_SECRET|TOKEN|PASSWORD|SECRET)=[^\s#]+/m
  const literal =
    /(?:^|[,;{]|\b(?:const|let|var)\s+)\s*['"]?([\w-]*(?:api[_-]?(?:key|token)|password|access[_-]?token|private[_-]?key|secret)|tushare_token|token)['"]?\s*[:=]\s*["']([^'"\r\n]+)["']/gim
  const exposed = [...body.matchAll(literal)].some((m) => {
    if (m[1].toLowerCase() === 'token' && m[2].length < 12) return false
    return !(/\.(?:test|spec)\.tsx?$/.test(name) && fixtures.has(m[2]))
  })
  if (secret.test(body) || env.test(body) || exposed)
    throw Error('文件疑似包含凭据，已停止打包。' + name)
}

export function checkedPath(directory, file, folder = false) {
  if (
    file.includes('\\') ||
    file.includes(':') ||
    file.split('/').some((part) => !part || part === '.' || part === '..')
  )
    throw Error('源码相对路径无效。')
  const path = join(directory, file)
  const info = lstatSync(path)
  if (
    !(folder ? info.isDirectory() : info.isFile()) ||
    realpathSync(path) !== path ||
    (!folder && (info.nlink !== 1 || info.size > 20 * 1024 * 1024))
  )
    throw Error('拒绝链接、重定向、非常规文件或过大的文件。' + file)
  return path
}

// Package exactly the approved files. Validate declared scripts and literal
// local imports against the *archive*, never a developer's working tree.
// Missing paths are errors, not permission to add them to the allowlist.
export function verifyToolSources(files) {
  // Read syntax, without evaluating tools or mistaking quoted fixture code
  // for an import. Only the development-time source audit needs the parser.
  const ts = createRequire(import.meta.url)('typescript')
  const root = 'MarketVerse/'
  const required = (name, from) => {
    if (!files.has(root + name)) throw Error('源码包缺少 ' + name + '，引用位置 ' + from)
  }
  const manifest = JSON.parse(files.get(root + 'package.json').data.toString('utf8'))
  for (const [key, script] of Object.entries(manifest.scripts)) {
    for (const [name] of script.matchAll(/\b(?:tools|tests)\/[\w./-]+\.(?:[cm]?js|ts)\b/g))
      required(name, 'package.json · ' + key)
  }
  for (const [file, { data }] of files) {
    const path = file.slice(root.length)
    if (!/^tools\/.+\.(?:js|mjs)$/.test(path)) continue
    const source = ts.createSourceFile(
      path,
      data.toString('utf8'),
      ts.ScriptTarget.Latest,
      false,
      ts.ScriptKind.JS,
    )
    function visit(node) {
      let specifier
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
        specifier = node.moduleSpecifier
      else if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === 'tsImport'))
      )
        specifier = node.arguments[0]
      if (specifier && ts.isStringLiteralLike(specifier) && /^\.{1,2}\//.test(specifier.text)) {
        const dependency = posix.join(posix.dirname(path), specifier.text.split(/[?#]/, 1)[0])
        // The launcher starts the generated bundle only after pnpm build.
        if (path !== 'tools/launcher.mjs' || dependency !== 'dist/MarketVerse.mjs')
          required(dependency, path)
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
}

// Check links against the archive entries, with exact case even on Windows.
// Do not open the destination, fetch URLs, or add any files via a link.
export function verifyManualLinks(files) {
  const prefix = 'MarketVerse/'
  const names = new Set()
  for (const name of files.keys()) {
    if (!name.startsWith(prefix)) continue
    const path = name.slice(prefix.length)
    names.add(path)
    for (let at = path.indexOf('/'); at > 0; at = path.indexOf('/', at + 1)) {
      names.add(path.slice(0, at))
      names.add(path.slice(0, at + 1))
    }
  }
  for (const [file, { data }] of files) {
    if (!file.startsWith(prefix) || !file.endsWith('.md')) continue
    const page = file.slice(prefix.length)
    let fence
    for (const [index, row] of data.toString('utf8').split(/\r?\n/).entries()) {
      const code = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(row)
      if (fence) {
        if (code && code[1][0] === fence[0] && code[1].length >= fence.length && !code[2].trim())
          fence = undefined
        continue
      }
      if (code) {
        fence = code[1]
        continue
      }
      // Inline links/images and reference definitions used by these manuals.
      const line = row.replace(/`[^`]*`/g, 'x')
      for (const match of line.matchAll(
        /(?:\]\(\s*|^ {0,3}\[[^\]]+\]:\s*)(?:<([^>]+)>|([^\s)]+))/g,
      )) {
        const ref = (match[1] ?? match[2]).split(/[?#]/, 1)[0]
        if (!ref || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(ref)) continue
        // A failure names the reviewed source line only. Avoid printing an
        // unchecked link or query parameter in build logs.
        const location = '源码包文档链接无效，请检查 ' + page + ' 第 ' + (index + 1) + ' 行'
        let path
        try {
          path = decodeURIComponent(ref)
        } catch {
          throw Error(location)
        }
        if (path.includes('\\') || path.startsWith('/')) throw Error(location)
        const target = posix.join(posix.dirname(page), path)
        if (target !== '.' && target !== './' && !names.has(target)) throw Error(location)
      }
    }
  }
}

export function sourceFiles(directory = root) {
  const base = realpathSync(directory)
  const files = new Map()
  const pictures = new Set(legacyPictures)
  const seen = new Set()
  const names = new Set(fixed)
  for (const dir of [...sourceDirs, 'tests']) {
    for (const child of readdirSync(checkedPath(base, dir, true))) {
      const path = dir + '/' + child
      if (approved(path)) names.add(path)
    }
  }
  for (const page of ['README.md', ...manuals]) {
    const body = readFileSync(checkedPath(base, page), 'utf8')
    for (const match of body.matchAll(/\bscreenshots\/[a-z0-9][a-z0-9_-]*\.png\b/g))
      pictures.add('docs/' + match[0])
  }
  for (const path of [...names, ...pictures].sort()) {
    const key = path.toUpperCase()
    if (seen.has(key) || !approved(path, pictures)) throw Error('源码清单含重复或未批准的文件名。')
    const data = readFileSync(checkedPath(base, path))
    inspectSource(path, data, base)
    files.set('MarketVerse/' + path, { data, mode: 0o644 })
    seen.add(key)
  }
  verifyToolSources(files)
  verifyManualLinks(files)
  return files
}

export function buildSource() {
  const files = sourceFiles()
  const { version } = JSON.parse(files.get('MarketVerse/package.json').data.toString('utf8'))
  if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)?$/.test(version))
    throw Error('版本号无效。')
  const bytes = archive(files, true)
  verifyArchive(bytes, files, true)
  const out = join(root, 'artifacts')
  mkdirSync(out, { recursive: true })
  checkedPath(root, 'artifacts', true)
  const name = 'MarketVerse-v' + version + '-source.zip'
  const target = join(out, name),
    temp = join(out, randomUUID() + '.tmp')
  if (existsSync(target) && (!lstatSync(target).isFile() || realpathSync(target) !== target))
    throw Error('源码包输出路径无效。')
  writeFileSync(temp, bytes, { flag: 'wx' })
  try {
    verifyArchive(readFileSync(temp), files, true)
    renameSync(temp, target)
  } finally {
    if (existsSync(temp)) unlinkSync(temp)
  }
  log(name + '  ' + files.size + ' 个文件  SHA-256 ' + sha(bytes))
}

if (import.meta.main) buildSource()
