import { useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { DirectoryMarket } from './publicIndex'

type Sheet = typeof import('./DirectorySheet').default
export function DirectoryButton({ market, initial }: { market: DirectoryMarket; initial: string }) {
  const [sheet, display] = useState<Sheet>()
  const [busy, wait] = useState(false)
  const [failed, fail] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  async function show() {
    if (busy) return
    wait(true)
    fail(false)
    try {
      const mod = await import('./DirectorySheet')
      if (button.current) display(() => mod.default)
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  function close() {
    display(undefined)
    window.requestAnimationFrame(() => button.current?.focus({ preventScroll: true }))
  }
  const Panel = sheet
  return (
    <>
      <button
        type="button"
        className="phone-search-all"
        ref={button}
        onClick={() => void show()}
        disabled={busy}
        aria-haspopup="dialog"
        aria-label="扩大搜索，查看公开目录"
        title="按需读取更多股票，先看来源"
      >
        {busy ? '打开中' : failed ? '重新打开' : '扩大搜索'}
      </button>
      {failed && (
        <span role="status" className="phone-open-error">
          扩展模块暂时无法打开，精选目录仍可用。
        </span>
      )}
      {Panel &&
        createPortal(<Panel market={market} initial={initial} close={close} />, document.body)}
    </>
  )
}
