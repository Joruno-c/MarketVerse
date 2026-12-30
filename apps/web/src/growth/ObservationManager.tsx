import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { History, RefreshCw } from 'lucide-react'
import {
  anchorKey,
  anchorTradingDay,
  atlasAnchorPrefix,
  atlasObservations,
  atlasPreferenceKey,
  removeAtlasObservation,
  type AnchorRecord,
  type AtlasObservation,
} from '@marketverse/storage/anchors'
import { Modal } from '../Controls'
import { saveAtlasPreference, useMarkets } from './store'
import './observationManager.css'

const markets = { US: '美股', HK: '港股', CN: 'A 股', CRYPTO: '加密' }
const pageSize = 5
export const pauseWarning =
  '未能确认本机已暂停，其他页面或刷新后仍可能继续记录。请检查浏览器存储权限。'
// A two-decimal currency label can hide genuine changes in comparable prices.
const amount = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 10,
})
export const observationPrice = (n: number) =>
  n < 1e-6 || n >= 1e12 ? n.toPrecision(7) : amount.format(n)

function readLocal() {
  try {
    return atlasObservations(window.localStorage)
  } catch {
    return undefined
  }
}

function Observation({ record, ticker }: { record: AnchorRecord; ticker?: string }) {
  const [, kind, code] = record.id.split(':')
  const coin = record.exchange === 'COINLORE'
  const name = coin ? (ticker ? ticker + ' · ' : '') + '编号 ' + code : code.replaceAll('_', '$')
  return (
    <div className="obm-item">
      <div className="obm-name">
        <strong>{name}</strong>
        <span>
          {markets[record.market]} · {record.exchange} ·{' '}
          {kind === 'stock' ? '股票' : kind === 'etf' ? 'ETF' : '现货'} · {record.currency}
        </span>
      </div>
      <div className="obm-source">
        {record.source}
        {record.confirmations.length > 0 && ' · 已核对拆股 ' + record.confirmations.length + ' 次'}
      </div>
      <dl>
        <div>
          <dt>
            基准<span> · </span>
            <time>{anchorTradingDay(record, record.start.time)}</time>
          </dt>
          <dd>{observationPrice(record.start.price * record.start.factor)}</dd>
        </div>
        <div>
          <dt>
            最近可信<span> · </span>
            <time>{anchorTradingDay(record, record.last.time)}</time>
          </dt>
          <dd>{observationPrice(record.last.price * record.last.factor)}</dd>
        </div>
      </dl>
    </div>
  )
}

