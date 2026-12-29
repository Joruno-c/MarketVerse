import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { env } from 'node:process'
import { log } from 'node:console'
import { apkName, identity, root } from './web.mjs'
import { prepareFrameCheck } from './ci-frame.mjs'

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
const checkFrame = prepareFrameCheck()
log('Android', sh('getprop', 'ro.build.version.sdk'), 'ABI', sh('getprop', 'ro.product.cpu.abi'))
// The two full installs can outlast the default AVD screen timeout.
// Configure this clean, disposable emulator only, before installing anything.
sh('settings', 'put', 'system', 'screen_off_timeout', '1200000')
sh('svc', 'power', 'stayon', 'true')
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
// Discard the instrumentation task, retaining the installed app and its data.
// A warm singleTask intent may foreground an already-drawn activity. Also,
// logcat -t limits records *before* filtering, so busy boots lose the event.
sh('am', 'force-stop', identity)
const reports = () =>
  sh('logcat', '-b', 'system', '-b', 'main', '-d', '-v', 'epoch', '-s', 'ActivityTaskManager:I')
    .split('\n')
    .filter((line) => line.includes(identity))
const prior = new Set(reports())
const launched = Date.now()
const ready = sh(
  'am',
  'start',
  '-W',
  '-a',
  'android.intent.action.MAIN',
  '-c',
  'android.intent.category.LAUNCHER',
  '-n',
  identity + '/.CityActivity',
)
if (!ready.includes('Status: ok')) throw Error('重启失败')
log('独立冷启动', ready.replaceAll('\n', ' ').slice(-320))
if (!ready.includes('LaunchState: COLD')) throw Error('未从桌面冷启动')
let rendered = false
for (let i = 0; i < 36; i++) {
  sh('sleep', '1')
  const drawn = reports()
    .filter((line) => line.includes('Fully drawn ' + identity) && !prior.has(line))
    .at(-1)
  if (drawn) {
    log('系统已确认首幅城市画面', drawn.trim().slice(-110))
    rendered = true
    break
  }
}
if (!rendered)
  log(
    '当前进程启动记录',
    reports()
      .filter((line) => !prior.has(line))
      .slice(-6)
      .map((l) => l.slice(-180)),
  )
else log('安装后等待系统绘制回执', Date.now() - launched, 'ms')
if (!rendered) throw Error('Android 未收到首页完成绘制的报告')
// A WebView canvas can be ready a frame before the system compositor shows
// it. Verify both the foreground owner and the actual pixels on the display.
const processId = sh('pidof', identity)
if (!/^\d+$/.test(processId)) throw Error('城市进程已退出')
let visible = false
for (let i = 0; i < 4 && !visible; i++) {
  sh('sleep', i ? '2' : '1')
  const focus = sh('dumpsys', 'window')
    .split('\n')
    .find((l) => l.includes('mCurrentFocus=Window{'))
  const awake = sh('dumpsys', 'power').match(/mWakefulness=(\w+)/)?.[1]
  const inFront = focus?.includes(identity + '/') === true && focus.includes('.CityActivity')
  log('桌面前台', { awake, inFront, focus: focus?.trim().slice(0, 150) })
  const frame = adb(['exec-out', 'screencap', '-p'], true)
  log('独立冷启动后截图', i + 1, Date.now() - launched, 'ms')
  const painted = checkFrame(frame)
  if (sh('pidof', identity) !== processId) throw Error('城市进程在首屏后发生重启')
  visible = inFront && awake === 'Awake' && painted
}
if (!visible) throw Error('系统截图没有显示完整的城市街区')
