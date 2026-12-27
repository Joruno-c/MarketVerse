import { useEffect, useState } from 'react'
import { phoneBuild } from './phone/runtime'
import { Bell, BellRing, ChevronRight, Star } from 'lucide-react'
import { quotes } from '@marketverse/market-engine'
import type { Market, Quote } from '@marketverse/shared'
import { BrandMark } from './Controls'
import { cities, money, pct, sign, usePrefs } from './state'
import { hkVendorFor } from './hkQuotes'
import type { MonitorActions } from './useMonitor'
import { ruleKey, levelText, parseLimits, type Limits } from './quoteMonitor'
import './watchlist.css'

function Edit({
  q,
  limits,
  save,
  close,
}: {
  q: Quote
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
  monitor,
  active,
}: {
  data: Quote[]
  real: boolean
  choose: (q: Quote) => void
  open: (market: Market) => void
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
  const all = new Map(quotes.map((q) => [q.id, q]))
  const valid = new Map(data.map((q) => [q.id, q]))
  const watched = stars.flatMap((id) => {
    const q = valid.get(id) ?? all.get(id)
    return q ? [q] : []
  })
  const count = watched.filter((q) => valid.has(q.id)).length
  const armed = watched.filter((q) => rules[ruleKey(q.id, real)]).length
  return (
    <div className="watchlist" data-testid="watchlist">
      <div className="wl-top">
        <strong>跨市场自选</strong>
        <span>
          {count} / {watched.length} 有报价
        </span>
        <span>{armed} 项已设提醒</span>
        {active && !stars.includes(active.id) && (
          <button
            onClick={() => {
              set({ stars: [...stars, active.id] })
              edit(active.id)
              note('')
            }}
          >
            <Star size={14} />
            加入 {active.symbol}
          </button>
        )}
      </div>
      <p className="wl-desc">
        仅在本页接收报价时监控，
        {real
          ? '延迟和收盘行情比较两次手动刷新的快照，不能确定具体越线时间。'
          : '可在首页点击「模拟行情」播放价格变化。'}
        模拟与真实阈值分别保存，取消自选会删除两套规则。
      </p>
      {stars.length > watched.length && (
        <p>
          另有 {stars.length - watched.length} 项不在精选行情范围，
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
      {!watched.length && (
        <div className="wl-empty">
          <Star size={24} />
          在行情表或个股详情点亮星标，即可在这里跟踪价格。
        </div>
      )}
      {watched.length > 0 && (
        <div className="wl-rows">
          {watched.map((item) => {
            const q = valid.get(item.id)
            const limits = rules[ruleKey(item.id, real)]
            const label = !q
              ? '未载入'
              : q.mode === 'demo'
                ? '模拟'
                : q.mode === 'live'
                  ? '实时'
                  : hkVendorFor(q) === 'tushare'
                    ? '日终'
                    : '延迟'
            return (
              <div key={item.id} className="wl-row" data-testid="watch-row">
                <div className="wl-line">
                  <button
                    className="wl-name"
                    onClick={() => (q ? choose(q) : open(item.market))}
                    title={q ? '查看行情' : '前往' + cities[item.market][0]}
                  >
                    <BrandMark q={item} />
                    <div>
                      <b>{item.symbol}</b>
                      <small>{item.name}</small>
                    </div>
                    <ChevronRight size={13} />
                  </button>
                  <div className="wl-price">
                    <b>{q ? money(q.price) : '—'}</b> <small>{item.currency}</small>
                    <div className={sign(q?.change ?? 0)}>{q ? pct(q.change) : '等待报价'}</div>
                  </div>
                  <div className="wl-source">
                    <div>
                      {cities[item.market][0]} · {label}
                    </div>
                    <small>
                      {q
                        ? hkVendorFor(q) === 'tushare'
                          ? q.timestamp.slice(0, 10)
                          : q.timestamp.slice(5, 19).replace('T', ' ') + ' UTC'
                        : '前往该市场加载'}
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
                {e.mode === 'demo' ? '模拟' : e.source} ·{' '}
                {e.timestamp.slice(5, 19).replace('T', ' ')} UTC
              </small>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
