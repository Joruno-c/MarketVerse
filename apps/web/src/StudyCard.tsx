import { useEffect, useRef, useState } from 'react'
import { paintStudy, useStudyModels, type Tower } from '@marketverse/city-engine'

// One still, no animation or second WebGL context. Quotes and market
// movements must not repaint a sample whose scale and colour are fixed.
export default function StudyCard({ tower }: { tower: Tower }) {
  const { id, kind, market, symbol, name, sector, industry, seed, siteStudy } = tower
  const models = useStudyModels(siteStudy === true)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (models !== 'ready' || !canvas.current) return
    try {
      fail(
        !paintStudy(
          canvas.current,
          { id, kind, market, symbol, name, sector, industry, seed, siteStudy },
          0,
          false,
          false,
        ),
      )
    } catch {
      fail(true)
    }
  }, [id, kind, market, symbol, name, sector, industry, seed, siteStudy, models])
  return (
    <>
      <canvas ref={canvas} hidden={failed || models !== 'ready'} aria-hidden />
      {models === 'pending' ? (
        <span>绘制中…</span>
      ) : (
        (failed || models === 'failed') && <span>暂无预览</span>
      )}
    </>
  )
}
