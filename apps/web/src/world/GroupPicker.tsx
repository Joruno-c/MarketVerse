import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronRight, Plus, Search, X } from 'lucide-react'
import type { Quote, WorldItem } from '@marketverse/shared'
import { Modal } from '../Controls'
import { stockSearch } from './stockSearch'
import type { StockBook } from './stockBook'
import {
  gapReasons,
  groupEligible,
  sameListing,
  stockGroupSnapshot,
  type GroupOutcome,
} from './stockGroup'
import './stockGroup.css'

const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })

function Result({
  result,
  book,
  choose,
}: {
  result: GroupOutcome
  book: StockBook
  choose: (q: Quote) => void
}) {
  const { item } = result
  const active = sameListing(item, book.directory.listings.get(item.id))
  const row = active ? book.prices.get(item.id) : undefined
  const q = 'quote' in result ? result.quote : undefined
  const valid =
    q &&
    row &&
    q.source === row.source &&
    q.timestamp === row.timestamp &&
    q.price === row.price &&
    row.mode === 'delayed'
  const status = !active
    ? gapReasons.changed
    : 'reason' in result
      ? gapReasons[result.reason]
      : valid
        ? ''
        : '行情已更新，请返回行情表查看'
  const headline = (
    <span>
      <b>{item.symbol}</b>
      <small>{item.name}</small>
    </span>
  )
  if (!valid || !q || !row)
    return (
      <div className="sg-miss">
        {headline}
        <span>{status}</span>
      </div>
    )
  return (
    <button
      type="button"
      aria-label={'查看 ' + item.symbol + ' 的日线参考'}
      onClick={() => choose(row)}
    >
      {headline}
      <span>
        <strong>
          {money.format(q.price)} <small>{item.currency}</small>
        </strong>
        <small>
          {q.timestamp.slice(0, 10)} · {q.source.includes('盘中') ? '盘中参考' : '日线参考'}
          {'ignoredUnopened' in result && result.ignoredUnopened && ' · 跳过未开市的重复记录'}
        </small>
      </span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  )
}

export function GroupPicker({
  name,
  book,
  close,
  choose,
}: {
  name: string
  book: StockBook
  close: () => void
  choose: (q: Quote) => void
}) {
  const [query, setQuery] = useState('')
  const [items, pick] = useState<WorldItem[]>([])
  const [busy, setBusy] = useState(false)
  const [message, tell] = useState('')
  const [results, show] = useState<GroupOutcome[]>()
  const request = useRef<AbortController | undefined>(undefined)
  const scroll = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (results) first.current?.focus({ preventScroll: true })
  }, [results])
  const directory = book.directory
  const select = useMemo(
    () => stockSearch(directory, { order: 'stable', query, sector: '', scope: '全部', stars: [] }),
    [directory, query],
  )
  const candidates = useMemo(() => {
    const rows: WorldItem[] = []
    for (const item of select(book))
      if (groupEligible(item)) {
        rows.push(item)
        if (rows.length === 21) break
      }
    return rows
  }, [book, select])
  const count = items.length
  function toggle(item: WorldItem) {
    if (request.current) return
    tell('')
    if (items.some((i) => i.id === item.id)) pick(items.filter((i) => i.id !== item.id))
    else if (count < 5) {
      pick([...items, item])
      if (query) {
        setQuery('')
        if (scroll.current) scroll.current.scrollTop = 0
      }
    }
  }
  async function send() {
    if (request.current || count < 2 || count > 5) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    tell('')
    try {
      const next = await stockGroupSnapshot(items, controller.signal)
      if (!controller.signal.aborted) show(next)
    } catch (e) {
      if (!controller.signal.aborted)
        tell(
          e instanceof Error && e.name === 'Error'
            ? e.message
            : '暂未取得日线，请稍后再试。已保留原报价。',
        )
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false)
        request.current = undefined
      }
    }
  }
  const leave = () => {
    request.current?.abort()
    close()
  }
  return createPortal(
    <Modal title={name + ' · 多股查价'} close={leave} className="sg-panel">
      {results ? (
        <div className="sg-result">
          <p role="status">
            本次采用{' '}
            <b>
              {results.filter((x) => 'quote' in x).length} / {results.length}
            </b>{' '}
            只 · AShareAPI
          </p>
          <div className="sg-report">
            {results.map((r) => (
              <Result
                key={r.item.id}
                result={r}
                book={book}
                choose={(q) => {
                  leave()
                  choose(q)
                }}
              />
            ))}
          </div>
          <p>按交易日显示，盘中数据会变动。未采用的记录不覆盖原报价。</p>
          <div className="sg-actions">
            <button
              ref={first}
              onClick={() => {
                show(undefined)
                setQuery('')
              }}
            >
              调整选择
            </button>
            <button className="sg-go" onClick={leave}>
              返回行情表
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="sg-selection">
            <span aria-live="polite">
              已选 <b>{count} / 5</b>
            </span>
            {items.length ? (
              items.map((i) => (
                <button
                  key={i.id}
                  disabled={busy}
                  aria-label={'移除 ' + i.symbol}
                  onClick={() => toggle(i)}
                >
                  {i.symbol}
                  <X size={14} aria-hidden="true" />
                </button>
              ))
            ) : (
              <span>请选择 2 至 5 只股票</span>
            )}
          </div>
          <label className="sg-lookup">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="搜索待查股票"
              autoComplete="off"
              placeholder="代码或公司名称"
              disabled={busy}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                if (scroll.current) scroll.current.scrollTop = 0
              }}
            />
          </label>
          <div ref={scroll} className="sg-options" role="group" aria-label="可选股票">
            {candidates.slice(0, 20).map((i) => {
              const checked = items.some((x) => x.id === i.id)
              return (
                <button
                  key={i.id}
                  aria-pressed={checked}
                  title={i.name}
                  disabled={busy || (!checked && count === 5)}
                  onClick={() => toggle(i)}
                >
                  <b>{i.symbol}</b>
                  <span>{i.name}</span>
                  <small>{i.exchange}</small>
                  {checked ? (
                    <Check size={17} aria-hidden="true" />
                  ) : (
                    <Plus size={17} aria-hidden="true" />
                  )}
                </button>
              )
            })}
            {candidates.length > 20 ? (
              <p>仅显示前 20 项，输入代码可以缩小范围。</p>
            ) : !candidates.length ? (
              <p>未找到可查的股票，试试完整代码。</p>
            ) : null}
          </div>
          <p className="sg-note">
            只向 AShareAPI 发送所选代码，查询可能延迟的日线。每分钟最多查询两次。
          </p>
          {message && <p role="alert">{message}</p>}
          <div className="sg-actions">
            <button onClick={leave}>{busy ? '停止查询' : '取消'}</button>
            <button className="sg-go" disabled={busy || count < 2} onClick={() => void send()}>
              {busy ? '核对中…' : count ? '查询 ' + count + ' 只' : '查询日线'}
            </button>
          </div>
        </>
      )}
    </Modal>,
    document.body,
  )
}
