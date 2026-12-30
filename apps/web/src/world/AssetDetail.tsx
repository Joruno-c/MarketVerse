import { StockNotice, stockProblem, type StockMessage } from './StockNotice'
import { TokenSupply } from './TokenSupply'
import { VenuePanel } from './VenuePanel'
import { CryptoPeriods } from './CryptoPeriods'
import { tradablePercent } from './ShareColumns'
import { ListingNotice } from './ListingNotice'
import { BuildingStudy } from './BuildingStudy'
import type { Tower } from '@marketverse/city-engine'
import { gapFor, gapLabels } from './usGap'
import { BusinessNotice } from './BusinessNotice'
import { PriorTrade, BeijingArchive } from './PriorTrade'
import { CryptoLabel, CryptoPlatforms, CryptoTopics } from './CryptoLabel'
import { MainlandNotice } from './MainlandNotice'
import { MatchedCalendar } from './CalendarPanel'
import { FilingPanel, type FilingControl } from './FilingPanel'
import { CalendarPanel } from './CalendarPanel'
import { quoteDate } from './quoteDate'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useMarkets } from '../growth/store'
import { ActivityReadout } from '../growth/Metrics'
import { matchingView } from '../insights/matching'
import { ArrowUpRight, Building2, ChartNoAxesCombined, Star, X } from 'lucide-react'
import { investable, quoteFor } from '@marketverse/market-engine'
import {
  calendarListing,
  restrictedUSCounter,
  filingListing,
  matchesInstrument,
  type WorldHistory,
  type WorldItem,
  type WorldSource,
  type StockSnapshot,
} from '@marketverse/shared'
import { compact, money, pct, sign, usePrefs } from '../state'
import { DailyChart } from './DailyChart'
import { stockChartSeries, stockHistoryStatus } from '../ChartData'
import { MainlandPrevious } from './MainlandPrevious'
import { InsightCard } from '../insights/Panel'
import { stageInstrument } from './assets'
import { daily, stockSnapshot } from './data'

export const fmt = (v?: number) => (v === undefined || !Number.isFinite(v) ? '—' : compact(v))
export const asPrice = (q: WorldItem) =>
  !q.quote
    ? '—'
    : q.kind === 'security' && q.market === 'CN' && q.quote.source === '深交所 · 现券日汇总'
      ? q.quote.price.toFixed(4)
      : q.kind === 'security' &&
          q.market === 'CN' &&
          (q.category === 'B 股' || q.category.includes('债'))
        ? q.quote.price.toLocaleString('zh-CN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 4,
          })
        : q.quote.price < 0.0000000001
          ? q.quote.price.toPrecision(5)
          : money(q.quote.price)
export const clock = (t: string) =>
  new Date(t).toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short', hour12: false })
function MissingUS({ item }: { item: WorldItem }) {
  const gap = gapFor(item)
  if (!gap) return null
  const [label, detail] = gapLabels[gap.reason]
  return (
    <div className="at-disputed" data-testid="us-gap">
      <strong>{label}</strong>
      <p>
        {gap.source} · {gap.date}（美股交易日）
      </p>
      <p>{detail} 此项仍缺价，无法据此判断是否停牌或退市。</p>
    </div>
  )
}

