import { fastModel } from '@marketverse/shared'
import { phoneBuild } from './phone/runtime'

// Persist only a preference. Never reuse a browser assertion of integrity.
// On each boot the local gateway checks the file's identity and SHA-256.
const key = 'marketverse.dottie.verify-on-start.1'
const local = () =>
  !phoneBuild && location.protocol === 'http:' && location.hostname === '127.0.0.1'
let attempted = false
let checking: Promise<number> | undefined

export function rememberedCheck() {
  try {
    return local() && localStorage.getItem(key) === 'on'
  } catch {
    return false
  }
}

export function rememberCheck(on: boolean) {
  if (!local()) return false
  try {
    if (on) localStorage.setItem(key, 'on')
    else localStorage.removeItem(key)
    return rememberedCheck() === on
  } catch {
    return false
  }
}

const options: RequestInit = {
  mode: 'same-origin',
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
  cache: 'no-store',
  redirect: 'error',
}

async function post(signal: AbortSignal) {
  const result = await fetch('/api/dottie/check', {
    ...options,
    method: 'POST',
    body: '{}',
    headers: { 'Content-Type': 'application/json', 'X-MarketVerse': '1' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(65000)]),
  })
  if (!result.ok) throw Error()
  const data = await result.json()
  if (
    data?.checked !== true ||
    !Number.isSafeInteger(data.elapsedMs) ||
    data.elapsedMs < 0 ||
    data.elapsedMs > 65000
  )
    throw Error()
  return data.elapsedMs as number
}

export const startupCheckRunning = () => checking !== undefined

// A foreground panel cancels the scheduled idle job, or joins the same
// request when already in flight. The gateway checks again on every ask.
export function panelCheck(signal: AbortSignal) {
  attempted = true
  return checking ?? post(signal)
}

async function background(signal: AbortSignal) {
  const response = await fetch('/api/dottie/status', {
    ...options,
    headers: { 'X-MarketVerse': '1' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
  })
  if (!response.ok) return
  const status = await response.json()
  if (
    signal.aborted ||
    attempted ||
    document.hidden ||
    !rememberedCheck() ||
    status?.model !== fastModel ||
    status.installed !== true ||
    status.busy !== false ||
    status.earlyCheck !== true ||
    status.prepared === true
  )
    return
  attempted = true
  checking = post(signal)
  try {
    await checking
  } finally {
    checking = undefined
  }
}

// Wait for the first city frame, including when a tab opens in the
// background. The opt-in status read still happens at most once. Stop
// observing the page as soon as it starts or its bounded window closes.
export function scheduleStartupCheck() {
  if (attempted || !rememberedCheck()) return
  const controller = new AbortController()
  let frame = 0
  let idle: number | undefined, timer: number | undefined, stop: number | undefined
  const ready = () => !!document.querySelector('.city[data-ready="true"]')
  const city = new MutationObserver(() => {
    if (ready()) onPaint()
  })

  function suspend() {
    city.disconnect()
    window.cancelAnimationFrame(frame)
    if (idle !== undefined) window.cancelIdleCallback(idle)
    window.clearTimeout(timer)
    idle = timer = undefined
  }
  function finish() {
    suspend()
    window.clearTimeout(stop)
    document.removeEventListener('visibilitychange', watch)
  }
  function start() {
    if (document.hidden) return
    finish()
    if (controller.signal.aborted || attempted || !rememberedCheck() || !ready()) return
    void background(controller.signal).catch(() => {})
  }
  function onPaint() {
    city.disconnect()
    frame = requestAnimationFrame(() => {
      if (document.hidden || attempted || controller.signal.aborted) return
      if (typeof window.requestIdleCallback === 'function')
        idle = window.requestIdleCallback(start, { timeout: 300 })
      else timer = window.setTimeout(start, 120)
    })
  }
  function watch() {
    suspend()
    if (controller.signal.aborted || attempted || !rememberedCheck()) return finish()
    if (document.hidden) return
    stop ??= window.setTimeout(finish, 12000)
    if (ready()) onPaint()
    else
      city.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-ready'],
      })
  }
  document.addEventListener('visibilitychange', watch)
  watch()
  return () => {
    controller.abort()
    finish()
  }
}
