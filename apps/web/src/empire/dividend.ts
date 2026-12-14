import { useCallback, useEffect, useState } from 'react'
import { flightDuration, type DividendFlight, type Tower } from '@marketverse/city-engine'
import type { Transaction } from '@marketverse/portfolio-engine'
import { immersive, useStudio } from '../explore/studio'

interface Receipt {
  tx: Transaction
  scope: string
  startedAt: number
  flight?: DividendFlight
}

// Never pick a source from the selected or largest holding. An unlinked
// dividend is legitimate cash income but carries no transfer route.
export function routeAvailable(tx: Transaction | undefined, towers: readonly Tower[]) {
  return (
    tx?.type === 'dividend' &&
    !!tx.assetId &&
    towers.some((t) => t.id === tx.assetId && (t.kind === 'stock' || t.kind === 'etf')) &&
    towers.some((t) => t.id === 'cash' && t.kind === 'cash')
  )
}

/** Only explicit user actions create receipts, after a successful local write
 * or for the selected journal entry. A render, load, import or price change
 * must not start an animation. Playback has no reference to the save API. */
export function useDividend(
  scope: string,
  towers: readonly Tower[],
  enabled: boolean,
  reduced: boolean,
) {
  const [receipt, setReceipt] = useState<Receipt>()
  const inside = useStudio(immersive)
  const paused = useStudio((s) => s.paused)
  const motion = enabled && !reduced && !paused && !inside
  const current = enabled && receipt?.scope === scope ? receipt : undefined
  const flight =
    current?.flight && motion && routeAvailable(current.tx, towers) ? current.flight : undefined
  const stop = useCallback(() => setReceipt(undefined), [])
  const start = useCallback(
    (tx: Transaction) => {
      if (!enabled || document.hidden || tx.type !== 'dividend' || !tx.id) return
      const startedAt = performance.now()
      setReceipt({
        tx,
        scope,
        startedAt,
        flight:
          motion && tx.assetId
            ? {
                recordedTransactionId: tx.id,
                fromId: tx.assetId,
                toId: 'cash',
                amount: tx.price,
                currency: tx.currency,
                token: crypto.randomUUID(),
                startedAt,
              }
            : undefined,
      })
    },
    [scope, motion, enabled],
  )

  useEffect(() => {
    if (!receipt) return
    if (!current) {
      stop()
      return
    }
    // Discard an interrupted route so that resuming the scene or a holding
    // reappearing cannot resume an old payment. Keep the text confirmation.
    if (receipt.flight && !flight) {
      setReceipt({ ...receipt, flight: undefined })
      return
    }
    const hidden = () => {
      if (document.hidden) stop()
    }
    const timer = window.setTimeout(
      stop,
      Math.max(0, receipt.startedAt + flightDuration - performance.now()),
    )
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('pagehide', stop)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('pagehide', stop)
    }
  }, [receipt, current, flight, stop])
  return { flight, receipt: current?.tx, paused, start, stop }
}
