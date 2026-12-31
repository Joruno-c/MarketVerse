import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CityProps } from './City'
import { Labels, labelOrder } from './labels'
import { mount, type SurfaceRestart } from './litePainter'

export default function LiteCity(props: CityProps) {
  const root = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const [replacement, replaceCanvas] = useState<SurfaceRestart>()
  const painter = useRef<ReturnType<typeof mount>>(undefined)
  const priority = useMemo(
    () => labelOrder(props.towers, props.selected, props.watchIds),
    [props.towers, props.selected, props.watchIds],
  )
  useLayoutEffect(() => {
    if (!painter.current)
      painter.current = mount(
        root.current!,
        canvas.current!,
        props,
        priority,
        replacement,
        props.ensureFirstPaint ? replaceCanvas : undefined,
      )
    else painter.current.update(props, priority)
  }, [priority, props, replacement])
  useLayoutEffect(
    () => () => {
      painter.current?.dispose()
      painter.current = undefined
    },
    [replacement],
  )
  const overlay = props.photo ? undefined : props.overlay
  return (
    <div
      className="city lite-city"
      ref={root}
      data-testid="city"
      data-renderer="cpu"
      data-other-opacity={props.focusSelected ? 0.5 : 1}
      data-count={props.towers.length}
      data-view="city"
      data-weather={props.weather ?? 'clear'}
      data-volatility={overlay?.volatility}
      data-vwap={overlay?.vwapHeight}
      data-turnover={overlay?.turnover}
    >
      <canvas
        key={replacement ? 'renewed' : 'initial'}
        ref={canvas}
        style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none' }}
      />
      {overlay?.vwapLabel && props.labels && (
        <div aria-hidden="true" className="vwap-flag">
          {overlay.vwapLabel}
        </div>
      )}
      <Labels props={props} priority={priority} />
    </div>
  )
}
