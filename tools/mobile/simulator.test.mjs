import assert from 'node:assert/strict'
import test from 'node:test'
import { Buffer } from 'node:buffer'
import { PNG } from 'pngjs'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  checkCapturedCity,
  checkInstalledCity,
  parseCapturedFrame,
  readSimulatorFrame,
} from './ci-frame.mjs'
import { frameCount, nextFrameDelay, simulatorFor } from './simulator.mjs'

const runtime = (v) => 'com.apple.CoreSimulator.SimRuntime.iOS-' + v
const phone = {
  name: 'iPhone 16 Pro',
  deviceTypeIdentifier: 'com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro',
}
function screenPng(paint) {
  const width = 336,
    height = 540
  const data = Buffer.alloc(width * height * 4, 255)
  // With this exact resolution every sample lands on a third pixel. The
  // surrounding white field exposes any accidental shift of the grid.
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 96; x++) data.set(paint(x, y), 4 * ((y + 48) * 3 * width + (x + 8) * 3))
  return PNG.sync.write({ width, height, data })
}

test('模拟器截屏按原网格统计 4608 点，纯色、双色边缘和过小文件都不能通过', () => {
  const flat = screenPng(() => [8, 16, 24, 255])
  assert.deepEqual(readSimulatorFrame(flat), {
    width: 336,
    height: 540,
    shades: 1,
    edges: 0,
    columns: 0,
    dark: 4608,
    visible: false,
  })
  const stripes = screenPng((x) => (x % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255]))
  assert.deepEqual(readSimulatorFrame(stripes), {
    width: 336,
    height: 540,
    shades: 2,
    edges: 4560,
    columns: 4,
    dark: 2304,
    visible: false,
  })
  const target = screenPng((x, y) => {
    const shade = x % 2 ? 128 : 0
    return [shade + (Math.floor(x / 2) % 16) * 8, shade + (y % 16) * 8, shade ? 255 : 0, 255]
  })
  assert.deepEqual(readSimulatorFrame(target), {
    width: 336,
    height: 540,
    shades: 512,
    edges: 4560,
    columns: 4,
    dark: 2304,
    visible: true,
  })
  assert(target.length < 50000)
  assert.equal(
    checkCapturedCity(
      target,
      () => readSimulatorFrame(target),
      true,
      () => {},
    ),
    false,
  )
})

test('拒绝损坏、空白透明、分辨率不合规和尺寸异常的系统截图', () => {
  const bad = screenPng(() => [0, 0, 0, 0])
  assert.throws(() => readSimulatorFrame(bad), /透明/)
  assert.throws(() => readSimulatorFrame(bad.subarray(0, 29)), /无法识别/)
  const crc = Buffer.from(bad)
  crc[29] ^= 1
  assert.throws(() => readSimulatorFrame(crc), /PNG 数据损坏/)
  for (const [width, height] of [
    [279, 480],
    [280, 479],
    [8193, 480],
    [4096, 4097],
  ]) {
    const large = Buffer.from(bad)
    large.writeUInt32BE(width, 16)
    large.writeUInt32BE(height, 20)
    assert.throws(() => readSimulatorFrame(large), /尺寸/)
  }
})

const setup = (...versions) => Object.fromEntries(versions.map((v) => [runtime(v), [phone]]))
test('同机安装多个模拟器时按实际编译 SDK 选系统，只取型号创建新设备', () => {
  for (const v of [
    ['26-2', '18-5', '18-6'],
    ['18-6', '18-5', '26-2'],
  ]) {
    assert.deepEqual(simulatorFor(setup(...v), '18.5.1'), {
      os: runtime('18-5'),
      profile: phone,
      matched: true,
    })
    assert.deepEqual(simulatorFor(setup(...v), '26.2'), {
      os: runtime('26-2'),
      profile: phone,
      matched: true,
    })
  }
})
test('匹配的系统未预装时，优先向下兼容，只有新版时选择最近系统并披露版本差异', () => {
  assert.equal(simulatorFor(setup('17-5', '18-4', '26-2'), '18.5').os, runtime('18-4'))
  assert.deepEqual(simulatorFor(setup('26-1', '26-2'), '18.5'), {
    os: runtime('26-1'),
    profile: phone,
    matched: false,
  })
  assert.equal(simulatorFor(setup('18-2', '18-10'), '26.2').os, runtime('18-10'))
})
test('跳过过低版本、不可用设备、iPad、非 iOS 和缺少设备类型的条目', () => {
  const bad = {
    ...setup('17-4'),
    [runtime('18-5')]: [
      null,
      { ...phone, isAvailable: false },
      { ...phone, name: 'iPad Pro' },
      { name: 'iPhone 17' },
    ],
    ['com.apple.CoreSimulator.SimRuntime.tvOS-18-5']: [phone],
  }
  assert.throws(() => simulatorFor(bad, '18.5'), /可用 iPhone/)
  assert.throws(() => simulatorFor(setup('26-2'), '18beta'), /SDK/)
  assert.equal(simulatorFor({ ...bad, ...setup('17-5') }, '18.5').os, runtime('17-5'))
})

