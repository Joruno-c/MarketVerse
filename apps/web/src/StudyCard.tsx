import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Maximize2 } from 'lucide-react'
import { Closeup } from './world/BuildingPreview'
import { modelTitle, paintStudy, useStudyModels, type Tower } from '@marketverse/city-engine'

const nightView = { step: 0, aerial: false, day: false }
const albumView = { step: 0, aerial: false, day: true }

// One still, no animation or second WebGL context. Quotes and market
// movements must not repaint a sample whose scale and colour are fixed.
export default function StudyCard({ tower, album = false }: { tower: Tower; album?: boolean }) {
  const { id, kind, market, symbol, name, sector, industry, seed, siteStudy } = tower
  const models = useStudyModels(siteStudy === true)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [open, expand] = useState(false)
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (models !== 'ready' || !canvas.current) return
    try {
      fail(
        !paintStudy(
          canvas.current,
          { id, kind, market, symbol, name, sector, industry, seed, siteStudy },
          0,
          album,
          album,
          false,
          album ? 'tile' : undefined,
        ),
      )
    } catch {
      fail(true)
    }
  }, [id, kind, market, symbol, name, sector, industry, seed, siteStudy, models, album])
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="打开建筑特写"
        title="放大查看建筑"
        hidden={failed || models !== 'ready'}
        onClick={(e) => {
          e.currentTarget.focus({ preventScroll: true })
          expand(true)
        }}
      >
        <canvas ref={canvas} aria-hidden />
        <Maximize2 size={16} aria-hidden />
      </button>
      {open &&
        createPortal(
          <Closeup
            tower={tower}
            title={modelTitle(tower)}
            initial={album ? albumView : nightView}
            dismiss={() => expand(false)}
          />,
          document.body,
        )}
      {models === 'pending' ? (
        <span>绘制中…</span>
      ) : (
        (failed || models === 'failed') && <span>暂无预览</span>
      )}
    </>
  )
}
