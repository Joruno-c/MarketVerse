import { useLayoutEffect, useRef, useState } from 'react'
import type { WorldItem } from '@marketverse/shared'
import { money, pct, sign } from '../state'
import { type Block, type Rect, cellAt, groups, divide, tiles, heat } from './mosaic'

export function HeatMap({
  list,
  chosen,
  select,
  reverse,
}: {
  list: WorldItem[]
  chosen: string
  select: (i: WorldItem) => void
  reverse: boolean
}) {
  const surface = useRef<HTMLCanvasElement>(null),
    blocks = useRef<Block[]>([])
  const [hover, show] = useState<{ item: WorldItem; x: number; y: number }>()
  const [target, mark] = useState<Rect>()
  useLayoutEffect(() => {
    const c = surface.current!
    const draw = () => {
      const w = c.clientWidth,
        h = c.clientHeight
      if (w < 1 || h < 1) return
      const ratio = Math.max(1, Math.min(2, window.devicePixelRatio))
      c.width = Math.round(w * ratio)
      c.height = Math.round(h * ratio)
      const ctx = c.getContext('2d')!
      ctx.scale(ratio, ratio)
      ctx.textBaseline = 'middle'
      const boxes = divide(
        groups(list, Math.min(18, Math.max(5, Math.floor((w * h) / 23000)))),
        w,
        h,
      )
      blocks.current = boxes
      let focus: Rect | undefined
      for (const g of boxes) {
        ctx.fillStyle = '#111f34'
        ctx.fillRect(g.x, g.y, g.w - 2, g.h - 2)
        const t = tiles(g),
          gap = Math.min(1, t.dx * 0.12, t.dy * 0.12)
        if (g.w > 42 && g.h > 38) {
          ctx.font = '600 ' + (g.w < 120 ? '11' : '12') + 'px "Microsoft YaHei UI",sans-serif'
          ctx.fillStyle = '#dceaff'
          ctx.textAlign = 'left'
          const nameWidth = ctx.measureText(g.name).width
          ctx.fillText(g.name, g.x + 6, g.y + (t.y - g.y) * 0.53, g.w - 12)
          if (g.w > nameWidth + 59) {
            ctx.textAlign = 'right'
            ctx.fillStyle = '#8dabc8'
            ctx.fillText(
              g.rows.length.toLocaleString('en-US'),
              g.x + g.w - 9,
              g.y + (t.y - g.y) * 0.53,
            )
          }
        }
        ctx.textAlign = 'center'
        for (let i = 0; i < g.rows.length; i++) {
          const q = g.rows[i],
            n = q.quote?.change
          const x = t.x + (i % t.cols) * t.dx,
            y = t.y + Math.floor(i / t.cols) * t.dy
          ctx.fillStyle = heat(n, reverse)
          ctx.fillRect(x, y, t.dx - gap, t.dy - gap)
          if (q.id === chosen) focus = { x, y, w: t.dx, h: t.dy }
          if (t.dx > 42 && t.dy > 18) {
            const large = t.dy > 42 && t.dx > 70
            ctx.font =
              '600 ' +
              Math.min(22, Math.floor(t.dy * 0.47), large ? 15 : 11) +
              'px "Inter Variable", sans-serif'
            ctx.fillStyle = n !== undefined && Math.abs(n) >= 3 ? '#041426' : '#f9fbff'
            ctx.fillText(q.symbol, x + t.dx / 2, y + t.dy / 2 - (large ? 9 : 0), t.dx - 10)
            if (large) {
              ctx.font = '500 12px "Inter Variable", sans-serif'
              ctx.fillText(pct(n ?? NaN), x + t.dx / 2, y + t.dy / 2 + 10, t.dx - 10)
            }
          }
        }
      }
      mark(focus)
      show(undefined)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(c)
    return () => observer.disconnect()
  }, [list, chosen, reverse])
  const hit = (e: { clientX: number; clientY: number }) => {
    const r = surface.current!.getBoundingClientRect()
    const x = e.clientX - r.left,
      y = e.clientY - r.top
    const item = cellAt(blocks.current, x, y)
    if (item)
      return {
        item,
        x: Math.max(0, Math.min(r.width - 215, x + 13)),
        y: y + 110 > r.height ? y - 106 : y + 14,
      }
  }
  return (
    <div className="at-map">
      <canvas
        ref={surface}
        data-testid="heatmap"
        aria-label="每格代表一个证券或加密资产，也可在目录中按名称选择"
        role="img"
        onPointerMove={(e) => show(hit(e))}
        onPointerLeave={() => show(undefined)}
        onClick={(e) => {
          const t = hit(e)
          if (t) select(t.item)
        }}
      />
      {target && (
        <i
          className="at-target"
          style={{ left: target.x, top: target.y, width: target.w, height: target.h }}
        />
      )}
      {hover && (
        <div className="at-popup" style={{ left: hover.x, top: hover.y }}>
          <b>{hover.item.symbol}</b> · {hover.item.sector}
          <div>{hover.item.name}</div>
          <span className={sign(hover.item.quote?.change ?? NaN)}>
            {hover.item.quote
              ? money(hover.item.quote.price) +
                ' ' +
                hover.item.currency +
                '   ' +
                pct(hover.item.quote.change ?? NaN)
              : '暂无报价'}
          </span>
        </div>
      )}
    </div>
  )
}
