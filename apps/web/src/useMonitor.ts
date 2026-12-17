import { useEffect, useMemo, useState } from 'react'
import type { Market, Quote } from '@marketverse/shared'
import type { MarketState } from './feeds'
import { keepMinutes } from './confirmedMinutes'
import {
  alertKey,
  emptyMonitor,
  observe,
  restoreRules,
  ruleKey,
  type Limits,
  type Rules,
  type Trigger,
} from './quoteMonitor'

function initial(stars: string[]) {
  try {
    return { rules: restoreRules(localStorage.getItem(alertKey), stars), error: '' }
  } catch {
    return { rules: {} as Rules, error: '无法读取本机提醒设置，本次未启用旧规则。' }
  }
}

// Mounted with the market view, not the dialog. Never requests a subscription.
export function useMonitor(
  rows: Quote[],
  stars: string[],
  real: boolean,
  markets: Partial<Record<Market, MarketState>>,
) {
  const [preferences, save] = useState(() => initial(stars))
  const { rules, error } = preferences
  const [seen, read] = useState<Trigger>()
  const [book, record] = useState(() => ({
    rows,
    real,
    minutes: keepMinutes(new Map(), rows),
    ...observe(emptyMonitor(), rows, rules),
  }))
  if (book.rows !== rows || book.real !== real) {
    const expired = (Object.keys(markets) as Market[]).filter(
      (m) => markets[m]?.issue === 'expired',
    )
    const updated = observe(book.real === real ? book : emptyMonitor(), rows, rules, expired)
    record({
      rows,
      real,
      minutes: keepMinutes(book.real === real ? book.minutes : new Map(), rows),
      ...updated,
    })
  }
  function store(next: Rules) {
    try {
      localStorage.setItem(alertKey, JSON.stringify(next))
      save({ rules: next, error: '' })
    } catch {
      save({ rules: next, error: '无法写入本机，刷新后更改会丢失。' })
    }
  }
  useEffect(() => {
    const valid = new Set(stars.flatMap((id) => [ruleKey(id, true), ruleKey(id, false)]))
    const keys = Object.keys(rules)
    if (keys.some((k) => !valid.has(k)))
      store(Object.fromEntries(keys.filter((k) => valid.has(k)).map((k) => [k, rules[k]])))
  }, [stars, rules])
  const newest = book.alerts[0]
  const fence = seen ? book.alerts.indexOf(seen) : -1
  const observations = useMemo(
    () => new Map([...book.observations].filter(([id]) => book.active.has(id))),
    [book],
  )
  return {
    minutes: book.minutes,
    observations,
    alerts: book.alerts,
    rules,
    error,
    unread: fence < 0 ? book.alerts.length : fence,
    read: () => read(newest),
    clear: () => {
      record({ ...book, alerts: [] })
      read(undefined)
    },
    edit: (id: string, levels?: Limits) => {
      const key = ruleKey(id, real)
      const next = { ...rules }
      if (levels) next[key] = levels
      else delete next[key]
      if (!book.active.has(id)) {
        const baseline = new Set(book.baseline)
        baseline.delete(id)
        record({ ...book, baseline })
      }
      store(next)
    },
  }
}
export type MonitorActions = ReturnType<typeof useMonitor>
