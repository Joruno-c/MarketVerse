import { useEffect, useRef, useState } from 'react'
export type Batch<T> = {
  loading: boolean
  error?: string
  value?: T
  load: () => Promise<void>
  close: () => void
}
type Entry<T> = { key: string; loading: boolean; error?: string; value?: T }
// A batch belongs to one gateway revision only. Abort stale transfers on navigation.
export function useDirectoryBatch<T>(
  key: string | undefined,
  read: (signal: AbortSignal) => Promise<T>,
  automatic = false,
): Batch<T> | undefined {
  const current = useRef<AbortController | undefined>(undefined)
  const [entry, set] = useState<Entry<T>>()
  useEffect(() => {
    set((entry) => (entry?.key === key ? entry : undefined))
    return () => current.current?.abort()
  }, [key])
  const active = entry?.key === key ? entry : undefined
  function close() {
    current.current?.abort()
    set(undefined)
  }
  async function load() {
    if (!key) return
    current.current?.abort()
    const ctrl = new AbortController()
    current.current = ctrl
    set({ key, loading: true })
    try {
      const value = await read(ctrl.signal)
      if (!ctrl.signal.aborted) set({ key, value, loading: false })
    } catch (e) {
      if (!ctrl.signal.aborted)
        set({
          key,
          error:
            e instanceof Error && e.name === 'Error' ? e.message : '数据读取中断，请稍后重试。',
          loading: false,
        })
    }
  }
  // Only a new, fully loaded directory or an explicit opt-in starts a read.
  // An error is an entry too. Leave retry to the user, without a retry loop.
  const begin = useRef<() => void>(() => {})
  useEffect(() => {
    begin.current = () => {
      if (!active) void load()
    }
  })
  useEffect(() => {
    if (!key || !automatic) return
    const timer = setTimeout(() => begin.current(), 0)
    return () => clearTimeout(timer)
  }, [key, automatic])
  if (!key) return
  return { close, load, value: active?.value, loading: !!active?.loading, error: active?.error }
}
