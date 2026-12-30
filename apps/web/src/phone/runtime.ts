declare global {
  interface Window {
    marketVerseMarks?: Promise<ImageBitmap | undefined>
  }
}

// Separate Vite mode, never enabled by a URL, a portfolio or local storage.
// Rollup removes the native-only adapter from the desktop production build.
export const phoneBuild = import.meta.env?.MODE === 'phone'
export function gatewayRead(path: string, init: RequestInit & { signal: AbortSignal }) {
  if (phoneBuild)
    return import('./gateway').then(({ phoneRequest }) => phoneRequest(path, init.signal))
  return fetch(path, init)
}
