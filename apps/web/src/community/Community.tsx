import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronRight,
  Copy,
  Download,
  Globe2,
  Landmark,
  LockKeyhole,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Rotate3D,
  Scan,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { City, type CameraAction } from '@marketverse/city-engine'
import { parseCityPost, type CityPost, type PublicCity } from '@marketverse/shared'
import { usePrefs } from '../state'
import {
  design,
  draft,
  examples,
  forget,
  maskedLevels,
  postcard,
  readPostcard,
  themes,
  titles,
} from './skyline'
import * as api from './service'
import './community.css'

const home = '#community'
const localLink = (suffix: string) => location.origin + location.pathname + home + suffix
const message = (error: unknown) =>
  error instanceof Error ? error.message : '操作未完成，请再试一次。'
const heading = (post: CityPost) => titles[post.title] + ' · ' + themes[post.theme]
function initial(route: string) {
  if (route === home + '/preview') return draft()
  if (route.startsWith(home + '/view/')) return readPostcard(route.slice((home + '/view/').length))
  if (route === home) return examples[0]
}
function thumbnailPath(levels: number[], side: number) {
  const count = Math.min(levels.length, 13)
  const bars = Array.from(
    { length: count },
    (_, i) => levels[Math.floor(((i + 0.5) * levels.length) / count)],
  )
  const left = bars.filter((_, i) => i % 2 === 0)
  const right = bars.filter((_, i) => i % 2 !== 0).reverse()
  const step = 92 / count
  return [...left, ...right]
    .map((v, i) => {
      const x = 4 + i * step,
        y = 54 - v * 7 + (i % 2) * 3 + side * 6
      return 'M' + x + ',57 V' + y + ' h' + (step - 0.9) + ' V57Z'
    })
    .join('')
}
function Mini({ post }: { post: CityPost }) {
  return (
    <svg className="cm-mini" viewBox="0 0 100 60" aria-hidden="true" data-theme={post.theme}>
      <circle cx="75" cy="17" r="8" fill={post.day ? '#ffdc90' : '#d4e8ff'} />
      <path d={thumbnailPath(post.levels, 0)} fill="currentColor" opacity=".9" />
      <path d={thumbnailPath([...post.levels].reverse(), 1)} fill="#122235" />
      <path d="M4 57 H96" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}
function GalleryRow({
  post,
  subtitle,
  onClick,
  active,
}: {
  post: CityPost
  subtitle: string
  onClick: () => void
  active: boolean
}) {
  return (
    <button type="button" className="cm-card" aria-pressed={active} onClick={onClick}>
      <Mini post={post} />
      <span>
        <strong>{heading(post)}</strong>
        <small>
          {subtitle} · {post.levels.length} 栋
        </small>
      </span>
      <ChevronRight size={16} />
    </button>
  )
}
function Scene({ post, badge, editing }: { post: CityPost; badge: string; editing: boolean }) {
  const { high, reduced, renderer, adaptive } = usePrefs()
  const towers = useMemo(() => design(post), [post])
  const [action, move] = useState<{ action: CameraAction }>()
  const [selected, pick] = useState('')
  const [alternate, toggle] = useState(false)
  const day = alternate ? !post.day : post.day
  const [open, setOpen] = useState(false)
  const shown = towers.find((t) => t.id === selected)
  return (
    <section
      className={'cm-view' + (open ? ' cm-full' : '')}
      aria-label="城市三维预览"
      data-testid="community-scene"
    >
      <City
        towers={towers}
        scene={'public-' + postcard(post)}
        high={high}
        reverse={false}
        day={day}
        reduced={reduced}
        adaptive={adaptive}
        renderer={renderer}
        labels={false}
        hideMarks
        panel={false}
        selected={selected}
        onSelect={pick}
        cameraAction={action}
      />
      <div className="cm-badge">
        <i />
        {badge}
      </div>
      <div className="cm-view-heading">
        <h1>{heading(post)}</h1>
        <p>
          {post.levels.length} 栋示意建筑 · {shown ? shown.name : '拖动旋转，滚轮缩放'}
        </p>
      </div>
      <div className="cm-tools">
        <button title="缩小" onClick={() => move({ action: 'out' })}>
          <Minus />
        </button>
        <button title="放大" onClick={() => move({ action: 'in' })}>
          <Plus />
        </button>
        <button title="旋转城市" onClick={() => move({ action: 'rotate' })}>
          <Rotate3D />
        </button>
        <button
          title="复位视角"
          onClick={() => {
            pick('')
            move({ action: 'reset' })
          }}
        >
          <Scan />
        </button>
        {!editing && (
          <button title="预览另一时段" onClick={() => toggle(!alternate)}>
            {day ? <Moon /> : <Sun />}
          </button>
        )}
        <button aria-pressed={open} onClick={() => setOpen(!open)}>
          {open ? '退出' : '全景'}
        </button>
      </div>
    </section>
  )
}

function exportFile(post: CityPost) {
  const safe = parseCityPost(post)
  if (!safe) return
  const url = URL.createObjectURL(new Blob([JSON.stringify(safe)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'MarketVerse-' + titles[post.title] + '.city.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
function Compose({
  initial,
  target,
  show,
  complete,
}: {
  initial: CityPost
  target?: api.Target
  show: (post: CityPost) => void
  complete: (result: Awaited<ReturnType<typeof api.publish>>) => void
}) {
  const [consent, agree] = useState(false),
    [busy, submit] = useState(false),
    [error, fail] = useState('')
  const [link, reveal] = useState('')
  const [flat, hide] = useState(false),
    [small, resize] = useState(false),
    [theme, select] = useState(initial.theme),
    [title, name] = useState(initial.title),
    [day, light] = useState(initial.day)
  const post = useMemo<CityPost>(() => {
    return {
      version: 1,
      title,
      theme,
      day,
      levels: maskedLevels(initial.levels, small, flat),
    }
  }, [initial, small, flat, title, theme, day])
  useEffect(() => {
    agree(false)
    reveal('')
    show(post)
  }, [post, show, target])
  const publish = async () => {
    if (!consent || !target || busy) return
    submit(true)
    fail('')
    try {
      complete(await api.publish(target, post))
    } catch (e) {
      fail(message(e))
      submit(false)
      agree(false)
    }
  }
  return (
    <>
      <div className="cm-row">
        <h2>发布前预览</h2>
        <a href="#portfolio" onClick={forget}>
          取消
        </a>
      </div>
      <p className="cm-hint">楼位已重排，栋数与高度已分档。仍可能看出大致规模与高低分布。</p>
      <fieldset disabled={busy}>
        <div className="cm-selects">
          <label>
            作品名
            <select value={title} onChange={(e) => name(+e.target.value)}>
              {titles.map((t, i) => (
                <option key={t} value={i}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            风格
            <select value={theme} onChange={(e) => select(+e.target.value)}>
              {themes.map((t, i) => (
                <option key={t} value={i}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="cm-time">
          {[true, false].map((d) => (
            <button key={String(d)} aria-pressed={day === d} onClick={() => light(d)}>
              {d ? <Sun /> : <Moon />}
              {d ? '日景' : '夜景'}
            </button>
          ))}
        </div>
        <label className="cm-check">
          <input type="checkbox" checked={small} onChange={(e) => resize(e.target.checked)} />
          隐藏规模，统一展示 16 栋
        </label>
        <label className="cm-check">
          <input type="checkbox" checked={flat} onChange={(e) => hide(e.target.checked)} />
          隐藏高低分布，统一高度档
        </label>
        <div className="cm-privacy">
          <strong>
            <ShieldCheck />
            不会发送
          </strong>
          持仓代码、交易、金额、收益、现金、原楼位、原城市名和账号信息。
          <details>
            <summary>检查实际发送的全部字段</summary>
            <code data-testid="post-fields">{JSON.stringify(post)}</code>
          </details>
        </div>
        <p className="cm-hint">
          {target?.origin
            ? '连接此服务器的其他用户可以浏览。运营者能看到网络地址，撤回无法收回对方保存的副本。'
            : '只在本机社区展示，其他浏览器用户也能看到。不会发往互联网。'}
        </p>
        <label className="cm-check cm-consent">
          <input
            type="checkbox"
            data-testid="consent"
            disabled={!target}
            checked={consent}
            onChange={(e) => agree(e.target.checked)}
          />
          我同意把预览中的外观发布到{target?.origin ?? '本机社区'}
        </label>
        <button
          className="cm-primary"
          disabled={!target || !consent || busy}
          data-testid="publish-city"
          onClick={() => void publish()}
        >
          <Upload />
          {busy ? '发布中…' : target?.origin ? '确认公开到共享社区' : '确认发布到本机社区'}
        </button>
        <button className="cm-secondary" onClick={() => exportFile(post)}>
          <Download />
          只导出匿名外观文件
        </button>
        <button
          className="cm-secondary"
          onClick={() => reveal(localLink('/view/' + postcard(post)))}
        >
          <Copy />
          生成离线副本链接
        </button>
        {link && (
          <label className="cm-hint">
            复制下方链接，在已启动 MarketVerse 的电脑上打开。外观写在链接内，无需联网，无法撤回。
            <input
              aria-label="离线副本链接"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
          </label>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
function Owner({
  target,
  city,
  receipt,
  removed,
}: {
  target: api.Target
  city: PublicCity
  receipt?: Awaited<ReturnType<typeof api.publish>>
  removed: () => void
}) {
  const saved = api.own(target, city)
  const mine = saved ?? (receipt?.city.id === city.id ? receipt.token : undefined)
  const [open, ask] = useState(false),
    [busy, setBusy] = useState(false),
    [token, setToken] = useState(''),
    [error, fail] = useState('')
  const remove = async () => {
    if (busy) return
    setBusy(true)
    try {
      await api.withdraw(target, city, mine ?? token.trim())
      removed()
    } catch (e) {
      fail(message(e))
      setBusy(false)
    }
  }
  return (
    <div className="cm-owner">
      {mine && (
        <details>
          <summary>保存撤回码</summary>
          <p>仅用于撤回这一幅作品，请勿转发。清空浏览器数据前请另存。</p>
          <code>{mine}</code>
        </details>
      )}
      {!open ? (
        <button className="cm-text" onClick={() => ask(true)}>
          <Trash2 />
          {mine ? '撤回作品' : '使用撤回码'}
        </button>
      ) : (
        <div>
          <p>撤回后，展馆和作品链接会失效。已下载的副本会保留。</p>
          {!mine && (
            <input
              type="password"
              autoComplete="off"
              aria-label="撤回码"
              placeholder="输入这幅作品的撤回码"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              maxLength={64}
            />
          )}
          <div className="cm-row">
            <button
              className="cm-text"
              disabled={busy}
              onClick={() => {
                setToken('')
                ask(false)
                fail('')
              }}
            >
              取消
            </button>
            <button
              className="cm-remove"
              data-testid="confirm-remove"
              disabled={busy || (!mine && !token)}
              onClick={() => void remove()}
            >
              确认撤回
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </div>
  )
}

export default function Community({ route }: { route: string }) {
  const [original] = useState(() => initial(route))
  const [post, display] = useState(original)
  const [editing, edit] = useState(!!original && route === home + '/preview')
  const [target, setTarget] = useState<api.Target>()
  const [selected, select] = useState<PublicCity>()
  const [receipt, remember] = useState<Awaited<ReturnType<typeof api.publish>>>()
  const [cities, collect] = useState<PublicCity[]>([])
  const [more, next] = useState(false),
    [loading, wait] = useState(false),
    [error, fail] = useState(''),
    [notice, notify] = useState('')
  const [pendingLink, reveal] = useState('')
  const [portable, offline] = useState(route.startsWith(home + '/view/'))
  const [filter, filterBy] = useState<'all' | 'mine'>('all')
  const [attempt, retry] = useState(0)
  const view = useCallback((post: CityPost, city?: PublicCity, file = false) => {
    display(post)
    select(city)
    offline(file)
    notify('')
    reveal('')
  }, [])
  const refresh = useCallback(
    async (t: api.Target, before?: string) => {
      wait(true)
      fail('')
      try {
        const page = await api.list(t, before)
        collect((prev) => (before ? [...prev, ...page.cities] : page.cities))
        next(page.more)
        if (!before && route === home && !selected && page.cities.length)
          view(page.cities[0].post, page.cities[0])
        if (!before && selected) {
          const current = await api.detail(t, selected.id).catch(() => undefined)
          if (!current) {
            select(undefined)
            display(undefined)
            notify('当前作品已撤回或暂时无法读取。')
          }
        }
      } catch (e) {
        fail(message(e))
      } finally {
        wait(false)
      }
    },
    [route, selected, view],
  )
  useEffect(() => {
    let stopped = false
    if (!editing) forget()
    if (route === home + '/preview' && original && !editing) return
    if (route.startsWith(home + '/view/')) {
      if (!original) fail('外观链接无效，未读取任何社区或个人数据。')
      return
    }
    if (route === home + '/preview' && !original) {
      fail('预览已过期。请从「我的帝国」重新选择分享。')
      return
    }
    const match = /^#community\/city\/([a-f0-9]{32})\/([a-f0-9]{32})$/.exec(route)
    if (route !== home && route !== home + '/preview' && !match) {
      fail('作品链接格式不正确。')
      return
    }
    wait(true)
    fail('')
    void api
      .settings()
      .then(async (t) => {
        if (stopped) return
        if (match && match[1] !== t.namespace)
          throw new Error('该链接属于另一座社区。请先核对服务器配置。')
        setTarget(t)
        if (route === home + '/preview') return
        const city = match ? await api.detail(t, match[2]) : undefined
        const page = await api.list(t)
        if (stopped) return
        collect(page.cities)
        next(page.more)
        const first = city ?? page.cities[0]
        if (first) view(first.post, first)
      })
      .catch((e) => {
        if (!stopped) fail(message(e))
      })
      .finally(() => {
        if (!stopped) wait(false)
      })
    return () => {
      stopped = true
    }
  }, [route, original, view, attempt, editing])
  useEffect(() => {
    if (!editing) return
    const clearOnLeave = () => {
      if (location.hash !== home + '/preview') forget()
    }
    window.addEventListener('hashchange', clearOnLeave)
    return () => window.removeEventListener('hashchange', clearOnLeave)
  }, [editing])
  const choose = (city: PublicCity) => {
    if (target) history.replaceState(null, '', home + '/city/' + target.namespace + '/' + city.id)
    view(city.post, city)
  }
  const openLocal = (value: CityPost, file = false) => {
    history.replaceState(null, '', home)
    view(value, undefined, file)
  }
  function removed() {
    if (selected) collect((rows) => rows.filter((r) => r.id !== selected.id))
    display(undefined)
    select(undefined)
    remember(undefined)
    notify('已撤回，后续访问将无法读取这幅作品。')
    reveal('')
    history.replaceState(null, '', home)
  }
  function complete(result: Awaited<ReturnType<typeof api.publish>>) {
    forget()
    edit(false)
    remember(result)
    choose(result.city)
    notify(
      result.saved
        ? '发布成功。撤回码已保存在此浏览器。'
        : '请立即保存撤回码，此浏览器无法自动保存。',
    )
    if (target) void refresh(target)
  }
  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link)
      notify('已复制链接。')
      reveal('')
    } catch {
      reveal(link)
      notify('浏览器未允许自动复制，请手动复制下方链接。')
    }
  }
  const read = async (file: File) => {
    try {
      if (!file.name.endsWith('.city.json') || file.size > 1024) throw new Error()
      const post = parseCityPost(JSON.parse(await file.text()))
      if (!post) throw new Error()
      openLocal(post, true)
      fail('')
      notify('已在本机打开外观文件，没有上传文件。')
    } catch {
      fail('仅可打开匿名 .city.json 外观文件，请勿使用个人账本。')
    }
  }
  const rows = cities.filter((c) => filter === 'all' || (target && api.own(target, c)))
  const mode = editing
    ? '仅自己可见'
    : selected
      ? target?.origin
        ? '共享社区'
        : '本机社区'
      : portable
        ? '外观副本'
        : '示例城市'
  return (
    <main className="app cm">
      <header className="cm-header">
        <a className="cm-logo" href="#" title="返回全球市场">
          <ArrowLeft />
          <img src="/mark.svg" alt="MarketVerse" />
          城市社区
        </a>
        <span className="cm-scope" title={target?.origin ?? '仅在当前电脑保存'}>
          {target?.origin ? <Globe2 /> : <LockKeyhole />}
          {target?.origin ?? (target ? '本机社区' : '本机预览')}
        </span>
        <a className="cm-home" href="#portfolio">
          <Building2 />
          我的帝国
        </a>
      </header>
      <div className="cm-grid">
        {post ? (
          <Scene
            key={editing ? 'compose' : postcard(post)}
            post={post}
            editing={editing}
            badge={mode}
          />
        ) : (
          <section className="cm-empty">
            <Landmark />
            <h1>{loading ? '正在读取作品…' : '选择一座城市'}</h1>
            <p>从展馆挑选作品，或从我的帝国分享城市外观。</p>
          </section>
        )}
        <aside className="cm-side">
          {error && (
            <div className="cm-error" role="alert">
              {error}
              <button className="cm-text" onClick={() => retry((n) => n + 1)}>
                重试
              </button>
            </div>
          )}
          {notice && (
            <p className="cm-notice" role="status">
              {notice}
            </p>
          )}
          {editing && original ? (
            <Compose target={target} initial={original} show={display} complete={complete} />
          ) : (
            <>
              {selected && target && (
                <div key={selected.id} className="cm-current">
                  <div className="cm-row">
                    <h2>{heading(selected.post)}</h2>
                    <small>{selected.date}</small>
                  </div>
                  <p className="cm-hint">
                    匿名外观 ·{' '}
                    {target.origin
                      ? '链接需在连接同一服务器的应用打开。'
                      : '链接只在这台电脑上可用。跨设备请导出外观文件。'}
                  </p>
                  <div className="cm-actions">
                    <button
                      onClick={() =>
                        void copy(localLink('/city/' + target.namespace + '/' + selected.id))
                      }
                    >
                      <Copy />
                      复制作品链接
                    </button>
                    <button onClick={() => exportFile(selected.post)}>
                      <Download />
                      导出外观
                    </button>
                  </div>
                  {pendingLink && (
                    <input
                      aria-label="作品链接"
                      readOnly
                      value={pendingLink}
                      onFocus={(e) => e.target.select()}
                    />
                  )}
                  <Owner target={target} city={selected} receipt={receipt} removed={removed} />
                </div>
              )}
              {portable && post && (
                <>
                  <h2>匿名外观副本</h2>
                  <p className="cm-hint">副本只在本机打开，内容不会随作品撤回而消失。</p>
                  <button className="cm-secondary" onClick={() => exportFile(post)}>
                    <Download />
                    保存外观文件
                  </button>
                </>
              )}
              {target && (
                <>
                  <div className="cm-row">
                    <h2>城市展馆</h2>
                    <button
                      title="刷新展馆"
                      disabled={loading}
                      onClick={() => void refresh(target)}
                    >
                      <RefreshCw />
                    </button>
                  </div>
                  <div className="cm-time">
                    <button aria-pressed={filter === 'all'} onClick={() => filterBy('all')}>
                      最新作品
                    </button>
                    <button aria-pressed={filter === 'mine'} onClick={() => filterBy('mine')}>
                      我发布的
                    </button>
                  </div>
                  {loading ? (
                    <p className="cm-hint">正在更新…</p>
                  ) : (
                    !rows.length && (
                      <p className="cm-hint">
                        {filter === 'mine'
                          ? '当前已载入的作品中没有保存在此浏览器的撤回码。'
                          : '这里还没有作品。从「我的帝国」选择「分享城市外观」，确认后才会发布。'}
                      </p>
                    )
                  )}
                  {rows.map((c) => (
                    <GalleryRow
                      post={c.post}
                      key={c.id}
                      active={selected?.id === c.id}
                      onClick={() => choose(c)}
                      subtitle={c.date}
                    />
                  ))}
                  {more && (
                    <button
                      className="cm-text"
                      disabled={loading}
                      onClick={() => void refresh(target, cities.at(-1)?.id)}
                    >
                      加载更多
                    </button>
                  )}
                </>
              )}
              {!target && route !== home && (
                <a className="cm-secondary" href={home}>
                  打开城市展馆
                </a>
              )}
              <div className="cm-row">
                <h2>示例城市</h2>
                <small>模拟外观</small>
              </div>
              {examples.map((sample) => (
                <GalleryRow
                  key={sample.title}
                  post={sample}
                  active={sample === post}
                  subtitle={sample.day ? '白天' : '夜间'}
                  onClick={() => openLocal(sample)}
                />
              ))}
              <label className="cm-file">
                <Upload />
                打开外观文件
                <input
                  type="file"
                  accept=".city.json"
                  aria-label="打开外观文件"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void read(file)
                  }}
                />
              </label>
              <details className="cm-help">
                <summary>如何分享自己的城市</summary>
                <p>
                  <Check />{' '}
                  在「我的帝国」添加持仓，进入「分享城市外观」。发布前可检查全部字段，调整展示规模和高度。
                </p>
                <p>
                  展馆只展示重排的示意楼群，不能据此判断真实资产或收益。清空浏览器前请保管好自己的撤回码。
                </p>
                <p>
                  默认只有这台电脑可见。连接共同的社区服务器后可以跨设备浏览。匿名外观文件可以私下转交，已保存的副本无法撤回。
                </p>
              </details>
            </>
          )}
        </aside>
      </div>
    </main>
  )
}