type ChooseMode = (next: boolean) => boolean
function Manager({ setLongTerm }: { setLongTerm: ChooseMode }) {
  // CoinLore ids are stable numeric references. Only attach a ticker from
  // the open street. Never fetch a directory or persist names for the manager.
  const live = useMarkets()
  const [tickers] = useState(
    () => new Map(Array.from(live.values(), ({ quote }) => [quote.id, quote.symbol])),
  )
  const [data, setData] = useState(readLocal)
  const [query, search] = useState('')
  const [page, jump] = useState(0)
  const [pending, choose] = useState<AtlasObservation>()
  const [message, announce] = useState('')
  const [stale, markStale] = useState(false)
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!data) return []
    if (!term) return data.rows
    return data.rows.filter(({ record: r }) =>
      [
        r.id.replaceAll('_', '$'),
        r.source,
        r.market,
        markets[r.market],
        tickers.get(r.id) ?? '',
      ].some((value) => value.toLowerCase().includes(term)),
    )
  }, [data, query, tickers])
  const pages = Math.ceil(matches.length / pageSize)
  const current = Math.max(0, Math.min(page, pages - 1))
  const rows = matches.slice(current * pageSize, (current + 1) * pageSize)

  useEffect(() => {
    // Avoid rescanning storage on every quote in another tab. A review must
    // always refer to a stable snapshot and cannot survive external changes.
    function invalidate(event: StorageEvent) {
      if (
        event.key === null ||
        event.key === atlasPreferenceKey ||
        event.key.startsWith(atlasAnchorPrefix)
      )
        markStale(true)
    }
    window.addEventListener('storage', invalidate)
    return () => window.removeEventListener('storage', invalidate)
  }, [])

  function refresh(notice = '') {
    choose(undefined)
    setData(readLocal())
    announce(notice)
    markStale(false)
  }
  function remove(item: AtlasObservation) {
    try {
      const result = removeAtlasObservation(item, window.localStorage)
      refresh(
        result === 'removed'
          ? '已移除这条版图观察。'
          : result === 'active'
            ? '观察模式已变更，请先暂停记录。'
            : '这条记录已变更，未移除。请重新核对。',
      )
    } catch {
      refresh('无法确认移除结果，请检查浏览器存储权限并刷新。')
    }
  }
  if (!data)
    return (
      <div className="obm">
        <p role="alert">无法读取本机观察，请检查浏览器存储权限。</p>
        <button type="button" onClick={() => refresh()}>
          重新读取
        </button>
      </div>
    )
  if (pending)
    return (
      <div className="obm">
        <h3>移除这条版图观察？</h3>
        <Observation record={pending.record} ticker={tickers.get(pending.record.id)} />
        <p>
          仅移除这项资产在上述来源的基准、最近可信价、历史高点和拆股核对记录。此操作无法撤销。
          再次开启长期观察并浏览该资产时，将从首笔可信报价重新起算。
        </p>
        <p>其他来源、精选市场、个人账本和已分享的城市均不受影响。</p>
        {stale && (
          <p className="obm-notice" role="alert">
            其他页面已更改观察，请返回列表重新核对。
          </p>
        )}
        <div className="obm-actions">
          <button type="button" autoFocus onClick={() => (stale ? refresh() : choose(undefined))}>
            {stale ? '刷新列表' : '取消'}
          </button>
          <button
            type="button"
            className="obm-remove"
            disabled={stale}
            onClick={() => remove(pending)}
          >
            确认移除
          </button>
        </div>
      </div>
    )
  return (
    <div className="obm">
      <div className="obm-controls">
        <strong>已保存 {data.rows.length} 条</strong>
        <span>
          {data.unknownPreference ? '模式未知' : data.active ? '本机已开启长期观察' : '仅本次会话'}
        </span>
        <button type="button" onClick={() => refresh()}>
          <RefreshCw size={14} />
          刷新列表
        </button>
      </div>
      <p>
        仅保存在此浏览器中，按资产和来源分别记录。以下是已保存的可比价格，日期按市场交易日显示，加密资产按
        UTC。
      </p>
      {data.active && (
        <div className="obm-pause">
          <span>移除前请先暂停此浏览器内各版图页面的长期记录。原基准将保留。</span>
          <button
            type="button"
            onClick={() => refresh(setLongTerm(false) ? '已暂停长期记录。' : pauseWarning)}
          >
            切回本次会话
          </button>
        </div>
      )}
      {data.unknownPreference && (
        <p className="obm-notice">观察模式无法识别，已保留原数据并停用移除功能。</p>
      )}
      {data.invalid > 0 && (
        <p className="obm-notice">
          另有 {data.invalid} 条记录未通过校验，已保留原数据，不展示内容或提供移除操作。
        </p>
      )}
      <div role="status" className={stale ? 'obm-notice' : 'obm-message'}>
        {stale ? '其他页面已更改观察，请刷新列表。' : message}
      </div>
      {data.rows.length ? (
        <>
          <input
            type="search"
            autoComplete="off"
            spellCheck={false}
            aria-label="搜索本机观察"
            placeholder="搜索代码、市场或来源"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              jump(0)
              announce('')
            }}
          />
          {!matches.length && <p>未找到匹配的观察记录。</p>}
          <ul>
            {rows.map((item) => (
              <li key={anchorKey(item.record, 'atlas')}>
                <Observation record={item.record} ticker={tickers.get(item.record.id)} />
                {!data.active && !data.unknownPreference && (
                  <button
                    type="button"
                    disabled={stale}
                    aria-label={'移除 ' + item.record.id + ' · ' + item.record.source}
                    onClick={() => choose(item)}
                  >
                    移除
                  </button>
                )}
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="obm-pages">
              <button type="button" disabled={current === 0} onClick={() => jump(current - 1)}>
                上一页
              </button>
              <span aria-live="polite">
                {current + 1} / {pages} 页 · {matches.length} 条
              </span>
              <button
                type="button"
                disabled={current + 1 === pages}
                onClick={() => jump(current + 1)}
              >
                下一页
              </button>
            </div>
          )}
        </>
      ) : (
        <p>还没有可展示的观察。进入街区，选中资产并开启长期观察后，首笔可信报价将成为基准。</p>
      )}
    </div>
  )
}

export function ObservationManager({
  setLongTerm = saveAtlasPreference,
}: {
  setLongTerm?: ChooseMode
}) {
  const [open, show] = useState(false)
  return (
    <>
      <button
        type="button"
        className="obm-open"
        data-testid="atlas-manage"
        aria-haspopup="dialog"
        onClick={() => show(true)}
      >
        <History size={15} />
        管理本机观察
      </button>
      {open &&
        createPortal(
          <Modal title="版图 · 本机观察" close={() => show(false)}>
            <Manager setLongTerm={setLongTerm} />
          </Modal>,
          document.body,
        )}
    </>
  )
}
