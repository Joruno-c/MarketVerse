import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { env } from 'node:process'
import { log } from 'node:console'
import { apkName, identity, root, sha256 } from './web.mjs'

if (
  env.GITHUB_ACTIONS !== 'true' ||
  env.RUNNER_OS !== 'Linux' ||
  env.ANDROID_SERIAL !== 'emulator-5554'
)
  throw Error('仅用于一次性的 GitHub Android 模拟器')
const out = join(root, 'dist/mobile')
function adb(args, raw = false) {
  const r = spawnSync(
    join(env.ANDROID_HOME, 'platform-tools/adb'),
    ['-s', env.ANDROID_SERIAL, ...args],
    { timeout: 145000, maxBuffer: 10 * 1024 * 1024 },
  )
  if (r.status !== 0 || r.error)
    throw Error(
      '设备验证失败 ' + args[0] + ' ' + (r.error?.message || r.stderr?.toString().slice(0, 240)),
    )
  return raw ? r.stdout : r.stdout.toString().trim()
}
const sh = (...args) => adb(['shell', ...args])
if (sh('getprop', 'ro.kernel.qemu') !== '1' && sh('getprop', 'ro.boot.qemu') !== '1')
  throw Error('拒绝操作真实设备')
if (sh('pm', 'list', 'packages', identity).includes(identity)) throw Error('需要全新模拟器')
log('Android', sh('getprop', 'ro.build.version.sdk'), 'ABI', sh('getprop', 'ro.product.cpu.abi'))
sh('svc', 'wifi', 'disable')
sh('svc', 'data', 'disable')
for (const updated of [false, true]) {
  const install = adb(['install', ...(updated ? ['-r'] : []), join(out, apkName)])
  if (!install.includes('Success')) throw Error('预览应用未能安装')
  if (!updated && !adb(['install', join(out, 'instrumentation.apk')]).includes('Success'))
    throw Error('未能安装测试应用')
  const launch = sh('am', 'start', '-W', '-n', identity + '/.CityActivity')
  if (!launch.includes('Status: ok')) throw Error('无法启动桌面入口')
  log('桌面入口', updated ? '覆盖后' : '初次', launch.match(/TotalTime: (\d+)/)?.[1] + ' ms')
  const result = sh('am', 'instrument', '-w', identity + '.checks/.DeviceCheck')
  const city = result.match(/^INSTRUMENTATION_RESULT: city=(\{[^\r\n]+\})/m)
  const details = city && JSON.parse(city[1])
  if (!details?.ok || details.updated !== updated || !result.includes('INSTRUMENTATION_CODE: -1')) {
    log(
      result.slice(-700),
      sh('logcat', '-d', '-t', '200', 'AndroidRuntime:E', 'chromium:E', '*:S').slice(-1350),
    )
    throw Error('WebView 离线、存储、Dottie 或市场切换检查失败')
  }
  log('通过 Android WebView', result.match(/engine=([\d.]+)/)?.[1], JSON.stringify(details))
}
// Start the installed application normally, without instrumentation.
const prior = sh('logcat', '-d', '-t', '250', '-s', 'ActivityTaskManager:I')
const ready = sh('am', 'start', '-W', '-n', identity + '/.CityActivity')
if (!ready.includes('Status: ok')) throw Error('重启失败')
let rendered = false
const launched = Date.now()
for (let i = 0; i < 36; i++) {
  sh('sleep', '1')
  const events = sh('logcat', '-d', '-t', '100', '-s', 'ActivityTaskManager:I')
  const drawn = events
    .split('\n')
    .filter((line) => line.includes('Fully drawn ' + identity))
    .at(-1)
  if (drawn && !prior.includes(drawn)) {
    log('系统已确认首幅城市画面', drawn.trim().slice(-110))
    rendered = true
    break
  }
}
if (!rendered) throw Error('Android 未收到首页完成绘制的报告')
log('安装后等待系统绘制回执', Date.now() - launched, 'ms')
sh('sleep', '1')
if (!/^\d+$/.test(sh('pidof', identity))) throw Error('应用离开前台')
const frame = adb(['exec-out', 'screencap', '-p'], true)
if (frame.length < 50000 || frame.toString('hex', 0, 8) !== '89504e470d0a1a0a')
  throw Error('未得到有效的模拟器画面')
log('安装后画面 PNG', frame.length, sha256(frame))
