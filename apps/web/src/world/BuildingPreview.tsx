import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  modelTitle,
  paintStudy,
  useStudyModels,
  type StudyFrame,
  type Tower,
} from '@marketverse/city-engine'
import { Maximize2, Moon, RotateCcw, RotateCw, Sun, Tag, X } from 'lucide-react'
import { BrandMark } from '../Controls'
import { buildingEditions } from './buildingEditions'
import { EditionSwitch } from './BuildingComparison'
import './BuildingCloseup.css'

type Description = { tower: Tower; title: string }
type View = { step: number; aerial: boolean; day: boolean; marks?: boolean }

export default function Preview({ tower, title }: Description) {
  const [snapshot, expand] = useState<View>()
  return (
    <>
      <Study tower={tower} title={title} onExpand={expand} />
      {snapshot &&
        createPortal(
          <Closeup
            key={tower.id}
            tower={tower}
            title={title}
            initial={snapshot}
            dismiss={() => expand(undefined)}
          />,
          document.body,
        )}
    </>
  )
}

// The extra drawing surface exists only while the viewer is open. The
// street, the inline study and all saved preferences keep their own state.
export function Closeup({
  tower,
  title,
  initial,
  dismiss,
}: Description & { initial: View; dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [choice, setChoice] = useState(tower.siteStudy === true)
  const { original, base, alternate, choice: both } = buildingEditions(tower)
  const site = both && choice
  const sample = site ? { ...original, siteStudy: true } : original
  const design = site ? alternate : base
  const heading =
    sample.kind === 'crypto' && design ? design.title : both ? modelTitle(sample) : title
  useLayoutEffect(() => {
    const handle = dialog.current!
    handle.showModal()
    return () => handle.close()
  }, [])
  return (
    <dialog
      className="study-closeup"
      aria-label={tower.symbol + ' · 建筑特写'}
      ref={dialog}
      onCancel={(e) => {
        e.stopPropagation()
        e.preventDefault()
        dismiss()
      }}
      onClose={(e) => {
        if (!e.currentTarget.open) dismiss()
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        if (e.target !== e.currentTarget) return
        const rect = e.currentTarget.getBoundingClientRect()
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        )
          dismiss()
      }}
    >
      <div className="study-view">
        <div className="study-head">
          <BrandMark q={{ ...tower, name: tower.name ?? tower.symbol }} />
          <div>
            <small>{tower.symbol} · 建筑特写</small>
            <h2 title={tower.name}>{tower.name || tower.symbol}</h2>
          </div>
          <button type="button" aria-label="关闭建筑特写" title="关闭" onClick={dismiss}>
            <X size={20} />
          </button>
        </div>
        <Study tower={sample} title={heading} initial={initial} />
        <div className="study-story">
          {both && <EditionSwitch site={site} setStudy={setChoice} />}
          <section aria-live="polite">
            <h3>{heading}</h3>
            {design?.site && <strong>{design.site}</strong>}
            {design?.inspiration && <p>{design.inspiration}</p>}
          </section>
          <p className="study-hint">
            横向拖动可旋转。切到基座看看入口和楼牌。特写使用统一高度，楼高和涨跌请回街区查看。
          </p>
        </div>
      </div>
    </dialog>
  )
}

const frames = [
  ['whole', '全貌'],
  ['aerial', '俯看'],
  ['roof', '楼顶'],
  ['base', '基座'],
] as const

function Study(
  props: Description &
    ({ initial: View; onExpand?: never } | { initial?: never; onExpand: (v: View) => void }),
) {
  const { tower, title, initial } = props
  const [step, turn] = useState(initial?.step ?? 0)
  const [aerial, setAerial] = useState(initial?.aerial ?? false)
  const [day, setDay] = useState(initial?.day ?? true)
  // Leave the small model and rooftop clear by default. Respect an
  // explicit choice to hide (or show) the sign before opening the study.
  const [preference, setMarks] = useState(initial?.marks)
  const [frame, selectFrame] = useState<StudyFrame>('whole')
  const marks = preference ?? (!!initial && frame !== 'roof')
  const focus = (v: StudyFrame | 'aerial') => {
    selectFrame(v === 'aerial' ? 'whole' : v)
    setAerial(v === 'aerial')
  }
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
      fail(!paintStudy(canvas.current, plot, step, day, marks, aerial, initial ? frame : undefined))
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
    initial,
    frame,
  ])
  const rotate = (by: number) => turn((v) => (v + by + 8) % 8)
  const ready = !failed && models === 'ready'
  const current = aerial ? 'aerial' : frame
  const pose = frames.find(([key]) => key === current)?.[1]
  const controls =
    models !== 'ready' ? (
      <p role="status">
        {models === 'failed' ? '实景模型未能载入，可以切换到业务意象。' : '正在打开实景模型…'}
      </p>
    ) : failed ? (
      <p role="status">此设备暂时无法绘制单栋模型。</p>
    ) : (
      <>
        {initial && (
          <div className="study-frames" role="group" aria-label="特写镜头">
            {frames.map(([id, name]) => (
              <button
                type="button"
                key={id}
                aria-pressed={current === id}
                onClick={() => focus(id)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        <div
          className="at-angles"
          role="group"
          aria-label={initial ? '特写旋转和外观' : '建筑图鉴视角'}
        >
          <button type="button" title="向左旋转 45 度" onClick={() => rotate(-1)}>
            <RotateCcw size={16} />
          </button>
          <output aria-live="polite">{step * 45}°</output>
          <button type="button" title="向右旋转 45 度" onClick={() => rotate(1)}>
            <RotateCw size={16} />
          </button>
          {!initial && (
            <button
              type="button"
              aria-label="俯看建筑"
              title={aerial ? '看建筑立面' : '从上方看建筑布局'}
              aria-pressed={aerial}
              onClick={() => setAerial((v) => !v)}
            >
              俯看
            </button>
          )}
          <button
            type="button"
            title={day ? '切换到夜间模型' : '切换到日间模型'}
            onClick={() => setDay(!day)}
          >
            {day ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button
            type="button"
            title="显示楼体标识"
            aria-pressed={marks}
            onClick={() => setMarks(!marks)}
          >
            <Tag size={16} />
          </button>
        </div>
      </>
    )
  return (
    <>
      <div className="study-stage" hidden={!ready}>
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
              focus('whole')
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
              focus(e.key === 'ArrowUp' ? 'aerial' : 'whole')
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
          width={initial ? 860 : 640}
          height={initial ? 860 : 520}
          aria-label={
            symbol +
            ' 的' +
            title +
            '模型，' +
            (day ? '日间' : '夜间') +
            (initial ? '，' + pose : aerial ? '，俯看' : '，立面') +
            '，已旋转 ' +
            step * 45 +
            ' 度' +
            (initial && marks ? (frame === 'roof' ? '，左上角标识可见' : '，入口楼牌可见') : '')
          }
          role="img"
        />

        {!initial && (
          <button
            type="button"
            aria-haspopup="dialog"
            className="study-expand"
            title="放大查看建筑"
            aria-label="打开建筑特写"
            onClick={(e) => {
              e.currentTarget.focus({ preventScroll: true })
              props.onExpand({ step, day, marks: preference, aerial })
            }}
          >
            <Maximize2 size={16} />
            <span>特写</span>
          </button>
        )}
      </div>
      {initial ? <div className="study-controls">{controls}</div> : controls}
      {!initial && <p>图鉴使用统一高度和中性色展示原创造型。楼高与涨跌颜色请看街区。</p>}
    </>
  )
}
