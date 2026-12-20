import { directions } from './breadth'
import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown, ChevronRight, Search, Star } from 'lucide-react'
import { dateOnly, type Market, type Quote } from '@marketverse/shared'
import { BrandMark } from './Controls'
import { cities, compact, money, pct, sign, unit, usePrefs } from './state'
import { filterQuotes, sortQuotes, type QuoteSort } from './quoteTable'
import { hkVendorFor } from './hkQuotes'
import './quoteTable.css'

type Scope = { rows: Quote[]; real: boolean }

export function MarketBreadth({ rows, real, open }: Scope & { open: () => void }) {
  const { up, flat, down, known } = directions(rows)
  if (!rows.length) return null
  return (
    <button
      className="market-breadth"
      data-testid="market-breadth"
      onClick={open}
      aria-haspopup="dialog"
      title="按当前行业查看涨跌排行，仅统计有涨跌幅的报价"
    >
      <small>
        {real ? (rows.some((q) => q.worldQuote) ? '涨跌' : '精选') : '模拟'} {known}/{rows.length}
      </small>
      {known ? (
        <div className="breadth-stats">
          <div>
            <b className="up">涨 {up}</b>
            <b>平 {flat}</b>
            <b className="down">跌 {down}</b>
          </div>
          <div aria-hidden="true">
            {up > 0 && <i className="up" style={{ flex: up }} />}
            {flat > 0 && <i style={{ flex: flat }} />}
            {down > 0 && <i className="down" style={{ flex: down }} />}
          </div>
        </div>
      ) : (
        '暂无涨跌幅'
      )}
      <ChevronRight size={14} />
    </button>
  )
}

const columns: [QuoteSort, string][] = [
  ['symbol', '代码 / 名称'],
  ['price', '价格'],
  ['change', '涨跌幅'],
  ['volume', '成交量'],
  ['marketCap', '市值'],
]
const views = ['全部行情', '涨幅优先', '跌幅优先'] as const
type View = (typeof views)[number]

function QuoteLine({
  q,
  selected,
  starred,
  choose,
}: {
  q: Quote
  selected: boolean
  starred: boolean
  choose: (q: Quote) => void
}) {
  const daily = dateOnly(q.source) || hkVendorFor(q) === 'tushare'
  const stamp = q.timestamp.slice(0, 10)
  function toggleStar() {
    const { stars, set } = usePrefs.getState()
    set({ stars: stars.includes(q.id) ? stars.filter((id) => id !== q.id) : [...stars, q.id] })
  }
  return (
    <tr data-selected={selected} data-symbol={q.symbol} onClick={() => choose(q)}>
      <td>
        <button
          className="qt-favorite"
          aria-label={(starred ? '取消自选 ' : '加入自选 ') + q.symbol}
          aria-pressed={starred}
          onClick={(e) => {
            e.stopPropagation()
            toggleStar()
          }}
        >
          <Star size={16} fill={starred ? 'currentColor' : 'none'} />
        </button>
      </td>
      <th scope="row">
        <button
          className="qt-asset"
          onClick={(e) => {
            e.stopPropagation()
            choose(q)
          }}
          title={q.name + ' · ' + q.sector}
        >
          <BrandMark q={q} />
          <span>
            <strong>{q.symbol}</strong>
            <small>{q.name}</small>
          </span>
        </button>
      </th>
      <td className="qt-price">
        {unit(q)}
        {money(q.price)}
      </td>
      <td className="qt-change">
        <b className={sign(q.change)}>{pct(q.change)}</b>
      </td>
      <td>{Number.isFinite(q.volume) ? compact(q.volume) : '—'}</td>
      <td>
        {q.marketCap !== undefined && Number.isFinite(q.marketCap)
          ? unit(q) + compact(q.marketCap)
          : '—'}
      </td>
      <td>
        <time dateTime={daily ? stamp : q.timestamp}>
          {stamp}
          {!daily && <small>{q.timestamp.slice(11, 19)}</small>}
        </time>
      </td>
    </tr>
  )
}

