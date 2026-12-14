import type { EventFilter, EventBook } from './marketEvents'
import type { Market } from '@marketverse/shared'
import { shownEvent } from './marketEvents'

export function EventHeaders({
  market,
  amounts,
  special,
  scheduled,
}: {
  market: Market
  amounts: boolean
  special?: boolean
  scheduled?: boolean
}) {
  return (
    <>
      <span>{scheduled ? '预计除息日' : '除息日'}</span>
      <span>派发日</span>
      <span>
        {special
          ? market === 'CN'
            ? '特别股息每股（税前元）'
            : '特别股息每股 · 税项未明'
          : market === 'CN'
            ? '税前每股（元）'
            : amounts
              ? '每股 · 税项未明'
              : '两年内记录'}
      </span>
    </>
  )
}
export function EventCells({
  book,
  id,
  filter,
  market,
}: {
  book: EventBook
  id: string
  filter: EventFilter
  market: Market
}) {
  const value = shownEvent(book, id, filter)
  const reported = value?.reported
  const component = value?.specialOnly ? reported?.amount : reported?.additionalSpecial
  const count = book.latest.get(id)?.calendar.reminders.length
  return (
    <>
      <span>{value?.exDate ?? '—'}</span>
      <span className={value?.payDate && value.payDate > book.asOf ? 'at-different' : undefined}>
        {value?.payDate ?? '—'}
      </span>
      {filter === 'specialCash' && component && reported ? (
        <span title={component + ' ' + reported.currency}>
          {component} {reported.currency}
        </span>
      ) : (filter === 'reportedCash' || filter === 'scripChoice' || filter === 'upcomingEx') &&
        reported ? (
        <span title={reported.amount + ' ' + reported.currency}>
          {value?.specialOnly && '特别 '}
          {reported.amount} {reported.currency}
          {reported.additionalSpecial && (
            <small>
              另派特别股息 {reported.additionalSpecial} {reported.currency}
            </small>
          )}
        </span>
      ) : (
        <span>{market === 'CN' ? (value?.perUnit ?? '—') : count + ' 次'}</span>
      )}
    </>
  )
}
