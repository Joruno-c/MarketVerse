import { useEffect, useMemo, useState } from 'react'
import { phoneBuild } from './phone/runtime'
import { Bell, BellRing, ChevronRight, Star } from 'lucide-react'
import type { SearchListing } from './guideQuote'
import type { StockBook } from './world/stockBook'
import { filterWatch, watchRows, watchPageSize, watchTiming } from './watchEntries'
import type { Market, Quote } from '@marketverse/shared'
import { BrandMark } from './Controls'
import { cities, markets, money, pct, sign, usePrefs } from './state'
import type { MonitorActions } from './useMonitor'
import { ruleKey, levelText, parseLimits, type Limits } from './quoteMonitor'
import './watchlist.css'

function Edit({
  q,
  limits,
  save,
  close,
}: {
  q: Pick<Quote, 'currency'>
  limits?: Limits
  save: (limits?: Limits) => void
  close: () => void
}) {
  const [draft, change] = useState({
    high: levelText(limits?.high),
    low: levelText(limits?.low),
    move: levelText(limits?.move),
  })
  const [error, report] = useState('')
  return (
    <form
      className="wl-edit"
      onSubmit={(e) => {
        e.preventDefault()
        const parsed = parseLimits(draft)
        if (typeof parsed === 'string') report(parsed)
        else save(parsed)
      }}
    >
      <div className="wl-fields">
        {(
          [
            ['high', '价格上穿'],
            ['low', '价格下穿'],
            ['move', '涨跌幅绝对值'],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label} · {k === 'move' ? '%' : q.currency}
            <input
              inputMode="decimal"
              placeholder="不设置"
              aria-label={label}
              maxLength={28}
              value={draft[k]}
              onChange={(e) => {
                change({ ...draft, [k]: e.target.value })
                report('')
              }}
            />
          </label>
        ))}
      </div>
      <div className="wl-buttons">
        {limits && (
          <button type="button" onClick={() => save()}>
            停用提醒
          </button>
        )}
        <button type="button" onClick={close}>
          取消
        </button>
        <button className="wl-save" type="submit">
          保存提醒
        </button>
      </div>
      {error && (
        <div className="wl-error" role="alert">
          {error}
        </div>
      )}
      <small>阈值按原币价设置。下一笔新报价从另一侧触及阈值时提醒，回到阈值内后可再次触发。</small>
    </form>
  )
}

function summary(limits?: Limits) {
  if (!limits) return '设置提醒'
  return [
    limits.high && '↑ ' + levelText(limits.high),
    limits.low && '↓ ' + levelText(limits.low),
    limits.move && '±' + levelText(limits.move) + '%',
  ]
    .filter(Boolean)
    .join('  ')
}

