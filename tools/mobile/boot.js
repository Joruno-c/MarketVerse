/* global window, document, setTimeout, location */
// This tiny classic script must still work when an older WebView cannot
// parse the ES modules. It never sends a request or resets user data.
;(function () {
  'use strict'
  // A decoded HTMLImage can still force a full WebP decode the first time
  // the software canvas borrows one 48px mark. Decode a bitmap in parallel
  // with module loading. Only this build's local asset can be requested.
  var sheet = document.getElementById('local-marks')
  var path = sheet && sheet.getAttribute('href')
  if (
    path && /^\/assets\/insignia-[\w-]+\.webp$/.test(path) &&
    typeof window.createImageBitmap === 'function' && typeof window.fetch === 'function'
  ) {
    window.marketVerseMarks = Promise.resolve()
      .then(function () {
        return window.fetch(path, {redirect:'error'})
      })
      .then(function (file) {
        if (!file.ok) return
        return file.blob().then(function (data) {return window.createImageBitmap(data)})
      })
      .catch(function () {
        // The renderer can still decode the original bundled image.
        return undefined
      })
  }
  var root
  var output
  var painted = false
  var mounted = false
  var released = false
  // iOS keeps its accessible opening view until there is something
  // underneath it. Only the phase name crosses this one-way channel.
  function reveal(state) {
    if (released) return
    var handlers = window.webkit && window.webkit.messageHandlers
    if (handlers && handlers.cityDisplay) {
      handlers.cityDisplay.postMessage(state)
      released = true
    }
  }
  function localReady() {
    if (painted) reveal('city-drawn')
    if (painted && output) output.postMessage('city-drawn')
  }
  window.marketVerseCanSave = function () {
    return !!(
      output ||
      (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.citySave)
    )
  }
  window.addEventListener('message', function (event) {
    if (event.data !== 'marketverse-save-1' || event.ports.length !== 1 || event.source) return
    if (output) output.close()
    output = event.ports[0]
    localReady()
  })
  window.marketVerseSave = function (payload) {
    if (typeof payload !== 'string' || payload.length > 16777226) return false
    var ios =
      window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.citySave
    if (ios) ios.postMessage(payload)
    else if (output) output.postMessage(payload)
    else return false
    return true
  }
  var check
  var started = false
  function firstPaint() {
    root = root || document.getElementById('root')
    // The common startup page lives inside #root and React replaces it on mount.
    if (!started && root && root.childElementCount && !document.getElementById('arrival')) {
      started = true
      window.performance.mark('city-app')
    }
    // The error boundary can take over even after the canvas has mounted.
    // Avoid showing two recovery controls or covering its message.
    var fallback = document.getElementById('launch-help')
    if (document.getElementById('mv-view-title')) {
      if (fallback) fallback.remove()
      reveal('city-help')
    }
    if (!mounted && document.querySelector('[data-testid="city"]')) {
      window.performance.mark('city-mounted')
      mounted = true
    }
    if (painted || !document.querySelector('[data-testid="city"][data-ready="true"]')) return
    check.disconnect()
    painted = true
    window.performance.mark('city-first-draw')
    if (fallback) fallback.remove()
    window.requestAnimationFrame(localReady)
    // WebKit can defer animation callbacks underneath a native cover.
    // The renderer has already verified its first draw. Only release the
    // cover if that same city is still ready, never on a timer alone.
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.cityDisplay) {
      var drawnCity = document.querySelector('[data-testid="city"][data-ready="true"]')
      setTimeout(function () {
        if (!released && drawnCity && drawnCity.isConnected &&
            drawnCity.getAttribute('data-ready') === 'true') reveal('city-drawn')
      }, 400)
    }
  }
  check = new window.MutationObserver(firstPaint)
  check.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-ready'],
  })
  window.addEventListener('DOMContentLoaded', function () {
    firstPaint()
    setTimeout(function () {
      if (!root || painted || document.getElementById('launch-help')) return
      // A loaded JS bundle does not prove that the canvas has been painted.
      // Respect deliberate non-city screens and the existing React recovery UI.
      var stalled = mounted && document.querySelector('[data-testid="city"]')
      if (started && (!stalled || document.getElementById('mv-view-title'))) return
      var loading = document.getElementById('arrival')
      if (loading) loading.remove()
      var message = document.createElement('section')
      message.id = 'launch-help'
      message.setAttribute('role', 'alert')
      message.style.cssText =
        'position:fixed;inset:auto 12px max(16px,env(safe-area-inset-bottom)) 12px;z-index:9999;margin:auto;max-width:440px;font:15px/1.55 system-ui,sans-serif;padding:16px 20px;color:#e3ecff;background:#101e31;border:1px solid #365170;border-radius:16px;box-shadow:0 12px 42px #01081280'
      var note = document.createElement('p')
      note.style.margin = '0 0 12px'
      note.textContent =
        (stalled
          ? '城市画面还没准备好。可以继续等待，或关闭其他应用后重新打开。'
          : '金融城市还没启动。请更新系统和手机浏览器组件，或关闭其他应用后重试。') +
        '重试不会删除已保存的城市。'
      var retry = document.createElement('button')
      retry.textContent = '重新打开'
      retry.style.cssText =
        'font:inherit;min-height:44px;padding:9px 16px;border:0;border-radius:8px;background:#8ce5ff'
      retry.onclick = function () {
        location.reload()
      }
      message.appendChild(note)
      message.appendChild(retry)
      document.body.appendChild(message)
      reveal('city-help')
    }, 18000)
  })
  window.marketVerseBack = function () {
    var dialogs = document.querySelectorAll('dialog[open]')
    if (!dialogs.length) return false
    var last = dialogs[dialogs.length - 1]
    if (typeof last.requestClose === 'function') last.requestClose()
    else {
      var close = last.querySelector('button[title="关闭"],button[aria-label^="关闭"]')
      if (!close) return false
      close.click()
    }
    return true
  }
})()
