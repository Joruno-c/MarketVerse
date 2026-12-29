// Use the SDK selected by xcrun, never the order of the hosted image's runtimes.
// A device is a *profile* for a fresh simulator. No existing device is targeted.
export function simulatorFor(devices, sdk) {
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
    const profile = profiles.find(
      (p) =>
        p?.isAvailable !== false &&
        /^iPhone\b/.test(p?.name) &&
        typeof p.deviceTypeIdentifier === 'string' &&
        p.deviceTypeIdentifier.startsWith('com.apple.CoreSimulator.SimDeviceType.iPhone-'),
    )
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
