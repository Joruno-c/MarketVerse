import { build } from 'vite'
import { tsImport } from 'tsx/esm/api'
import { dirname, join, relative, resolve, sep } from 'node:path'
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { argv } from 'node:process'
import { log } from 'node:console'

export const root = realpathSync(resolve(import.meta.dirname, '../..'))
export const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
if (!/^\d{1,2}\.\d{1,2}\.\d{1,2}$/.test(version)) throw Error('手机端版本无效')
export const preview = 1
export const code = version.split('.').reduce((n, s) => n * 100 + Number(s), 0) * 100 + preview
export const identity = 'io.github.jorunoc.marketverse.preview'
export const apkName = 'MarketVerse-' + version + '-preview.' + preview + '-Android.apk'
export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
export const webOutput = join(root, 'dist', 'phone')

export function assertFile(folder, path) {
  const base = realpathSync(folder)
  const file = join(base, path)
  const inside = relative(base, file)
  if (
    !inside ||
    inside.split(sep).includes('..') ||
    realpathSync(file) !== file ||
    !lstatSync(file).isFile()
  )
    throw Error('仅允许读取构建目录中的普通文件')
  return file
}
const publicFile = /^assets\/[A-Za-z0-9_-]+\.(js|css|woff2|webp)$/
export const routePattern =
  /^(?:stock\/(?:us[A-Z][A-Z0-9]{0,8}(?:\.[A-Z])?|hk\d{5}|(?:sh|sz|bj)\d{6})|ohlc\/[A-Z0-9]{1,14}|ecb|frankfurter)$/
