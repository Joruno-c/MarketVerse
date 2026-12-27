/* global window, document, setTimeout, location */
// This tiny classic script must still work when an older WebView cannot
// parse the ES modules. It never sends a request or resets user data.
;(function () {
  'use strict'
  var root
  var output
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
  window.addEventListener('DOMContentLoaded', function () {
    root = document.getElementById('root')
    setTimeout(function () {
      if (!root || root.childElementCount || document.getElementById('launch-help')) return
      var message = document.createElement('section')
      message.id = 'launch-help'
      message.style.cssText =
        'margin:12vh auto;max-width:440px;font:16px/1.6 sans-serif;padding:24px;color:#e3ecff;background:#101e31;border-radius:20px'
      var note = document.createElement('p')
      note.textContent =
        '金融城市还没启动。请更新系统和手机浏览器组件，或关闭其他应用后重试。重试不会删除已保存的城市。'
      var retry = document.createElement('button')
      retry.textContent = '重新打开'
      retry.style.cssText =
        'font:inherit;padding:9px 16px;border:0;border-radius:8px;background:#8ce5ff'
      retry.onclick = function () {
        location.reload()
      }
      message.appendChild(note)
      message.appendChild(retry)
      document.body.appendChild(message)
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
