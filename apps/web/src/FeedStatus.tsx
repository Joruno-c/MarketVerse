import type { Market } from '@marketverse/shared'
import { Radio, RefreshCw, ChevronRight, ArrowUpDown } from 'lucide-react'
import { type useFeeds } from './feeds'
import { cities } from './state'
import { CalendarNotice } from './growth/CalendarNotice'

type Info = ReturnType<typeof useFeeds>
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
    <button className="feed-badge glass" onClick={open} data-testid="feed-status">
      <Radio size={14} />
      {row && snap ? (
        <>
          {row.mode === 'live'
            ? row.source + ' 实时'
            : market === 'HK'
              ? 'Tushare 日终'
              : 'EODHD 延迟'}{' '}
          · {snap.rows.length}/{snap.expected}
        </>
      ) : snap?.error ? (
        '行情不可用'
      ) : (
        '正在连接'
      )}
      {market === 'CN' && <CalendarNotice compact />}
      <span />
      <ArrowUpDown size={13} />
      外汇
      <ChevronRight size={13} />
    </button>
  )
}

export function FeedStatus({ feeds, market }: { feeds: Info; market: Market }) {
  const { fx, fxError, refresh } = feeds
  const state = feeds.markets[market]
  return (
    <>
      <p>
        {cities[market][0]} ·{' '}
        {state?.error ||
          (state?.rows.length
            ? state.rows[0].source + ' · ' + state.rows.length + ' / ' + state.expected + ' 项'
            : '等待数据源响应')}
      </p>
      {market === 'CN' && <CalendarNotice />}
      {market === 'CRYPTO' ? (
        <p>
          Kraken 美元现货成交推送，本机约每 1.2 秒读取一次。涨跌幅按滚动 24
          小时计算，成交额为均价乘以成交量的估算。断线时自动重连。
        </p>
      ) : state?.rows[0]?.mode === 'live' ? (
        <p>
          Finnhub 美股成交推送，本机约每 1.2
          秒读取一次。休市时保留最新报价时间。此接入方式暂不提供日线图。
        </p>
      ) : (
        <p>
          股票为延迟或日终快照，不自动轮询。报价按市场缓存 15
          分钟，休市时保留最近交易日。请核对每项资产的报价时间。
        </p>
      )}
      <p>
        此页显示精选资产。
        <a className="outline-btn" href={'#atlas-' + market}>
          进入全市场版图，按行业查看
        </a>
      </p>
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
            {fx.source} · {fx.asOf} · 每日参考价
          </p>
        </>
      ) : (
        <p>{fxError || '正在读取欧洲央行参考价…'}</p>
      )}
      <button className="outline-btn" onClick={refresh} disabled={state?.pending}>
        <RefreshCw size={15} />
        {market === 'CRYPTO' ? '刷新外汇' : '刷新股票与外汇'}
      </button>
      <p>
        美股实时接入需在本机配置 FINNHUB_API_KEY。免密钥美股样本为 AAPL、AMZN、TSLA 和
        VTI。更多美股、A 股及港股需要本机配置授权。切换股票市场或请求历史可能消耗账户额度。
      </p>
      <p>
        仅请求固定市场目录与选中资产的历史数据。个人持仓、数量、交易和成本保留在本机。关闭真实行情可继续使用离线模拟。
      </p>
    </>
  )
}
