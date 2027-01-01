// Work from the return of simctl launch. The first three opportunities are
// unchanged. Spread only the late probes, subtracting the time already spent
// capturing and decoding, rather than issuing back-to-back IO while the
// simulator is migrating data. Never take more than six system screenshots.
const afterLaunch = [7000, 10000, 13000, 24000, 48000, 96000]
export const frameCount = afterLaunch.length
export function nextFrameDelay(index, elapsedMs) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= frameCount ||
    !Number.isFinite(elapsedMs) ||
    elapsedMs < 0
  )
    throw Error('iPhone 截图计时无效')
  return Math.max(index === 0 ? 7000 : 3000, afterLaunch[index] - elapsedMs)
}

// Use the SDK selected by xcrun, never the order of the hosted image's runtimes.
// A device is a *profile* for a fresh simulator. No existing device is targeted.
export function simulatorFor(devices, sdk, compact = false) {
  const parts = /^(\d{1,3})\.(\d{1,3})(?:\.\d+)?$/.exec(sdk)
  if (!parts) throw Error('无法读取 iPhone 模拟器 SDK 版本')
  const version = (major, minor) => Number(major) * 1000 + Number(minor)
  const target = version(parts[1], parts[2])
  const candidates = []
  for (const [os, profiles] of Object.entries(devices)) {
    const match = /^com\.apple\.CoreSimulator\.SimRuntime\.iOS-(\d{1,3})-(\d{1,3})(?:-\d+)?$/.exec(
      os,
    )
    if (!match || !Array.isArray(profiles)) continue
    const release = version(match[1], match[2])
    if (release < version(17, 5)) continue
    const phones = profiles.filter(
      (p) =>
        p?.isAvailable !== false &&
        /^iPhone\b/.test(p?.name) &&
        typeof p.deviceTypeIdentifier === 'string' &&
        p.deviceTypeIdentifier.startsWith('com.apple.CoreSimulator.SimDeviceType.iPhone-'),
    )
    // Intel simulators share software rendering with the WebView. Prefer a
    // smaller screen there when it is available on the same system. Keep the
    // primary arm64 run on the default (usually Pro) device.
    const small =
      compact &&
      ['SE-3rd-generation', '13-mini', '12-mini', '16e']
        .map((model) =>
          phones.find(
            (p) =>
              p.deviceTypeIdentifier === 'com.apple.CoreSimulator.SimDeviceType.iPhone-' + model,
          ),
        )
        .find(Boolean)
    const profile = small || phones[0]
    if (!profile) continue
    candidates.push({ os, profile, release })
  }
  // Prefer the exact SDK. If the host has purged that runtime, choose the
  // most recent deployed system up to the SDK, then the closest newer one.
  candidates.sort((a, b) => {
    if (a.release > target !== b.release > target) return a.release > target ? 1 : -1
    return (
      (a.release > target ? a.release - b.release : b.release - a.release) ||
      b.os.localeCompare(a.os, 'en', { numeric: true })
    )
  })
  if (!candidates.length) throw Error('运行器上没有 iOS 17.5 及以上的可用 iPhone 模拟器')
  const { os, profile, release } = candidates[0]
  return { os, profile, matched: release === target }
}
