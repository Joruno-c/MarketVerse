// Let editors, native dialogs and assistive technology keep their own keys.
// A plain slash belongs to the stock search. The modified slash opens help.
export function slashMode(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.key !== '/' ||
    event.altKey ||
    event.shiftKey ||
    (event.ctrlKey && event.metaKey)
  )
    return
  const target = event.target
  if (
    (target instanceof Element &&
      target.closest(
        'input,textarea,select,[role="textbox"],[role="searchbox"],[contenteditable]:not([contenteditable="false"])',
      )) ||
    document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])')
  )
    return
  return event.ctrlKey || event.metaKey ? 'index' : 'stock'
}
