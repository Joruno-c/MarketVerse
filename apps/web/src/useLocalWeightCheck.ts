import { useEffect, useState } from 'react'

// Only the analysis panel mounts this hook. The gateway advertises support on
// Intel Macs with the small, already-installed model. Never wait before asking.
export function useLocalWeightCheck(enabled: boolean) {
  const [note, setNote] = useState('')
  useEffect(() => {
    if (!enabled) return
    const ctrl = new AbortController()
    async function check() {
      setNote('正在本机校验模型文件，可以直接提问。')
      try {
        const reply = await fetch('/api/dottie/check', {
          method: 'POST',
          body: '{}',
          mode: 'same-origin',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          cache: 'no-store',
          redirect: 'error',
          headers: { 'Content-Type': 'application/json', 'X-MarketVerse': '1' },
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(65000)]),
        })
        if (!reply.ok) throw Error()
        const data = await reply.json()
        if (
          data?.checked !== true ||
          !Number.isSafeInteger(data.elapsedMs) ||
          data.elapsedMs < 0 ||
          data.elapsedMs > 65000
        )
          throw Error()
        if (!ctrl.signal.aborted) setNote('本机模型文件已核验 · ' + data.elapsedMs + ' 毫秒')
      } catch {
        if (!ctrl.signal.aborted) setNote('提前校验未完成，需要模型时会再检查。')
      }
    }
    void check()
    return () => ctrl.abort()
  }, [enabled])
  return enabled ? note : ''
}
