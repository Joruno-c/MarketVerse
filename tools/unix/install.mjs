import { Buffer } from 'node:buffer'
import { error, log } from 'node:console'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
import process from 'node:process'
import { createInterface } from 'node:readline/promises'

const sha = (data) => createHash('sha256').update(data).digest('hex')
const stat = (path) => lstatSync(path, { throwIfNoEntry: false })
const marker = '.marketverse-user-install'
const line = (value) => Buffer.from(JSON.stringify(value) + '\n')

// Never follow a link in a parent directory, even during removal.
function parents(base, file, create = false) {
  if (!file.startsWith(base + sep)) throw new Error('路径超出允许的目录。')
  let path = base
  const dirs = []
  for (const name of file
    .slice(base.length + 1)
    .split(sep)
    .slice(0, -1)) {
    path = join(path, name)
    dirs.push(path)
    if (!stat(path) && create) mkdirSync(path, { mode: 0o700 })
    const dir = stat(path)
    if (dir && !dir.isDirectory()) throw new Error('拒绝经过链接或非目录：' + path)
  }
  return dirs
}

function safeName(name) {
  if (
    typeof name !== 'string' ||
    !name.split('/').every((s) => /^[A-Za-z0-9._ -]+$/.test(s) && s !== '.' && s !== '..')
  )
    throw new Error('安装清单含非法文件名。')
}

function matches(path, hash, size) {
  const current = stat(path)
  return current?.isFile() && current.size === size && sha(readFileSync(path)) === hash
}

function desktop(path, light) {
  // The desktop entry is data, never evaluated by a shell.
  return Buffer.from(
    [
      '[Desktop Entry]',
      'Type=Application',
      'Name=MarketVerse' + (light ? ' 轻量版' : ''),
      'Comment=在本机浏览金融城市，回到终端按 Ctrl+C 停止',
      'Exec="' + join(path, light ? 'Light.sh' : 'MarketVerse.sh') + '"',
      'Icon=' + join(path, 'runtime', 'MarketVerse.png'),
      'Terminal=true',
      'Categories=Office;Finance;',
      '',
    ].join('\n'),
  )
}

// The build appends a fixed file list and a call to run(). No recursive copies,
// wildcard deletes, sudo, package managers, telemetry or profile changes.
export function manage({ home, source, mac, target, version, files }, remove) {
  if (!home || !isAbsolute(home) || !stat(home)?.isDirectory())
    throw new Error('需要有效的当前用户主目录。')
  const base = realpathSync(home)
  if (
    base === dirname(base) ||
    /[\r\n]/.test(base) ||
    (!mac && /["`$%\\=]/.test(base.split(sep).join('/')))
  )
    throw new Error('无法安全写入此主目录，请使用解压目录运行。')
  const folder = mac ? join(base, 'Applications') : join(base, '.local', 'share')
  const dest = join(folder, 'MarketVerse')
  const receipt = join(dest, marker)
  const proof = line({ app: 'MarketVerse', target, version, files: sha(line(files)) })
  const entries = []
  const dirs = new Set()
  parents(base, receipt)
  if (remove) {
    if (!matches(receipt, sha(proof), proof.length))
      throw new Error('未找到本版本的安装记录。请使用已安装目录中的卸载入口。')
  } else if (stat(dest)) throw new Error('目标目录已经存在，保留原内容。请先退出旧版并检查 ' + dest)

  for (const [name, hash, size, mode] of files) {
    safeName(name)
    const from = join(source, name),
      file = join(dest, name)
    if (!remove) {
      parents(source, from)
      if (!matches(from, hash, size)) throw new Error('安装包内容不匹配：' + name)
    }
    for (const dir of parents(base, file))
      if (dir === dest || dir.startsWith(dest + sep)) dirs.add(dir)
    entries.push({ file, from, mode, hash, size })
  }
  if (!mac)
    for (const light of [false, true]) {
      const file = join(
        folder,
        'applications',
        light ? 'marketverse-light.desktop' : 'marketverse.desktop',
      )
      parents(base, file)
      if (!remove && stat(file)) throw new Error('已有同名菜单文件，未覆盖：' + file)
      const data = desktop(dest, light)
      entries.push({ file, mode: 0o644, data, hash: sha(data), size: data.length })
    }

  // Unlink only a regular file that still has its original content. Even an
  // empty foreign directory, a changed shortcut or a replaced symlink survives.
  const clean = (list) => {
    const preserved = []
    for (const { file, hash, size } of list) {
      parents(base, file)
      if (!stat(file)) continue
      if (matches(file, hash, size)) unlinkSync(file)
      else preserved.push(file)
    }
    return preserved
  }
  const tidy = () => {
    for (const path of [...dirs].sort((a, b) => b.length - a.length)) {
      parents(base, path)
      if (!stat(path)?.isDirectory()) continue
      try {
        rmdirSync(path)
      } catch (e) {
        if (!['ENOTEMPTY', 'EEXIST'].includes(e.code)) throw e
      }
    }
  }
  if (remove) {
    const kept = clean(entries)
    unlinkSync(receipt)
    tidy()
    return { dest, kept, remaining: !!stat(dest) }
  }

  parents(base, dest, true)
  mkdirSync(dest, { mode: 0o700 })
  const created = []
  try {
    for (const entry of entries) {
      const { file, mode, hash } = entry
      parents(base, file, true)
      const bytes = entry.data ?? readFileSync(entry.from)
      if (sha(bytes) !== hash) throw new Error('安装期间源文件有变。')
      writeFileSync(file, bytes, { flag: 'wx', mode })
      created.push(entry)
      chmodSync(file, mode)
    }
    writeFileSync(receipt, proof, { flag: 'wx', mode: 0o600 })
  } catch (e) {
    clean(created)
    tidy()
    throw e
  }
  return { dest }
}

export async function run(manifest) {
  try {
    const args = process.argv.slice(2)
    const remove = args[0] === 'uninstall'
    if (
      (!remove && args[0] !== 'install') ||
      args.length > 2 ||
      (args.length === 2 && args[1] !== '--yes')
    )
      throw new Error('使用安装或卸载脚本，自动确认可附加 --yes。')
    if (process.env.SUDO_USER && process.getuid?.() === 0)
      throw new Error('请使用当前用户运行，无需 sudo。')
    if (remove && !args.includes('--yes')) {
      if (!process.stdin.isTTY) throw new Error('请在终端确认卸载，或明确指定 --yes。')
      const rl = createInterface({ input: process.stdin, output: process.stdout })
      try {
        const reply = await rl.question(
          '请先按 Ctrl+C 停止服务。卸载当前用户的 MarketVerse ' +
            manifest.version +
            ' 并保留个人文件？[y/N] ',
        )
        if (!/^y(es)?$/i.test(reply.trim())) return log('已取消卸载。')
      } finally {
        rl.close()
      }
    }
    const source = resolve(
      import.meta.dirname,
      ...manifest.self
        .split('/')
        .slice(1)
        .map(() => '..'),
    )
    const own = readFileSync(import.meta.filename)
    manifest.files.push([manifest.self, sha(own), own.length, 0o644])
    const result = manage({ ...manifest, source, home: process.env.HOME }, remove)
    if (remove) {
      log('已卸载。浏览器中的账本、自选与备份保持不变。')
      if (result.remaining || result.kept.length)
        log('保留了新增或更改的文件，请检查：', result.dest, ...result.kept)
    } else
      log('已安装到', result.dest, '。请选择 MarketVerse 或 Light 启动。回到终端按 Ctrl+C 停止。')
  } catch (e) {
    error('MarketVerse：' + e.message)
    process.exitCode = 1
  }
}