export const policies = (ios = false) => {
  const local = ios ? "'self' marketverse:" : "'self'"
  return [
    "default-src 'none'",
    'script-src ' + local,
    'style-src ' + local + " 'unsafe-inline'",
    'img-src ' + local + ' data: blob:',
    'font-src ' + local,
    'worker-src ' + local + ' blob:',
    'connect-src ' + local + ' wss://ws.kraken.com',
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}
export function inject(html, ios) {
  if (
    !html.includes('<meta charset="utf-8" />') ||
    /Content-Security-Policy|<base\b|<script[^>]*src=["'](?:https?:)?\/\//i.test(html)
  )
    throw Error('手机端首页必须来自本次本机构建')
  return html
    .replace(
      '<meta charset="utf-8" />',
      (m) =>
        m +
        '\n    <meta http-equiv="Content-Security-Policy" content="' +
        policies(ios) +
        '" />\n    <meta name="referrer" content="no-referrer" />\n    <script src="/boot.js"></script>',
    )
    .replace(
      '<body>',
      '<body style="margin:0;background:#08101e"><section id="arrival" role="status" style="position:fixed;inset:0;display:grid;place-content:center;text-align:center;color:#deebfd;background:radial-gradient(ellipse at center,#142c47 0%,#08101e 65%);font:500 15px/1.6 system-ui,sans-serif"><img src="/mark.svg" alt="" width="58" height="58" style="margin:auto"/><b style="font-size:25px;margin:12px 0 6px">MarketVerse</b><span style="color:#a0bcd4">正在打开本机的金融城市…</span></section>',
    )
}

// The generated manifests live beside web/, never under a served URL. Do not
// copy a working directory or a previous build into a device application.
export async function phoneBundle(dest, ios = false) {
  const target = join(dest, 'web')
  mkdirSync(dest, { recursive: true })
  if (readdirSync(dest).length) throw Error('需要空的手机资源目录')
  await build({
    root: join(root, 'apps/web'),
    mode: 'phone',
    envFile: false,
    envPrefix: 'MARKETVERSE_BUNDLED_PUBLIC_',
    publicDir: false,
    logLevel: 'error',
    build: { outDir: target, emptyOutDir: false, assetsInlineLimit: 0 },
  })
  const files = readdirSync(join(target, 'assets'))
    .map((x) => 'assets/' + x)
    .sort()
  if (!files.length || files.some((f) => !publicFile.test(f)))
    throw Error('手机资源清单出现未知格式')
  const page = assertFile(target, 'index.html')
  const marks = files.find((name) => /^assets\/insignia-[\w-]+\.webp$/.test(name))
  if (!marks) throw Error('手机端公司标志图集缺失。')
  const lite = files.find((name) => /^assets\/LiteCity-[\w-]+\.js$/.test(name))
  const preload = lite ? '<link rel="modulepreload" crossorigin href="/' + lite + '">' : ''
  const doc = inject(readFileSync(page, 'utf8'), ios)
  writeFileSync(
    page,
    doc.replace(
      '<script src="/boot.js">',
      '<link rel="preload" as="image" href="/' +
        marks +
        '" />' +
        preload +
        '<script src="/boot.js">',
    ),
  )
  copyFileSync(assertFile(root, 'apps/web/public/mark.svg'), join(target, 'mark.svg'))
  copyFileSync(assertFile(root, 'tools/mobile/boot.js'), join(target, 'boot.js'))
  const notices = [
    'LICENSE',
    'docs/MARKS.md',
    'apps/web/node_modules/@fontsource-variable/inter/LICENSE',
    'apps/web/node_modules/@fontsource-variable/space-grotesk/LICENSE',
  ]
  const license = readFileSync(assertFile(target, '.vite/license.md'), 'utf8')
  const legal =
    notices.map((n) => n + '\n\n' + readFileSync(join(root, n), 'utf8')).join('\n\n') +
    '\n\n' +
    license
  writeFileSync(join(target, 'notices.txt'), legal, { flag: 'wx' })
  files.push('boot.js', 'index.html', 'mark.svg', 'notices.txt')
  for (const file of files) {
    const bytes = readFileSync(assertFile(target, file))
    if (!bytes.length || bytes.length > 16 * 1024 * 1024) throw Error('手机资源大小异常')
    if (
      /\.(?:js|css|html)$/.test(file) &&
      /(?:VITE_|MARKETVERSE_)[A-Z_]*(?:API_KEY|TOKEN|SECRET)\s*[=:]\s*["'][^"']{3}|-----BEGIN [A-Z ]*PRIVATE KEY-----|file:\/\/\//i.test(
        bytes.toString('utf8'),
      )
    )
      throw Error('手机资源中不能携带凭据或本地路径')
  }
  const { mobileRoutes } = await tsImport('../../apps/web/src/phone/listings.ts', import.meta.url)
  const routes = mobileRoutes()
  if (
    routes.length < 1500 ||
    routes.length !== new Set(routes).size ||
    routes.some((r) => !routePattern.test(r))
  )
    throw Error('手机行情访问清单不完整')
  for (const [name, list] of [
    ['assets', files],
    ['routes', routes],
  ])
    writeFileSync(join(dest, name + '.txt'), list.join('\n') + '\n', { flag: 'wx' })
  const digest = sha256(
    Buffer.from(files.map((f) => f + ' ' + sha256(readFileSync(join(target, f)))).join('\n')),
  )
  log(
    '手机资源校验通过',
    JSON.stringify({
      files: files.length,
      routes: routes.length,
      sha256: digest,
      platform: ios ? 'ios' : 'android',
    }),
  )
  return { files, routes }
}
if (argv[1] && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  const { mkdtempSync, rmSync, renameSync, existsSync } = await import('node:fs')
  mkdirSync(dirname(webOutput), { recursive: true })
  const dir = mkdtempSync(join(dirname(webOutput), 'phone-stage-'))
  try {
    await phoneBundle(dir)
    if (existsSync(webOutput)) {
      if (lstatSync(webOutput).isSymbolicLink() || realpathSync(webOutput) !== webOutput)
        throw Error('手机调试资源路径异常')
      rmSync(webOutput, { recursive: true })
    }
    renameSync(dir, webOutput)
  } finally {
    if (existsSync(dir)) rmSync(dir, { recursive: true })
  }
}
