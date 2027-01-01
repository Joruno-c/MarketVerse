import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { log } from 'node:console'
import { once } from 'node:events'
import {
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { get } from 'node:http'
import { createServer } from 'node:net'
import { tmpdir, totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import process from 'node:process'
import { unzipSync } from 'fflate'
import { modelFor } from './dottie.mjs'
import { releaseFiles, windowsZip } from './pack.mjs'
import { sha } from './unix/archives.mjs'

const root = realpathSync(join(import.meta.dirname, '..'))
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
assert.match(version, /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/)
const prefix = join(root, 'artifacts', 'MarketVerse-v' + version + '-')
const host = '127.0.0.1',
  port = 5173

function request(path) {
  return new Promise((resolve, reject) => {
    const req = get(
      {
        host,
        port,
        path,
        headers: { 'X-MarketVerse': '1' },
        agent: false,
        signal: globalThis.AbortSignal.timeout(4000),
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.destroy()
          reject(new Error('本机检查失败 ' + path + ' HTTP ' + res.statusCode))
          return
        }
        let body = ''
        res.setEncoding('utf8')
        res.on('error', reject)
        res.on('data', (part) => {
          body += part
          if (body.length > 65536) res.destroy(new Error('本机响应过大'))
        })
        res.on('end', () => resolve(body))
      },
    )
    req.on('error', reject)
  })
}

async function launch(command, args, options, light = false, verify, hasModel = false) {
  // Refuse to probe or reuse any pre-existing server. Only our own child
  // receives a termination signal, including when a later assertion fails.
  const guard = createServer().listen({ host, port, exclusive: true })
  await once(guard, 'listening')
  const closed = once(guard, 'close')
  guard.close()
  await closed
  const started = performance.now()
  const child = spawn(command, [...args, '--no-open'], {
    ...options,
    timeout: verify ? 35 * 60_000 : 30000,
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
  })
  try {
    const address = 'http://' + host + ':' + port + '/' + (light ? '?renderer=cpu' : '')
    await new Promise((resolve, reject) => {
      let output = ''
      child.once('error', reject)
      child.once('exit', () => reject(new Error('启动器提前退出')))
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', (chunk) => {
        output += chunk
        if (output.length > 8192) return reject(new Error('启动输出异常'))
        if (output.includes('MarketVerse 已启动') && output.split(/\r?\n/).includes(address))
          resolve()
      })
    })
    assert.deepEqual(JSON.parse(await request('/api/health')), { app: 'MarketVerse', version })
    const startupMs = Math.round(performance.now() - started)
    const dottie = JSON.parse(await request('/api/dottie/status'))
    assert.equal(dottie.installed, hasModel)
    assert.equal(dottie.busy, false)
    assert.equal(dottie.model, modelFor(process.platform, totalmem(), options.env.HOME).label)
    assert.match(await request('/'), /<title>MarketVerse/)
    log('启动与健康检查通过', version, address)
    if (verify) await verify(address, startupMs, started)
  } finally {
    if (child.pid && child.exitCode === null && child.signalCode === null) {
      const stopped = once(child, 'exit')
      child.kill()
      await stopped
    }
  }
}

// Never run an installer or invoke a shell association on Windows.
// Only write allowlisted names, including in a temporary directory.
function extractVerified(folder, files) {
  for (const [name, data] of Object.entries(files)) {
    const file = join(folder, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, data, { flag: 'wx' })
  }
  return join(folder, 'MarketVerse')
}

function offlineStatus(entry, args, configRoot, options) {
  const status = execFileSync(entry, [...args, '--status'], {
    ...options,
    windowsHide: true,
    encoding: 'utf8',
    timeout: 15000,
  })
  for (const vendor of ['Finnhub', 'Tushare', 'EODHD']) assert(status.includes(vendor))
  assert(!status.includes('本机已配置'))
  assert(!existsSync(join(configRoot, '.env')))
}

// Exercise only the offline preflight in a fresh test home. A model or a
// fallback download prompt would make the release depend on local state.
// Resolve from the verified archive, never the checkout. Check the entire
// bundled gateway as an offline fixture, without touching a model or home.
async function offlineReader(root) {
  const script = join(root, 'tools', 'dottie-reader.mjs')
  const input = join(root, 'dist', 'MarketVerse.mjs')
  const { digestOnWorker } = await import(pathToFileURL(script).href)
  const wanted = sha(readFileSync(input))
  const digest = await digestOnWorker(input, globalThis.AbortSignal.timeout(30000))
  assert.equal(digest, wanted)
  log('DOTTIE_PACKED_READER_PASS', process.platform, process.arch)
}

function offlineDottie(entry, args, options) {
  const check = spawnSync(entry, [...args, '--check'], {
    ...options,
    windowsHide: true,
    encoding: 'utf8',
    timeout: 15000,
  })
  assert.ifError(check.error)
  assert.equal(check.status, 1)
  assert.match(check.stderr, /检查模式不下载或启动模型/)
  assert(!existsSync(join(options.env.HOME, '.marketverse', 'dottie')))
}

function profileCity(measure, target, bytes) {
  const sha256 = sha(bytes)
  return (address, startupMs) => measure({ address, target, version, sha256, startupMs })
}

