import { lazy, Suspense, useEffect, useState } from 'react'
import { phoneBuild } from './phone/runtime'
import { fastReadMs, normalReadMs } from './feedCadence'
import type { Market, Quote } from '@marketverse/shared'
import { quotes, hkTradeSegment } from '@marketverse/market-engine'
import { Radio, RefreshCw, ChevronRight, ArrowUpDown } from 'lucide-react'
import { type MarketState, type useFeeds } from './feeds'
import { cities } from './state'
import { CalendarNotice } from './growth/CalendarNotice'
import { hkVendorFor } from './hkQuotes'
import { formatPrice } from './chartPrice'
import { counterReadings, openDHours } from './hkCounterReadings'
import { BrandMark } from './Controls'
import './quote-status.css'

const MarketClocks = lazy(() => import('./MarketClocks'))
type Info = ReturnType<typeof useFeeds>
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'short',
  timeStyle: 'medium',
})

const hkClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Hong_Kong',
  dateStyle: 'short',
  timeStyle: 'medium',
})

function mode(q: Quote) {
  return q.mode === 'live' ? '实时' : hkVendorFor(q) === 'tushare' ? '日终' : '延迟'
}

function status(state?: MarketState, paused = false, now = Date.now()) {
  if (state?.issue === 'expired') return '快照已过期'
  if (paused) return state?.rows.length ? '更新已暂停' : '未订阅'
  if (state?.rows.length) return mode(state.rows[0])
  if (state?.pending) return '正在连接'
  if (state?.hkVendor === 'live' && state.connection === 'Connected') {
    if (state.hkProvider === 'futu' && hkTradeSegment(now) === undefined)
      return openDHours(now) + ' · 未订阅'
    return '等待成交'
  }
  if (state?.issue === 'unconfigured') return '授权待检查'
  if (state?.connection === 'Reconnecting') return '等待重连'
  return state?.error ? '行情不可用' : '正在连接'
}

function count(state: MarketState) {
  return state.expected ? state.rows.length + '/' + state.expected : state.rows.length + ' 项'
}

export function SourceBadge({
  feeds,
  market,
  open,
}: {
  feeds: Info
  market: Market
  open: () => void
}) {
  const snap = feeds.markets[market]
  const row = snap?.rows[0]
  return (
    <button
      className="feed-badge glass"
      onClick={open}
      data-testid="feed-status"
      title="核对报价与汇率"
      data-warning={!!snap?.error}
    >
      <Radio size={14} />
      {phoneBuild && market !== 'CRYPTO' ? (
        '按需日线'
      ) : row && snap ? (
        <>
          {snap.hkProvider === 'futu'
            ? '富途 OpenD'
            : snap.hkVendor === 'live'
              ? '港股推送'
              : row.source.split(' · ')[0]}{' '}
          {mode(row)} · {count(snap)}
        </>
      ) : (
        status(snap)
      )}
      {market === 'CN' && <CalendarNotice compact />}
      <span />
      <ArrowUpDown size={13} />
      外汇
      <ChevronRight size={13} />
    </button>
  )
}

function remaining(ms: number) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000)
  if (seconds >= 3600)
    return Math.floor(seconds / 3600) + ' 小时 ' + (Math.floor(seconds / 60) % 60) + ' 分'
  return seconds < 60 ? seconds + ' 秒' : Math.floor(seconds / 60) + ' 分 ' + (seconds % 60) + ' 秒'
}

function QuoteTimes({ rows }: { rows: Quote[] }) {
  const stamps = rows.map((q) => Date.parse(q.timestamp))
  const first = Math.min(...stamps)
  const last = Math.max(...stamps)
  // Tushare encodes a trading date at UTC midnight, not a trade at 08:00.
  const vendor = hkVendorFor(rows[0])
  const daily = vendor === 'tushare'
  const localClock = vendor === 'live' ? hkClock : clock
  function stamp(time: number) {
    const iso = new Date(time).toISOString()
    const value = daily ? iso.slice(0, 10) : iso
    return { value, text: daily ? value : localClock.format(time) }
  }
  const start = stamp(first)
  const end = stamp(last)
  const sameDay = start.text.slice(0, 10) === end.text.slice(0, 10)
  return (
    <div className="quote-times" data-testid="quote-times">
      <span>
        {daily ? '收盘交易日' : vendor === 'live' ? '成交时间 · 香港时间' : '报价时间 · 北京时间'}
      </span>
      <strong>
        <time dateTime={start.value}>{start.text}</time>
        {start.text !== end.text && (
          <>
            {' '}
            至 <time dateTime={end.value}>{sameDay ? end.text.slice(11) : end.text}</time>
          </>
        )}
      </strong>
    </div>
  )
}