test('仅在相同系统中优先使用可用的小屏幕，不重用设备也不退回旧系统', () => {
  const small = {
    name: 'iPhone SE (3rd generation)',
    deviceTypeIdentifier: 'com.apple.CoreSimulator.SimDeviceType.iPhone-SE-3rd-generation',
  }
  const mini = {
    name: 'iPhone 13 mini',
    deviceTypeIdentifier: 'com.apple.CoreSimulator.SimDeviceType.iPhone-13-mini',
  }
  const older = { [runtime('18-4')]: [small] }
  const pick = (devices, compact = true) =>
    simulatorFor({ ...older, [runtime('18-5')]: devices }, '18.5', compact)
  assert.equal(pick([phone, mini, small], false).profile, phone)
  assert.equal(pick([phone, mini, small]).profile, small)
  assert.equal(pick([phone, { ...small, isAvailable: false }, mini]).profile, mini)
  assert.equal(pick([phone, { ...small, deviceTypeIdentifier: 'unknown' }]).profile, phone)
  assert.deepEqual(pick([phone]), { os: runtime('18-5'), profile: phone, matched: true })
})

test('截图分析器只有进程超时才重读同一图片一次，错误与空画面均不放过', () => {
  const png = Buffer.from('identical frame')
  const values = {
    width: 1206,
    height: 2622,
    shades: 622,
    edges: 1646,
    columns: 4,
    dark: 4327,
    visible: true,
  }
  const timeout = { error: { code: 'ETIMEDOUT', message: 'timeout' }, status: null }
  const parsed = (data) => ({ status: 0, stdout: JSON.stringify(data) })
  const calls = (...outputs) => {
    let count = 0
    const result = () =>
      parseCapturedFrame(
        png,
        'classes',
        (name, args, opts) => {
          assert.equal(name, 'java')
          assert(args.includes('CheckFrame'))
          assert.equal(opts.input, png)
          assert.equal(opts.timeout, 25000)
          return outputs[count++]
        },
        () => {},
      )
    return { count: () => count, result }
  }
  const recovered = calls(timeout, parsed(values))
  assert.deepEqual(recovered.result(), values)
  assert.equal(recovered.count(), 2)
  const blank = calls(parsed({ ...values, shades: 1, visible: false }), parsed(values))
  assert.equal(blank.result().visible, false)
  assert.equal(blank.count(), 1)
  for (const error of [
    { status: 1, stderr: 'failed' },
    { status: 0, stdout: '{' },
    parsed({ ...values, shades: 1 }),
    parsed({ ...values, edges: null }),
    { error: { code: 'ENOENT', message: 'missing' }, status: null },
  ]) {
    const bad = calls(error, parsed(values))
    assert.throws(bad.result)
    assert.equal(bad.count(), 1)
  }
  const slow = calls(timeout, timeout, parsed(values))
  assert.throws(slow.result, /timeout/)
  assert.equal(slow.count(), 2)
})

