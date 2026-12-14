import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import type { Instrument } from '@marketverse/shared'
import { Modal } from '../Controls'
import {
  calendarMarkets,
  calendarSnapshot,
  joinCalendar,
  stockLabels,
  type Readings,
} from './calendarSource'
import './portfolioCalendar.css'

const names = { US: '美股', HK: '港股', CN: '沪深' }
const tabs = {
  upcoming: '派发日',
  scheduled: '将除息',
  recent: '近 30 天除息',
  all: '近两年',
  missing: '未匹配',
} as const
const batch = 12
type Tab = keyof typeof tabs

export default function PortfolioCalendar({
  positions,
  instruments,
  real,
  close,
  locate,
}: {
  positions: readonly { id: string }[]
  instruments?: readonly Instrument[]
  real: boolean
  close: () => void
  locate?: (id: string) => void
}) {
  const stocks = useMemo(() => stockLabels(positions, instruments), [positions, instruments])
  const [readings, setReadings] = useState<Readings>({})
  const [tab, setTab] = useState<Tab>('upcoming')
  const [limit, setLimit] = useState(batch)
  const [query, search] = useState('')
  const current = useRef<AbortController | undefined>(undefined)
  const data = useMemo(() => joinCalendar(stocks, readings), [stocks, readings])
  useEffect(() => () => current.current?.abort(), [])
  const started = Object.keys(readings).length > 0
  const loading = calendarMarkets.some((k) => readings[k]?.status === 'loading')
  const usable = calendarMarkets.some((k) => readings[k]?.status === 'ready')
  function clear() {
    current.current?.abort()
    current.current = undefined
    setReadings({})
    search('')
    setLimit(batch)
  }
  function start() {
    clear()
    const ctrl = new AbortController()
    current.current = ctrl
    setReadings({ US: { status: 'loading' }, HK: { status: 'loading' }, CN: { status: 'loading' } })
    // Start the same three whole-market reads for any supported city.
    for (const market of calendarMarkets) {
      void calendarSnapshot(market, ctrl.signal)
        .then((snapshot) => {
          if (!ctrl.signal.aborted)
            setReadings((prev) => ({ ...prev, [market]: { status: 'ready', data: snapshot } }))
        })
        .catch(() => {
          if (!ctrl.signal.aborted)
            setReadings((prev) => ({ ...prev, [market]: { status: 'failed' } }))
        })
    }
  }
  const code = query.trim().toUpperCase()
  const rows = data[tab].filter(
    ({ stock }) =>
      !code || stock.symbol.toUpperCase().includes(code) || stock.name.toUpperCase().includes(code),
  )
  const progress = '已匹配 ' + data.matched + ' / ' + stocks.length + ' 项当前股票持仓'
  return (
    <Modal wide title="持仓分红日历" close={close}>
      <section className="portfolio-calendar" data-testid="portfolio-diary">
        {!started ? (
          <>
            <div className="pc-lead">
              <CalendarDays size={26} />
              <div>
                <strong>查阅 {stocks.length} 项股票持仓的公开记录</strong>
                <p>
                  按市场当地日期，查近期除息和已经除息的派发安排。
                  {!real && '城市当前使用模拟估值，下方查阅真实市场资料。'}
                </p>
              </div>
            </div>
            <p>
              点击后联网读取美股、港股和沪深公开目录及分红日历。首次读取事件表约 40
              MB，另需下载三地目录。系统不会为单只持仓查询。
            </p>
            <p className="pc-private">
              <ShieldCheck size={16} />
              持仓、交易和搜索词留在浏览器。关闭后清除本页结果。
            </p>
            {!stocks.length ? (
              <p>当前没有可查阅的股票持仓。基金、加密资产和现金不参与匹配。</p>
            ) : (
              <button type="button" className="primary" data-testid="read-diary" onClick={start}>
                读取三地公开日历
              </button>
            )}
          </>
        ) : (
          <>
            <div className="pc-markets" aria-live="polite">
              {calendarMarkets.map((m) => {
                const state = readings[m],
                  book = state?.status === 'ready' ? state.data : null
                return (
                  <div
                    key={m}
                    data-testid={'diary-' + m}
                    className={book ? 'pc-loaded' : state?.status === 'failed' ? 'pc-failed' : ''}
                  >
                    <strong>
                      {book ? (
                        <CheckCircle2 size={14} />
                      ) : state?.status === 'loading' ? (
                        <Loader2 size={14} />
                      ) : (
                        <Clock3 size={14} />
                      )}
                      {names[m]}
                    </strong>
                    {book ? (
                      <time dateTime={book.events.asOf} title={names[m] + '当地日期'}>
                        <span>
                          {book.events.asOf.slice(0, 4)}
                          <i>-</i>
                        </span>
                        {book.events.asOf.slice(5)}
                      </time>
                    ) : (
                      <span>{state?.status === 'loading' ? '读取中…' : '未能读取'}</span>
                    )}
                    {book?.partial && <small>部分覆盖</small>}
                  </div>
                )
              })}
            </div>
            <div className="pc-summary">
              <strong role="status">
                {loading ? '正在匹配 · ' : ''}
                {progress}
              </strong>
              {loading ? (
                <button onClick={clear} data-testid="diary-cancel">
                  取消读取
                </button>
              ) : (
                <button onClick={start} data-testid="diary-retry">
                  重新读取
                </button>
              )}
            </div>
            {!usable && !loading && (
              <p role="alert">本次没有读取到可核实的公开日历。请检查网络并重试。</p>
            )}
            {usable && (
              <>
                <div className="pc-tabs" role="group" aria-label="日历范围">
                  {(Object.keys(tabs) as Tab[]).map((t) => (
                    <button
                      data-testid={'diary-tab-' + t}
                      key={t}
                      aria-pressed={tab === t}
                      onClick={() => {
                        setTab(t)
                        setLimit(batch)
                      }}
                    >
                      {tabs[t]} <b>{data[t].length}</b>
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  value={query}
                  placeholder="按持仓代码或名称查找"
                  aria-label="在持仓日历中搜索"
                  onChange={(e) => {
                    search(e.target.value)
                    setLimit(batch)
                  }}
                />
                <p className="pc-range">
                  {tab === 'upcoming'
                    ? '今天及未来 30 天，按派发日从早到晚。仅列已除息且日期明确的记录。'
                    : tab === 'scheduled'
                      ? '明天起 30 天内，按市场当地预计除息日排序。金额和日期可能变更，不代表持仓有资格收款。'
                      : tab === 'missing'
                        ? '未匹配不等于没有分红。基金和加密资产不在此表。'
                        : '按除息日倒序。美港原币金额的税前或税后口径未说明，沪深派现按税前每股列示。'}
                </p>
                <div className="pc-list" data-testid="diary-list">
                  {rows.slice(0, limit).map((row) => {
                    const stock = row.stock
                    const d = 'event' in row ? row.event : null
                    return (
                      <article key={stock.id + (d?.exDate ?? '')} className="pc-entry">
                        <div className="pc-company">
                          <strong>{stock.symbol}</strong>
                          <small title={stock.name}>{stock.name}</small>
                        </div>
                        {'event' in row ? (
                          <div className="pc-dates">
                            <span>
                              {tab === 'scheduled' ? '预计除息' : '除息'}{' '}
                              <b className={tab === 'scheduled' ? 'pc-soon' : ''}>
                                {row.event.exDate}
                              </b>
                            </span>
                            <span>
                              派发{' '}
                              <b className={tab === 'upcoming' ? 'pc-soon' : ''}>
                                {row.event.payDate ?? '未列'}
                              </b>
                            </span>
                            {row.event.recordDate && (
                              <span>
                                登记 <b>{row.event.recordDate}</b>
                              </span>
                            )}
                            {row.event.reported && (
                              <span>
                                {row.event.specialOnly
                                  ? '特别股息每股'
                                  : row.event.reported.additionalSpecial
                                    ? '普通股息每股'
                                    : '原币每股'}
                                （税项未明）{' '}
                                <b>
                                  {row.event.reported.amount} {row.event.reported.currency}
                                </b>
                              </span>
                            )}
                            {row.event.reported?.additionalSpecial && (
                              <span>
                                特别股息每股（税项未明）{' '}
                                <b>
                                  {row.event.reported.additionalSpecial}{' '}
                                  {row.event.reported.currency}
                                </b>
                              </span>
                            )}
                            {row.event.reported?.scripOptional && (
                              <span>可选择以股代息，结算方式未核实</span>
                            )}
                            {row.event.sharesPerTen?.bonus && (
                              <span>
                                每 10 股送 <b>{row.event.sharesPerTen.bonus} 股</b>
                              </span>
                            )}
                            {row.event.sharesPerTen?.transfer && (
                              <span>
                                每 10 股转增 <b>{row.event.sharesPerTen.transfer} 股</b>
                              </span>
                            )}
                            {row.event.perUnit && (
                              <span>
                                {row.event.specialOnly && '特别股息'}税前每股{' '}
                                <b>
                                  {row.event.perUnit} {row.event.currency}
                                </b>
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="pc-reason">{row.reason}</span>
                        )}
                        {locate && (
                          <button
                            title={'定位 ' + stock.symbol}
                            aria-label={'定位 ' + stock.symbol}
                            onClick={() => {
                              close()
                              locate(stock.id)
                            }}
                          >
                            定位
                            <ChevronRight size={14} />
                          </button>
                        )}
                      </article>
                    )
                  })}
                  {rows.length === 0 && (
                    <p>
                      {loading
                        ? '其他市场仍在读取。'
                        : code
                          ? '没有符合搜索的记录。'
                          : '这个范围内暂无可列记录。'}
                    </p>
                  )}
                </div>
                {rows.length > limit && (
                  <button className="outline-btn" onClick={() => setLimit((v) => v + batch)}>
                    再显示 {Math.min(batch, rows.length - limit)} 条
                  </button>
                )}
              </>
            )}
          </>
        )}
        <div className="pc-notice">
          {started && !real && '当前城市使用模拟估值，日历仅供查阅。'}
          AlphaDojo ·
          只核对当前仍持有的股票。持仓变化、登记条件和税费会影响实际收款。请以券商结算单为准，日历不会修改现金或估值。
        </div>
      </section>
    </Modal>
  )
}