function recovery(state: MarketState | undefined, now: number) {
  if (state?.hkProvider === 'futu' && state.connection === 'Connected' && !state.rows.length)
    return hkTradeSegment(now) === undefined
      ? '港股当前不在连续交易时段，未订阅富途 OpenD。'
      : '富途 OpenD 正在等待可核实的新成交，暂不估值。'
  if (state?.hkVendor === 'live' && state.connection === 'Connected' && !state.rows.length)
    return '暂无可核实的港元成交，正在等待下一笔有效报价。'
  if (!state?.error) return '等候数据源响应…'
  const reason = state.issue === 'expired' ? '已停止使用上次快照估值。' : state.error + '。'
  if (state.pending) return reason + '正在刷新…'
  const wait = (state.retryAt ?? 0) - now
  if (state.issue === 'unconfigured') {
    if (wait > 0)
      return (
        <>
          {state.error}并重载页面。若不重载，<span className="quote-wait">{remaining(wait)}</span>
          后可手动刷新。
        </>
      )
    return reason + (state.retryAt ? '现在可手动刷新股票。' : '')
  }
  if (state.hkVendor === 'live' && state.issue === 'unsupported') return reason + '未自动重连。'
  if (state.stream) return reason + (wait > 0 ? remaining(wait) + '后自动重连。' : '正在重连…')
  return reason + (wait > 0 ? remaining(wait) + '后可手动刷新。' : '请刷新股票行情。')
}

function Coverage({ state }: { state: MarketState }) {
  const missing = (state.expected ?? state.rows.length) - state.rows.length
  const slots = state.slots
  // A missing count alone cannot identify which symbols were requested. Only
  // name them if the gateway sent its slots or requested the entire catalogue.
  const requested =
    missing > 0
      ? quotes.filter((q) => (slots ? slots.includes(q.id) : q.market === state.rows[0].market))
      : []
  const absent =
    requested.length === state.expected
      ? requested.filter((q) => !state.rows.some((row) => row.id === q.id)).map((q) => q.symbol)
      : []
  return (
    <>
      <p className="quote-coverage" data-testid="quote-coverage">
        已收到 {count(state)}
        {missing > 0 && <> · 缺 {missing} 项</>}
        {absent.length > 0 && absent.length <= 4 && <>（{absent.join('、')}）</>}
      </p>
      {absent.length > 4 && (
        <details className="quote-gaps" data-testid="quote-gaps">
          <summary>查看缺报清单</summary>
          <p>{absent.join('、')}</p>
        </details>
      )}
    </>
  )
}

function OpenDList({ state, now }: { state: MarketState; now: number }) {
  const rows = counterReadings(state, now)
  if (!rows.length) return null
  const seen = rows.filter((row) => row.quote).length
  return (
    <details className="hk-counters" data-testid="hk-counters">
      <summary>
        <span>逐只核对港元柜台</span>
        <span>
          {openDHours(now)} · {seen}/{rows.length} 有价
        </span>
      </summary>
      <div>富途 OpenD · 香港时间 · 港元</div>
      <ul aria-label="港元柜台成交情况">
        {rows.map(({ listing, quote, note }) => (
          <li key={listing.id}>
            <BrandMark q={listing} />
            <div>
              <strong>{listing.name}</strong>
              <span>{listing.symbol}</span>
            </div>
            {quote ? (
              <div>
                <strong>{formatPrice(quote.price)}</strong>
                <time dateTime={quote.timestamp}>
                  {hkClock.format(Date.parse(quote.timestamp)).slice(11)}
                </time>
              </div>
            ) : (
              <span>{note}</span>
            )}
          </li>
        ))}
      </ul>
      <p>
        {hkTradeSegment(now) === undefined
          ? '只在港股连续交易时段订阅，不沿用上一时段的成交。'
          : '只列本时段最近核实的成交。撤下表示该报价已不可用，不能据此判断停牌或撤单。'}
      </p>
    </details>
  )
}