test('前 3 次沿用原间隔，慢启动后才拉开取样，已经花在截图上的时间不再多等', () => {
  assert.equal(frameCount, 6)
  assert.deepEqual(
    [0, 7000, 10000, 13000, 24000, 48000].map((ms, i) => nextFrameDelay(i, ms)),
    [7000, 3000, 3000, 11000, 24000, 48000],
  )
  assert.equal(nextFrameDelay(5, 59500), 36500)
  for (let i = 1; i < frameCount; i++) assert.equal(nextFrameDelay(i, 200000), 3000)
  assert.throws(() => nextFrameDelay(6, 100000))
  assert.throws(() => nextFrameDelay(2.5, 30000))
  assert.throws(() => nextFrameDelay(1, -1))
  assert.throws(() => nextFrameDelay(0, NaN))
})

test('新装和覆盖重启都核对完整的实际安装目录，漏包、旧资源和测试脚本不通过', (t) => {
  const staging = mkdtempSync(join(realpathSync(tmpdir()), 'mv-ios-files-'))
  t.after(() => rmSync(staging, { recursive: true, force: true }))
  const [build, app] = ['build', 'app'].map((n) => join(staging, n))
  const files = [
    'boot.js',
    'index.html',
    'mark.svg',
    'notices.txt',
    'assets/LiteCity-b89_w.js',
    'assets/index-x.css',
  ]
  const list = files.join('\n') + '\n'
  for (const folder of [build, app]) {
    mkdirSync(join(folder, 'City/web/assets'), { recursive: true })
    writeFileSync(join(folder, 'City/assets.txt'), list)
    writeFileSync(join(folder, 'City/routes.txt'), 'ecb\n')
    for (const name of files) writeFileSync(join(folder, 'City/web', name), name)
  }
  const info = checkInstalledCity(build, app)
  assert.equal(info.files, files.length)
  assert.match(info.sha256, /^[a-f0-9]{64}$/)
  assert.throws(() => checkInstalledCity(build, build), /独立/)
  const script = join(app, 'City/web', files[4])
  writeFileSync(script, 'older')
  assert.throws(() => checkInstalledCity(build, app), /不一致/)
  unlinkSync(script)
  assert.throws(() => checkInstalledCity(build, app))
  writeFileSync(script, files[4])
  const check = join(app, 'City/device-check.js')
  writeFileSync(check, '')
  assert.throws(() => checkInstalledCity(build, app), /测试脚本/)
  unlinkSync(check)
  const routes = join(app, 'City/routes.txt')
  writeFileSync(routes, 'frankfurter\n')
  assert.throws(() => checkInstalledCity(build, app), /不一致/)
  writeFileSync(routes, 'ecb\n')
  assert.deepEqual(info, checkInstalledCity(build, app))
  for (const bad of ['../routes.txt', 'assets/../boot.js', 'index.html', 'assets/unused.js?key']) {
    for (const folder of [build, app])
      writeFileSync(join(folder, 'City/assets.txt'), list + bad + '\n')
    assert.throws(() => checkInstalledCity(build, app), /清单/)
  }
})

test('独立启动保留六次截图的文件与像素门槛，小图末次诊断不能放行', () => {
  const png = (size) => {
    const b = Buffer.alloc(size)
    b.write('89504e470d0a1a0a', 'hex')
    return b
  }
  const logs = []
  const report = (...parts) => logs.push(parts)
  let probes = 0
  const seen = () => {
    probes++
    return { visible: true }
  }
  assert.equal(checkCapturedCity(Buffer.alloc(51000), seen, true, report), false)
  assert.equal(checkCapturedCity(png(49999), seen, false, report), false)
  assert.equal(probes, 0)
  assert.equal(checkCapturedCity(png(49999), seen, true, report), false)
  assert.equal(probes, 1)
  const file = logs.slice(0, 3).map((x) => JSON.parse(x[1]))
  assert.equal(file[0].png, false)
  assert.equal(file[1].png, true)
  assert.equal(file[1].fingerprint, file[2].fingerprint)
  assert.equal(file[1].bytes, 49999)
  assert.equal(
    checkCapturedCity(png(50000), () => ({ visible: false }), true, report),
    false,
  )
  assert.equal(checkCapturedCity(png(50000), seen, false, report), true)
  assert.equal(probes, 2)
  assert.equal(
    logs.some((row) => row.some((p) => Buffer.isBuffer(p))),
    false,
  )
})