export function AssetDetail({
  observation,
  item,
  tower,
  sameCode,
  openCode,
  source,
  shareView,
  eventCalendar,
  eventDate,
  onConsult,
  filings,
  canHistory,
  reference,
  paid,
  enter,
  close,
}: {
  item: WorldItem
  observation?: ReactNode
  sameCode?: readonly WorldItem[]
  tower?: Tower
  openCode?: (item: WorldItem) => void
  eventDate?: string
  eventCalendar?: import('@marketverse/shared').DividendCalendar | null
  shareView?: 'report' | 'observed' | 'beijing'
  source: WorldSource
  filings?: FilingControl
  onConsult?: () => void
  canHistory: boolean
  reference: boolean
  paid: boolean
  enter?: () => void
  close: () => void
}) {
  const { stars, set } = usePrefs()
  const stored = useMarkets().get(item.id)
  const activity =
    item.quote && investable(item) ? matchingView(quoteFor(item), stored)?.info : undefined
  const [separateSeries, read] = useState<WorldHistory>(),
    [error, fail] = useState<StockMessage>(''),
    [active, go] = useState(false)
  const q = item.quote,
    known = investable(item) && matchesInstrument(item),
    star = stars.includes(item.id)
  const trial = source === 'sample'
  const priorXd = reference && item.exchange === 'SSE' && item.alias?.startsWith('XD')
  const [spot, readSpot] = useState<StockSnapshot>(),
    [finding, searching] = useState(false)
  const verified = !separateSeries && spot ? stockChartSeries(item, spot) : undefined
  const series = separateSeries ?? (verified ? spot?.history : undefined)
  const historyStatus =
    verified && spot && stockHistoryStatus(item.market, spot.quote, verified.points)
  const request = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => request.current?.abort(), [])
  const check = async () => {
    const controller = new AbortController()
    searching(true)
    fail('')
    request.current = controller
    try {
      const reply = await stockSnapshot(item, source, controller.signal)
      if (controller.signal.aborted) return
      readSpot(reply)
    } catch (e) {
      if (!controller.signal.aborted) fail(stockProblem(e, '个股暂时没有可核验的行情'))
    } finally {
      if (!controller.signal.aborted) searching(false)
    }
  }
  // A ticker update replaces the item, but must not abort a pending daily curve.
  const { id: historyId, market: historyMarket } = item
  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    fail('')
    daily({ id: historyId, market: historyMarket }, source, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        if (result.points.length < 2) fail('不足两个有效交易日')
        else read(result)
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e?.name === 'Error' ? e.message : '日线查询失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) go(false)
      })
    return () => controller.abort()
  }, [historyId, historyMarket, source, active])
  const add = () => {
    if (stageInstrument(trial ? { ...item, quote: undefined } : item)) location.hash = 'portfolio'
  }
  return (
    <section className="at-detail" data-testid="atlas-detail">
      <div className="at-identity">
        <strong>{item.symbol}</strong>
        <button
          className="icon"
          title={star ? '从自选移除' : '加入自选'}
          aria-pressed={star}
          onClick={() =>
            set({ stars: star ? stars.filter((id) => id !== item.id) : [...stars, item.id] })
          }
        >
          <Star size={17} fill={star ? 'currentColor' : 'none'} />
        </button>
        <button className="icon at-collapse" title="收起详情" onClick={close}>
          <X size={17} />
        </button>
      </div>
      <div className="at-name">{item.alias || item.name}</div>
      {sameCode && openCode && (
        <aside className="at-disputed at-same-code" data-testid="same-code">
          <strong>同一代码有多个项目</strong>
          <p>
            当前为 {item.id.split(':')[2]}
            {source === 'paprika'
              ? '。本目录只供查阅，项目按编号区分。'
              : '。记入持仓前，请核对项目名称与编号。'}
            选择下方项目会重置筛选。
          </p>
          {sameCode
            .filter((q) => q.id !== item.id)
            .map((q) => (
              <button type="button" key={q.id} onClick={() => openCode(q)}>
                {q.symbol} · {q.id.split(':')[2]} · {q.name} <ArrowUpRight size={14} />
              </button>
            ))}
        </aside>
      )}
      {item.alias && item.alias !== item.name && <p>{item.name}</p>}
      <code className="at-id" title="完整资产编号 · 可选中复制">
        {item.id}
      </code>
      <p>
        {[item.exchange, item.board !== item.exchange && item.board, item.category]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p>
        {[item.sector, item.industry && item.industry !== item.sector ? item.industry : '']
          .filter(Boolean)
          .join(' / ')}
      </p>
      <div className="at-price">
        <strong>{asPrice(item)}</strong>
        <small>{item.currency}</small>
        <b className={sign(q?.change ?? NaN)}>{pct(q?.change ?? NaN)}</b>
      </div>
      {q ? (
        <p>
          <span className={q.mode === 'live' ? 'up' : ''}>
            {source === 'file'
              ? '自备报价'
              : q.source.startsWith('MoneyTree')
                ? '未复权收盘'
                : q.source.startsWith('AlphaDojo')
                  ? '延迟快照'
                  : q.source.startsWith('Global X')
                    ? '基金报告参考价'
                    : q.mode === 'live'
                      ? '实时'
                      : item.market === 'CRYPTO'
                        ? '聚合快照'
                        : '延迟 / 收盘'}
          </span>{' '}
          · {q.source}
          <br />
          {quoteDate(q) ?? clock(q.timestamp) + '（本地时间）'}
          {q.source.startsWith('AlphaDojo') && source !== 'file' && (
            <>
              {' '}
              ·{' '}
              <a
                href="https://huggingface.co/datasets/AlphaDojo/dojo_quote"
                target="_blank"
                rel="noreferrer"
              >
                快照说明
              </a>
            </>
          )}
          {q.source.startsWith('MoneyTree') && source !== 'file' && (
            <>
              {' '}
              ·{' '}
              <a
                href="https://money-tree.eyunzhu.com/data-sources"
                target="_blank"
                rel="noreferrer"
              >
                日线说明
              </a>
            </>
          )}
          {q.source.includes('Global X') && source !== 'file' && (
            <>
              {' '}
              ·{' '}
              <a href="https://www.globalxetfs.com.hk/" target="_blank" rel="noreferrer">
                Global X
              </a>
            </>
          )}
        </p>
      ) : (
        <p className="at-note">暂无有效报价，低层建筑仅标记地块。</p>
      )}
      {observation}
      <ActivityReadout info={activity} />
      {!q && source === 'public' && <MissingUS item={item} />}
      {!q && source === 'public' && item.bjArchive && <BeijingArchive item={item} />}
      {source === 'public' && item.cnPrevious && !q && <MainlandPrevious item={item} />}
      {!q &&
        item.market === 'HK' &&
        item.currency === 'HKD' &&
        source === 'public' &&
        item.hkIndication && (
          <div className="at-disputed" data-testid="hk-indication">
            <strong>
              {item.hkIndication.archive && '上一交易日历史资料 · '}
              {item.hkIndication.basis === 'noVolume' ? '成交量为零' : '来源价格超出当日高低区间'}
            </strong>
            <p>
              来源记录{' '}
              {item.hkIndication.price.toLocaleString('zh-CN', { maximumSignificantDigits: 10 })}{' '}
              港元 · {item.hkIndication.date}
            </p>
            <p>
              {item.hkIndication.basis === 'noVolume' ? '无法推断是否停牌。' : '无法核实价格口径。'}
              仅供核对，不用于交易日报价、楼高或持仓估值。
            </p>
            <a
              href="https://huggingface.co/datasets/AlphaDojo/dojo_quote"
              target="_blank"
              rel="noreferrer"
            >
              AlphaDojo · last_price
            </a>
            {item.hkIndication.archive && (
              <p>来源尚未发布本交易日的整市记录。以下股本按所列历史日期核对，不代表当前股数。</p>
            )}
            {item.hkIndication.priorTrade && <PriorTrade prior={item.hkIndication.priorTrade} />}
          </div>
        )}
      <ListingNotice item={item} />
      {item.kind === 'security' &&
        item.market === 'HK' &&
        (item.category === '每日杠杆产品' || item.category === '每日反向产品' ? (
          <p data-testid="hk-daily" className="at-note">
            仅供查阅 · 目标倍数以单一交易日为限，不能据此推算多日回报或确认实际涨跌。
          </p>
        ) : item.category === '香港存托凭证' ? (
          <p data-testid="hk-depositary" className="at-note">
            仅供查阅 · 存托凭证与普通股的计量单位不同，不套用基础股份的股本或分红。
          </p>
        ) : ['产品待核', '只读证券'].includes(item.category) ? (
          <p className="at-note">仅供查阅 · 不按普通股或常规 ETF 计入持仓估值。</p>
        ) : null)}
      {source === 'public' && <BusinessNotice item={item} />}
      {source !== 'public' &&
        item.market === 'HK' &&
        item.kind === 'security' &&
        item.category === '临时柜台' && (
          <p className="at-note">临时柜台 · 代码可以重复分配，仅供查阅，不参与持仓估值。</p>
        )}
      {source === 'public' &&
        item.market === 'CRYPTO' &&
        item.exchange === 'COINLORE' &&
        item.ref &&
        item.id === 'COINLORE:crypto:C' + item.ref + ':USD' && (
          <VenuePanel key={item.id} item={item} />
        )}
      {source === 'public' && item.market === 'CRYPTO' && item.cryptoLabel && (
        <CryptoLabel label={item.cryptoLabel} />
      )}
      {(source === 'public' || source === 'paprika') && item.cryptoMoves && (
        <CryptoPeriods item={item} detail />
      )}
      {(source === 'public' || source === 'paprika') &&
        item.market === 'CRYPTO' &&
        q?.turnover24h === 0 && (
          <p className="at-note">
            来源报告的 24 小时成交额为 0 美元。报价仅供参考，无法据此判断是否能成交。
          </p>
        )}
      {source === 'public' && item.market === 'CRYPTO' && (
        <TokenSupply key={'supply-' + item.id} item={item} />
      )}
      {(source === 'public' || source === 'paprika') &&
        item.market === 'CRYPTO' &&
        item.cryptoTopics && <CryptoTopics key={'topics-' + item.id} item={item} />}
      {source === 'public' && item.market === 'CRYPTO' && item.cryptoPlatforms && (
        <CryptoPlatforms key={'platforms-' + item.id} platforms={item.cryptoPlatforms} />
      )}
      {item.fundTheme && item.market === 'CN' && (
        <p className="at-note" data-testid="fund-theme">
          <b>名称主题 · {item.fundTheme}</b>
          <br />
          按交易所扩展简称归组并设计楼型，不能据此判断实际持仓、投资范围或收益。
        </p>
      )}
      {item.market === 'CN' && source === 'public' && <MainlandNotice item={item} />}
      {item.category === 'B 股' && item.kind === 'security' && (
        <p>只读 B 股 · 按{item.currency === 'USD' ? '美元' : '港元'}计价。楼高使用原币价格。</p>
      )}
      {item.kind === 'security' &&
        item.market === 'CN' &&
        (source === 'szbonds' || item.category.includes('债')) && (
          <p>
            只读债券 · 按每百元面额报价。不能据此推算收益率或到账金额。
            {source === 'szbonds' ? '本表不含上市公司可转债，不代表全部在市品种。' : ''}
          </p>
        )}
      {item.category === 'REIT' && item.kind === 'security' && (
        <p>
          不动产投资信托 · 仅供浏览。{q ? '楼高随原币价格变化。' : ''}
          {item.industry?.startsWith('名称主题') ? '建筑主题取自名称，不代表实际资产构成。' : ''}
        </p>
      )}
      {item.note && <p className="at-note">{item.note}</p>}
      {source === 'szbonds' ? (
        q && item.szDaily ? (
          <BondReport daily={item.szDaily} />
        ) : null
      ) : (
        <div className="at-pairs">
          <span>
            {source === 'kraken' ? (
              <>
                24h 成交量（{item.symbol}）<b>{fmt(q?.volume)}</b>
              </>
            ) : (
              <>
                市值<b>{fmt(q?.marketCap)}</b>
              </>
            )}
          </span>
          <span>
            {item.market === 'CRYPTO' ? '24 小时成交额' : '成交额'}
            <b>{fmt(q?.turnover24h ?? q?.turnover)}</b>
          </span>
          {item.market !== 'CRYPTO' && (
            <span>
              成交量<b>{fmt(q?.volume)}</b>
            </span>
          )}
          {item.isin && (
            <span>
              ISIN<b>{item.isin}</b>
            </span>
          )}
          {item.market === 'CRYPTO' && (
            <span>
              {source === 'kraken'
                ? '交易对'
                : source === 'paprika'
                  ? 'CoinPaprika ID'
                  : 'CoinLore ID'}
              <b>{item.ref}</b>
            </span>
          )}
        </div>
      )}
      {source === 'kraken' && q && (
        <p className="at-note" data-testid="kraken-measure">
          24h 成交均价 {q.vwap24h === undefined ? '—' : money(q.vwap24h)}{' '}
          USD。成交额按成交量与均价估算。时间为行情消息时间。
        </p>
      )}
      {tower && <BuildingStudy tower={tower} />}
      {eventCalendar && <MatchedCalendar value={eventCalendar} eventDate={eventDate} />}
      {shareView === 'report' && known && filings && filingListing(item, source) && (
        <FilingPanel id={item.id} control={filings} />
      )}
      {item.kind === 'stock' && item.referenceShares?.source === 'BSE' && source === 'public' && (
        <details
          key={shareView ?? 'closed'}
          open={shareView === 'observed' || shareView === 'beijing'}
          className="at-shares"
          data-testid="atlas-shares"
        >
          <summary>
            北交所股本 <b>流通占比 {tradablePercent(item.referenceShares)}</b>
          </summary>
          <p>北京证券交易所 · {item.referenceShares.date}</p>
          <p>
            总股本 {item.referenceShares.count.toLocaleString('en-US')} 股<br />
            流通股本 {item.referenceShares.tradable.toLocaleString('en-US')} 股
          </p>
          <p>流通占比按流通股本除以总股本计算。仅供查阅，不用于估值、换手率或分红计算。</p>
          <a href="https://www.bse.cn/nq/listedcompany.html" target="_blank" rel="noreferrer">
            查看北交所股票列表（万股）
          </a>
        </details>
      )}
      {item.kind === 'stock' &&
        item.referenceShares &&
        item.referenceShares.source !== 'BSE' &&
        source === 'public' && (
          <details
            key={shareView ?? 'closed'}
            open={shareView === 'observed'}
            className="at-shares"
            data-testid="atlas-shares"
          >
            <summary>
              参考股本 <b>{fmt(item.referenceShares.count)} 股</b>
            </summary>
            <p>
              {item.referenceShares.source === 'Tushare'
                ? 'Tushare · 当日总股本'
                : item.referenceShares.source}{' '}
              · {item.referenceShares.date}
            </p>
            <p>
              来源列示 {item.referenceShares.count.toLocaleString('en-US')}{' '}
              {item.referenceShares.source === 'Tushare'
                ? '股，按日指标的总股本从万股换算。仅供核对，不用于换手率、估值或分红。'
                : '股，与该来源市值核对。可能合并多个股类或按存托凭证折算。请勿跨柜台相加，不用于换手率。'}
            </p>
            {item.referenceShares.previous?.length ? (
              <ShareObservations shares={item.referenceShares} />
            ) : null}
            <a
              href={
                item.referenceShares.source === 'Tushare'
                  ? 'https://tushare.pro/document/2?doc_id=32'
                  : 'https://huggingface.co/datasets/AlphaDojo/dojo_quote'
              }
              target="_blank"
              rel="noreferrer"
            >
              查看原始字段{' '}
              {item.referenceShares.source === 'Tushare' ? 'total_share' : 'total_shares'}
            </a>
          </details>
        )}
      <div className="at-actions">
        {enter && (
          <button className="primary" onClick={enter} data-testid="atlas-enter">
            <Building2 size={15} />
            前往建筑
          </button>
        )}
        {known && !item.usNonCommon ? (
          <button className="outline-btn" onClick={add} data-testid="atlas-add">
            记入帝国
            <ArrowUpRight size={16} />
          </button>
        ) : source === 'kraken' || source === 'paprika' ? (
          <small>仅供浏览 · 不与全球聚合行情或持仓合并</small>
        ) : restrictedUSCounter(item) ? (
          <small data-testid="transition-only">
            仅供浏览 · 旧代码与新名称并列，暂停估值和记账。
          </small>
        ) : (
          <small>仅供浏览 · 暂不支持该品种或币种记账</small>
        )}
      </div>
      {trial && <p>试用行情限地图预览，记账时只带入证券身份。</p>}
      {known && !item.usNonCommon && source !== 'file' && item.kind === 'stock' && (
        <div className="at-lookup">
          <button
            className="at-history"
            data-testid="stock-snapshot"
            disabled={active || finding}
            onClick={() => void check()}
          >
            {finding ? '正在核验…' : '查询个股行情与换手'}
          </button>
          {spot ? (
            <div className="at-spot" data-testid="stock-result">
              <div>
                {money(spot.quote.price)} {item.currency} · 换手{' '}
                {spot.turnoverPct === undefined ? '—' : spot.turnoverPct.toFixed(2) + '%'}
              </div>
              <p>
                {spot.day} · {spot.quote.source}。
                {spot.ignoredUnopened && '已跳过未开市的重复记录。'}
                换手率由数据源提供，分母未列，不用于楼体计算。
              </p>
              {historyStatus && <p className="text-amber-200">{historyStatus.note}</p>}
            </div>
          ) : (
            <p>
              <a
                href="https://ashareapi.com/docs/endpoints/quote/"
                target="_blank"
                rel="noreferrer"
              >
                AShareAPI
              </a>{' '}
              · 延迟日线，盘中约 5 分钟更新。每分钟最多查 2 次
            </p>
          )}
        </div>
      )}
      {canHistory &&
        (known || source === 'east' || (source === 'kraken' && item.board === '正常交易')) &&
        (!series || series.source.startsWith('AShareAPI')) && (
          <>
            <button
              className="at-history"
              data-testid="atlas-history"
              disabled={active || finding}
              onClick={() => go(true)}
            >
              <ChartNoAxesCombined size={16} />
              {active ? '正在获取…' : reference ? '读取近期日线' : '读取日线'}
              {paid ? ' · 使用授权额度' : ''}
            </button>
            {reference && item.exchange === 'BSE' && (
              <small className="at-note">
                MoneyTree ·
                最近最多四个已收盘交易日。首次最多再读三份整市文件，同批北交所股票共用。缺数据或限流时仅显示连续记录。
              </small>
            )}
            {priorXd && (
              <small className="at-note">
                MoneyTree · 最多四个交易日的未复权日线，首次最多再读三份整市文件。上个交易日含 XD
                标记，除息会影响价格。
              </small>
            )}
            {reference && !priorXd && item.exchange !== 'BSE' && (
              <small className="at-note">
                AlphaDojo · 首次约 22 MB，随日线表大小变化，日线最多 41 MiB。缺主档时另取约 15
                MB，多只证券共用。日线与参考价可能不同。
              </small>
            )}
          </>
        )}
      {error && (
        <p role="status" className="at-note">
          <StockNotice text={error} />
        </p>
      )}
      {series && (
        <DailyChart
          key={item.id + series.source + (verified ? spot?.day : '')}
          series={series}
          currency={item.currency}
          stockBars={verified?.bars}
        />
      )}
      {shareView !== 'report' && known && filings && filingListing(item, source) && (
        <FilingPanel id={item.id} control={filings} />
      )}
      {eventCalendar === null && known && calendarListing(item, source) && (
        <p className="at-calendar" data-testid="event-unmatched">
          整批日历中未匹配到这只股票的记录，不能据此判断是否分红。
        </p>
      )}
      {eventCalendar === undefined &&
        known &&
        item.referenceShares &&
        calendarListing(item, source) && (
          <CalendarPanel
            key={JSON.stringify([
              item.id,
              item.isin,
              item.referenceShares.date,
              item.referenceShares.count,
            ])}
            id={item.id}
            market={item.market}
            referenceDate={item.referenceShares.date}
            selected={!onConsult}
          />
        )}
      {known &&
        !item.usNonCommon &&
        (onConsult && (item.kind === 'stock' || item.kind === 'etf') ? (
          <button data-testid="atlas-consult" className="at-history" onClick={onConsult}>
            {item.kind === 'stock' ? '查看股本与分红' : '查看份额与分红'}
          </button>
        ) : (
          <InsightCard
            q={quoteFor(item)}
            market
            local={source === 'file'}
            east={source === 'east'}
          />
        ))}
    </section>
  )
}

