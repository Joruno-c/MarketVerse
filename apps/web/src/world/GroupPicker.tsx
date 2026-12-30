import { StockNotice, stockProblem, type StockMessage } from './StockNotice'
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
import type { Listing } from '../guideQuote'
import { checkGuideGroup, localGroupPreview, maxCodeText } from './stockCodeList'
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
  suggestion,
  book,
  close,
  choose,
}: {
  name: string
  suggestion?: readonly Listing[]
  book: StockBook
  close: () => void
  choose: (q: Quote) => void
}) {
  const [draft, review] = useState(suggestion)
  const [query, setQuery] = useState(() => suggestion?.map((s) => s.symbol).join('，') ?? '')
  const [items, pick] = useState<WorldItem[]>([])
  const [busy, setBusy] = useState(false)
  const [message, tell] = useState<StockMessage>('')
  const [oversize, blockPaste] = useState(false)
  const [results, show] = useState<GroupOutcome[]>()
  const request = useRef<AbortController | undefined>(undefined)
  const search = useRef<HTMLInputElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (results) first.current?.focus({ preventScroll: true })
  }, [results])
  const directory = book.directory
  const preview = useMemo(() => localGroupPreview(directory.ordered), [directory])
  const parsed = useMemo(() => {
    const result = preview(query, items)
    return draft ? checkGuideGroup(draft, result) : result
  }, [preview, query, items, draft])
  // A company name may contain spaces or punctuation. Keep single-name
  // search available when no exact list matches that text.
  const select = useMemo(
    () =>
      parsed?.items || query.length > maxCodeText
        ? undefined
        : stockSearch(directory, { order: 'stable', query, sector: '', scope: '全部', stars: [] }),
    [directory, query, parsed],
  )
  const candidates = useMemo(() => {
    const rows: WorldItem[] = []
    if (!select) return rows
    for (const item of select(book))
      if (groupEligible(item)) {
        rows.push(item)
        if (rows.length === 21) break
      }
    return rows
  }, [book, select])
  const batch = oversize
    ? { error: '粘贴内容过长，未添加。请只粘贴 2 至 5 个代码。', items: undefined }
    : !draft && parsed?.error && candidates.length
      ? undefined
      : parsed
  const count = items.length
  function update(value: string) {
    review(undefined)
    blockPaste(false)
    tell('')
    setQuery(value)
    if (scroll.current) scroll.current.scrollTop = 0
  }
  function addList() {
    if (request.current || !batch?.items) return
    pick([...items, ...batch.items])
    update('')
    search.current?.focus()
  }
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
    if (request.current || batch || count < 2 || count > 5) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    tell('')
    try {
      const next = await stockGroupSnapshot(items, controller.signal)
      if (!controller.signal.aborted) show(next)
    } catch (e) {
      if (!controller.signal.aborted)
        tell(stockProblem(e, '暂未取得日线，请稍后再试。已保留原报价。'))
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
              <span>勾选或粘贴 2 至 5 个代码</span>
            )}
          </div>
          <label className="sg-lookup">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="搜索待查股票"
              autoComplete="off"
              placeholder="名称或代码，多只用逗号分隔"
              ref={search}
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint={batch?.items ? 'done' : 'search'}
              aria-invalid={!!batch?.error}
              aria-describedby={batch ? 'sg-local' : undefined}
              disabled={busy}
              value={query}
              onPaste={(e) => {
                // Single-line inputs discard newlines. Preserve the boundaries
                // of cells copied from a sheet without reading other clipboard data.
                const value = e.clipboardData.getData('text/plain')
                if (!value) return
                const input = e.currentTarget
                const start = input.selectionStart ?? 0,
                  end = input.selectionEnd ?? start
                if (query.length - end + start + value.length > maxCodeText) {
                  e.preventDefault()
                  update('')
                  blockPaste(true)
                  return
                }
                if (!/[\r\n\t]/.test(value)) return
                e.preventDefault()
                const flat = value.trim().replace(/[\r\n\t]+/g, '，')
                update(query.slice(0, start) + flat + query.slice(end))
                requestAnimationFrame(() =>
                  input.setSelectionRange(start + flat.length, start + flat.length),
                )
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault()
                  addList()
                }
              }}
              onChange={(e) => update(e.target.value)}
            />
          </label>
          {batch ? (
            <div className="sg-review">
              {batch.error ? (
                <div className="sg-confirm">
                  <p id="sg-local" role="alert">
                    {batch.error}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      update('')
                      search.current?.focus()
                    }}
                  >
                    清空输入
                  </button>
                </div>
              ) : (
                <>
                  <div className="sg-confirm">
                    <span id="sg-local" role="status">
                      本机核对 · {batch.items?.length} 只
                    </span>
                    <button type="button" onClick={addList} disabled={busy}>
                      添加 {batch.items?.length} 只
                    </button>
                  </div>
                  <ol aria-label="待添加的股票">
                    {batch.items?.map((i) => (
                      <li key={i.id}>
                        <b>{i.symbol}</b>
                        <span title={i.name}>{i.name}</span>
                        <small>
                          {i.exchange} · {i.currency}
                        </small>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          ) : (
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
          )}
          <p className="sg-note">
            只向 AShareAPI 发送所选代码。日线约 5 分钟更新，可能延迟。每分钟最多查询两次。
          </p>
          {message && (
            <p role="alert">
              <StockNotice text={message} />
            </p>
          )}
          <div className="sg-actions">
            <button onClick={leave}>{busy ? '停止查询' : '取消'}</button>
            <button
              className="sg-go"
              disabled={busy || !!batch || count < 2}
              onClick={() => void send()}
            >
              {busy ? '核对中…' : count ? '查询 ' + count + ' 只' : '查询日线'}
            </button>
          </div>
        </>
      )}
    </Modal>,
    document.body,
  )
}
