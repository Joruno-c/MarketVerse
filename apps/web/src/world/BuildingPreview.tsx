import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { paintStudy, useStudyModels, type Tower } from '@marketverse/city-engine'
import { Moon, RotateCcw, RotateCw, Sun, Tag } from 'lucide-react'

export default function Preview({ tower, title }: { tower: Tower; title: string }) {
  const [step, turn] = useState(0)
  const [aerial, setAerial] = useState(false)
  const [day, setDay] = useState(true)
  const [marks, setMarks] = useState(false)
  const [failed, fail] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; step: number } | undefined>(undefined)
  // The lazy canvas changes the scroll range. Align only after it mounts,
  // never on a stock tick or when the visitor rotates the model.
  useLayoutEffect(() => {
    if (matchMedia('(max-width: 800px) and (max-height: 710px)').matches) {
      const box = canvas.current?.closest('.asset-architecture .at-model')
      const panel = box?.closest('#market-asset-panel')
      const rank = box?.parentElement?.querySelector('.asset-rank')
      const controls = box?.querySelector('.at-angles')
      if (box && panel && controls) {
        const room =
          panel.clientHeight - parseFloat(getComputedStyle(panel).scrollPaddingTop || '0') - 4
        const bottom = controls.getBoundingClientRect().bottom
        const start = rank && bottom - rank.getBoundingClientRect().top <= room ? rank : box
        if (bottom > panel.getBoundingClientRect().bottom) start.scrollIntoView({ block: 'start' })
      }
    }
    if (matchMedia('(max-width: 800px)').matches)
      canvas.current
        ?.closest('.detail .at-model')
        ?.querySelector('summary')
        ?.scrollIntoView({ block: 'start' })
  }, [])
  const { id, kind, market, symbol, name, sector, industry, seed, siteStudy } = tower
  const models = useStudyModels(siteStudy === true)
  useEffect(() => {
    if (!canvas.current || models !== 'ready') return
    const plot = {
      id,
      kind,
      market,
      symbol,
      name,
      sector,
      industry,
      seed,
      siteStudy,
    }
    try {
      fail(!paintStudy(canvas.current, plot, step, day, marks, aerial))
    } catch {
      fail(true)
    }
  }, [
    id,
    kind,
    market,
    symbol,
    name,
    sector,
    industry,
    seed,
    siteStudy,
    step,
    day,
    marks,
    aerial,
    models,
  ])
  const rotate = (by: number) => turn((v) => (v + by + 8) % 8)
  return (
    <>
      <canvas
        hidden={failed || models !== 'ready'}
        ref={canvas}
        className="study-drag"
        title="左右拖动或按左右键旋转，上键俯看，下键看立面，Home 复位"
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home"
        tabIndex={0}
        onKeyDown={(e) => {
          if (
            !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key) ||
            e.altKey ||
            e.metaKey ||
            e.ctrlKey
          )
            return
          e.stopPropagation()
          e.preventDefault()
          if (e.key === 'Home') {
            turn(0)
            setAerial(false)
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') setAerial(e.key === 'ArrowUp')
          else rotate(e.key === 'ArrowLeft' ? -1 : 1)
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, step }
        }}
        onPointerMove={(e) => {
          const start = drag.current
          if (!start || start.id !== e.pointerId) return
          const dx = e.clientX - start.x
          if (Math.abs(e.clientY - start.y) > Math.abs(dx)) return
          const n = Math.trunc(dx / Math.max(28, e.currentTarget.clientWidth / 6))
          turn((((start.step + n) % 8) + 8) % 8)
        }}
        onLostPointerCapture={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = undefined
        }}
        width={640}
        height={520}
        aria-label={
          symbol +
          ' 的' +
          title +
          '模型，' +
          (day ? '日间' : '夜间') +
          (aerial ? '，俯看' : '，立面') +
          '，已旋转 ' +
          step * 45 +
          ' 度'
        }
        role="img"
      />
      {models !== 'ready' ? (
        <p role="status">
          {models === 'failed' ? '实景模型未能载入，可以切换到业务意象。' : '正在打开实景模型…'}
        </p>
      ) : failed ? (
        <p role="status">此设备暂时无法绘制单栋模型。</p>
      ) : (
        <div className="at-angles" role="group" aria-label="建筑图鉴视角">
          <button title="向左旋转 45 度" onClick={() => rotate(-1)}>
            <RotateCcw size={16} />
          </button>
          <output aria-live="polite">{step * 45}°</output>
          <button title="向右旋转 45 度" onClick={() => rotate(1)}>
            <RotateCw size={16} />
          </button>
          <button
            type="button"
            aria-label="俯看建筑"
            title={aerial ? '看建筑立面' : '从上方看建筑布局'}
            aria-pressed={aerial}
            onClick={() => setAerial((v) => !v)}
          >
            俯看
          </button>
          <button title={day ? '切换到夜间模型' : '切换到日间模型'} onClick={() => setDay(!day)}>
            {day ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button title="显示楼体标识" aria-pressed={marks} onClick={() => setMarks(!marks)}>
            <Tag size={16} />
          </button>
        </div>
      )}
      <p>图鉴使用统一高度和中性色展示原创造型。楼高与涨跌颜色请看街区。</p>
    </>
  )
}
