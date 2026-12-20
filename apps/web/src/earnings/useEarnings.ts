import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { z } from 'zod'
import { marketDay } from '../world/marketEvents'

const record = z.strictObject({
  version: z.literal(1),
  id: z.string().min(1).max(160),
  market: z.enum(['US', 'HK', 'CN']),
  day: z.iso.date().refine((day) => day >= '1900-01-01' && day <= '2099-12-31'),
  source: z
    .string()
    .trim()
    .min(1)
    .max(96)
    .regex(/^[^<>\p{Cc}\p{Cf}]+$/u),
})

export type EarningsRecord = z.infer<typeof record>

export function parseRecord(raw: string, id: string) {
  if (raw.length > 2048) return
  try {
    const result = record.safeParse(JSON.parse(raw))
    if (result.success && result.data.id === id) return result.data
  } catch {
    return
  }
}

// A filing date for share capital and a dividend date are not earnings dates.
// Only an explicit local note can light the selected label.
export function arrived(item: EarningsRecord, now: number) {
  return item.day <= marketDay(item.market, now)
}

const changed = 'marketverse:earnings'
function read(key: string) {
  try {
    return key ? localStorage.getItem(key) : null
  } catch {
    return undefined
  }
}

export function useEarnings(asset?: string) {
  const key = asset ? 'marketverse.earnings.v1.' + asset : ''
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!key) return () => {}
      const update = (e: StorageEvent) => {
        if (!e.key || e.key === key) notify()
      }
      window.addEventListener('storage', update)
      window.addEventListener(changed, notify)
      return () => {
        window.removeEventListener('storage', update)
        window.removeEventListener(changed, notify)
      }
    },
    [key],
  )
  const raw = useSyncExternalStore(subscribe, () => read(key))
  const item = useMemo(
    () => (asset && typeof raw === 'string' ? parseRecord(raw, asset) : undefined),
    [raw, asset],
  )
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!item) return
    const refresh = () => setNow(Date.now())
    refresh()
    if (arrived(item, Date.now())) return
    const timer = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [item])
  const error =
    raw === undefined
      ? '浏览器暂时无法读取本机记录。'
      : raw !== null && !item
        ? '财报记录格式异常，已保留原始数据。'
        : ''
  function save(next?: EarningsRecord) {
    if (!key || !asset || error) return error || '请先选择股票。'
    const data = next && parseRecord(JSON.stringify(next), asset)
    if (next && !data) return '请填写有效的日期和来源说明，避免特殊控制字符和尖括号。'
    if (read(key) !== raw) return '另一窗口已更改记录，请刷新后核对。'
    try {
      if (data) localStorage.setItem(key, JSON.stringify(data))
      else localStorage.removeItem(key)
      window.dispatchEvent(new Event(changed))
      return ''
    } catch {
      return '写入失败，请检查浏览器的本机存储权限和剩余空间。'
    }
  }
  return { item, active: item && arrived(item, now) ? item : undefined, error, save }
}
