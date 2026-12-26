// Server-only observation boundary. No frames, tokens or client input.
// "latest" means the accepted event updated the provider's visible mark;
// late prints can independently revise a complete minute.
export type FeedEvent = {
  id: string
  receivedAtMs: number
} & (
  | {
      kind:
        | 'request'
        | 'ready'
        | 'confirm'
        | 'snapshot'
        | 'reject'
        | 'denied'
        | 'disconnect'
        | 'gap'
        | 'duplicate'
    }
  | {
      kind: 'trade'
      time: number
      price: number
      volume: unknown
      fingerprint: string
      latest: boolean
    }
  | { kind: 'ticker'; time: number; price: number; latest: boolean }
  | { kind: 'ohlc'; time: number; volume: unknown }
  | { kind: 'correction'; time: number }
)
export type FeedObserver = (event: FeedEvent) => void
