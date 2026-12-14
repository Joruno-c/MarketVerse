import { supplyFilters, supplySummary } from './supply'
import type { Batch } from './useDirectoryBatch'
import type { EventBook } from './marketEvents'
import type { FilingControl } from './FilingPanel'
import { useMemo } from 'react'
import type { WorldItem } from '@marketverse/shared'
import { ChevronRight } from 'lucide-react'
import { classRows, quoteCoverage, type PriceFilter } from './coverage'
import { usePrefs } from '../state'
import { gapLabels } from './usGap'

function Automatic({ type, close }: { type: 'autoFilings' | 'autoEvents'; close: () => void }) {
  const enabled = usePrefs((s) => s[type] === true)
  const set = usePrefs((s) => s.set)
  const calendar = type === 'autoEvents'
  return (
    <label className="at-auto">
      <input
        type="checkbox"
        checked={enabled}
        data-testid={type}
        onChange={(e) => {
          if (e.target.checked) set({ [type]: true })
          else close()
        }}
      />
      <span>
        {calendar ? '自动读取三地分红日历' : '自动读取美股财报股本'}
        <small>本机记住选择 · 打开公开版图时读取，首次约 {calendar ? '40' : '12'} MB</small>
      </span>
    </label>
  )
}

const count = (n: number) => n.toLocaleString('en-US')
export function PriceCoverage({
  items,
  open,
  filings,
  events,
}: {
  events?: Batch<EventBook>
  filings?: FilingControl
  items: WorldItem[]
  open: (id: PriceFilter) => void
}) {
  const {
    rows,
    gaps,
    shares,
    bseShares,
    periods,
    notices,
    terms,
    comparable,
    changed,
    stocks,
    stocksPriced,
    withPrice,
    themes,
    noVolume,
    priorTrade,
    bjArchive,
    outsideRange,
  } = useMemo(() => quoteCoverage(items), [items])
  const supplies = useMemo(() => supplySummary(items), [items])
  const groups = useMemo(() => classRows(items), [items])
  if (!items.length) return null
  const row = (id: PriceFilter, label: string, detail: string, n: number) => (
    <button key={id} data-testid={'review-' + id} onClick={() => open(id)}>
      <div>
        <strong>{label}</strong>
        <small>{detail}</small>
      </div>
      <b>{count(n)}</b>
      <ChevronRight size={15} />
    </button>
  )
  const percent = (withPrice / items.length) * 100
  return (
    <section className="at-audit" aria-label="本批报价覆盖" data-testid="atlas-audit">
      <div className="at-audit-top">
        <div>
          <strong>本批报价覆盖率</strong>
          <small>
            {count(withPrice)} / {count(items.length)} 项
            {items[0].exchange === 'KRAKEN' ? '，仅本交易所美元现货' : '，含交易日参考价'}
          </small>
        </div>
        <b>{withPrice < items.length && percent > 99.9 ? '>99.9' : percent.toFixed(1)}%</b>
      </div>
      <div className="at-meter" aria-hidden="true">
        <i style={{ width: percent + '%' }} />
      </div>
      {stocks > 0 && (
        <small>
          其中股票类有价 {count(stocksPriced)} / {count(stocks)} 项
        </small>
      )}
      {shares > 0 && (
        <small>
          另有 {count(shares)} 项股票提供
          {bseShares || items.some((i) => i.referenceShares?.source === 'Tushare')
            ? ''
            : '市值口径'}
          参考股本
        </small>
      )}
      <div className="at-audit-caption">
        按来源查看目录 · {items[0].market === 'CRYPTO' ? 'UTC 日期' : '当地交易日期'}
      </div>
      {rows.map(({ id, label, n, oldest, newest }) => (
        <button
          key={id}
          className={id === 'missing' ? 'missing' : ''}
          onClick={() => open(id)}
          data-testid={id === 'missing' ? 'review-missing' : 'review-source'}
        >
          <div>
            <strong>{label}</strong>
            {oldest ? (
              <small>
                {oldest}
                {oldest === newest ? '' : ' 至 ' + newest}
              </small>
            ) : (
              <small>保留地块，楼高不代表价格</small>
            )}
          </div>
          <b>{count(n)}</b>
          <ChevronRight size={15} />
        </button>
      ))}
      {periods > 0 &&
        row('cryptoMoves', '多周期涨跌', '同一快照的 1 小时、24 小时和 7 天涨跌幅', periods)}
      {supplies.length > 0 && (
        <details className="at-gap" data-testid="supply-audit">
          <summary>代币供应 · {count(supplies[0].n)} 项有资料</summary>
          <small>CoinLore 目录快照 · 筛选条件可重叠。点选后查看数量，缺价的项目也可查。</small>
          {supplies.map(({ key, n }) => row(key, supplyFilters[key][0], supplyFilters[key][1], n))}
        </details>
      )}
      {gaps.length > 0 && (
        <details className="at-gap" data-testid="gap-reasons">
          <summary>美股缺价原因 · {count(gaps.reduce((sum, g) => sum + g.n, 0))} 项</summary>
          <small>按同一交易日的公开快照核对，每项仅列一条原因。无法据此推断停牌或退市。</small>
          {gaps.map(({ reason, n }) =>
            row(`gap:${reason}`, gapLabels[reason][0], gapLabels[reason][1], n),
          )}
        </details>
      )}
      {bjArchive > 0 &&
        row('bjArchive', '北交所 · 有历史收盘', '本批仍缺价，历史数据不参与估值', bjArchive)}
      {(noVolume > 0 || outsideRange > 0) && (
        <>
          <div className="at-audit-caption">其中有来源记录的缺价项 · 不参与估值</div>
          {items.some((i) => i.hkIndication?.archive) && (
            <small>上一交易日历史资料，来源尚未发布本交易日的整市记录。</small>
          )}
          {priorTrade > 0 &&
            row(
              'priorTrade',
              '此前有成交的交易日',
              '前六个交易日内的历史记录 · 仍属缺价',
              priorTrade,
            )}
          {noVolume > 0 && (
            <button className="missing" data-testid="review-zero" onClick={() => open('noVolume')}>
              <div>
                <strong>当日成交量为零</strong>
                <small>无法确认是否停牌</small>
              </div>
              <b>{count(noVolume)}</b>
              <ChevronRight size={15} />
            </button>
          )}
          {outsideRange > 0 && (
            <button
              className="missing"
              data-testid="review-range"
              onClick={() => open('outsideRange')}
            >
              <div>
                <strong>来源价格超出当日区间</strong>
                <small>仅供核对原始数值</small>
              </div>
              <b>{count(outsideRange)}</b>
              <ChevronRight size={15} />
            </button>
          )}
        </>
      )}
      {!!(notices || terms) && (
        <>
          <div className="at-audit-caption">按证券说明查看目录</div>
          {notices > 0 &&
            row('nasdaqStatus', '纳斯达克状态提示', '按目录日期查看持续上市与申报等提示', notices)}
          {terms > 0 && row('usNonCommon', '特殊份额和结构化证券', '旧编号保留 · 仅供查阅', terms)}
        </>
      )}
      {events && shares > 0 && (
        <>
          <div className="at-audit-caption">按分红记录查看目录</div>
          <Automatic type="autoEvents" close={events.close} />
          {events.value ? (
            <>
              <small>
                {events.value.asOf} · 已除息 {count(events.value.total)} 条，按股票计数
              </small>
              {row('events', '有除息记录', '近两年 · 每只最多 20 条', events.value.latest.size)}
              {events.value.recent > 0 &&
                row(
                  'recentEx',
                  '近 30 天除息',
                  events.value.since + ' 至 ' + events.value.asOf,
                  events.value.recent,
                )}
              {events.value.scheduled.size > 0 &&
                row(
                  'upcomingEx',
                  '未来 30 天除息',
                  '预计除息 · 明天至 ' + events.value.until,
                  events.value.scheduled.size,
                )}
              {events.value.upcoming > 0 &&
                row(
                  'upcomingPay',
                  '未来 30 天派发',
                  '已除息 · 明天至 ' + events.value.until,
                  events.value.upcoming,
                )}
              {events.value.gross > 0 &&
                row('grossCash', '有税前每股金额', '沪深现金分红 · 人民币', events.value.gross)}
              {events.value.reported > 0 &&
                row(
                  'reportedCash',
                  '有原币每股金额',
                  '美股、港股 · 税前或税后未说明',
                  events.value.reported,
                )}
              {events.value.special > 0 &&
                row(
                  'specialCash',
                  '有特别股息',
                  '只列特别股息金额，普通股息在详情另列',
                  events.value.special,
                )}
              {events.value.scrip > 0 &&
                row(
                  'scripChoice',
                  '可选择以股代息',
                  '港股 · 不推定股东作出的选择',
                  events.value.scrip,
                )}
              {events.value.distribution > 0 &&
                row(
                  'withShares',
                  '派现同时送股或转增',
                  '沪深 · 每十股送转数量另列',
                  events.value.distribution,
                )}
              <button data-testid="close-events" onClick={events.close}>
                <small>关闭整批分红日历</small>
              </button>
              <p>只列可核实记录。未列出不代表没有分红，派发日不能证明到账。</p>
            </>
          ) : (
            <>
              <button data-testid="load-events" onClick={events.load} disabled={events.loading}>
                <div>
                  <strong>
                    {events.loading
                      ? '正在核对整批分红…'
                      : events.error
                        ? '重新读取整批日历'
                        : '开启整批分红日历'}
                  </strong>
                  <small>三地共用表格 · 单次查阅在切换市场后结束</small>
                </div>
                <ChevronRight size={15} />
              </button>
              {events.error && <p role="status">{events.error}</p>}
            </>
          )}
        </>
      )}
      {!!(shares || filings) && (
        <>
          <div className="at-audit-caption">按股本资料查看目录 · 不限是否有报价</div>
          {shares > 0 &&
            row('referenceShares', '有参考股本', '按来源列示总股本或计算市值采用的股数', shares)}
          {bseShares > 0 &&
            row('bseShares', '北交所股本', '查看总股本、流通股本和流通占比', bseShares)}
          {comparable > 0 &&
            row('comparable', '股本可对照', '有连续两至三个交易日的记录', comparable)}
          {changed > 0 &&
            row('changed', '参考股数有变化', '仅表示观察值不同，不能据此判断增发或拆股', changed)}
          {filings && <Automatic type="autoFilings" close={filings.close} />}
          {filings &&
            (filings.reports ? (
              <>
                {filings.reports.size ? (
                  row(
                    'reported',
                    '有财报股本',
                    '同一份 10-K 或 10-Q 中有两项股数',
                    filings.reports.size,
                  )
                ) : (
                  <p>本批未取得可核实的股本记录。</p>
                )}
                {!!filings.different &&
                  row(
                    'issuedDifference',
                    '财报两数不同',
                    '已发行股数与发行在外股数不同',
                    filings.different,
                  )}
                <button onClick={filings.close} data-testid="close-filings">
                  <small>关闭财报股本</small>
                </button>
              </>
            ) : (
              <>
                <button
                  data-testid="load-filings"
                  disabled={filings.loading}
                  onClick={filings.load}
                >
                  <div>
                    <strong>
                      {filings.loading
                        ? '正在读取美股财报…'
                        : filings.error
                          ? '重新读取财报股本'
                          : '开启财报股本'}
                    </strong>
                    <small>首次约 12 MB · 整批读取，切换市场后关闭</small>
                  </div>
                  <ChevronRight size={15} />
                </button>
                {filings.error && <p role="status">{filings.error}</p>}
              </>
            ))}
        </>
      )}
      {groups.length > 0 && (
        <>
          <div className="at-audit-caption">按分类依据查看目录</div>
          {groups.map((g) => row(g.key, g.label, g.detail, g.n))}
        </>
      )}
      {themes > 0 && <p>有 {count(themes)} 项带有名称主题，不能据此判断实际用途或资产构成。</p>}
    </section>
  )
}
