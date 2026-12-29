import { Component, type ReactNode } from 'react'

// Keep recovery independent of all lazy views, storage, quote providers and WebGL.
// Avoid automatic reloads, especially after the user has started editing a city.
export function RecoverView() {
  return (
    <section className="mv-start" role="alert" aria-labelledby="mv-view-title">
      <div>
        <img src="/mark.svg" alt="" width="58" height="58" />
        <h1 id="mv-view-title">当前页面未能打开</h1>
        <p>可以重新载入。已保存的城市会保留，未保存的编辑可能丢失。</p>
        <div className="mv-actions">
          <button type="button" onClick={() => location.reload()}>
            重新载入
          </button>
          {location.hash && (
            <button
              type="button"
              onClick={() => {
                history.replaceState(null, '', location.pathname + location.search)
                location.reload()
              }}
            >
              返回市场首页
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

export class StartupBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <RecoverView /> : this.props.children
  }
}
