import { useEffect, useState } from 'react'
import { CalendarDays, X } from 'lucide-react'
import type { DividendCalendar, DividendReminder, Market } from '@marketverse/shared'
import { calendarPayload } from './data'
import { validateCalendar } from './dividendCalendar'

// Consent lasts in this document only. A search result or pagination never
// opts the user in. The server shares one public table across the three markets.
let automaticUntil = 0
const explicitWindow = 30 * 60_000
type Props = { market: Market; id: string; referenceDate: string; selected: boolean }

function ExDate({
  entry,
  active,
  scheduled,
}: {
  entry: DividendReminder
  active?: boolean
  scheduled?: boolean
}) {
  return (
    <li aria-current={active || undefined}>
      <div>
        <span>
          {scheduled ? '预计除息' : '除息'} <time dateTime={entry.exDate}>{entry.exDate}</time>
        </span>
        {entry.perUnit && (
          <b>
            {entry.specialOnly && '特别股息 '}
            {entry.perUnit} {entry.currency === 'CNY' ? '元' : '港元'} / 股
          </b>
        )}
      </div>
      {entry.reported && (
        <div className="at-original-cash">
          <span>
            {entry.specialOnly
              ? '特别股息每股'
              : entry.reported.additionalSpecial
                ? '普通股息每股'
                : '原币每股'}
          </span>
          <b>
            {entry.reported.amount} {entry.reported.currency}
          </b>
        </div>
      )}
      {entry.reported?.additionalSpecial && (
        <div className="at-original-cash">
          <span>特别股息每股</span>
          <b>
            {entry.reported.additionalSpecial} {entry.reported.currency}
          </b>
        </div>
      )}
      {entry.reported?.scripOptional && (
        <small>可选择以股代息。实际选择及结算以券商记录为准。</small>
      )}
      {entry.reported?.equivalentOmitted && <small>只列原币，已略去折合港元的数字。</small>}
      {entry.sharesPerTen && (
        <div className="at-original-cash">
          <span>每 10 股</span>
          <b>
            {entry.sharesPerTen.bonus && '送 ' + entry.sharesPerTen.bonus + ' 股'}
            {entry.sharesPerTen.bonus && entry.sharesPerTen.transfer && ' · '}
            {entry.sharesPerTen.transfer && '转增 ' + entry.sharesPerTen.transfer + ' 股'}
          </b>
        </div>
      )}
      {entry.recordDate && <small>登记 {entry.recordDate}</small>}
      <small>{entry.payDate ? '派发 ' + entry.payDate : '派发日未列'}</small>
    </li>
  )
}
function Entries({ value, eventDate }: { value: DividendCalendar; eventDate?: string }) {
  const rows = value.reminders
  const index = eventDate ? rows.findIndex((e) => e.exDate === eventDate) : -1
  const count = Math.max(3, index + 1)
  return (
    <>
      {value.scheduled?.length && (
        <section className="at-scheduled" data-testid="scheduled-dates" aria-label="未来 30 天除息">
          <strong>未来 30 天除息</strong>
          <ol>
            {value.scheduled.map((entry) => (
              <ExDate
                key={entry.exDate}
                entry={entry}
                active={entry.exDate === eventDate}
                scheduled
              />
            ))}
          </ol>
          <p>
            日期和金额可能变更。
            {value.id.endsWith(':CNY') ? '金额为税前每股现金。' : '按每股原币列示，税项未明。'}
            不代表到账或持仓资格。
          </p>
        </section>
      )}
      {value.scheduled?.length && rows.length > 0 && <strong>已除息</strong>}
      {rows.length ? (
        <>
          <ol>
            {rows.slice(0, count).map((entry) => (
              <ExDate key={entry.exDate} entry={entry} active={entry.exDate === eventDate} />
            ))}
          </ol>
          {rows.length > count && (
            <details>
              <summary>更早的 {rows.length - count} 次除息</summary>
              <ol>
                {rows.slice(count).map((entry) => (
                  <ExDate key={entry.exDate} entry={entry} />
                ))}
              </ol>
            </details>
          )}
          <p>
            {value.id.endsWith(':CNY') ? (
              '金额为税前每股现金，未核实则留空。'
            ) : (
              <>
                日期按{value.id.endsWith(':USD') ? '纽约' : '香港'}当地时间显示。
                {rows.some((e) => e.reported)
                  ? '原币金额按资料列示，税前或税后未说明。'
                  : '未核实税前金额。'}
              </>
            )}
            {rows.some((e) => e.sharesPerTen) && '送转按原股数列示，不自动调整持仓。'}
            派发日不能证明资金到账。
          </p>
        </>
      ) : (
        <p>近两年未匹配到可核实的除息记录。资料可能不完整。</p>
      )}
      <p>
        <a href={value.source.href} target="_blank" rel="noreferrer">
          AlphaDojo
        </a>{' '}
        · 本机读取{' '}
        {new Date(value.checkedAt).toLocaleString('zh-CN', {
          hour12: false,
          dateStyle: 'short',
          timeStyle: 'short',
        })}
      </p>
    </>
  )
}

