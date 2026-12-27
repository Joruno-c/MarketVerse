import { useState } from 'react'
import { phoneBuild } from '../phone/runtime'
import { ArrowUpRight, CalendarDays, ChevronRight, Landmark } from 'lucide-react'
import type { DisclosureSource, Quote } from '@marketverse/shared'
import { Modal } from '../Controls'
import {
  creditPossible,
  retryPublic,
  upcomingPreview,
  usePublicSelection,
  type Offer,
} from './data'
import './corporate.css'

function Source({ source }: { source: DisclosureSource }) {
  if (source.local) return <span>{source.provider}</span>
  return (
    <a href={source.href} target="_blank" rel="noreferrer">
      {source.provider}
      <ArrowUpRight size={12} />
    </a>
  )
}
function count(n: number) {
  return n.toLocaleString('zh-CN')
}
function shares(n: number, unit: string, precision?: number) {
  if (precision === 1000000) return '约 ' + (n / 100000000).toFixed(2) + ' 亿' + unit
  if (precision === 100) return '约 ' + (n / 10000).toFixed(2) + ' 万' + unit
  return (precision ? '约 ' : '') + count(n) + ' ' + unit
}
export function CorporateCard({
  q,
  market,
  east = q.source.includes('东方财富'),
  local = false,
  onReceive,
}: {
  q: Quote
  market: boolean
  east?: boolean
  local?: boolean
  onReceive?: (offer: Offer) => void
}) {
  const [open, show] = useState(false)
  const record = usePublicSelection(q, market, east, local)
  if (
    phoneBuild ||
    q.mode === 'demo' ||
    !['stock', 'etf'].includes(q.kind) ||
    (!market && !record?.data)
  )
    return null
  const data = record?.data
  const preview = data && upcomingPreview(data)
  const c = data?.capital
  const a = c?.activity
  const historical = c && data && Date.parse(data.checkedAt) - Date.parse(c.date) > 400 * 86400000
  const fund = q.kind === 'etf'
  const title = fund ? '份额与分红' : '股本与分红'
  const titleCount = !record
    ? '读取中…'
    : record.error
      ? '暂不可用'
      : c
        ? historical
          ? '历史 · ' + c.date
          : (c.asOf === 'filing' ? '披露 ' : '') + shares(c.total, c.unit, c.precision)
        : fund
          ? '份额暂缺'
          : '股本暂缺'
  return (
    <>
      <button
        className="corp-open"
        type="button"
        data-testid="corporate"
        onClick={() => show(true)}
      >
        <Landmark size={14} />
        <b>{title}</b>
        <span>{titleCount}</span>
        <ChevronRight size={13} />
      </button>
      {open && (
        <Modal title={q.symbol + ' · ' + title} close={() => show(false)}>
          <section className="corp" data-testid="corporate-details">
            {!record && <p role="status">正在读取公开数据…</p>}
            {record?.error && (
              <p role="status">
                暂时无法读取公开数据。
                {market && (
                  <button
                    type="button"
                    className="outline-btn"
                    onClick={() => retryPublic(q, east, local)}
                  >
                    重试
                  </button>
                )}
              </p>
            )}
            {data && (
              <>
                {data.localFile && (
                  <div>
                    <p>
                      {data.localFile === 'disabled'
                        ? '如需查看本机股本和分红，请在网关配置 CORPORATE_FILE。'
                        : data.localFile === 'invalid'
                          ? '本机 CSV 无法读取或校验失败，已整份忽略。请核对配置、格式与交易日。'
                          : data.localFile === 'matched'
                            ? '已采用本机 CSV。股本和分红分别注明来源。'
                            : '本机 CSV 中没有该资产的完整代码。'}
                    </p>
                    {market && (
                      <button
                        type="button"
                        className="outline-btn"
                        onClick={() => retryPublic(q, east, local)}
                      >
                        重新读取本机资料
                      </button>
                    )}
                  </div>
                )}
                <div className="corp-title">
                  <b>
                    <Landmark size={15} />
                    {fund ? '基金份额' : '股本结构'}
                  </b>
                  {c && <Source source={c.source} />}
                </div>
                {c && (
                  <div className="corp-count">
                    {historical && <p>此数据距查询日已超过 400 天，仅作历史参考。</p>}
                    <small>
                      {c.date} ·{' '}
                      {c.asOf === 'quote'
                        ? '行情快照'
                        : c.asOf === 'daily'
                          ? '本机日终数据'
                          : c.asOf === 'report'
                            ? '交易所报表日期'
                            : c.asOf === 'filing'
                              ? '发行人披露的股本日期'
                              : '资料更新日，股本生效日未知'}
                    </small>
                    <div>
                      {fund
                        ? '总份额'
                        : c.asOf === 'filing'
                          ? '披露股数'
                          : c.asOf === 'report'
                            ? 'A 股总股本'
                            : '总股本'}
                      <strong>{shares(c.total, c.unit, c.precision)}</strong>
                    </div>
                    {c.asOf === 'filing' && (
                      <p>
                        按发行人申报口径列示，可能涉及多个股类或境外普通股，不能当作该代码的流通股或
                        ADR 数量。
                      </p>
                    )}
                    {c.source.provider === 'Quotelinks · SEC' && (
                      <p>来自 Quotelinks，仅限本机个人非商业研究，请勿转发数据。</p>
                    )}
                    {c.source.provider === '深圳证券交易所' && (
                      <p>
                        {fund
                          ? '在交易所官网的「产品目录 → ETF 列表」核对当前规模。交易日晚间的份额仅供参考，以次日早间更新为准。'
                          : '在交易所官网的「产品目录 → 股票列表」核对此 A 股代码的总股本和流通股本。'}
                      </p>
                    )}
                    {c.float && (
                      <div>
                        流通股本<strong>{shares(c.float, c.unit, c.precision)}</strong>
                      </div>
                    )}
                    {c.precision ? (
                      <p>
                        按交易所公布精度显示，每档 {count(c.precision)} {c.unit}
                        。约数不参与换手率计算。
                      </p>
                    ) : a ? (
                      <p>
                        {c.asOf === 'daily' ? '日终' : '截至 ' + a.timestamp.slice(11, 19) + ' UTC'}
                        ，累计成交 {count(a.volume)} {c.unit}
                        {a.scale === 100 ? '（原始手数 × 100）' : ''}。换手按同一快照的
                        {fund ? '总份额' : a.denominator === 'total' ? '总股本' : '流通股本'}
                        计算。仅在交易日与报价一致且时效符合要求时显示。
                      </p>
                    ) : (
                      <p>没有可核验的同期成交量。不会与其他来源的成交量拼接。</p>
                    )}
                  </div>
                )}
                <div className="corp-title">
                  <b>
                    <CalendarDays size={15} />
                    现金分红
                  </b>
                  {data.dividendSource && <Source source={data.dividendSource} />}
                </div>
                <p>
                  日期按交易所当地日历显示。单位金额仅供核对，税费、汇兑和实际到账以券商流水为准。
                  {market ? '持有该证券时，可在个人城市的「记录交易」中选择股息及来源。' : ''}
                </p>
                {data.dividendSource?.provider === 'SmarterDividends' && (
                  <p>
                    数据来自{' '}
                    <a href="https://smarterdividends.com" target="_blank" rel="noreferrer">
                      SmarterDividends
                    </a>
                    ，截至 {data.dividendSource.asOf}。仅列最近一次已除息记录，来源没有标明币种。
                  </p>
                )}
                {preview && (
                  <div className="corp-count" data-testid="dividend-preview">
                    <b>预期日历 · 待确认</b>
                    <small>
                      预计除息 {preview.exDate}
                      {preview.payDate && '　预计派发 ' + preview.payDate}
                    </small>
                    <p>日期可能变化，请核对发行人公告。此提示没有确认金额，不能关联到账。</p>
                  </div>
                )}
                {!!data.dividends.length && (
                  <ul className="corp-rows">
                    {data.dividends.map((n) => {
                      const due = creditPossible(n)
                      return (
                        <li key={n.exDate}>
                          <div>
                            <b>{n.exDate} 除息</b>
                            <strong>
                              {n.perUnit} {n.currency ?? '（币种未列）'} /{' '}
                              {n.adr ? 'ADR' : fund ? '份' : '股'}
                            </strong>
                          </div>
                          <small>
                            {n.announced && '公告 ' + n.announced + '　'}
                            {n.recordDate && '登记 ' + n.recordDate + '　'}
                            {n.payDate ? '派发 ' + n.payDate : '派发日未提供'}
                          </small>
                          {n.alternate && (
                            <small>来源另列其他币种或折算金额。请核对原始公告。</small>
                          )}
                          {!due ? (
                            <small>
                              尚未到
                              {n.payDate
                                ? '派发'
                                : n.recordDate && n.recordDate > n.exDate
                                  ? '登记'
                                  : '除息'}
                              日
                            </small>
                          ) : (
                            onReceive && (
                              <button
                                className="outline-btn"
                                type="button"
                                onClick={() => {
                                  show(false)
                                  onReceive(n)
                                }}
                              >
                                核对到账
                              </button>
                            )
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
                {data.notes.map((item) => (
                  <p key={item}>{item}</p>
                ))}
                <p>
                  查询于 {data.checkedAt.slice(0, 10)} {data.checkedAt.slice(11, 19)}{' '}
                  UTC。仅显示本页读取的公开资料，不会自动入账。
                </p>
              </>
            )}
          </section>
        </Modal>
      )}
    </>
  )
}
