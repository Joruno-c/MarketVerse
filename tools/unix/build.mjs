import { Buffer } from 'node:buffer'
import { log } from 'node:console'
import { lstatSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { version } from '../launcher.mjs'
import { currentBundle } from '../pack.mjs'
import { checkedPath } from '../source.mjs'
import { archive, sha, verifyArchive } from './archives.mjs'
import { ensureDirectory, runtime, targets } from './runtime.mjs'
import { launchers } from './launchers.mjs'
import { icon, macIcon } from './icon.mjs'

const root = realpathSync(join(import.meta.dirname, '..', '..'))
const artifacts = join(root, 'artifacts')
const text = (path) => readFileSync(checkedPath(root, path), 'utf8').replace(/\r\n/g, '\n')

export function layout(bundle, node, target, version) {
  const mac = target.startsWith('macos-')
  const payload = mac ? 'MarketVerse.app/Contents/Resources/' : ''
  const files = new Map()
  function add(name, bytes, mode = 0o644) {
    if (
      !name.split('/').every((s) => /^[\w. -]+$/.test(s) && s !== '.' && s !== '..') ||
      files.has(name) ||
      !bytes.length
    )
      throw new Error('入包文件名或内容无效：' + name)
    files.set(name, { data: Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes), mode })
  }
  for (const [file, data] of Object.entries(bundle)) {
    if (!file.startsWith('MarketVerse/')) throw new Error('不允许打包目录以外的文件。')
    const name = file.slice('MarketVerse/'.length)
    if (name.endsWith('.cmd') || name === 'docs/UNIX.md') continue
    if (name.split('/').some((s) => s.startsWith('.')) && name !== '.env.example')
      throw new Error('拒绝打包隐藏文件。')
    add(payload + name, data)
  }
  if (!files.has(payload + 'dist/Feeds.mjs')) throw new Error('缺少行情工具 dist/Feeds.mjs。')
  for (const tool of ['tools/dottie.mjs', 'tools/dottie-reader.mjs']) {
    if (!files.has(payload + tool)) throw new Error('缺少模型工具 ' + tool + '。')
  }
  add(payload + 'runtime/node', node.node, 0o755)
  add(payload + 'runtime/LICENSE', node.license)
  if (mac) add(payload + 'MarketVerse.icns', macIcon())
  else add('runtime/MarketVerse.png', icon(256))
  add(payload + 'docs/UNIX.md', text('docs/UNIX.md'))
  add('README.md', text('docs/UNIX.md'))
  for (const [name, body] of Object.entries(launchers(mac, version))) {
    add(name, body, name.endsWith('.plist') ? 0o644 : 0o755)
  }

  // Embed the exact allowed payload in the installer. No user-editable manifest
  // from the destination is ever interpreted as a list of paths to remove.
  const manifest = {
    version,
    target,
    mac,
    self: payload + 'tools/unix/install.mjs',
    files: [...files].map(([name, { data, mode }]) => [name, sha(data), data.length, mode]),
  }
  add(
    manifest.self,
    text('tools/unix/install.mjs') +
      '\nif (import.meta.main) await run(' +
      JSON.stringify(manifest) +
      ')\n',
  )
  const packaged = new Map()
  for (const [name, file] of files) {
    let prefix = ''
    for (const segment of ['MarketVerse', ...name.split('/').slice(0, -1)]) {
      prefix += segment + '/'
      if (!packaged.has(prefix)) packaged.set(prefix, { data: Buffer.alloc(0), mode: 0o755 })
    }
    packaged.set('MarketVerse/' + name, file)
  }
  return packaged
}

export function unixName(target, version) {
  if (!targets.includes(target)) throw new Error('不支持的桌面包目标。')
  return (
    'MarketVerse-v' + version + '-' + target + (target.startsWith('macos-') ? '.zip' : '.tar.gz')
  )
}

// Rebuild from trusted inputs even for verification. A matching directory
// listing alone would not reject appended data or changed archive headers.
export async function unixArchive(bundle, version, target, offline = true) {
  const mac = target.startsWith('macos-')
  const content = layout(bundle, await runtime(artifacts, target, offline), target, version)
  const bytes = archive(content, mac)
  verifyArchive(bytes, content, mac)
  return bytes
}

async function build(bundle, version, target, verify) {
  const name = unixName(target, version)
  const path = join(artifacts, name)
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (stat) {
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > 192 << 20)
      throw new Error('拒绝处理异常归档：' + name)
  }
  const bytes = await unixArchive(bundle, version, target, verify)
  if (!verify) {
    const temp = join(artifacts, name + '.' + randomUUID() + '.tmp')
    writeFileSync(temp, bytes, { flag: 'wx' })
    renameSync(temp, path)
  }
  if (!readFileSync(path).equals(bytes)) throw new Error('归档与本次构建不一致：' + name)
  log(name + '  SHA-256 ' + sha(bytes))
}

export function buildOptions(args) {
  // A normal build may populate its cache. Pass an explicit false here:
  // unixArchive defaults to offline verification for release auditing.
  const { values } = parseArgs({
    args,
    options: { target: { type: 'string' }, verify: { type: 'boolean', default: false } },
  })
  if (values.target !== undefined && !targets.includes(values.target))
    throw new Error('请选择 --target ' + targets.join(' 或 '))
  return values
}

if (import.meta.main) {
  const values = buildOptions()
  const bundle = currentBundle(root)
  ensureDirectory(artifacts)
  for (const target of values.target ? [values.target] : targets)
    await build(bundle, version, target, values.verify)
}
