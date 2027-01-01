import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { log } from 'node:console'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { setTimeout as wait } from 'node:timers/promises'
import { zipSync } from 'fflate'
import { buildWindows, inventory, targetVersion, validateName } from './build.mjs'

const root = resolve(import.meta.dirname, '../..')
const version = targetVersion(process.argv.slice(2))
assert.equal(targetVersion(['--version', '2.0.0-rc.1']), '2.0.0-rc.1')
for (const entry of [
  '../x',
  'unrelated/ok',
  'MarketVerse/',
  'MarketVerse/./x',
  'MarketVerse/../private',
  'MarketVerse/C:/x',
  'MarketVerse/sub\\x',
  'MarketVerse/foo:alt',
  'MarketVerse/.cache/ledger',
  'MarketVerse/NUL.txt',
  'MarketVerse/LPT1',
  'MarketVerse/.env',
  'MarketVerse/.env.local',
  'MarketVerse/docs/.env',
  'MarketVerse/dist/.settings/file',
  'MarketVerse/readme ',
  'MarketVerse/MarketVerse.exe',
  'MarketVerse/test\u0000.md',
  'MarketVerse/MARKET~1.EXE',
])
  assert.throws(() => validateName(entry), entry)
assert.equal(validateName('MarketVerse/轻量模式.cmd'), '轻量模式.cmd')
for (const [a, b] of [
  ['A', 'a'],
  ['x', 'X/y'],
]) {
  const bytes = zipSync({
    ['MarketVerse/' + a]: new Uint8Array(1),
    ['MarketVerse/' + b]: new Uint8Array(1),
  })
  assert.throws(() => inventory(bytes, version), /重复路径|文件与目录不能重名/)
}

const cache = join(root, '.cache')
mkdirSync(cache, { recursive: true })
assert.equal(realpathSync(cache), cache)
const sandbox = mkdtempSync(join(cache, 'win-install-'))
const profile = join(sandbox, '测试 用户')
const folder = join(profile, 'Local', 'Programs', 'MarketVerse', version)
const launcher = join(folder, 'MarketVerse.exe')
const registry = join(profile, 'registry.txt')
const desktop = join(profile, 'Desktop', 'MarketVerse ' + version + '.lnk')
const startMenu = join(profile, 'Programs', 'MarketVerse')
const scratch = join(sandbox, 'scratch')
mkdirSync(scratch)
function run(file, args, expected = 0) {
  assert.ok(realpathSync(file).startsWith(sandbox + '\\'))
  const result = spawnSync(file, [...args, '--quiet'], {
    env: { ...process.env, TEMP: scratch, TMP: scratch },
    cwd: scratch,
    timeout: 60000,
    windowsHide: true,
  })
  assert.ifError(result.error)
  assert.equal(result.status, expected, file + ' ' + args.join(' ') + ' returned ' + result.status)
}
async function uninstall() {
  run(launcher, ['--uninstall'])
  for (let i = 0; i < 150 && existsSync(launcher); i++) await wait(100)
  assert.equal(existsSync(launcher), false)
  assert.equal(existsSync(registry), false)
}
function testTamper(setup) {
  const exe = readFileSync(setup)
  const original = readFileSync(join(root, 'artifacts', 'MarketVerse-v' + version + '-win-x64.zip'))
  const index = exe.indexOf(original.subarray(0, 64))
  assert.ok(index > 0)
  assert.ok(exe.subarray(index, index + original.length).equals(original))
  exe[index + 2048] ^= 1
  const corrupt = join(sandbox, 'altered.exe')
  writeFileSync(corrupt, exe)
  run(corrupt, ['--verify'], 1)
  run(corrupt, [], 1)
  assert.equal(existsSync(profile), false)
}
const { target, files } = buildWindows({ version, sandbox })
run(target, ['--verify'])
run(target, ['--preview'])
assert.ok(readFileSync(join(sandbox, 'setup.png')).length > 2000)
testTamper(target)
run(target, ['--invalid'], 1)
assert.equal(existsSync(profile), false)

// A conflicting shortcut and a junction must both fail before any output.
mkdirSync(join(profile, 'Desktop'), { recursive: true })
writeFileSync(desktop, 'custom')
run(target, ['--desktop'], 1)
assert.equal(readFileSync(desktop, 'utf8'), 'custom')
assert.equal(existsSync(launcher), false)
unlinkSync(desktop)
mkdirSync(folder, { recursive: true })
const foreign = join(sandbox, 'other')
mkdirSync(foreign)
const runtime = join(folder, 'runtime')
symlinkSync(foreign, runtime, 'junction')
try {
  run(target, [], 1)
  assert.deepEqual(readdirSync(foreign), [])
  assert.equal(existsSync(launcher), false)
} finally {
  unlinkSync(runtime)
}

// A regular file shadows the directory of the last files in the ZIP.
// No extracted files may leak into a failed installation.
writeFileSync(runtime, 'user')
run(target, [], 1)
assert.equal(readFileSync(runtime, 'utf8'), 'user')
assert.deepEqual(readdirSync(folder), ['runtime'])
assert.equal(existsSync(registry), false)
unlinkSync(runtime)

