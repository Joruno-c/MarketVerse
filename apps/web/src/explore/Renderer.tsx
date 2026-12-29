import {
  useRenderState,
  overrideMode,
  retryGraphics,
  type RenderChoice,
} from '@marketverse/city-engine'
import { usePrefs } from '../state'

export function Renderer() {
  const { renderer, set } = usePrefs()
  const choice = overrideMode(renderer)
  const { actual, fallback } = useRenderState(choice)
  const interrupted = fallback === 'context' || fallback === 'startup'

  return (
    <>
      <label className="setting renderer-preference">
        <span>
          城市渲染 <small> · {actual === 'cpu' ? '轻量' : 'WebGL'}</small>
        </span>
        <select
          value={choice}
          aria-label="城市渲染"
          aria-describedby={fallback ? 'renderer-note' : undefined}
          data-testid="renderer"
          onChange={(e) => {
            const url = new URL(location.href)
            url.searchParams.delete('renderer')
            window.history.replaceState(window.history.state, '', url)
            const next = e.target.value as RenderChoice
            set({ renderer: next })
            if (next === 'webgl') retryGraphics()
          }}
        >
          <option value="auto">自动选择</option>
          <option value="cpu">轻量 · 无需显卡</option>
          <option value="webgl">WebGL · 精细</option>
        </select>
      </label>
      {fallback && (
        <div id="renderer-note" className="renderer-note" role="status">
          <span>
            {fallback === 'context'
              ? '图形连接中断，已切到轻量模式。'
              : fallback === 'startup'
                ? '精细城市暂时无法启动，已切到轻量模式。'
                : fallback === 'software'
                  ? '浏览器提示精细模式可能卡顿，已自动使用轻量模式。'
                  : '浏览器暂时无法运行 WebGL，当前使用轻量模式。'}
          </span>
          {interrupted && <button onClick={retryGraphics}>重新检测</button>}
        </div>
      )}
    </>
  )
}
