import { log } from 'node:console'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { unzipSync, zipSync } from 'fflate'
import { version } from './launcher.mjs'

// https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
const nodeBuild = 'node-v24.24.0-win-x64'
const nodeURL = `https://nodejs.org/dist/v24.24.0/${nodeBuild}.zip`
const zipHash = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
const exeHash = '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

// Allow only explicit release files and assets reachable from the Vite entry.
// Do not copy the project tree, unreferenced chunks, user data or a local .env.
export function releaseFiles(directory) {
  const root = realpathSync(directory)
  const paths = new Set([
    '启动 MarketVerse.cmd',
    '启动轻量版.cmd',
    '配置与检查行情.cmd',
    'tools/launcher.mjs',
    'docs/START.md',
    'docs/UNIX.md',
    'docs/WINDOWS.md',
    'docs/COMMUNITY.md',
    'docs/COMMUNITY_SERVER.md',
    'docs/WORLD.md',
    'docs/WORLD_ASIA.md',
    'docs/WORLD_US.md',
    'docs/CRYPTO_LABELS.md',
    'docs/CRYPTO_REVIEW.md',
    'docs/screenshots/kraken-domain.png',
    'docs/screenshots/cloud-campus.png',
    'docs/CORPORATE.md',
    'docs/PORTFOLIO_WORLD.md',
    'docs/screenshots/atlas.png',
    'docs/screenshots/atlas-city.png',
    'docs/screenshots/atlas-sectors.png',
    'docs/screenshots/light.png',
    'docs/screenshots/book-0810.png',
    'docs/screenshots/book-0810-narrow.png',
    'docs/screenshots/studies-0810.png',
    'examples/quotes.example.csv',
    'examples/corporate.example.csv',
    'docs/DATA_PROVIDERS.md',
    'docs/EQUITIES.md',
    'docs/FX.md',
    'docs/BUILDINGS.md',
    'docs/MARKS.md',
    'docs/ACCOUNTING.md',
    'docs/screenshots/holding-value.png',
    'docs/screenshots/split.png',
    'docs/HISTORY.md',
    'docs/screenshots/dividend.png',
    'docs/screenshots/dividend-mobile.png',
    'docs/STREETS.md',
    'docs/GROWTH.md',
    'docs/PERFORMANCE.md',
    'docs/INDICATORS.md',
    'docs/ACTIVITY.md',
    'docs/EXPLORATION.md',
    'docs/WEATHER.md',
    'docs/BACKUPS.md',
    'LICENSE',
    '.env.example',
    'dist/MarketVerse.mjs',
    'dist/Feeds.mjs',
    'dist/Community.mjs',
    'dist/THIRD_PARTY_NOTICES.txt',
    'dist/web/mark.svg',
    'dist/web/index.html',
  ])
  const templates = new Map([
    [
      'examples/quotes.example.csv',
      'b773cecb12f0445182f4d6f76d9ad83093348b66517933350af3077dadf4fe5f',
    ],
    [
      'examples/corporate.example.csv',
      'f6a131916e12c3676904fd9041dbeee204099bf9f6c40856b42c827ad5bc49a4',
    ],
  ])
  const files = {}
  for (const path of paths) {
    const source = join(root, path)
    if (realpathSync(source) !== source || !lstatSync(source).isFile()) {
      throw new Error(`便携包只接受构建目录内的普通文件，无法读取 ${path}。`)
    }
    const bytes = readFileSync(source)
    // A local user may have accidentally edited a template in place.
    if (
      templates.has(path) &&
      sha256(bytes.toString().replaceAll('\r\n', '\n').trim()) !== templates.get(path)
    ) {
      throw new Error('请恢复未填入个人资料的原始 CSV 模板。')
    }
    if (
      path === '.env.example' &&
      /^[ \t]*\w*(?:KEY|TOKEN|SECRET|PASSWORD|_FILE|USER_AGENT|COMMUNITY_SERVER)\w*[ \t]*=[ \t]*[^\s#]/im.test(
        bytes.toString(),
      )
    ) {
      throw new Error('请清空 .env.example 中的凭据、身份信息及文件路径。')
    }
    if (path.startsWith('dist/web/') && /\.(html|css|js)$/.test(path)) {
      for (const match of bytes
        .toString()
        .matchAll(/(?:^|[/'"(\s])([\w.-]+-[\w-]{8}\.(?:css|js|woff2|svg|webp|png))\b/g)) {
        paths.add(`dist/web/assets/${match[1]}`)
      }
    }
    files[`MarketVerse/${path}`] = path.endsWith('.cmd')
      ? Buffer.from(
          bytes
            .toString('utf8')
            .replace(/^\uFEFF/, '')
            .replace(/\r?\n/g, '\r\n'),
        )
      : bytes
  }
  return files
}

export function verifiedRuntime(bytes) {
  if (sha256(bytes) !== zipHash) throw new Error('Node.js 压缩包的 SHA-256 校验失败。')
  const exe = `${nodeBuild}/node.exe`
  const license = `${nodeBuild}/LICENSE`
  const files = unzipSync(bytes, { filter: ({ name }) => name === exe || name === license })
  if (!files[license]?.length || !files[exe] || sha256(files[exe]) !== exeHash) {
    throw new Error('找不到 Node.js 许可证或程序校验失败。')
  }
  return {
    'MarketVerse/runtime/node.exe': files[exe],
    'MarketVerse/runtime/LICENSE': files[license],
  }
}

async function windowsRuntime() {
  const cache = `artifacts/node/${nodeBuild}.zip`
  if (existsSync(cache)) return verifiedRuntime(readFileSync(cache))
  const response = await globalThis.fetch(nodeURL, {
    redirect: 'error',
    signal: globalThis.AbortSignal.timeout(120000),
  })
  if (!response.ok) throw new Error(`下载 Node.js 失败（HTTP ${response.status}）。`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const runtime = verifiedRuntime(bytes)
  mkdirSync('artifacts/node', { recursive: true })
  writeFileSync(cache, bytes, { flag: 'wx' })
  return runtime
}

function portableZip(files) {
  return zipSync(files, { mtime: new Date(2026, 0, 1) })
}

// Reconstruct the exact package from the current allowlist and the pinned,
// cached runtime. Do not trust names, extra entries or a checksum beside a ZIP.
export function windowsZip(directory) {
  const runtime = join(directory, 'artifacts', 'node', nodeBuild + '.zip')
  if (!lstatSync(runtime).isFile() || realpathSync(runtime) !== runtime) {
    throw new Error('请保留打包时校验过的 Windows 运行时缓存。')
  }
  return portableZip({ ...releaseFiles(directory), ...verifiedRuntime(readFileSync(runtime)) })
}

function writeZip(files, suffix) {
  const path = `artifacts/MarketVerse-v${version}-${suffix}.zip`
  const bytes = portableZip(files)
  if (existsSync(path) && !lstatSync(path).isFile()) throw new Error(`无法写入 ${path}。`)
  writeFileSync(path, bytes)
  log(`${path}  SHA-256 ${sha256(bytes)}`)
}

if (import.meta.main) {
  process.chdir(join(import.meta.dirname, '..'))
  if (JSON.parse(readFileSync('package.json', 'utf8')).version !== version) {
    throw new Error('请同步更新应用与启动器的版本号。')
  }
  const files = releaseFiles('.')
  mkdirSync('artifacts', { recursive: true })
  writeZip(files, 'portable')
  if (process.argv.includes('--win-x64')) {
    writeZip({ ...files, ...(await windowsRuntime()) }, 'win-x64')
  }
}