export function MatchedCalendar({
  value,
  eventDate,
}: {
  value: DividendCalendar
  eventDate?: string
}) {
  return (
    <section className="at-calendar" data-testid="event-match" aria-label="本批分红记录">
      <div className="at-cal-heading">
        <CalendarDays size={16} />
        <strong>分红日历</strong>
        <span>{value.scheduled ? '按市场当地日期' : '近两年 · 已核实记录'}</span>
      </div>
      <Entries value={value} eventDate={eventDate} />
    </section>
  )
}

// Keyed by the complete listing identity and reference date by the caller.
export function CalendarPanel({ market, id, referenceDate, selected }: Props) {
  const [manual, ask] = useState(0)
  const [state, set] = useState<DividendCalendar | string>()
  const [closed, close] = useState(false)
  const [enabled, allow] = useState(() => Date.now() < automaticUntil)
  useEffect(() => {
    if (!enabled || selected || manual > 0) return
    const timer = setTimeout(() => allow(false), Math.max(0, automaticUntil - Date.now()))
    return () => clearTimeout(timer)
  }, [enabled, selected, manual])
  const open = !closed && (manual > 0 || (selected && enabled))
  useEffect(() => {
    if (!open) return
    const ctrl = new AbortController()
    calendarPayload(market, id, ctrl.signal)
      .then((raw) => {
        if (ctrl.signal.aborted) return
        const result = validateCalendar(raw, id, referenceDate)
        if (manual) automaticUntil = Date.now() + explicitWindow
        set(result)
      })
      .catch((e) => {
        if (!ctrl.signal.aborted)
          set(e instanceof Error && e.name === 'Error' ? e.message : '日历加载中断，请稍后重试。')
      })
    return () => ctrl.abort()
  }, [id, market, referenceDate, open, manual])
  const request = () => {
    set(undefined)
    close(false)
    ask((n) => n + 1)
  }
  if (!open)
    return (
      <div className="at-cal-launch">
        <button className="at-history" data-testid="calendar-open" onClick={request}>
          <CalendarDays size={15} />
          开启分红日历
        </button>
        <p>首次约 40 MB，美股、港股与沪深共用。开启后 30 分钟内，点选支持的股票会自动查阅。</p>
      </div>
    )
  return (
    <section className="at-calendar" aria-label="近两年分红日历" data-testid="calendar-panel">
      <div className="at-cal-heading">
        <CalendarDays size={16} />
        <strong>分红日历</strong>
        <span>仅供查阅</span>
        <button
          type="button"
          title="关闭分红日历和自动查阅"
          onClick={() => {
            automaticUntil = 0
            close(true)
          }}
        >
          <X size={17} />
        </button>
      </div>
      {!state ? (
        <p role="status">正在读取分红日历…</p>
      ) : typeof state === 'string' ? (
        <>
          <p role="status">{state}</p>
          <button data-testid="calendar-retry" className="at-history" onClick={request}>
            重试
          </button>
        </>
      ) : (
        <Entries value={state} />
      )}
    </section>
  )
}