function QuoteDetails({
  state,
  market,
  now,
  privateView,
}: {
  state?: MarketState
  market: Market
  now: number
  privateView: boolean
}) {
  const row = state?.rows[0]
  return (
    <section className="quote-summary" aria-label="精选行情">
      <div className="quote-heading">
        <h3>{cities[market][0]} · 精选行情</h3>
        <b className={state?.error ? 'quote-warning' : ''} data-testid="quote-mode">
          {status(state, privateView, now)}
        </b>
      </div>
      {row && state ? (
        <>
          <div className="quote-source">
            {state.hkProvider === 'futu' ? '富途 OpenD · 港元柜台' : row.source}
          </div>
          <Coverage state={state} />
          {row.source === 'Finnhub' &&
            !privateView &&
            (state.expected ?? 0) > state.rows.length && (
              <p data-testid="missing-us">
                已收到的股票继续更新。缺报股票有新成交时可先显示价格，昨收未核实前不计算涨跌。网关会在一分钟后尝试补取缺失的快照。
              </p>
            )}
          <QuoteTimes rows={state.rows} />
          {state.expires && (
            <div className="quote-times" data-testid="quote-cache">
              <span>{state.localExpiry ? '本机保留至' : '缓存截止'} · 北京时间</span>
              <strong>
                <time dateTime={new Date(state.expires).toISOString()}>
                  {clock.format(state.expires)}
                </time>
                {' · '}
                {state.expires > now ? '剩 ' + remaining(state.expires - now) : '已到期'}
              </strong>
            </div>
          )}
          {state.pending && <p>正在刷新，暂时显示上次报价。</p>}
          <p>
            {row.mode === 'live'
              ? privateView
                ? '保留最近一次读取的报价。'
                : phoneBuild
                  ? '前台约每 ' +
                    normalReadMs / 1000 +
                    ' 秒读取一次本机行情。没有新成交时，报价时间可能不变。'
                  : '当前市场收到新报价后，前台最快约每 ' +
                    fastReadMs / 1000 +
                    ' 秒读取一次本机行情，平时约 ' +
                    normalReadMs / 1000 +
                    ' 秒。休市或无成交时，报价时间可能不变。'
              : state.localExpiry
                ? '本机最多保留 15 分钟，到期后暂停估值，请手动刷新。'
                : '快照缓存 15 分钟，提前刷新可能读到同一份。到期后暂停估值，请手动刷新。'}
            {market === 'CRYPTO' && '涨跌按滚动 24 小时计算，成交额为估算值。'}
            {row.source === 'Finnhub' && '此来源暂不提供日线图。'}
            {state.hkVendor === 'live' &&
              (state.hkProvider === 'futu'
                ? '仅显示最新成交，无法核实完整分钟量，不计算 VWAP，也不拼接其他来源的日线。'
                : '试点仅含核准的港元柜台，按股核对完整分钟。未接入同源日线。')}
            {state.hkVendor === 'eodhd' && '港股成交量按来源单位列示，未换算成股或手。'}
          </p>
        </>
      ) : (
        !privateView && (
          <p className={state?.error ? 'quote-warning' : ''} data-testid="quote-recovery">
            {recovery(state, now)}
          </p>
        )
      )}
      {market === 'HK' && !phoneBuild && !privateView && state?.hkProvider === 'futu' && (
        <OpenDList state={state} now={now} />
      )}
      {!privateView && state?.issue === 'unconfigured' && <SetupActions />}
      {!privateView &&
        market === 'CRYPTO' &&
        state?.error &&
        state.stream &&
        !state.rows.length && (
          <p data-testid="kraken-reconnect">
            暂时收不到 Kraken
            行情。请检查网络并保持当前市场打开，无需填写密钥。恢复前不会用模拟价格补齐。
          </p>
        )}
      {!!state?.frozen?.length && (
        <p className="quote-warning">
          {state.frozen.length} 栋建筑保留上次高度，旧价不参与当前估值。
        </p>
      )}
      {privateView && <p>从个人城市进入时暂停精选行情订阅。请先打开相应市场获取报价。</p>}
      {market === 'CN' && <CalendarNotice />}
    </section>
  )
}

