import assert from 'node:assert/strict'
import test from 'node:test'
import { simulatorFor } from './simulator.mjs'

const runtime = (v) => 'com.apple.CoreSimulator.SimRuntime.iOS-' + v
const phone = {
  name: 'iPhone 16 Pro',
  deviceTypeIdentifier: 'com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro',
}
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
