import { useEffect, useState } from 'react'

import { panelCheck } from './modelStartup'

// Only the analysis panel mounts this hook. Never wait before asking.
export function useLocalWeightCheck(enabled: boolean) {
  const [note, setNote] = useState('')
  useEffect(() => {
    if (!enabled) return
    const ctrl = new AbortController()
    async function check() {
      setNote('正在本机校验模型文件，可以直接提问。')
      try {
        const elapsed = await panelCheck(ctrl.signal)
        if (!ctrl.signal.aborted) setNote('本机模型文件已核验 · ' + elapsed + ' 毫秒')
      } catch {
        if (!ctrl.signal.aborted) setNote('提前校验未完成，需要模型时会再检查。')
      }
    }
    void check()
    return () => ctrl.abort()
  }, [enabled])
  return enabled ? note : ''
}