function BondReport({ daily }: { daily: NonNullable<WorldItem['szDaily']> }) {
  return (
    <section className="at-report" aria-label="深市现券成交明细" data-testid="sz-daily">
      <div className="at-pairs">
        <span>
          前收<b>{daily.previous?.toFixed(4) ?? '—'}</b>
        </span>
        <span>
          开盘<b>{daily.open.toFixed(4)}</b>
        </span>
        <span>
          最低<b>{daily.low.toFixed(4)}</b>
        </span>
        <span>
          最高<b>{daily.high.toFixed(4)}</b>
        </span>
        <span>
          加权平均价<b>{daily.weighted.toFixed(4)}</b>
        </span>
        <span>
          成交笔数<b>{daily.trades.toLocaleString('zh-CN')} 笔</b>
        </span>
      </div>
      <p>
        成交金额 <b>{daily.amountWan} 万元</b>
      </p>
      <a
        href="https://bond.szse.cn/marketdata/statistics/detail/bond/collect/index.html"
        target="_blank"
        rel="noreferrer"
      >
        深交所 · 现券交易信息（汇总）
      </a>
    </section>
  )
}

function ShareObservations({ shares }: { shares: NonNullable<WorldItem['referenceShares']> }) {
  const points = [{ date: shares.date, count: shares.count }, ...(shares.previous ?? [])]
  if (
    points.length < 2 ||
    points.length > 3 ||
    points.some(
      (p, i) =>
        !Number.isSafeInteger(p.count) ||
        p.count < 1 ||
        !/^\d{4}-\d\d-\d\d$/.test(p.date) ||
        (i > 0 && p.date >= points[i - 1].date),
    )
  )
    return null
  return (
    <div data-testid="share-observations" className="at-observations">
      <table>
        <caption>近 {points.length} 个交易日的参考股本</caption>
        <thead>
          <tr>
            <th scope="col">交易日</th>
            <th scope="col">股数</th>
            <th scope="col">较前一日</th>
          </tr>
        </thead>
        <tbody>
          {points.map(({ date, count }, i) => {
            const before = points[i + 1]
            const delta = before ? count - before.count : undefined
            return (
              <tr key={date}>
                <th scope="row">
                  <time dateTime={date}>{date}</time>
                </th>
                <td>{count.toLocaleString('en-US')}</td>
                <td>
                  {delta === undefined
                    ? '—'
                    : delta === 0
                      ? '持平'
                      : (delta > 0 ? '+' : '') + delta.toLocaleString('en-US')}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>
        按来源记录的交易日对照，不代表收盘股本或变更生效日。股数差异不能单独证明增发、回购或拆股。
      </p>
    </div>
  )
}
