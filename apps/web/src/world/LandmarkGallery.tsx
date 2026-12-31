import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Moon, Sun, X } from 'lucide-react'
import { companyDesign, paintStudy, useStudyModels, type Tower } from '@marketverse/city-engine'
import { BrandMark } from '../Controls'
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
}
type Props = {
  items: readonly Listing[]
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
  const [page, turn] = useState(() =>
    Math.floor(
      Math.max(
        0,
        items.findIndex((q) => q.id === selected),
      ) / perPage,
    ),
  )
  const [day, light] = useState(true)
  const pages = Math.ceil(items.length / perPage)
  const start = page * perPage
  const cards = useMemo(
    () =>
      items.slice(start, start + perPage).map((q, i) => {
        const tower = model(start + i)
        return { q, tower, design: companyDesign(tower) }
      }),
    [items, model, start],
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
  }, [page])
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
        if (!tower.siteStudy || ready === 'ready')
          painted = paintStudy(canvas, tower, 0, day, true, false, 'tile')
      } catch {
        // Names and navigation remain available without a drawing context.
      }
      canvas.dataset.paint = painted ? 'drawn' : 'failed'
      if (cursor < cards.length) task = window.setTimeout(next, 12)
    }
    const resume = () => {
      window.clearTimeout(task)
      if (!document.hidden && cursor < cards.length) task = window.setTimeout(next, 0)
    }
    document.addEventListener('visibilitychange', resume)
    resume()
    return () => {
      window.clearTimeout(task)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [cards, ready, day])
  return (
    <dialog
      className="lm-gallery"
      ref={dialog}
      aria-label="建筑图册"
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        close()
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
          e.target instanceof HTMLSelectElement
        )
          return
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
              {sampled ? '跨排名对比' : theme || '全部行业'} · {items.length} 栋
            </p>
          </div>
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
        <div className="lg-intro">
          <span>选一栋楼，回到街区查看公司和行情。</span>
          <span>{date} · 缩略图统一楼高</span>
        </div>
        <div className="lg-grid" ref={grid}>
          {cards.map(({ q, design }, i) => (
            <button
              type="button"
              key={q.id}
              className="lg-card"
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
              onClick={() => choose(start + i)}
            >
              <span className="lg-scene">
                <canvas
                  className="lg-tile"
                  key={String(day)}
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
            </button>
          ))}
        </div>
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
            第 {page + 1} / {pages} 页
          </span>
          <select
            aria-label="跳到图册页"
            value={page}
            onChange={(e) => turn(Number(e.target.value))}
          >
            {Array.from({ length: pages }, (_, n) => {
              const from = items[n * perPage].rank
              const to = items[Math.min((n + 1) * perPage, items.length) - 1].rank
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
      </div>
    </dialog>
  )
}
