declare global {
  interface Window {
    marketVerseSave?: (payload: string) => boolean
  }
}

// Native shells always present a system file picker. Do not pass portfolio
// names, target URIs or any file from the device back to the page here.
export function onDeviceSave(blob: Blob, kind: 'png' | 'csv' | 'json') {
  const fail = () =>
    window.alert('未能打开保存窗口，请稍后重试。只支持不超过 12 MB 的图片、CSV 和城市备份。')
  if (!blob.size || blob.size > 12 * 1024 * 1024 || !window.marketVerseSave) return fail()
  const reader = new FileReader()
  reader.onerror = fail
  reader.onload = () => {
    const data = reader.result
    if (typeof data !== 'string' || !data.includes(';base64,')) return fail()
    try {
      if (!window.marketVerseSave?.(kind + ':' + data.slice(data.indexOf(',') + 1))) fail()
    } catch {
      fail()
    }
  }
  reader.readAsDataURL(blob)
}