async function windows(folder, options, { measure }) {
  assert.equal(process.arch, 'x64')
  const portable = unzipSync(readFileSync(prefix + 'portable.zip'))
  const allowed = releaseFiles(root)
  assert.deepEqual(Object.keys(portable).sort(), Object.keys(allowed).sort())
  for (const [name, data] of Object.entries(allowed))
    assert(Buffer.from(portable[name]).equals(data), name)
  const slim = extractVerified(join(folder, '精简'), portable)
  await offlineReader(slim)
  offlineDottie(process.execPath, [join(slim, 'tools', 'dottie.mjs')], options)
  await launch(process.execPath, [join(slim, 'tools', 'launcher.mjs')], options)

  // Byte equality includes ZIP headers and the exact checksum-pinned Node binary.
  const bytes = readFileSync(prefix + 'win-x64.zip')
  assert(bytes.equals(windowsZip(root)), 'Windows 完整包与本次构建或官方运行时不一致。')
  const full = extractVerified(join(folder, '完整 便携版'), unzipSync(bytes))
  const runtime = join(full, 'runtime', 'node.exe')
  const entry = join(full, 'tools', 'launcher.mjs')
  offlineStatus(runtime, [join(full, 'dist', 'Feeds.mjs')], full, options)
  await offlineReader(full)
  offlineDottie(runtime, [join(full, 'tools', 'dottie.mjs')], options)
  const profile = measure && profileCity(measure, 'win-x64', bytes)
  await launch(runtime, [entry], options, false, profile)
  await launch(runtime, [entry, '--light'], options, true, profile)
  return bytes
}

async function unix(folder, options, { checkModel, measure, restarts }) {
  const mac = process.platform === 'darwin'
  const target = (mac ? 'macos-' : 'linux-') + process.arch
  const archive = prefix + target + (mac ? '.zip' : '.tar.gz')
  const run = (command, ...args) =>
    execFileSync(command, args, {
      ...options,
      stdio: 'inherit',
      timeout: 120000,
    })
  // Recheck every file, runtime digest and executable bit before extraction.
  run(process.execPath, join(root, 'tools', 'unix', 'build.mjs'), '--target', target, '--verify')
  if (mac) run('/usr/bin/ditto', '-x', '-k', archive, folder)
  else run('/usr/bin/tar', '-xzf', archive, '-C', folder)
  const portable = join(folder, 'MarketVerse')
  const installed = join(options.env.HOME, mac ? 'Applications' : '.local/share', 'MarketVerse')
  const entry = (name) => name + (mac ? '.command' : '.sh')
  const start = mac ? 'MarketVerse.app/Contents/MacOS/MarketVerse' : entry('MarketVerse')
  if (mac) run('/usr/bin/plutil', '-lint', join(portable, 'MarketVerse.app/Contents/Info.plist'))
  const checkFeeds = (root) =>
    offlineStatus(
      join(root, entry('Feeds')),
      [],
      mac ? join(root, 'MarketVerse.app/Contents/Resources') : root,
      options,
    )
  checkFeeds(portable)
  offlineDottie(join(portable, entry('Dottie')), [], options)
  await launch(join(portable, start), [], options)
  run(join(portable, entry('Install')), '--yes')
  const repeated = spawnSync(join(portable, entry('Install')), ['--yes'], {
    ...options,
    timeout: 30000,
    encoding: 'utf8',
  })
  assert.ifError(repeated.error)
  assert.equal(repeated.status, 1)
  assert.match(repeated.stderr, /目标目录已经存在/)
  const menus = mac
    ? []
    : ['marketverse.desktop', 'marketverse-light.desktop'].map((name) =>
        join(options.env.HOME, '.local/share/applications', name),
      )
  for (const menu of menus) assert.ok(readFileSync(menu, 'utf8').includes(installed))
  checkFeeds(installed)
  await offlineReader(mac ? join(installed, 'MarketVerse.app', 'Contents', 'Resources') : installed)
  offlineDottie(join(installed, entry('Dottie')), [], options)
  const profile = measure && profileCity(measure, target, readFileSync(archive))
  if (profile) await launch(join(installed, start), [], options, false, profile)
  await launch(join(installed, entry('Light')), [], options, true, profile)
  if (checkModel) {
    const { MARKETVERSE_TEST, ...env } = options.env
    assert.equal(MARKETVERSE_TEST, '1')
    env.PATH = '/usr/bin:/bin:/usr/sbin:/sbin'
    env.LANG = 'en_US.UTF-8'
    await launch(join(installed, start), [], { ...options, env }, false, (address) =>
      checkModel({ address, target, archive, home: env.HOME }),
    )
    // Opt-in measurements launch the installed app again with its actual
    // model, never the original process or its in-memory digest cache.
    if (restarts) {
      assert.equal(target, 'macos-x64')
      await restarts((verify) =>
        launch(join(installed, start), [], { ...options, env }, false, verify, true),
      )
    }
    // Re-reading the entire GGUF after inference can take several minutes
    // under memory pressure. The offline missing-file test keeps its short deadline.
    execFileSync(join(installed, entry('Dottie')), ['--check'], {
      ...options,
      stdio: 'inherit',
      timeout: 420_000,
    })
  }
  run(join(installed, entry('Uninstall')), '--yes')
  assert(!existsSync(installed))
  for (const menu of menus) assert(!existsSync(menu))
  log('临时用户安装和卸载通过', target)
}

export async function smoke(checkModel, measure, restarts) {
  const scratch = mkdtempDisposableSync(join(realpathSync(tmpdir()), 'MarketVerse CI '))
  try {
    const home = join(scratch.path, '临时 用户')
    mkdirSync(home)
    const env = {
      HOME: home,
      USERPROFILE: home,
      TMP: scratch.path,
      TEMP: scratch.path,
      TMPDIR: scratch.path,
      MARKETVERSE_TEST: '1',
    }
    if (process.platform === 'win32') {
      env.SystemRoot = process.env.SystemRoot
      env.WINDIR = process.env.WINDIR
    }
    const run = process.platform === 'win32' ? windows : unix
    return await run(scratch.path, { cwd: scratch.path, env }, { checkModel, measure, restarts })
  } finally {
    scratch.remove()
  }
}

if (import.meta.main) await smoke()
