import { spawnSync } from 'node:child_process'
import { log } from 'node:console'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { env, platform, arch } from 'node:process'
import { tmpdir } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { projectName, projectZip } from './ios.mjs'
import { identity, root } from './web.mjs'
import { checkInstalledCity, prepareFrameCheck } from './ci-frame.mjs'
import { frameCount, nextFrameDelay, simulatorFor } from './simulator.mjs'

if (platform !== 'darwin' || env.GITHUB_ACTIONS !== 'true')
  throw Error('本脚本只在 GitHub 的一次性 Mac 上创建模拟器。')
const tmp = realpathSync(tmpdir())
const folder = mkdtempSync(join(tmp, 'mv-iphone-'))
const source = join(folder, projectName)

function command(path, args, timeout = 130000) {
  const r = spawnSync(path, args, {
    cwd: folder,
    shell: false,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    timeout,
  })
  const out = String(r.stdout || '') + '\n' + String(r.stderr || '')
  if (r.status !== 0 || r.error) {
    const detail = out
      .split('\n')
      .filter((l) => /error:|warning:|failed|exception|fatal/i.test(l))
      .slice(-20)
      .join('\n')
    throw Error(
      path +
        ' ' +
        args[0] +
        (args[0] === 'simctl' ? ' ' + args[1] : '') +
        ' ' +
        String(r.error?.message || '') +
        ' ' +
        (detail || out).slice(-3400),
    )
  }
  if (path === 'xcodebuild') {
    const lines = out
      .split('\n')
      .filter((l) => l.includes('warning:'))
      .map((l) => l.slice(-170))
    if (lines.length) log([...new Set(lines)].slice(0, 6))
  }
  return r.stdout.trim()
}
const sim = (...args) => {
  const begin = Date.now()
  let ok = false
  try {
    const data = command('xcrun', ['simctl', ...args], args[0] === 'bootstatus' ? 480000 : 260000)
    ok = true
    return data
  } finally {
    // Only record the operation name. Paths and device identifiers stay local.
    log('IOS_DEVICE_STEP', JSON.stringify({ action: args[0], ok, elapsedMs: Date.now() - begin }))
  }
}
const xcode = (kind, check = false) => {
  const sdk = kind === 'device' ? 'iphoneos' : 'iphonesimulator'
  const output = join(folder, 'build-' + kind)
  command(
    'xcodebuild',
    [
      '-quiet',
      '-project',
      join(source, 'MarketVerse.xcodeproj'),
      '-target',
      'MarketVerse',
      '-configuration',
      'Release',
      '-sdk',
      sdk,
      '-arch',
      kind === 'device' ? 'arm64' : arch === 'x64' ? 'x86_64' : 'arm64',
      'OBJROOT=' + join(folder, 'obj-' + kind),
      'SYMROOT=' + output,
      'CODE_SIGNING_ALLOWED=NO',
      'CODE_SIGNING_REQUIRED=NO',
      ...(check ? ['SWIFT_ACTIVE_COMPILATION_CONDITIONS=MARKETVERSE_SIM_CHECK'] : []),
      'build',
    ],
    400000,
  )
  const app = join(output, 'Release-' + sdk, 'MarketVerse.app')
  if (
    !existsSync(join(app, 'MarketVerse')) ||
    !existsSync(join(app, 'City/web/index.html')) ||
    existsSync(join(app, 'City/device-check.js')) !== check
  )
    throw Error('应用资源与构建模式不符')
  const plist = join(app, 'Info.plist')
  if (command('plutil', ['-extract', 'CFBundleIdentifier', 'raw', plist]) !== identity)
    throw Error('Bundle ID 不符')
  log('通过编译', kind, command('lipo', ['-archs', join(app, 'MarketVerse')]), '应用资源已检查')
  return app
}
let id
// No test code, URL parameter or injected check in either production pass.
// Use the same frame thresholds and six attempts for both installations.
async function confirmProduction(first, production, checkFrame) {
  log('iPhone 安装检查', first ? '正式构建直接安装' : '未注入测试脚本的正式构建')
  sim('install', id, production)
  const launched = performance.now()
  sim('launch', id, identity)
  const returned = performance.now()
  let visible = false
  let screenshotMs = 0
  for (let i = 0; i < frameCount && !visible; i++) {
    const pause = nextFrameDelay(i, performance.now() - returned)
    await delay(pause)
    const photo = join(folder, (first ? 'clean-' : 'preview-') + i + '.png')
    sim('io', id, 'screenshot', photo)
    const shot = performance.now()
    screenshotMs = Math.round(shot - launched)
    log(
      'IOS_FRAME_TIMING',
      JSON.stringify({
        first,
        number: i + 1,
        waitMs: Math.round(pause),
        launchMs: Math.round(returned - launched),
        returnedMs: Math.round(shot - returned),
      }),
    )
    log(first ? '直接安装后截图' : '独立冷启动后截图', i + 1, screenshotMs, 'ms')
    visible = checkFrame(readFileSync(photo), i + 1 === frameCount)
  }
  if (!visible) throw Error('系统截图没有显示完整的城市街区')
  log('IOS_PRODUCTION_BOOT', JSON.stringify({ first, screenshotMs, visible }))
  sim('terminate', id, identity)
  const installed = sim('get_app_container', id, identity, 'app')
  log('IOS_INSTALLED_CITY', JSON.stringify({ first, ...checkInstalledCity(production, installed) }))
}
try {
  command('ditto', ['-x', '-k', projectZip, folder])
  log(command('xcodebuild', ['-version']))
  command('plutil', ['-lint', join(source, 'Info.plist')])
  command('xcrun', [
    'swiftc',
    join(source, 'Endpoints.swift'),
    join(root, 'tools/mobile/ios/main.swift'),
    '-o',
    join(folder, 'routes'),
  ])
  log(command(join(folder, 'routes'), [join(source, 'City/routes.txt')]))
  xcode('device')
  const production = xcode('production')
  copyFileSync(join(root, 'tools/mobile/device-check.js'), join(source, 'City/device-check.js'))
  const tests = xcode('instrumented', true)
  const checkFrame = prepareFrameCheck()
  const list = JSON.parse(sim('list', 'devices', 'available', '--json')).devices
  const sdk = command('xcrun', ['--sdk', 'iphonesimulator', '--show-sdk-version'])
  const { os, profile, matched } = simulatorFor(list, sdk, arch === 'x64')
  log(
    '模拟器',
    os,
    profile.name,
    'SDK',
    sdk,
    matched ? '系统与 SDK 版本一致' : '当前运行器未装同版本系统',
  )
  id = sim('create', 'MarketVerseTest', profile.deviceTypeIdentifier, os)
  if (!/^[A-F0-9-]{36}$/i.test(id)) throw Error('未获取到新模拟器的标识符')
  // The new iOS image migrates system data before our app is installed.
  // Keep simulator provisioning separate from the application timers.
  const booting = Date.now()
  sim('boot', id)
  sim('bootstatus', id, '-b')
  log('模拟器系统启动完成，尚未安装应用', Date.now() - booting, 'ms')
  // Only the fresh dedicated simulator created above is in scope. Exercise
  // the exported app before any instrumented copy has written local data.
  await confirmProduction(true, production, checkFrame)
  sim('uninstall', id, identity)
  for (const updated of [false, true]) {
    log('iPhone 安装检查', updated ? '保留本地数据覆盖安装' : '首次安装')
    sim('install', id, tests)
    const data = sim('get_app_container', id, identity, 'data')
    const status = join(data, 'Library/Caches', updated ? 'after.json' : 'first.json')
    const step = join(data, 'Library/Caches', updated ? 'after.step' : 'first.step')
    const launch = Date.now()
    sim('launch', id, identity, '--city-check', ...(updated ? ['--updated'] : []))
    let last = ''
    for (let i = 0; i < 245 && !existsSync(status); i++) {
      // Only simulator-only milestones. Never read system logs or page data.
      if (existsSync(step)) {
        const phase = readFileSync(step, 'utf8')
        if (phase !== last && ['view', 'navigation', 'loaded', 'evaluating'].includes(phase)) {
          log('IOS_CHECK_STEP', JSON.stringify({ updated, phase, elapsedMs: Date.now() - launch }))
          last = phase
        }
      }
      await delay(500)
    }
    if (!existsSync(status)) throw Error('模拟器未在限定时间内交回页面结果')
    const info = JSON.parse(readFileSync(status, 'utf8'))
    log('iPhone WebKit', JSON.stringify(info))
    if (!info.ok || info.updated !== updated) throw Error('未通过离线、存储或四市场检查')
    sim('terminate', id, identity)
  }
  await confirmProduction(false, production, checkFrame)
} finally {
  if (id && /^[A-F0-9-]{36}$/i.test(id)) {
    try {
      sim('shutdown', id)
    } finally {
      sim('delete', id)
    }
  }
  if (folder.startsWith(join(tmp, 'mv-iphone-')) && realpathSync(folder) === folder)
    rmSync(folder, { recursive: true, force: true, maxRetries: 3 })
}