export function QuoteRanking({
  rows,
  real,
  market,
  sector,
  choose,
  ranking,
  selected,
}: Scope & {
  market: Market
  sector: string
  choose: (q: Quote) => void
  ranking: boolean
  selected: string
}) {
  const [view, setView] = useState<View>(ranking ? '涨幅优先' : '全部行情')
  const [query, search] = useState('')
  const [onlyStars, limit] = useState(false)
  const stars = usePrefs((state) => state.stars)
  const [sort, setSort] = useState<{ key: QuoteSort; ascending: boolean }>({
    key: 'change',
    ascending: false,
  })
  const list = useRef<HTMLDivElement>(null)
  const filtered = filterQuotes(rows, query, stars, onlyStars)
  const { up, flat, down, known } = directions(filtered)
  const all = view === '全部行情'
  const visible = sortQuotes(
    all ? filtered : filtered.filter((q) => Number.isFinite(q.change)),
    sort.key,
    sort.ascending,
  )
  const [offset, setOffset] = useState(0)
  const page = Math.max(0, Math.min(offset, Math.ceil(visible.length / 50) - 1))
  const mixed = rows.some((q) => q.worldQuote)
  const sample = rows[0]
  const daily = sample && hkVendorFor(sample) === 'tushare'
  const kind = !real
    ? '模拟行情'
    : !sample
      ? '暂无有效报价'
      : daily
        ? '收盘行情'
        : sample.mode === 'live'
          ? '实时行情'
          : '延迟行情'
  const top = () => {
    setOffset(0)
    if (list.current) list.current.scrollTop = 0
  }
  function switchView(next: View) {
    setView(next)
    if (next !== '全部行情') setSort({ key: 'change', ascending: next === '跌幅优先' })
    top()
  }
  function changeOrder(key: QuoteSort) {
    const ascending = key === sort.key ? !sort.ascending : key === 'symbol'
    setSort({ key, ascending })
    if (!all) setView(key !== 'change' ? '全部行情' : ascending ? '跌幅优先' : '涨幅优先')
    top()
  }
  return (
    <section className="quote-ranking" data-testid="quote-ranking">
      <div className="qt-scope">
        <strong>
          {cities[market][0]} · {sector}
        </strong>
        <span>
          {mixed ? '全市场有价股票 · 按各自报价时间统计' : kind}
          {!mixed && sample && real && ' · ' + sample.source}
        </span>
      </div>
      <div className="qt-tools">
        <div className="rank-order" role="group" aria-label="选择行情范围">
          {views.map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => switchView(v)}>
              {v}
            </button>
          ))}
        </div>
        <label>
          <Search size={15} />
          <input
            type="search"
            placeholder="代码、名称或行业"
            aria-label="筛选行情表"
            value={query}
            onChange={(e) => {
              search(e.currentTarget.value)
              top()
            }}
          />
        </label>
        <button
          className="qt-stars"
          aria-pressed={onlyStars}
          onClick={() => {
            limit(!onlyStars)
            top()
          }}
        >
          <Star size={14} fill={onlyStars ? 'currentColor' : 'none'} />
          仅自选
        </button>
      </div>
      <div className="qt-summary">
        <span>{visible.length} 项</span>
        <b className="up">上涨 {up}</b>
        <span>平盘 {flat}</span>
        <b className="down">下跌 {down}</b>
        {known < filtered.length && (
          <span>
            有 {filtered.length - known} 项缺少涨跌幅{all ? '' : '，未计入排行'}
          </span>
        )}
      </div>
      <div className="qt-scroll" ref={list}>
        <table aria-label={cities[market][0] + sector + '行情'}>
          <thead>
            <tr>
              <th scope="col" aria-label="自选">
                <Star size={13} />
              </th>
              {columns.map(([key, label]) => {
                const sorted = sort.key === key
                const Icon = sorted ? (sort.ascending ? ArrowUp : ArrowDown) : ChevronsUpDown
                const text = key === 'change' && market === 'CRYPTO' && real ? '24h 涨跌幅' : label
                return (
                  <th
                    key={key}
                    scope="col"
                    aria-sort={sorted ? (sort.ascending ? 'ascending' : 'descending') : 'none'}
                  >
                    <button onClick={() => changeOrder(key)} aria-label={'按' + text + '排序'}>
                      {text}
                      <Icon size={13} />
                    </button>
                  </th>
                )
              })}
              <th scope="col">{mixed ? '交易日 / UTC' : daily ? '交易日' : '报价时间 UTC'}</th>
            </tr>
          </thead>
          <tbody>
            {visible.slice(page * 50, (page + 1) * 50).map((q) => (
              <QuoteLine
                key={q.id}
                q={q}
                selected={selected === q.id}
                starred={stars.includes(q.id)}
                choose={choose}
              />
            ))}
          </tbody>
        </table>
        {!visible.length && (
          <p className="qt-empty">
            {query.trim()
              ? '没有匹配的行情。'
              : onlyStars
                ? '当前范围没有可用的自选报价。'
                : all
                  ? '当前没有有效报价。'
                  : '当前没有可排序的涨跌幅。'}
          </p>
        )}
      </div>
      {visible.length > 50 && (
        <div className="flex items-center justify-end gap-3">
          <button
            disabled={!page}
            onClick={() => {
              top()
              setOffset(page - 1)
            }}
          >
            上一页
          </button>
          <span>
            {page + 1} / {Math.ceil(visible.length / 50)}
          </span>
          <button
            disabled={(page + 1) * 50 >= visible.length}
            onClick={() => {
              top()
              setOffset(page + 1)
            }}
          >
            下一页
          </button>
        </div>
      )}
      <div className="qt-note">
        {market === 'CRYPTO' && real
          ? '成交量按各币种过去 24 小时的数量显示。'
          : market === 'HK' && sample && hkVendorFor(sample) === 'eodhd'
            ? '成交量采用数据源提供的日累计单位。'
            : '价格和市值按原币显示。'}
        缺失值以「—」表示。
      </div>
    </section>
  )
}