// A configuration alone must prevent a reinstall. Other versions stay intact.
const existing = join(folder, '.env')
writeFileSync(existing, 'local-only')
run(target, [], 1)
assert.equal(readFileSync(existing, 'utf8'), 'local-only')
assert.equal(existsSync(launcher), false)
unlinkSync(existing)
rmdirSync(folder)
const old = join(profile, 'Local', 'Programs', 'MarketVerse', '0.0.0-previous')
mkdirSync(old)
const previous = join(old, 'MarketVerse.exe')
writeFileSync(previous, 'previous')

run(target, ['--desktop'])
assert.equal(readFileSync(previous, 'utf8'), 'previous')
run(launcher, ['--verify'])
run(launcher, ['--probe'])
run(launcher, ['--probe-light'])
const node = spawnSync(
  join(runtime, 'node.exe'),
  ['-p', 'process.platform+"-"+process.arch+" "+process.version'],
  {
    cwd: scratch,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 15000,
    env: { SystemRoot: process.env.SystemRoot, TEMP: scratch, TMP: scratch },
  },
)
assert.ifError(node.error)
assert.match(node.stdout.trim(), /^win32-x64 v24\./)
assert(existsSync(join(folder, '安装 Dottie.cmd')))
assert(existsSync(join(folder, 'tools', 'dottie-reader.mjs')))
const modelCheck = spawnSync(
  join(runtime, 'node.exe'),
  [join(folder, 'tools', 'dottie.mjs'), '--check'],
  {
    cwd: scratch,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 15000,
    env: {
      SystemRoot: process.env.SystemRoot,
      TEMP: scratch,
      TMP: scratch,
      HOME: profile,
      USERPROFILE: profile,
    },
  },
)
assert.ifError(modelCheck.error)
assert.equal(modelCheck.status, 1)
assert.match(modelCheck.stderr, /检查模式不下载或启动模型/)
assert(!existsSync(join(profile, '.marketverse', 'dottie')))
for (const { path, hash } of files) {
  const actual = createHash('sha256')
    .update(readFileSync(join(folder, path)))
    .digest('hex')
  assert.equal(actual, hash, path)
}
assert.match(readFileSync(registry, 'utf8'), /MarketVerse\.exe" --uninstall/)
assert.ok(readFileSync(desktop, 'utf8').startsWith(launcher))
assert.equal(readdirSync(startMenu).length, 3)
assert.ok(
  readFileSync(join(startMenu, 'MarketVerse ' + version + ' 轻量版.lnk'), 'utf8').endsWith(
    '--light',
  ),
)
run(target, [], 1)
run(launcher, ['--verify'])
const receipt = readFileSync(registry)
writeFileSync(registry, 'unrelated')
run(launcher, ['--uninstall'], 1)
assert.ok(existsSync(join(folder, 'LICENSE')))
assert.equal(readFileSync(registry, 'utf8'), 'unrelated')
writeFileSync(registry, receipt)
const held = join(folder, 'kept-runtime')
// Windows may temporarily hold node.exe after the runtime probe exits.
// Only retry the fixture rename, never the install, uninstaller or assertions.
async function moveRuntime(from, to) {
  assert.ok((from === runtime && to === held) || (from === held && to === runtime))
  for (let attempt = 0; ; attempt++) {
    assert.equal(realpathSync(from), from)
    assert.equal(existsSync(to), false)
    try {
      renameSync(from, to)
      return
    } catch (error) {
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || attempt >= 10) throw error
      await wait(100 * (attempt + 1))
    }
  }
}
// Redirect an installed subtree in the disposable profile. The uninstaller
// must stop before removing any other file, even if target hashes match.
await moveRuntime(runtime, held)
symlinkSync(held, runtime, 'junction')
try {
  run(launcher, ['--uninstall'], 1)
  assert.ok(existsSync(join(held, 'node.exe')))
  assert.ok(existsSync(join(folder, 'LICENSE')))
  assert.ok(existsSync(registry))
} finally {
  unlinkSync(runtime)
  await moveRuntime(held, runtime)
}
run(launcher, ['--verify'])
await uninstall()
for (let i = 0; i < 50 && existsSync(folder); i++) await wait(100)
assert.equal(existsSync(folder), false)
assert.equal(existsSync(startMenu), false)
assert.equal(existsSync(desktop), false)
assert.equal(readFileSync(previous, 'utf8'), 'previous')

run(target, [])
assert.equal(existsSync(desktop), false)
const retained = [
  join(folder, 'LICENSE'),
  join(folder, '.env'),
  join(folder, 'dist', 'custom.json'),
  join(folder, '.cache', 'ledger.json'),
  join(startMenu, 'MarketVerse ' + version + '.lnk'),
]
mkdirSync(join(folder, '.cache'))
for (const path of retained) writeFileSync(path, '用户添加或修改')
run(launcher, ['--verify'], 1)
await uninstall()
assert.equal(existsSync(join(runtime, 'node.exe')), false)
for (const path of retained) assert.equal(readFileSync(path, 'utf8'), '用户添加或修改')
assert.equal(readFileSync(previous, 'utf8'), 'previous')
run(target, [], 1)
assert.equal(existsSync(launcher), false)
for (const path of retained) assert.equal(readFileSync(path, 'utf8'), '用户添加或修改')

assert.equal(realpathSync(sandbox), sandbox)
assert.ok(sandbox.startsWith(join(cache, 'win-install-')))
rmSync(sandbox, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 })
log(
  'Windows 安装专项通过，' +
    version +
    '，' +
    files.length +
    ' 个原始文件。未访问实际快捷方式、注册表和浏览器。',
)
