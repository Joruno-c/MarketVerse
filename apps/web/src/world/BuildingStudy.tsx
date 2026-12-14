import { useEffect, useRef, useState } from 'react'
import { modelTitle, paintStudy, type Tower } from '@marketverse/city-engine'
import { Box, ChevronDown, Moon, RotateCcw, RotateCw, Sun, Tag } from 'lucide-react'

function Preview({ tower, title }: { tower: Tower; title: string }) {
  const [step, turn] = useState(0)
  const [day, setDay] = useState(true)
  const [marks, setMarks] = useState(false)
  const [failed, fail] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const { id, kind, market, symbol, name, sector, industry, seed } = tower
  useEffect(() => {
    if (!canvas.current) return
    const plot = {
      id,
      kind,
      market,
      symbol,
      name,
      sector,
      industry,
      seed,
    }
    try {
      fail(!paintStudy(canvas.current, plot, step, day, marks))
    } catch {
      fail(true)
    }
  }, [id, kind, market, symbol, name, sector, industry, seed, step, day, marks])
  const rotate = (by: number) => turn((v) => (v + by + 8) % 8)
  return (
    <>
      <canvas
        hidden={failed}
        ref={canvas}
        width={640}
        height={520}
        aria-label={
          symbol +
          ' 的' +
          title +
          '模型，' +
          (day ? '日间' : '夜间') +
          '，已旋转 ' +
          step * 45 +
          ' 度'
        }
        role="img"
      />
      {failed ? (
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
          <button title={day ? '切换到夜间模型' : '切换到日间模型'} onClick={() => setDay(!day)}>
            {day ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button title="显示楼体标识" aria-pressed={marks} onClick={() => setMarks(!marks)}>
            <Tag size={16} />
          </button>
        </div>
      )}
      <p>图鉴使用统一高度和中性色，仅展示建筑外观。街区楼高以实际报价状态为准。</p>
    </>
  )
}

export function BuildingStudy({ tower }: { tower: Tower }) {
  const [open, setOpen] = useState(false)
  const title = modelTitle(tower)
  return (
    <details
      className="at-model"
      data-testid="building-study"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <Box size={15} aria-hidden />
        建筑图鉴 <b>{title}</b>
        <ChevronDown size={14} aria-hidden />
      </summary>
      {open && <Preview tower={tower} title={title} />}
    </details>
  )
}
