import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Moon, Search, Sun, X } from 'lucide-react'
import { companyDesign, paintStudy, useStudyModels, type Tower } from '@marketverse/city-engine'
import { BrandMark } from '../Controls'
import { useKeyboardViewport } from '../useKeyboardViewport'
import { galleryMatches } from './galleryFind'
import './LandmarkGallery.css'

const perPage = 6

type Listing = {
  id: string
  market: Tower['market']
  kind: 'stock'
  symbol: string
  name: string
  rank: number
  theme: string
  key: string
  detail: string
}
type Props = {
  items: readonly Listing[]
  symbols: readonly string[]
  otherRanking: (term: string) => ReactNode
  model: (index: number) => Tower
  selected: string
  market: string
  companies: boolean
  sampled: boolean
  theme: string
  date: string
  close: () => void
  choose: (index: number) => void
}

// Never walk or render the whole ranked city for a contact sheet. The
// indices refer to the caller's exact filtered list, never to the printed
// ranking, which can have gaps in both filtered and cross-section views.
export default function LandmarkGallery({
  items,
  symbols,
  otherRanking,
  model,
  selected,
  market,
  companies,
  sampled,
  theme,
  date,
  close,
  choose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const pageFocus = useRef(false)
  const [unfilteredPage, turnUnfiltered] = useState(() =>
    Math.floor(
      Math.max(
        0,
        items.findIndex((q) => q.id === selected),
      ) / perPage,
    ),
  )
  const [day, light] = useState(true)
  const [keyword, search] = useState<string>()
  const [filteredPage, moveTo] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const showing = keyword !== undefined
  useKeyboardViewport(dialog, 'lg', showing)
  const term = keyword?.trim() ?? ''
  const active = !!term
  const indices = useMemo(() => galleryMatches(items, symbols, term), [items, symbols, term])
  const feature = indices.length === 1
  const pages = Math.ceil(indices.length / perPage)
  const page = Math.max(0, Math.min(pages - 1, active ? filteredPage : unfilteredPage))
  const turn = active ? moveTo : turnUnfiltered
  const start = page * perPage
  const edit = (next: string | undefined) => {
    search(next)
    moveTo(0)
  }
  const leaveSearch = () => {
    edit(undefined)
    opener.current?.focus({ preventScroll: true })
  }
  useLayoutEffect(() => {
    if (showing) input.current?.focus({ preventScroll: true })
  }, [showing])
  const cards = useMemo(
    () =>
      indices.slice(start, start + perPage).map((index) => {
        const tower = model(index)
        return { index, q: items[index], tower, design: companyDesign(tower) }
      }),
    [indices, items, model, start],
  )
  const ready = useStudyModels(cards.some(({ tower }) => tower.siteStudy))
  useLayoutEffect(() => {
    const sheet = dialog.current!
    sheet.showModal()
    return () => sheet.close()
  }, [])
  useLayoutEffect(() => {
    const root = grid.current
    if (!root) return
    root.scrollTop = 0
    const current = root.querySelector<HTMLButtonElement>('[aria-current="true"]')
    if (current) {
      const delta = current.getBoundingClientRect().bottom - root.getBoundingClientRect().bottom
      if (delta > 0) root.scrollTop = delta + 9
    }
    if (pageFocus.current) {
      pageFocus.current = false
      ;(current ?? root.querySelector('button'))?.focus({ preventScroll: true })
    }
  }, [page, term])
  useEffect(() => {
    if (ready === 'pending') return
    const canvases = grid.current?.querySelectorAll<HTMLCanvasElement>('canvas.lg-tile')
    if (!canvases?.length) return
    let cursor = 0,
      task = 0
    // At most one still per task. A hidden tab, a page turn or a close
    // leaves no animation loop and no work for the previous six companies.
    const next = () => {
      if (document.hidden || cursor >= cards.length) return
      const { tower } = cards[cursor]
      const canvas = canvases[cursor++]
      let painted = false
      try {
        if (canvas.dataset.paint === 'drawn') painted = true
        else if (!tower.siteStudy || ready === 'ready')
          painted = paintStudy(canvas, tower, 0, day, true, false, 'tile')
      } catch {
        // Names and navigation remain available without a drawing context.
      }
      canvas.dataset.paint = painted ? 'drawn' : 'failed'
      if (cursor < cards.length) task = window.setTimeout(next, 12)
    }
    const resume = () => {
      window.clearTimeout(task)
      if (!document.hidden && cursor < cards.length) task = window.setTimeout(next, active ? 72 : 0)
    }
    document.addEventListener('visibilitychange', resume)
    resume()
    return () => {
      window.clearTimeout(task)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [cards, ready, day, active])
  return (
    <dialog
      className="lm-gallery"
      ref={dialog}
      aria-label="建筑图册"
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (showing) leaveSearch()
        else close()
      }}
      onClose={(e) => {
        if (!e.currentTarget.open) close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (
          e.altKey ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.nativeEvent.isComposing ||
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement
        )
          return
        if (e.key === '/') {
          e.preventDefault()
          if (showing) input.current?.focus()
          else edit('')
          return
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault()
          const n = Math.max(0, Math.min(pages - 1, page + (e.key === 'ArrowRight' ? 1 : -1)))
          if (n !== page) {
            pageFocus.current = grid.current?.contains(e.target as Node) ?? false
            turn(n)
          }
        }
      }}
    >
      <div className="lg-body">
        <div className="lg-header">
          <div>
            <h2>建筑图册</h2>
            <p>
              {market} · {companies ? '公司' : '挂牌'}排名 ·{' '}
              {sampled ? '跨排名对比' : theme || '全部行业'}
              <span className="lg-total"> · {items.length} 栋</span>
            </p>
          </div>
          <button
            ref={opener}
            type="button"
            className="lg-find"
            aria-label={showing ? '收起图册搜索' : '搜索建筑图册'}
            aria-expanded={showing}
            onClick={() => {
              if (showing) leaveSearch()
              else edit('')
            }}
          >
            <Search size={17} aria-hidden />
          </button>
          <button
            type="button"
            className="lg-light"
            onClick={() => light(!day)}
            aria-label={day ? '查看夜景' : '查看日景'}
          >
            {day ? <Moon size={16} /> : <Sun size={16} />}
            <span>{day ? '夜景' : '日景'}</span>
          </button>
          <button type="button" className="lg-close" aria-label="关闭建筑图册" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {showing ? (
          <div className="lg-search">
            <label>
              <Search size={16} aria-hidden />
              <input
                ref={input}
                type="text"
                aria-label="在本图册内搜索"
                placeholder="公司、原型、代码或 #排名"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                maxLength={64}
                value={keyword}
                onChange={(e) => edit(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return
                  if (e.key === 'Escape') {
                    e.preventDefault()
                    if (keyword) edit('')
                    else leaveSearch()
                  } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
                    e.preventDefault()
                    grid.current
                      ?.querySelector<HTMLButtonElement>('.lg-card, .lm-alternative button')
                      ?.focus()
                  }
                }}
              />
              {!!keyword && (
                <button
                  type="button"
                  aria-label="清空图册搜索"
                  onClick={() => {
                    edit('')
                    input.current?.focus({ preventScroll: true })
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </label>
            <span aria-live="polite" aria-atomic="true">
              {indices.length} / {items.length} 栋
            </span>
          </div>
        ) : (
          <div className="lg-intro">
            <span>选一栋楼，回到街区查看公司和行情。</span>
            <span>{date} · 缩略图统一楼高</span>
          </div>
        )}
        <div className="lg-grid" ref={grid}>
          {!indices.length && (
            <div className="lg-empty">
              {otherRanking(term) ?? (
                <>
                  <strong>当前图册里没有匹配的建筑</strong>
                  <span>试试公司名、楼名或 #排名。换市场或行业请先回街区。</span>
                </>
              )}
            </div>
          )}
          {cards.map(({ q, design, index, tower }) => (
            <button
              type="button"
              key={q.id}
              className={feature ? 'lg-card lg-feature' : 'lg-card'}
              aria-describedby={feature ? 'lg-fact' : undefined}
              data-listing={q.id}
              aria-current={q.id === selected ? true : undefined}
              aria-label={
                '定位第 ' +
                q.rank +
                ' 名 ' +
                q.name +
                ' ' +
                q.symbol +
                ' · ' +
                (design?.title ?? q.theme)
              }
              onClick={() => choose(index)}
            >
              <span className="lg-scene">
                <canvas
                  className="lg-tile"
                  key={String(day) + ':' + String(tower.siteStudy)}
                  aria-hidden
                  width={320}
                  height={320}
                />
                <span className="lg-wait">{design?.site ? '实景取材' : '业务意象'}</span>
                <span className="lg-rank">#{q.rank}</span>
                {q.id === selected && <span className="lg-current">当前</span>}
              </span>
              <span className="lg-caption">
                <BrandMark q={q} />
                <span>
                  <b title={q.name}>{q.name}</b>
                  <small>{q.symbol}</small>
                </span>
                <strong title={design?.site || q.theme}>{design?.title ?? q.theme}</strong>
              </span>
              {feature && (
                <span className="lg-fact" id="lg-fact">
                  <span className="lg-site">
                    {design?.site ? '取材于' + design.site : '业务意象 · ' + q.theme}
                  </span>
                  {design?.inspiration && <span>{design.inspiration}</span>}
                  <span className="lg-visit">
                    在街区查看
                    <ArrowRight size={15} aria-hidden />
                  </span>
                </span>
              )}
            </button>
          ))}
        </div>
        {showing && pages <= 1 ? (
          <div className="lg-bottom lg-return">
            <span>{date} · 统一楼高</span>
            <button type="button" onClick={leaveSearch}>
              返回原页
            </button>
          </div>
        ) : (
          <div className="lg-bottom">
            <button
              type="button"
              disabled={!page}
              onClick={() => turn(page - 1)}
              aria-label="图册上一页"
            >
              <ChevronLeft size={18} />
            </button>
            <span aria-live="polite" aria-atomic="true">
              {pages ? '第 ' + (page + 1) + ' / ' + pages + ' 页' : '暂无结果'}
            </span>
            <select
              aria-label="跳到图册页"
              disabled={!pages}
              value={page}
              onChange={(e) => turn(Number(e.target.value))}
            >
              {Array.from({ length: pages }, (_, n) => {
                const from = items[indices[n * perPage]].rank
                const to = items[indices[Math.min((n + 1) * perPage, indices.length) - 1]].rank
                return (
                  <option key={n} value={n}>
                    #{from}
                    {to !== from ? ' – #' + to : ''}
                  </option>
                )
              })}
            </select>
            <button
              type="button"
              disabled={page >= pages - 1}
              onClick={() => turn(page + 1)}
              aria-label="图册下一页"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