export default function Watchlist({
  data,
  real,
  choose,
  open,
  book,
  lookup,
  monitor,
  active,
}: {
  data: Quote[]
  real: boolean
  choose: (q: Quote) => void
  open: (market: Market) => void
  book?: StockBook
  lookup: (item: SearchListing) => void
  monitor: MonitorActions
  active?: Quote
}) {
  const { stars, set } = usePrefs()
  const [editing, edit] = useState('')
  const [feedback, note] = useState('')
  const { rules, alerts, unread, read } = monitor
  useEffect(() => {
    if (unread) read()
  }, [read, unread])
  const { rows, priced, other } = useMemo(
    () => watchRows(stars, data, real, book),
    [stars, data, real, book],
  )
  const [query, type] = useState('')
  const [market, scope] = useState<Market | 'all'>('all')
  const [page, turn] = useState(0)
  function reset() {
    turn(0)
    edit('')
    note('')
  }
  const armed = rows.filter(({ item }) => rules[ruleKey(item.id, real)]).length
  const counts = new Map<Market, number>()
  for (const { item } of rows) counts.set(item.market, (counts.get(item.market) ?? 0) + 1)
  const filtered = filterWatch(rows, query, market)
  const pages = Math.max(1, Math.ceil(filtered.length / watchPageSize))
  const current = Math.min(pages - 1, page)
  const visible = filtered.slice(current * watchPageSize, (current + 1) * watchPageSize)
  return (
    <div className="watchlist" data-testid="watchlist">
      <div className="wl-top">
        <strong>跨市场自选</strong>
        <span>
          {priced} / {rows.length} 有报价
        </span>
        <span>{armed} 项已设提醒</span>
        {active && !stars.includes(active.id) && (
          <button
            onClick={() => {
              set({ stars: [...stars, active.id] })
              type('')
              scope('all')
              turn(Math.floor(rows.length / watchPageSize))
              edit(active.id)
              note('')
            }}
          >
            <Star size={14} />
            加入 {active.symbol}
          </button>
        )}
      </div>
      <details className="wl-faq">
        <summary>
          仅在本页收到报价时监控<span>提醒与查价说明</span>
        </summary>
        <p className="wl-desc">
          {real
            ? '延迟和收盘行情比较两次手动刷新的快照，不能确定具体越线时间。'
            : '回到首页点「模拟行情」播放价格变化。'}
          模拟与真实阈值分别保存，取消自选会删除两套规则。
        </p>
        <p className="wl-desc">
          {real
            ? '点「核对挂牌」打开该股行情表。'
            : '点「进入真实行情」会切换数据模式，打开该股行情表。'}
          没有报价时可在表中手动查询。进入列表不会逐只查价。
        </p>
      </details>
      {other > 0 && (
        <p>
          另有 {other} 项暂不支持在这里定位，
          {phoneBuild ? (
            '请切换市场并核对报价。'
          ) : (
            <>
              请到
              <a href="#atlas">全市场版图</a>按市场查看自选。
            </>
          )}
        </p>
      )}
      {monitor.error && (
        <div className="wl-error" role="alert">
          {monitor.error}
        </div>
      )}
      <div role="status" className="wl-feedback">
        {feedback}
      </div>
      {(rows.length >= 5 || counts.size > 1 || query || market !== 'all') && (
        <div className="wl-filter">
          <input
            type="search"
            placeholder="代码或名称"
            title="按自选代码、名称或交易所筛选"
            aria-label="搜索自选"
            value={query}
            maxLength={64}
            onChange={(e) => {
              type(e.target.value)
              reset()
            }}
          />
          <select
            aria-label="自选市场"
            value={market}
            onChange={(e) => {
              scope(e.target.value as Market | 'all')
              reset()
            }}
          >
            <option value="all">全部 · {rows.length}</option>
            {markets
              .filter((m) => counts.has(m) || m === market)
              .map((m) => (
                <option key={m} value={m}>
                  {cities[m][0]} · {counts.get(m) ?? 0}
                </option>
              ))}
          </select>
        </div>
      )}
      {!rows.length && !other && (
        <div className="wl-empty">
          <Star size={24} />
          在行情表或个股详情点亮星标，即可在这里跟踪价格。
        </div>
      )}
      {!visible.length && (query || market !== 'all') && (
        <div className="wl-empty">
          没有匹配的自选
          <button
            onClick={() => {
              type('')
              scope('all')
              reset()
            }}
          >
            清除筛选
          </button>
        </div>
      )}
      {visible.length > 0 && (
        <div className="wl-rows" key={market + '/' + current + '/' + query}>
          {visible.map(({ item, q, search, gap }) => {
            const limits = rules[ruleKey(item.id, real)]
            const timing = q ? watchTiming(q) : undefined
            const action = real ? '核对挂牌' : '进入真实行情'
            const title = q
              ? '查看行情'
              : search
                ? action + ' ' + item.symbol
                : '前往' + cities[item.market][0]
            return (
              <div key={item.id} className="wl-row" data-testid="watch-row">
                <div className="wl-line">
                  <button
                    className="wl-name"
                    onClick={() => (q ? choose(q) : search ? lookup(search) : open(item.market))}
                    title={title}
                  >
                    <BrandMark q={item} />
                    <div>
                      <b>{item.symbol}</b>
                      <small>{item.name}</small>
                      {search && <span className="wl-look">{action}</span>}
                    </div>
                    <ChevronRight size={13} />
                  </button>
                  <div className="wl-price">
                    <b>{q ? money(q.price) : '—'}</b> <small>{item.currency}</small>
                    <div className={sign(q?.change ?? 0)}>{q ? pct(q.change) : '等待报价'}</div>
                  </div>
                  <div className="wl-source">
                    <div>
                      {cities[item.market][0]} · {timing?.label ?? (gap ? '缺价' : '未载入')}
                    </div>
                    <small>
                      {timing?.time ?? gap ?? (search ? '按代码与交易所核对' : '前往该市场加载')}
                      {q && q.mode !== 'demo' && <span className="wl-feed">{q.source}</span>}
                    </small>
                  </div>
                  <button
                    className="wl-levels"
                    aria-label={(limits ? '修改' : '设置') + item.symbol + '提醒'}
                    aria-expanded={editing === item.id}
                    onClick={() => {
                      edit(editing === item.id ? '' : item.id)
                      note('')
                    }}
                  >
                    {limits ? <BellRing size={15} /> : <Bell size={15} />}
                    <span>{summary(limits)}</span>
                  </button>
                </div>
                {editing === item.id && (
                  <Edit
                    q={item}
                    limits={limits}
                    close={() => edit('')}
                    save={(v) => {
                      monitor.edit(item.id, v)
                      edit('')
                      note(item.symbol + (v ? ' 已启用提醒' : ' 已停用提醒'))
                    }}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
      {pages > 1 && (
        <nav className="wl-pages" aria-label="自选翻页">
          <button
            disabled={!current}
            onClick={() => {
              reset()
              turn(current - 1)
            }}
          >
            上一页
          </button>
          <span aria-live="polite">
            {current + 1} / {pages} · {filtered.length} 项
          </span>
          <button
            disabled={current + 1 >= pages}
            onClick={() => {
              reset()
              turn(current + 1)
            }}
          >
            下一页
          </button>
        </nav>
      )}
      <div className="wl-history">
        <div className="wl-top">
          <strong>本次提醒</strong>
          <span>最近 30 条 · 切换数据模式后清空</span>
          {!!alerts.length && <button onClick={monitor.clear}>清空记录</button>}
        </div>
        {!alerts.length && <p>暂未触发提醒</p>}
        <div aria-live="polite">
          {alerts.map((e, i) => (
            <div className="wl-event" key={i}>
              <b>
                {e.symbol} · {money(e.price)} {e.currency}
              </b>
              <span>{e.reasons.join('，')}</span>
              <small>
                {e.mode === 'demo' ? '模拟' : e.source} · {watchTiming(e).time}
              </small>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
