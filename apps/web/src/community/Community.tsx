import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Landmark,
  LockKeyhole,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Rotate3D,
  Scan,
  Server,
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
const galleryNames = { local: '本机社区', official: '公网展馆', custom: '自定义' }
const galleryIcons = { local: LockKeyhole, official: Globe2, custom: Server }
const cityRoute = /^#community\/city\/([a-f0-9]{32})\/([a-f0-9]{32})$/
const cityLink = (target: api.Target, id: string) =>
  target.kind === 'official'
    ? target.origin + '/#city/' + id
    : localLink('/city/' + target.namespace + '/' + id)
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
          {post.levels.length} 栋示意建筑 ·{' '}
          {shown ? shown.name : '方向键、WASD 或拖动平移，Shift 拖动旋转'}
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
function Destinations({
  settings,
  target,
  editing,
  change,
}: {
  settings: api.Settings
  target?: api.Target
  editing: boolean
  change: (target: api.Target) => void
}) {
  const external = target?.origin
  return (
    <div className="cm-destinations" data-scope={target?.kind}>
      <div className="cm-choices" role="group" aria-label={editing ? '发布位置' : '选择展馆'}>
        {settings.targets.map((item) => {
          const Icon = galleryIcons[item.kind]
          return (
            <button
              key={item.namespace}
              type="button"
              aria-pressed={target === item}
              aria-describedby="cm-destination-info"
              title={item.origin ?? '仅在这台电脑上可见'}
              onClick={() => change(item)}
            >
              <Icon aria-hidden="true" />
              {galleryNames[item.kind]}
            </button>
          )
        })}
      </div>
      <div id="cm-destination-info" aria-live="polite">
        {external && <span className="cm-address">{external}</span>}
        {editing ? (
          <p>
            {target?.kind === 'official'
              ? '发布后，任何人都能浏览、复制和转发。托管平台处理网络请求时能看到你的 IP 地址。'
              : external
                ? '该服务器的用户都能浏览和复制。运营者能看到你的 IP 地址。'
                : '仅这台电脑的用户可见。预览和切换发布位置都不会联网。'}
          </p>
        ) : (
          <p>
            {target?.kind === 'official'
              ? '任何人都能查看公开外观。托管平台处理访问请求时能看到你的 IP 地址。'
              : external
                ? '此展馆由自定义服务器提供。运营者能看到你的 IP 地址。'
                : '选择「公网展馆」后才会连接官方站点。服务方能看到你的 IP 地址。浏览不会发布作品。'}
          </p>
        )}
        {!editing &&
          !external &&
          settings.targets.map(
            (item) =>
              item.kind === 'custom' && <p key={item.namespace}>自定义服务器 · {item.origin}</p>,
          )}
      </div>
      {settings.invalidCustom && <p>自定义社区地址无效，请检查本机配置。</p>}
    </div>
  )
}
function Compose({
  initial,
  target,
  destinations,
  show,
  complete,
}: {
  initial: CityPost
  target?: api.Target
  destinations: ReactNode
  show: (post: CityPost) => void
  complete: (result: Awaited<ReturnType<typeof api.publish>>) => void
}) {
  const [consent, agree] = useState<{ target: api.Target; post: CityPost }>(),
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
  const confirmed = !!consent && consent.target === target && consent.post === post
  useEffect(() => {
    agree(undefined)
    reveal('')
    fail('')
    show(post)
  }, [post, show, target])
  const publish = async () => {
    if (!confirmed || !target || busy) return
    submit(true)
    fail('')
    try {
      const result = await api.publish(target, post)
      if (location.hash === home + '/preview') complete(result)
    } catch (e) {
      fail(message(e) + ' 若连接中断，请先到对应展馆检查是否已发布，再决定是否重试。')
      submit(false)
      agree(undefined)
    }
  }
  return (
    <>
      <div className="cm-row">
        <h2>发布前预览</h2>
        {!busy && (
          <a href="#portfolio" onClick={forget}>
            取消
          </a>
        )}
      </div>
      <fieldset disabled={busy}>
        {destinations}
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
            只分享匿名外观
          </strong>
          可见预设作品名、风格、昼夜、分档后的栋数与高度、作品编号和发布日期。楼位已重排，仍可能看出大致规模。
          <p>不含持仓代码、交易、金额、收益、现金、原楼位、原城市名或账号。</p>
          <details>
            <summary>检查实际发送的全部字段</summary>
            <code data-testid="post-fields">{JSON.stringify(post)}</code>
          </details>
        </div>
        <p className="cm-hint">发布后可凭码撤回，已保存的副本无法收回。</p>
        <label className="cm-check cm-consent">
          <input
            type="checkbox"
            data-testid="consent"
            disabled={!target}
            checked={confirmed}
            onChange={(e) => agree(e.target.checked && target ? { target, post } : undefined)}
          />
          {target
            ? '我同意将预览中的外观发布到' + (target.origin ?? '本机社区')
            : '未取得展馆设置，暂时无法发布'}
        </label>
        <button
          className="cm-primary"
          disabled={!target || !confirmed || busy}
          data-testid="publish-city"
          onClick={() => void publish()}
        >
          <Upload />
          {busy
            ? '发布中…'
            : target?.kind === 'official'
              ? '确认公开到公网展馆'
              : target?.origin
                ? '确认发布到自定义社区'
                : '确认发布到本机社区'}
        </button>
        {error && <p role="alert">{error}</p>}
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
  const mine =
    saved ??
    (receipt?.namespace === target.namespace && receipt.city.id === city.id
      ? receipt.token
      : undefined)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const [open, ask] = useState(false),
    [busy, setBusy] = useState(false),
    [token, setToken] = useState(''),
    [error, fail] = useState('')
  const remove = async () => {
    if (busy) return
    setBusy(true)
    try {
      if (!mine && receipt?.token === token.trim())
        throw new Error('此撤回码属于其他作品或展馆，未发送。')
      await api.withdraw(target, city, mine ?? token.trim())
      if (mounted.current) removed()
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
          <p>将从{target.origin ?? '本机社区'}撤回这幅作品。作品链接会失效，已下载的副本会保留。</p>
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
  const [settings, configure] = useState<api.Settings>()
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
  const readSequence = useRef(0)
  const side = useRef<HTMLElement>(null)
  const view = useCallback((post: CityPost, city?: PublicCity, file = false) => {
    display(post)
    select(city)
    offline(file)
    notify('')
    reveal('')
  }, [])
  const refresh = useCallback(
    async (
      t: api.Target,
      { before, id, first }: { before?: string; id?: string; first?: boolean } = {},
    ) => {
      const sequence = ++readSequence.current
      wait(true)
      fail('')
      let loaded = false
      try {
        if (id) {
          const city = await api.detail(t, id)
          if (sequence !== readSequence.current) return
          view(city.post, city)
          loaded = true
        }
        const page = await api.list(t, before)
        if (sequence !== readSequence.current) return
        collect((prev) => (before ? [...prev, ...page.cities] : page.cities))
        next(page.more)
        if (first && !id && page.cities.length) view(page.cities[0].post, page.cities[0])
      } catch (e) {
        if (sequence !== readSequence.current) return
        if (id && !loaded) {
          select(undefined)
          display(undefined)
          collect((prev) => prev.filter((city) => city.id !== id))
        }
        fail(message(e))
      } finally {
        if (sequence === readSequence.current) wait(false)
      }
    },
    [view],
  )
  useEffect(
    () => () => {
      readSequence.current++
    },
    [],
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
    const match = cityRoute.exec(route)
    if (route !== home && route !== home + '/preview' && !match) {
      fail('作品链接格式不正确。')
      return
    }
    wait(true)
    fail('')
    void api
      .settings()
      .then((options) => {
        if (stopped) return
        configure(options)
        const t = match
          ? options.targets.find((option) => option.namespace === match[1])
          : options.targets[0]
        if (!t) throw new Error('该链接属于另一座社区。请先核对服务器配置。')
        if (t.origin) {
          // Opening a desktop link is never consent to contact a server.
          notify('此作品位于 ' + t.origin + '。选择「' + galleryNames[t.kind] + '」后才会连接。')
          wait(false)
          return
        }
        setTarget(t)
        if (editing) wait(false)
        else void refresh(t, { id: match?.[2], first: true })
      })
      .catch((e) => {
        if (stopped) return
        fail(message(e))
        wait(false)
      })
    return () => {
      stopped = true
    }
  }, [route, original, refresh, attempt, editing])
  useEffect(() => {
    if (!editing) return
    const clearOnLeave = () => {
      if (location.hash !== home + '/preview') forget()
    }
    window.addEventListener('hashchange', clearOnLeave)
    return () => window.removeEventListener('hashchange', clearOnLeave)
  }, [editing])
  function switchTo(t: api.Target) {
    if (t === target) return
    setTarget(t)
    fail('')
    if (editing) return
    const match = cityRoute.exec(location.hash)
    const id = match?.[1] === t.namespace ? match[2] : undefined
    if (!id) history.replaceState(null, '', home)
    filterBy('all')
    collect([])
    next(false)
    view(examples[0])
    void refresh(t, { id, first: true })
  }
  function tryAgain() {
    if (!target) return retry((n) => n + 1)
    const match = cityRoute.exec(location.hash)
    const id = match?.[1] === target.namespace ? match[2] : selected?.id
    void refresh(target, { id, first: true })
  }
  const choose = (city: PublicCity) => {
    readSequence.current++
    wait(false)
    if (target) history.replaceState(null, '', home + '/city/' + target.namespace + '/' + city.id)
    view(city.post, city)
  }
  const openLocal = (value: CityPost, file = false) => {
    readSequence.current++
    wait(false)
    history.replaceState(null, '', home)
    view(value, undefined, file)
  }
  function removed() {
    readSequence.current++
    wait(false)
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
    side.current?.scrollTo(0, 0)
    side.current?.scrollIntoView({ block: 'nearest' })
    notify(
      result.saved
        ? '发布成功。撤回码已保存在此浏览器。'
        : '请立即保存撤回码，此浏览器无法自动保存。',
    )
    if (target) void refresh(target)
  }
  const copy = async (link: string) => {
    const sequence = readSequence.current
    try {
      await navigator.clipboard.writeText(link)
      if (sequence !== readSequence.current) return
      notify('已复制链接。')
      reveal('')
    } catch {
      if (sequence !== readSequence.current) return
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
    : selected && target
      ? galleryNames[target.kind]
      : portable
        ? '外观副本'
        : '示例城市'
  const destinations = settings && (
    <Destinations settings={settings} target={target} editing={editing} change={switchTo} />
  )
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
          {editing ? '发布前预览' : target ? galleryNames[target.kind] : '本机预览'}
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
        <aside className="cm-side" ref={side} aria-label={editing ? '发布外观' : '浏览城市'}>
          {!editing && destinations}
          {error && (
            <div className="cm-error" role="alert">
              {error}
              <button className="cm-text" onClick={tryAgain} disabled={loading}>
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
            <Compose
              target={target}
              initial={original}
              show={display}
              complete={complete}
              destinations={destinations}
            />
          ) : (
            <>
              {selected && target && (
                <div key={target.namespace + selected.id} className="cm-current">
                  <div className="cm-row">
                    <h2>{heading(selected.post)}</h2>
                    <small>{selected.date}</small>
                  </div>
                  <p className="cm-hint">
                    匿名外观 ·{' '}
                    {target.kind === 'official'
                      ? '复制公网作品链接，其他设备用浏览器即可查看。'
                      : target.origin
                        ? '链接需在连接同一服务器的应用打开。'
                        : '链接只在这台电脑上可用。跨设备请导出外观文件。'}
                  </p>
                  <div className="cm-actions">
                    <button onClick={() => void copy(cityLink(target, selected.id))}>
                      <Copy />
                      复制作品链接
                    </button>
                    <button onClick={() => exportFile(selected.post)}>
                      <Download />
                      导出外观
                    </button>
                  </div>
                  {target.kind === 'official' && (
                    <a
                      className="cm-public"
                      href={cityLink(target, selected.id)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      在浏览器打开公网作品 <ExternalLink />
                    </a>
                  )}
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
                      onClick={() => void refresh(target, { id: selected?.id, first: true })}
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
                    !error &&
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
                      onClick={() => void refresh(target, { before: cities.at(-1)?.id })}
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
                  默认只有这台电脑可见。选择「公网展馆」并确认发布后，任何人都可通过浏览器查看。匿名外观文件可以私下转交，已保存的副本无法撤回。
                </p>
              </details>
            </>
          )}
        </aside>
      </div>
    </main>
  )
}
