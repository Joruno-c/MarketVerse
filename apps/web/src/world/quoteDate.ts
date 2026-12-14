import { dateOnly } from '@marketverse/shared'
export { dateOnly }

export function quoteDate(q: { source: string; timestamp: string }) {
  if (!dateOnly(q.source)) return
  return (
    q.timestamp.slice(0, 10) + (q.source.startsWith('Global X') ? '（持仓表截至日）' : '（交易日）')
  )
}