function SetupActions() {
  return (
    <div className="quote-setup" data-testid="quote-setup">
      <p>
        Windows 包内双击 <code>配置与检查行情.cmd</code>
      </p>
      <p>
        源码目录运行 <code>pnpm setup:feeds</code>
      </p>
    </div>
  )
}

function SetupHelp({ required }: { required: boolean }) {
  return (
    <details className="quote-help">
      <summary>公开行情与本机授权</summary>
      {!required && <SetupActions />}
      <p>
        无需授权即可查看加密资产和外汇。美股未启用 Finnhub 和 EODHD 时可查看 AAPL、AMZN、TSLA、VTI
        公开样本。
      </p>
      <p>
        也可手动编辑本机 <code>.env</code>
        。保存后先停止旧服务，再启动程序。个人源报错时不会自动换源。
      </p>
      <p>
        美股实时用 Finnhub，更多美股及 A 股用 EODHD。港股默认用 Tushare 日终价。设置{' '}
        <code>MARKETVERSE_HK_EODHD=true</code> 可改用已授权的 EODHD 港股延迟行情。
      </p>
      <p>切换市场或读取历史可能消耗额度。持仓和交易留在本机。「返回模拟」停止读取真实行情。</p>
    </details>
  )
}

export function FeedStatus({ feeds, market }: { feeds: Info; market: Market }) {
  const { fx, fxError, fxPending, fxRetryAt, refresh, manual, privateView } = feeds
  const state = feeds.markets[market]
  // A second-by-second countdown belongs only in the open dialog, never the city.
  const [, tick] = useState(0)
  const now = Date.now()
  const fxWait = (fxRetryAt ?? 0) - now
  const stockWait = (state?.retryAt ?? 0) - now
  const counting = !!state?.expires || fxWait > 0 || stockWait > 0
  useEffect(() => {
    if (!counting) return
    const timer = window.setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [counting])
  const stock = manual && !state?.pending && stockWait <= 0
  const currency = !fxPending && fxWait <= 0
  return (
    <div className="quote-panel">
      {phoneBuild && market !== 'CRYPTO' ? (
        <section className="quote-summary">
          <h3>{cities[market][0]} · 手机选股</h3>
          <p>
            手机目录包含市值街区和内置公司中可核对的股票。搜索在本机进行，点「查报价」才会向
            AShareAPI 发送该股票代码。公开查询每分钟最多两次。
          </p>
          <p>
            免费行情约 5
            分钟更新，仅含日期，可能延迟。盘中日线尚未收盘，不用于逐笔分析。股票和汇率分别核对。
          </p>
        </section>
      ) : (
        <QuoteDetails state={state} market={market} now={now} privateView={privateView} />
      )}
      <section aria-label="外汇参考价">
        <h3>外汇参考价</h3>
        {fx ? (
          <>
            <div className="rate-row">
              {(['CNY', 'HKD'] as const).map((currency) => (
                <div key={currency}>
                  USD / {currency}
                  <b>{(1 / fx.rates[currency]).toFixed(5)}</b>
                </div>
              ))}
            </div>
            <p>
              {fx.source} · 参考日 <time dateTime={fx.asOf}>{fx.asOf}</time>
              <br />按 1 美元折算，每 30 分钟读取一次。
            </p>
          </>
        ) : (
          <p className={fxError ? 'quote-warning' : ''} data-testid="fx-recovery">
            {fxError ? fxError + '。跨币种折算暂不可用。' : '正在读取欧洲央行参考价…'}
            {fxWait > 0 && remaining(fxWait) + '后可手动刷新。'}
          </p>
        )}
      </section>
      <button className="outline-btn" onClick={refresh} disabled={!stock && !currency}>
        <RefreshCw size={15} />
        {stock && currency
          ? '刷新股票与外汇'
          : stock
            ? '刷新股票'
            : currency
              ? '刷新外汇'
              : state?.pending || fxPending
                ? '正在刷新…'
                : '请稍后刷新'}
      </button>
      <Suspense fallback={null}>
        <MarketClocks market={market} />
      </Suspense>
      {!phoneBuild && (
        <>
          <SetupHelp required={!privateView && state?.issue === 'unconfigured'} />
          <a className="quote-atlas" href={'#atlas-' + market}>
            进入全市场版图，按行业查看 <ChevronRight size={15} />
          </a>
        </>
      )}
    </div>
  )
}
